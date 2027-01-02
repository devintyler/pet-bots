// The opening of a room in the old tree, on the page (docs/notes/room-ceremony.md; the steps and their times are in
// shared/ceremony.ts). The world has brought everybody to where they watch from, and keeps them there; the building itself is drawn
// by tree/hollow/raising.ts. This ties it together by the world's clock: it says how far it is (`TreeHome.ceremony`), moves the
// view, lets dust and sawdust fly and sounds be heard, and has the creatures take it in, with acts of the page's own on the game's
// stage: only what they can do anyway.
//
// It can be joined in the middle and left at any time: what is drawn follows from the time alone, and what was missed is not made
// up for. The world's news begin it, and may call it off (`begin`). What the creature says about its colour is an act of the world's.
import * as THREE from 'three';
import type { Act } from '../../shared/messages.ts';
import { SAYS, STEPS, TRIES, endOf } from '../../shared/ceremony.ts';
import type { CeremonyNow } from '../../shared/ceremony.ts';
import { TREE, roomAt } from '../../shared/tree.ts';
import type { Feel } from '../../shared/verbs.ts';
import type { LivingStage } from '../../draw/stage.ts';
import type { How, SignName, Signs } from '../../draw/motion/signs.ts';
import type { Sounds } from '../sounds.ts';
import type { TreeVisit } from '../tree/visit.ts';
import type { Beat } from '../tree/hollow/raising.ts';
import { Noises } from './noises.ts';

const ACTS = 1_500_000_000; // the numbers of this page's own acts, far from the world's and the marshmallow's (toasting/play.ts)
/** What everybody looks at (`marks` of the stage). */
const MARK = 'ceremony';
/** So late something may still be heard and seen to happen; what is older was missed (the page was away). */
const LATE = 0.5;
/** So far from the room's middle the view holds those who watch. */
const NEAR_ROOM = 5;
const smooth = (t: number) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
const between = (a: number, b: number) => a + Math.random() * (b - a);
const WOOD: [number, number, number] = [0.86, 0.66, 0.42], DUST: [number, number, number] = [0.93, 0.84, 0.7], GOLD: [number, number, number] = [1, 0.84, 0.42];

type Deps = {
  stage: LivingStage;
  visit: TreeVisit;
  sounds: Sounds;
  camera: THREE.Camera;
  /** The world's clock, in ms. */
  now: () => number;
  /** In your hand just now, still on its way, or saying something: it has other things on its mind. */
  busy: (who: string) => boolean;
};
/** One thing a creature does, when (as STEPS), and for how long. */
type Cue = { at: number; who: string; do: Act['do']; takes: number; feel?: Feel; to?: string; says?: string; how?: Act['how'] };

export class RoomOpening {
  readonly noises = new Noises();
  #d: Deps;
  #now: CeremonyNow | null = null;
  #cues: Cue[] = [];
  #cue = 0;
  #beats: Beat[] = [];
  #beat = 0;
  #acts = ACTS;
  #confetti = 0;
  #sawn = 0;
  #played = false;

  constructor(d: Deps) {
    this.#d = d;
  }
  /** Where it is, in seconds as STEPS counts them (below 0 while they gather); null if none is going on. */
  get time(): number | null {
    return this.#now && (this.#d.now() - this.#now.builds) / 1000;
  }
  /** Is it so quiet just now that the music rests? */
  get quiet(): boolean {
    const t = this.time;
    return t !== null && t > STEPS.hush - 1 && t < STEPS.colours + 1; // until its own music has begun, which then keeps the tune down by itself
  }

  /** One begins, or goes on already (a page that comes in the middle). Null: none does, or it was called off. */
  begin(c: CeremonyNow | null): void {
    if (!c) return this.#ends();
    this.#now = c;
    this.#beats = [];
    [this.#cue, this.#beat, this.#confetti, this.#sawn, this.#played] = [0, 0, 0, 0, false];
    this.#cues = choreography(c);
  }

  #ends(): void {
    this.#now = this.#d.visit.home.ceremony = null;
    this.#d.stage.marks.delete(MARK);
  }
  /** Every frame, after the stage has moved and before the tree is drawn. */
  update(seconds: number): void {
    const c = this.#now, t = this.time;
    if (!c || t === null) return;
    const d = this.#d, { home } = d.visit, k = home.rooms.findIndex((r) => r.who === c.who);
    if (k < 0 || d.now() > endOf(c)) return this.#ends();
    home.ceremony = { who: c.who, time: t, tries: c.tries, gather: { ...this.#points(c, k), part: smooth((t + 3.2) / 4) * (1 - smooth((t - STEPS.leaves) / (STEPS.ends - STEPS.leaves - 0.2))), near: nearness(t) } };
    const raising = home.inside.raising(k);
    if (!raising) return; // the first picture makes it
    if (!this.#beats.length) this.#beats = raising.beats.filter((b, i, all) => b.what !== 'try' || all.slice(0, i).filter((o) => o.what === 'try').length < c.tries.length);
    raising.tries = c.tries.length;
    const look = t < STEPS.enters ? home.inside.inRoom(k, raising.looksAt(t)) : d.stage.where(c.who)?.middle;
    if (look) d.stage.marks.set(MARK, { x: look.x, y: look.y, z: look.z });
    this.noises.wake(d.sounds.forTree);
    for (; this.#beat < this.#beats.length && this.#beats[this.#beat].at <= t; this.#beat++) {
      const b = this.#beats[this.#beat];
      if (t - b.at < LATE) this.#happens(b, k);
    }
    if (!this.#played && t >= STEPS.colours) {
      this.#played = true;
      if (t < STEPS.colours + LATE && d.visit.inside) d.sounds.jingle();
    }
    for (; this.#cue < this.#cues.length && this.#cues[this.#cue].at <= t; this.#cue++) {
      const q = this.#cues[this.#cue], left = q.takes - (t - q.at);
      if (left > 0.3) this.#does(q, left, c);
    }
    if (t > STEPS.party - 0.3 && t < STEPS.party + 5) this.#rains(k, seconds);
  }

  /** What the view has to hold: the room with its walls, and those who watch from near it. In a full tree the last ones stand far off, and would make everything small. */
  #points(c: CeremonyNow, k: number): { points: THREE.Vector3[]; middle: THREE.Vector3 } {
    const m = roomAt(k, this.#d.visit.home.rooms.length), R = TREE.room, points: THREE.Vector3[] = [];
    for (const [x, z] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) points.push(new THREE.Vector3(m.x + x * R * 1.15, 0, m.z + z * R * 1.15));
    points.push(new THREE.Vector3(m.x - R * 0.8, R * 2.25, m.z - R * 0.6), new THREE.Vector3(m.x + R * 0.8, R * 2.25, m.z - R * 0.6));
    for (const s of c.cast) if (Math.hypot(s.x - m.x, s.z - m.z) < NEAR_ROOM) points.push(new THREE.Vector3(s.x - 0.45, 0, s.z + 0.15), new THREE.Vector3(s.x + 0.45, 1.25, s.z));
    return { points, middle: new THREE.Vector3(m.x, R * 0.9, m.z) };
  }

  // ---- what is heard and flies about ----
  #signs(): Pick<Signs, 'add'> | null {
    return this.#d.visit.inside ? this.#d.stage.loose : null;
  }
  #happens(b: Beat, k: number): void {
    const d = this.#d, at = d.visit.home.inside.inRoom(k, b.where);
    if (!at || !d.visit.inside) return;
    const side = Math.max(-1, Math.min(1, at.clone().project(d.camera).x)), n = this.noises, signs = this.#signs();
    const fly = (name: SignName, count: number, how: () => How & { dx?: number; dy?: number }) => {
      for (let i = 0; i < count; i++) {
        const { dx = 0, dy = 0, ...rest } = how();
        signs?.add(name, { x: at.x + dx, y: at.y + dy, z: at.z + 0.12 }, rest);
      }
    };
    switch (b.what) {
      case 'light': return n.light(side);
      case 'wake':
        n.wakes(side, b.strong);
        return fly('star', 3, () => ({ vx: between(-0.5, 0.5), vy: between(0.3, 0.8), size: 0.06, life: 0.8, color: GOLD }));
      case 'lift': return n.lift(side, b.strong);
      case 'land':
        n.set(side, b.strong);
        return fly('puff', 3, () => ({ dx: between(-0.2, 0.2), dy: 0.05, vx: between(-0.6, 0.6), vy: between(0.1, 0.35), size: between(0.06, 0.1), life: 0.6, color: DUST }));
      case 'nail':
        n.knock(side, 0.45 + 0.5 * b.strong, between(390, 520));
        fly('puff', 2, () => ({ vx: between(-0.5, 0.5), vy: between(0, 0.4), size: 0.05, life: 0.45, color: DUST }));
        return fly('crumb', 3, () => ({ vx: between(-0.9, 0.9), vy: between(0.5, 1.2), fall: 5, size: between(0.02, 0.035), life: 0.6, color: WOOD }));
      case 'creak': return n.creak(side);
      case 'fall': return;
      case 'clatter':
        n.clatter(side);
        return fly('puff', 7, () => ({ dx: between(-0.5, 0.5), vx: between(-0.9, 0.9), vy: between(0.15, 0.5), size: between(0.08, 0.14), life: 0.8, color: DUST }));
      case 'saw':
        n.saw(side, b.strong, this.#sawn++ % 2 === 1);
        fly('crumb', 4, () => ({ dx: between(-0.12, 0.12), vx: between(-0.45, 0.45), vy: between(0, 0.5), fall: 3.4, size: between(0.016, 0.032), life: 0.9, color: [0.97, 0.84, 0.6] }));
        return fly('puff', 1, () => ({ vx: between(-0.2, 0.2), vy: -0.1, size: 0.05, life: 0.6, color: [0.97, 0.88, 0.7] }));
      case 'lie': return n.set(side, b.strong);
      case 'rattle': return n.rattle(side, b.strong);
      case 'crouch': return n.crouch();
      case 'pop':
        n.pop();
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          signs?.add('puff', { x: at.x + Math.cos(a) * 1.5, y: 0.34, z: at.z + 0.15 + Math.sin(a) * 1.4 }, { vx: Math.cos(a) * between(1.4, 2.4), vy: between(0.2, 0.7) + Math.max(0, -Math.sin(a)) * 0.6, size: between(0.13, 0.22), life: between(0.8, 1.2), color: DUST });
        }
        fly('star', 12, () => ({ dx: between(-1, 1), dy: between(0, 0.9), vx: between(-1.8, 1.8), vy: between(0.8, 2.4), fall: 1.2, size: between(0.06, 0.12), life: between(1, 1.7), color: GOLD }));
        return fly('crumb', 16, () => ({ dx: between(-1.2, 1.2), dy: between(-0.3, 0.9), vx: between(-2, 2), vy: between(1, 2.8), fall: 4.5, size: between(0.03, 0.055), life: 1.1, color: WOOD }));
      case 'thing':
        n.thing(b.strong, this.#beats.filter((o) => o.what === 'thing').indexOf(b));
        return fly('puff', 4, () => ({ dx: between(-0.3, 0.3), vx: between(-0.7, 0.7), vy: between(0, 0.3), size: between(0.06, 0.1), life: 0.6, color: DUST }));
      case 'try':
        n.light(side);
        return fly('star', 4, () => ({ dx: between(-0.5, 0.5), vx: between(-0.4, 0.4), vy: between(0.3, 0.8), size: 0.05, life: 0.8, color: GOLD }));
      case 'bloom':
        n.bloom();
        return;
    }
  }
  /** Petals in the room's own colours sail down over everybody. */
  #rains(k: number, seconds: number): void {
    this.#confetti += seconds * 13;
    const room = this.#d.visit.home.rooms[k], signs = this.#signs(), m = roomAt(k, this.#d.visit.home.rooms.length);
    for (; this.#confetti > 1; this.#confetti--) {
      const hex = [room.wall, room.rug, room.cushion, '#ffe9b8'][Math.floor(Math.random() * 4)], c = new THREE.Color(hex);
      signs?.add('leaf', { x: m.x + between(-3.2, 3.2), y: between(3, 3.9), z: m.z + between(-0.6, 2.6) }, { vx: between(-0.3, 0.3), vy: -0.25, fall: 0.5, size: between(0.045, 0.08), life: between(3.4, 5), color: [c.r ** 0.8, c.g ** 0.8, c.b ** 0.8] });
    }
  }

  // ---- what the creatures do ----
  #does(q: Cue, left: number, c: CeremonyNow): void {
    const d = this.#d, seat = c.cast.find((s) => s.who === q.who), here = d.stage.where(q.who)?.middle;
    if (!seat || !here || d.busy(q.who)) return;
    const now = d.now(), middle = roomAt(c.room, d.visit.home.rooms.length).x;
    d.stage.act({
      act: ++this.#acts, who: q.who, do: q.do, path: [], works: true, starts: now, arrives: now, ends: now + left * 1000,
      ...(q.feel && { feel: q.feel }), ...(q.to && { to: q.to }), ...(q.how && { how: q.how }), ...(q.who !== c.who || Math.abs(here.x - middle) > 0.6 ? { faces: here.x < middle ? 'right' : 'left' } : {}),
    } as Act);
    const actor = q.says && d.visit.inside ? d.stage.parts().actors.find((a) => a.id === q.who) : undefined;
    if (actor) d.sounds.say(q.says!, actor.mover.record.voice, q.feel ?? 'happy', { side: here.clone().project(d.camera).x, near: 0.65 }, q.who);
  }
}

/** How near the view is, as a part of what shows everybody: it creeps closer as it gets quiet, and springs back at the pop. */
function nearness(t: number): number {
  const closer = 0.05 + 0.05 * smooth(t / STEPS.slips) + 0.09 * smooth((t - STEPS.hush) / (STEPS.pop - STEPS.hush));
  if (t < STEPS.pop) return 1 - closer;
  const u = t - STEPS.pop;
  return 0.95 - 0.14 * Math.exp(-7 * u) + 0.05 * Math.sin(Math.min(Math.PI, u * 3.2)) * Math.exp(-u) - 0.05 * smooth((t - STEPS.enters) / 3) + 0.05 * smooth((t - STEPS.party) / 2);
}

/**
 * Who does what when. Everybody looks at the same things, each a little in its own time, and now and then one of them does
 * something of its own, so that there is always one to watch and never a chorus line; only the fright and the pop take them all.
 */
export function choreography(c: CeremonyNow): Cue[] {
  const cues: Cue[] = [], all = c.cast.map((s) => s.who), others = all.filter((w) => w !== c.who), own = c.who;
  const add = (who: string | undefined, at: number, what: Act['do'], takes: number, more: Partial<Cue> = {}) => who && cues.push({ who, at, do: what, takes, ...more });
  /** The `i`-th of the watchers, round and round; with nobody else there, nothing. */
  const one = (i: number) => (others.length ? others[i % others.length] : undefined);
  const looks = (who: string, at: number, until: number, more: Partial<Cue> = {}) => add(who, at, 'look', until - at, { to: MARK, ...more });
  const lag = (i: number) => 0.09 * i + 0.05 * ((i * 7) % 3);

  for (const [i, who] of all.entries()) {
    looks(who, 0.1 + lag(i), STEPS.wakes + 0.2, { feel: 'curious' }); // what is that?
    looks(who, STEPS.wakes + 0.25 + lag(i), STEPS.slips + 1.2, { feel: 'happy' });
  }
  // while it is built: one hops at the first blow, one nods along, one laughs at a board, one waves it on
  add(own, STEPS.wakes + 0.9, 'hop', 1.5, { feel: 'joy' });
  add(one(0), STEPS.boards + 0.9, 'startled', 0.9, { to: MARK, feel: 'surprised' });
  add(one(1), STEPS.boards + 2.4, 'hop', 1.7, { feel: 'joy' });
  add(one(0), STEPS.boards + 3.3, 'nod', 1.6, { to: MARK, feel: 'happy' });
  add(one(2), STEPS.boards + 4.1, 'laugh', 1.5);
  add(own, STEPS.boards + 4.9, 'wave', 1.8, { to: MARK });
  add(one(3), STEPS.boards + 5.3, 'nod', 1.6, { to: MARK });
  add(one(4), STEPS.boards + 6.1, 'hop', 1.7);
  // it slips: a fright for all, and then they laugh about it
  for (const [i, who] of all.entries()) {
    looks(who, STEPS.slips + lag(i) * 0.5, STEPS.slips + 1.35, { how: 'hard' });
    add(who, STEPS.slips + 1.36 + lag(i) * 0.5, 'startled', 1.1, { to: MARK, feel: 'surprised', ...(i === 1 && { says: 'eep!' }) });
    if (i % 3 !== 2) add(who, STEPS.slips + 2.55 + lag(i), 'laugh', 1.4, { feel: 'happy', ...(i < 2 && { says: 'hihi' }) });
    looks(who, STEPS.trims + 0.5 + lag(i), STEPS.hush + 0.2);
    // everything holds its breath: they lean in
    looks(who, STEPS.hush + 0.3 + lag(i) * 0.7, STEPS.pop, { how: 'hard', feel: 'curious' });
    // and there it is
    add(who, STEPS.pop + 0.04 + lag(i) * 0.25, 'startled', 1.15, { to: MARK, feel: 'surprised', ...(i < 4 && { says: i % 2 ? 'ooooh' : 'waaah' }) });
    if (who !== own) {
      if (i % 2) add(who, STEPS.pop + 1.25 + lag(i), 'hop', 2.2, { feel: 'joy' });
      looks(who, STEPS.pop + 1.3 + lag(i) + (i % 2 ? 2.25 : 0), STEPS.colours + 0.4, { feel: i % 2 ? undefined : 'happy' });
      looks(who, STEPS.colours + 0.45 + lag(i), STEPS.party + lag(i), { feel: i % 2 ? 'happy' : 'joy' });
    }
  }
  add(own, STEPS.pop + 1.2, 'hop', 1.3, { feel: 'love' });
  // on its cushion it looks at each colour: hm; no; that one! Then it says why (the world's own act), and the colours spread from its feet
  const tried = (i: number) => STEPS.chooses + TRIES.first + i * TRIES.each, last = c.tries.length - 1;
  add(own, STEPS.chooses, 'look', TRIES.first, { feel: 'happy' });
  for (let i = 0; i < last; i++) add(own, tried(i) + 0.1, i % 2 ? 'inspect' : 'look', TRIES.each - 0.15, { feel: 'curious', how: 'hard' });
  add(own, tried(last) + 0.1, 'hop', STEPS.chooses + SAYS - tried(last) - 0.15, { feel: 'joy' });
  add(one(0), STEPS.colours - 1.6, 'nod', 1.5, { to: own, feel: 'happy' });
  add(own, STEPS.colours + 0.05, 'hop', 1.7, { feel: 'love', says: 'wiiii' });
  // the party
  const P = STEPS.party, over = STEPS.ends - 0.4;
  add(own, P, 'dance', 4.2, { feel: 'joy' });
  add(own, P + 4.3, 'laugh', 1.5, { says: 'hihihi' });
  add(own, P + 5.9, 'wave', 2, { feel: 'love' });
  for (const [i, who] of others.entries()) {
    const at = P + 0.15 + lag(i);
    if (i % 3 === 0) (add(who, at, 'dance', 4.6, { feel: 'joy' }), add(who, at + 4.7, 'hop', 1.8));
    else if (i % 3 === 1) (add(who, at, 'hop', 2.6, { feel: 'joy', says: 'yay' }), add(who, at + 2.7, 'dance', 3.6));
    else (add(who, at, 'laugh', 1.6, { says: 'haha' }), add(who, at + 1.7, 'dance-along', 4.6, { feel: 'joy' }));
    add(who, at + 6.5, i % 2 ? 'look' : 'wave', Math.max(1, over - at - 6.5), { to: own, feel: 'happy' });
  }
  return cues.sort((a, b) => a.at - b.at);
}
