// The corner: a lit place with real depth, where creatures live by themselves until you interfere.
import * as THREE from 'three';
import { Creature, walkTo, turnTo, sit, stand, nap, stretchUp, hop } from '../creature.js';
import { Item, ITEMS, Egg } from '../items.js';
import { pickUp, admire, toss, chase, give, hatch } from '../moments.js';
import { Fx } from '../fx.js';
import { World, setHour } from '../world.js';
import { LIGHT } from '../shader.js';
import { clamp, lerp, rng } from '../geom.js';
import { JELLY, HUSH, FIRST, SECOND } from '../records.js';
import { roll } from '../dice.js';

const EDGE = { x: 2.15, back: -0.35, front: 1.0 }; // where they may walk
const MOST = 5; // more than this and the first visitor goes home

export class CornerView {
  constructor(app) {
    this.app = app;
    this.world = new World();
    this.scene = this.world.scene;
    this.dof = true;
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 80);
    this.fx = new Fx();
    this.scene.add(this.fx.mesh);
    this.items = [];
    this.actors = [];
    this.r = rng(Date.now() % 99991);
    this.t = 0;
    this.hour = 2;
    this.pan = 0;
    this.panTo = 0;
    this.zoom = 1;
    this.zoomTo = 1;
    this.sway = { x: 0, y: 0 };
    this.focus = 8;
    [
      [JELLY, -0.95, 0.35],
      [HUSH, 0.15, 0.62],
      [FIRST[3], 1.15, 0.2],
    ].forEach(([rec, x, z]) => {
      this.add(new Creature(rec, { fx: this.fx, x, z })).lives = true;
    }); // these three live here; the rest visit
    this.putItem(5, -0.35, 0.9);
    this.putItem(1, 1.75, 0.75);
    this.next = 0;
    this.layEgg();
    this.selected = null;
  }
  add(c) {
    c.nextAt = 1 + this.r() * 4;
    c.auto = true;
    c.onLand = () => {
      if (!c.script) c.vx = c.vz = 0;
    };
    c.gazeAt = () => {
      const p = this.app.gazePoint(this.camera, 1.4);
      return p || c.friend?.headPoint() || null;
    };
    this.scene.add(c.group);
    this.actors.push(c);
    return c;
  }
  putItem(which, x, z) {
    const it = new Item(ITEMS[which % ITEMS.length]);
    Object.assign(it, { x, z, y: it.r });
    this.scene.add(it.mesh);
    this.items.push(it);
    return it;
  }

  // ---- the egg in the nest ------------------------------------------------------------------------------------
  layEgg(record) {
    if (this.egg) return;
    const queue = [...SECOND, ...FIRST.filter((_, i) => i !== 3)];
    record ??=
      this.next < queue.length ? queue[(this.next++ * 5 + 2) % queue.length] : roll(Math.floor(this.r() * 1e6));
    const c = new Creature(record, { fx: this.fx }),
      egg = new Egg(c),
      n = this.world.nestAt;
    Object.assign(egg, { x: n.x, y: 0.07, z: n.z });
    egg.hatchling = c;
    egg.light = c.rec.pal.heart;
    this.scene.add(egg.group);
    this.egg = egg;
    this.eggLight = { v: 0, x: n.x, y: 0.4, z: n.z, color: c.rec.pal.heart };
    egg.stir = 3;
  }
  hatchEgg() {
    const egg = this.egg;
    if (!egg || egg.started) return;
    egg.started = true;
    const c = egg.hatchling;
    if (this.actors.length >= MOST) this.goHome(this.actors.find((a) => !a.lives && !a.leaving));
    this.add(c);
    c.run(hatch(egg, c, { fx: this.fx, light: this.eggLight }));
    c.task = c.script;
    for (const a of this.actors) if (a !== c && !a.leaving && a.stance !== 'nap') this.give(a, this.watch(a, egg));
  }
  *watch(a, egg) {
    // everyone gathers round
    const i = this.actors.indexOf(a);
    yield 0.4 + i * 0.25;
    a.over.look = () => new THREE.Vector3(egg.x, 0.4, egg.z);
    yield* walkTo(a, egg.x - 0.95 - i * 0.64, egg.z + 0.45 + (i % 2) * 0.35, 1.3);
    yield* turnTo(a, 1);
    a.over.look = () =>
      egg.hatchling.group.visible ? egg.hatchling.headPoint() : new THREE.Vector3(egg.x, 0.4, egg.z);
    let g = 0;
    while (!egg.open && g++ < 2400) yield;
    yield* hop(a, 1, 0.5);
    a.puffs('heart', 1);
    yield 2.4;
  }
  goHome(c) {
    if (!c) return;
    c.leaving = true;
    if (c.item) c.item.release(this.scene);
    const self = this;
    this.give(
      c,
      (function* () {
        yield* walkTo(c, -1.7, -0.6, 1.4);
        yield* walkTo(c, -2.3, -1.75, 1.2);
        c.growTo = undefined;
        for (let k = 1; k > 0.05; k -= 0.03) {
          c.grow = k;
          yield 0.016;
        }
        self.remove(c);
      })(),
    );
  }
  remove(c) {
    c.gone = true;
    if (this.selected === c) this.select(null);
  }

  // ---- a life of their own: a small stand-in for the world server ------------------------------------------------
  give(c, gen) {
    c.run(gen);
    c.task = c.script;
  }
  spot(c) {
    for (let i = 0; i < 12; i++) {
      const x = lerp(-EDGE.x, EDGE.x, this.r()),
        z = lerp(EDGE.back, EDGE.front, this.r());
      if (this.actors.every((o) => o === c || Math.hypot(o.x - x, (o.z - z) * 1.4) > 0.75)) return [x, z];
    }
    return [c.x, c.z];
  }
  idea(c) {
    const m = c.rec.mind,
      others = this.actors.filter(
        (o) => o !== c && !o.leaving && o.stance !== 'nap' && (!o.task || o.script !== o.task) && !o.dragging,
      ),
      near = this.items.filter((i) => !i.held && !i.frozen && !i.wanted),
      night = this.hour > 3.4,
      bag = [],
      add = (w, g) => bag.push([w, g]);
    add(1 + m.curious, () => {
      const [x, z] = this.spot(c);
      return walkTo(c, x, z, 0.9);
    });
    if (!c.item && near.length)
      add(1.6 + m.curious, () => {
        const it = near[Math.floor(this.r() * near.length)];
        it.wanted = c;
        return (function* () {
          yield* pickUp(c, it);
          it.wanted = null;
          if (c.item) yield* admire(c);
        })();
      });
    if (c.item) {
      add(1.2 + m.cheer, () => toss(c, this.scene, 3));
      add(0.8 + m.bold, () => chase(c, this.scene, EDGE.x));
      if (others.length)
        add(1.8 + m.cheer, () => {
          const o = others[Math.floor(this.r() * others.length)];
          o.task = null;
          return give(c, o, this.scene);
        });
    }
    if (others.length)
      add(0.9 + m.cheer, () => {
        const o = others[Math.floor(this.r() * others.length)],
          side = Math.sign(c.x - o.x) || 1;
        return (function* () {
          c.friend = o;
          yield* walkTo(c, clamp(o.x + side * 0.95, -EDGE.x, EDGE.x), o.z + 0.03, 1);
          yield* turnTo(c, -side);
          yield 0.4;
          c.puffs('note', 2);
          yield* hop(c, 1, 0.5);
          o.puffs('note', 1);
          yield 1;
          c.friend = null;
        })();
      });
    add(0.7, () =>
      (function* () {
        yield* sit(c);
        yield 4;
        yield* stand(c);
      })(),
    );
    add(night ? 3 : 0.35, () => {
      const b = this.world.bedAt,
        taken = this.actors.some((o) => o !== c && o.stance === 'nap' && Math.abs(o.x - b.x) < 0.6);
      c.wakeAt = this.t + (night ? 30 : 14);
      return (function* () {
        if (!taken) yield* walkTo(c, b.x, b.z + 0.1, 0.7);
        yield* nap(c);
      })();
    });
    let k = this.r() * bag.reduce((s, b) => s + b[0], 0);
    for (const [w, g] of bag) {
      k -= w;
      if (k <= 0) return g();
    }
    return bag[0][1]();
  }
  live() {
    for (const it of this.items) {
      const w = it.wanted;
      if (w && (!w.task || w.script !== w.task)) it.wanted = null;
    } // changed its mind
    for (const c of this.actors) {
      if (c.leaving || c.dragging || c.air) continue;
      if (c.stance === 'nap') {
        if (this.t > (c.wakeAt ?? 0) && this.app.idle > 2) {
          c.wakeAt = Infinity;
          this.give(c, stand(c));
        }
        continue;
      }
      if (c.task) {
        if (c.script === c.task) continue;
        c.task = null;
        c.nextAt = this.t + 1.5 + this.r() * 4.5;
      } // finished, or interrupted
      const crowded =
        !c.script &&
        !this.quiet &&
        this.actors.some((o) => o !== c && !o.dragging && Math.abs(o.x - c.x) < 0.5 && Math.abs(o.z - c.z) < 0.45);
      if (crowded && this.t > c.nextAt - 3) {
        this.give(c, walkTo(c, ...this.spot(c), 1));
        continue;
      } // dropped on top of someone: make room
      if (this.t > c.nextAt && !(c.script && c.mood !== 'calm') && !this.quiet) this.give(c, this.idea(c));
    }
  }

  // ---- hands ------------------------------------------------------------------------------------------------------
  pickAt(ndc) {
    // the thing nearest the pointer, measured on the screen
    let best = null;
    const v = new THREE.Vector3(),
      a = this.camera.aspect,
      test = (p, r, what) => {
        v.copy(p);
        v.y += r;
        const d = v.distanceTo(this.camera.position);
        v.project(this.camera);
        const s = r / (d * Math.tan((this.camera.fov * Math.PI) / 360));
        const e = Math.hypot((v.x - ndc.x) * a, v.y - ndc.y) / s;
        if (e < 1.12 && (!best || p.z + (what.kind === 'item' ? 0.6 : 0) > best.z))
          best = { ...what, z: p.z + (what.kind === 'item' ? 0.6 : 0) };
      };
    for (const c of this.actors)
      if (!c.leaving && c.group.visible)
        test({ x: c.x, y: c.y + c.hoverY, z: c.z }, c.height * 0.55, { kind: 'creature', it: c });
    for (const i of this.items) if (!i.held) test({ x: i.x, y: i.y - i.r, z: i.z }, i.r * 1.4, { kind: 'item', it: i });
    if (this.egg && !this.egg.started)
      test({ x: this.egg.x, y: 0, z: this.egg.z }, this.egg.H * 0.55, { kind: 'egg', it: this.egg });
    return best;
  }
  ray(ndc) {
    const v = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(this.camera),
      o = this.camera.position,
      d = v.sub(o).normalize();
    return { o, d };
  }
  onPlane(ndc, z) {
    const { o, d } = this.ray(ndc),
      t = (z - o.z) / d.z;
    return new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, z);
  }
  onGround(ndc) {
    const { o, d } = this.ray(ndc);
    if (d.y > -0.01) return null;
    const t = -o.y / d.y;
    return new THREE.Vector3(o.x + d.x * t, 0, o.z + d.z * t);
  }
  down(ndc) {
    this.grab = this.pickAt(ndc);
    this.from = { ...ndc, pan: this.panTo };
    this.moved = false;
    return true;
  }
  move(ndc) {
    if (!this.from) return;
    if (Math.hypot(ndc.x - this.from.x, ndc.y - this.from.y) > 0.03) this.moved = true;
    if (!this.moved) return;
    const g = this.grab;
    if (!g) {
      this.panTo = clamp(this.from.pan - (ndc.x - this.from.x) * 2.2, -1.5, 1.5);
      return;
    }
    if (g.kind === 'egg') return;
    const p = this.onPlane(ndc, g.kind === 'creature' ? 0.75 : 0.85);
    if (g.kind === 'creature') {
      const c = g.it;
      if (!c.dragging) {
        c.stopScript();
        c.stance = 'stand';
        c.task = null;
        c.setMood(c.mood, false);
        c.squashKick -= 0.6;
      }
      c.dragging = { x: clamp(p.x, -2.7, 2.7), y: clamp(p.y - c.height * 0.72, 0, 2), z: 0.75 };
    } else {
      const it = g.it;
      it.frozen = true;
      it.vx = (p.x - it.x) * 9;
      it.vy = (p.y - it.y) * 9;
      it.x = clamp(p.x, -2.7, 2.7);
      it.y = Math.max(it.r, p.y);
      it.z = 0.85;
    }
  }
  up(ndc) {
    const g = this.grab,
      moved = this.moved;
    this.grab = this.from = null;
    if (g?.kind === 'creature') {
      const c = g.it;
      if (c.dragging) {
        c.dragging = null;
        c.vx = clamp(c.vx * 0.35, -1.4, 1.4);
        c.vz = 0;
        c.vy = clamp(c.vy, -2, 2);
        c.air = true;
        c.nextAt = this.t + 2.5;
        const land = c.onLand;
        c.onLand = (v) => {
          c.onLand = land;
          c.vx = c.vz = 0;
          if (v > 2.2) c.setMood(c.rec.mind.bold > 0.5 ? 'happy' : 'surprised');
        };
      } else if (!moved) {
        this.select(c);
        if (c.stance === 'nap') this.give(c, stand(c));
        else c.setMood(['happy', 'love', 'surprised', 'curious'][Math.floor(this.r() * 4)]);
        setTimeout(() => {
          if (['love', 'surprised', 'curious', 'happy'].includes(c.mood)) c.mood = 'calm';
        }, 3600);
      }
      return;
    }
    if (g?.kind === 'item') {
      const it = g.it;
      it.frozen = false;
      it.vx = clamp(it.vx, -3, 3);
      it.vy = clamp(it.vy, -3, 4);
      if (!moved) {
        it.vy = 2.6;
        it.kick(4);
        it.spin = 5;
      }
      return;
    }
    if (g?.kind === 'egg') {
      this.hatchEgg();
      return;
    }
    if (!moved) {
      const p = this.onGround(ndc);
      if (p && this.selected && p.z > -1.4 && p.z < 2.4) {
        const c = this.selected;
        this.fx.emit('puff', { x: p.x, y: 0.03, z: p.z }, { vy: 0.2, size: 0.05 });
        this.give(c, walkTo(c, clamp(p.x, -2.4, 2.4), clamp(p.z, -0.7, 1.2), 1.25));
      }
    }
  }
  select(c) {
    this.selected = c;
    this.onSelect?.(c);
  }

  // ---- every frame --------------------------------------------------------------------------------------------------
  enter() {
    LIGHT.uShadowOn.value = 1;
    Object.assign(this.app.post.look, { bloom: 0.5, vignette: 0.25, grain: 0.012 });
    this.setHour(this.hour);
    this.layout();
  }
  setHour(h) {
    this.hour = h;
    setHour(h, this.world, this.app.post);
  }
  layout() {
    const a = this.app.w / this.app.h,
      C = this.camera;
    C.aspect = a;
    C.fov = a > 1.25 ? 24 : lerp(33, 24, clamp((a - 0.6) / 0.65, 0, 1));
    C.updateProjectionMatrix();
    this.back = a > 1.25 ? 8.2 : lerp(8.6, 8.2, clamp((a - 0.6) / 0.65, 0, 1));
  }
  update(dt) {
    const s = dt * this.app.options.tempo;
    this.t += s;
    this.live();
    for (const c of this.actors) c.update(dt);
    this.actors
      .filter((c) => c.gone)
      .forEach((c) => {
        c.group.removeFromParent();
        c.dispose();
      });
    this.actors = this.actors.filter((c) => !c.gone);
    for (const it of this.items) {
      it.update(s);
      if (!it.held && !it.frozen) {
        if (Math.abs(it.x) > EDGE.x + 0.3) {
          it.x = clamp(it.x, -EDGE.x - 0.3, EDGE.x + 0.3);
          it.vx *= -0.5;
        }
        it.z = clamp(it.z, -0.4, 1.3);
      }
      it.present();
    }
    const e = this.egg;
    if (e) {
      if (!e.started && (e.stir -= s) < 0) {
        e.stir = 2.5 + this.r() * 5;
        e.nudge((this.r() - 0.5) * 3);
      }
      e.update(s);
      e.present();
      if (e.gone) {
        e.group.removeFromParent();
        e.dispose();
        this.egg = null;
        this.eggLight = null;
        this.onEgg?.();
      }
    }
    this.fx.update(s);
    this.world.update(s, this.t, this.actors, this.eggLight?.v > 0.01 ? this.eggLight : null);
    // camera: a slow drift with the pointer, so the depth can be felt; focus rides on whoever matters
    const k = 1 - Math.exp(-dt * 3),
      p = this.app.pointer;
    this.sway.x += ((p.active ? p.x : 0) - this.sway.x) * k;
    this.sway.y += ((p.active ? p.y : 0) - this.sway.y) * k;
    const narrow = this.camera.aspect < 1;
    if (narrow && this.selected && !this.from) this.panTo += (clamp(this.selected.x, -1.6, 1.6) - this.panTo) * k * 0.6;
    this.pan += (this.panTo - this.pan) * k * 1.6;
    this.zoom += (this.zoomTo - this.zoom) * k;
    const d = this.back * this.zoom,
      C = this.camera,
      close = 1 - this.zoom,
      who = this.selected;
    const lx = lerp(this.pan, who ? who.x : this.pan, clamp(close * 1.8, 0, 1)),
      ly = lerp(0.95, who ? who.y + who.height * 0.55 : 0.6, clamp(close * 1.8, 0, 1));
    C.position.set(lx + this.sway.x * 0.42, lerp(1.75, 1.0, clamp(close * 1.8, 0, 1)) + this.sway.y * 0.14, d);
    C.lookAt(lx + this.sway.x * 0.05, ly, 0);
    C.updateMatrixWorld();
    this.world.fit(C);
    const want = d - (who ? who.z : 0.35);
    this.focus += (want - this.focus) * k * 1.5;
    this.app.post.look.focus = this.focus;
    this.app.post.look.blur = this.blur ?? 1;
  }
  before(renderer) {
    this.world.renderShadow(renderer, [
      ...this.actors.filter((c) => c.group.visible).map((c) => c.rig.mesh),
      ...this.items.map((i) => i.mesh),
    ]);
  }
  tap() {}
  each(fn) {
    const list = this.selected ? [this.selected] : this.actors.filter((c) => !c.leaving && c.group.visible);
    list.forEach((c, i) => {
      c.task = null;
      c.nextAt = this.t + 9;
      fn(c, { scene: this.scene, items: this.items, bounds: () => EDGE.x }, i);
    });
  }
  neighbours() {
    const list = this.actors.filter((c) => !c.leaving && c.group.visible && c.stance !== 'nap'),
      a = this.selected || list[0],
      b = list.filter((c) => c !== a).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
    if (!b) return [];
    a.nextAt = b.nextAt = this.t + 12;
    return [[a, b, { scene: this.scene, items: this.items }]];
  }
}
