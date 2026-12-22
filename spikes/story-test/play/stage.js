// The stage: puts a situation in place and plays a list of beats. No window needed, so a test can play a scene in Node
// as fast as it can count, and the page plays exactly the same.
import * as THREE from 'three';
import { Creature, OPTIONS, turnTo } from '../../visual-test/src/creature.js';
import { Item, ITEMS } from '../../visual-test/src/items.js';
import { clamp } from '../../visual-test/src/geom.js';
import { EDGE, EGG, PLACES, VERBS } from './verbs.js';
import { ACTS, sign } from './acts.js';

Object.assign(OPTIONS, { turn: 'card', follow: 'full', tempo: 0.7 }); // the owner's settings
const STEP = 1 / 60; // seconds on the stage; fixed, so every machine plays the same scene
const LONGEST = 14; // no beat may hold up the story for longer than this
export const BUBBLE = 2.1;
export const ITEM = { biscuit: 0, star: 1, jar: 2, rock: 3, boat: 4, plum: 5 };

export class Stage {
  // `records`: creature id -> its record
  constructor(situation, records, { scene = new THREE.Scene(), fx = null } = {}) {
    Object.assign(this, { scene, fx, t: 0, acc: 0, groups: [], now: [], focus: null, bubbles: [], log: [], lost: [], over: false });
    this.cast = {};
    this.things = {};
    for (const s of situation.cast) {
      const c = new Creature(records[s.who], { fx, x: s.x, z: s.z });
      c.id = s.who;
      c.facing = s.faces ?? (s.x > 0 ? -1 : 1);
      c.mood = s.feel ?? 'calm';
      if (s.asleep) {
        c.stance = 'nap';
        c.lie = 1;
      }
      c.gazeAt = () => (this.focus && this.focus !== c ? this.focus.headPoint() : null);
      this.cast[s.who] = c;
      scene.add(c.group);
    }
    for (const s of situation.things) {
      const t = new Item(ITEMS[ITEM[s.id]]);
      t.id = s.id;
      this.things[s.id] = t;
      scene.add(t.mesh);
      if (s.heldBy) {
        const c = this.cast[s.heldBy];
        c.update(STEP); // a creature has no height above the ground before its first step, and holding needs it
        const p = c.holdPoint();
        Object.assign(t, { x: c.x + p.x * c.facing, y: c.y + c.hoverY + p.y, z: c.z });
        t.hold(c);
      } else Object.assign(t, { x: s.x, z: s.z, y: t.r });
    }
    this.actors = Object.values(this.cast);
    // everybody settles before the curtain opens
    for (let i = 0; i < 90; i++) this.tick(STEP);
    this.t = 0;
  }
  creature(id) {
    return this.cast[id];
  }
  thing(id) {
    return this.things[id];
  }
  point(id) {
    if (this.cast[id]) return this.cast[id].headPoint();
    if (this.things[id]) return this.things[id].worldPos();
    if (id === 'egg') return new THREE.Vector3(EGG.x, 0.4, EGG.z);
    const p = PLACES[id];
    return new THREE.Vector3(p.x, 0.4, p.z);
  }
  nearest(c) {
    return this.actors.filter((o) => o !== c).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0];
  }
  // the place itself, or a step aside if somebody is standing there
  freeSpot(c, { x, z }) {
    const free = (px) => this.actors.every((o) => o === c || Math.abs(o.x - px) > 0.55 || Math.abs(o.z - z) > 0.35);
    const px = [0, 0.6, -0.6, 1.1, -1.1].map((d) => x + d).find((q) => Math.abs(q) <= EDGE.x && free(q));
    return [px ?? x, z];
  }
  bubble(c, kind, { about, mark } = {}) {
    this.bubbles = this.bubbles.filter((b) => b.c !== c);
    this.bubbles.push({ c, kind, about, mark, until: this.t + BUBBLE });
  }
  // What a beat does to somebody else. Never interrupts one who has a beat of its own right now, and somebody asleep
  // only notices what would wake anybody.
  react(c, gen, { mood, wakes = false, mayStaySeated = false } = {}) {
    if (this.now.some((n) => n.c === c && !this.finished(n))) return;
    if (c.stance === 'nap' && !wakes) return;
    c.run(gen);
    if (c.stance !== 'stand' && !(mayStaySeated && c.stance === 'sit')) c.stance = 'stand';
    if (mood) {
      c.mood = mood;
      sign(c, mood);
    }
  }

  // ---- the story ---------------------------------------------------------------------------------------------------
  play(beats, { until = Infinity } = {}) {
    this.groups = [];
    for (const b of beats) b.with && this.groups.length ? this.groups.at(-1).push(b) : this.groups.push([b]);
    this.until = until; // seconds on the screen after which no new beat starts
    this.pause = 0.7;
    this.over = false;
  }
  get seconds() {
    return this.t / OPTIONS.tempo;
  }
  finished(n) {
    return n.c.script !== n.script || n.task.done;
  }
  direct(dt) {
    if (this.over) return;
    for (const n of this.now) {
      if (!this.finished(n) && this.t - n.from > LONGEST) {
        n.stuck = true;
        n.c.stopScript();
      }
      if (this.finished(n) && !n.end) {
        n.end = this.t;
        this.log.push({ do: n.b.do, who: n.b.who, seconds: (n.end - n.from) / OPTIONS.tempo, stuck: !!n.stuck });
      }
    }
    if (this.now.some((n) => !n.end)) return;
    if ((this.pause -= dt) > 0) return;
    this.now = [];
    const group = this.seconds < this.until ? this.groups.shift() : null;
    if (!group) {
      this.over = true;
      return;
    }
    this.pause = 0.22;
    for (const b of group) this.begin(b);
    for (const c of this.actors) this.turnToWatch(c);
  }
  begin(b) {
    const c = this.cast[b.who],
      task = { done: false },
      self = this,
      needs = VERBS[b.do].needs;
    if (needs && (needs === 'hold') !== !!c.item) {
      this.lost.push(`${b.who} cannot ${b.do}: its hands are ${c.item ? 'full' : 'empty'}`); // the checks should prevent this
      return;
    }
    if (b.feel) {
      c.mood = b.feel;
      sign(c, b.feel);
    }
    const waking = c.stance === 'nap',
      staysDown = ['look', 'say', 'think', 'nod', 'refuse', 'laugh', 'wait', 'sit', 'sulk', 'show', 'nap'].includes(b.do);
    const n = { b, c, task, from: this.t };
    this.now.push(n);
    c.run(
      (function* () {
        if (waking || !staysDown) c.stance = 'stand';
        if (waking) yield 0.6;
        yield* ACTS[b.do](self, c, b, task);
      })(),
    );
    n.script = c.script;
    this.focus = c;
  }
  turnToWatch(c) {
    // whoever has nothing to do turns towards what is happening
    const d = Math.sign(this.focus.x - c.x);
    if (c.script || c.stance !== 'stand' || this.now.some((n) => n.c === c || n.b.to === c.id)) return;
    if (d && d !== c.facing && Math.abs(this.focus.x - c.x) > 0.5) c.run(turnTo(c, d));
  }

  // ---- the clock -----------------------------------------------------------------------------------------------------
  update(dt) {
    this.acc += Math.min(dt, 0.1) * OPTIONS.tempo;
    while (this.acc >= STEP) {
      this.tick(STEP);
      this.acc -= STEP;
    }
  }
  tick(dt) {
    this.t += dt;
    if (this.groups.length || this.now.length) this.direct(dt);
    for (const c of this.actors) {
      c.update(dt / OPTIONS.tempo); // creatures slow themselves down; the stage's own time already is slow
      c.x = clamp(c.x, -EDGE.x - 0.1, EDGE.x + 0.1);
      c.z = clamp(c.z, EDGE.back - 0.05, EDGE.front + 0.1);
    }
    for (const t of Object.values(this.things)) {
      t.update(dt);
      if (!t.held) {
        if (Math.abs(t.x) > EDGE.x + 0.1) {
          t.x = clamp(t.x, -EDGE.x - 0.1, EDGE.x + 0.1);
          t.vx *= -0.5;
        }
        t.z = clamp(t.z, EDGE.back, EDGE.front + 0.1);
      }
      t.present();
    }
    this.fx?.update(dt);
    this.bubbles = this.bubbles.filter((b) => b.until > this.t);
  }
  dispose() {
    for (const c of this.actors) {
      c.group.removeFromParent();
      c.dispose();
    }
    for (const t of Object.values(this.things)) {
      t.mesh.removeFromParent();
      t.dispose();
    }
  }
}

// A stage that runs along while a scene is being made, one beat at a time.
export class Clock {
  constructor(situation, records) {
    this.stage = new Stage(situation, records);
    this.stage.play([]);
  }
  add(beat) {
    const s = this.stage;
    s.groups.push([beat]);
    s.over = false;
    for (let i = 0; i < 60 * 30 && !s.over; i++) s.tick(STEP);
    return s.seconds;
  }
}

// Plays a scene without showing it. Tells how long it takes and whether anything went wrong.
export function rehearse(situation, records, beats, options) {
  const s = new Stage(situation, records);
  s.play(beats, options);
  const wrong = s.lost;
  let guard = 0;
  while (!s.over && guard++ < 60 * 240) {
    s.tick(STEP);
    // one impossible number is enough to draw a face black
    for (const c of s.actors) if (![c.x, c.y, c.z, c.vx, c.lookYaw, c.lookPitch, c.pose.lean, ...Object.values(c.face)].every(Number.isFinite)) wrong.push(`${c.id} has an impossible number`);
    for (const t of Object.values(s.things)) if (!Object.values(t.worldPos()).slice(0, 3).every(Number.isFinite)) wrong.push(`${t.id} is nowhere`);
    if (wrong.length) break;
  }
  if (!s.over && !wrong.length) wrong.push('never ends');
  for (const l of s.log) if (l.stuck) wrong.push(`${l.who} got stuck at ${l.do}`);
  const holds = Object.fromEntries(s.actors.filter((c) => c.item).map((c) => [c.id, c.item.id]));
  s.dispose();
  return { seconds: s.seconds, played: s.log.length, log: s.log, wrong, holds };
}
