// How each verb looks. Every act is a little script (a generator, as in the visual test: `yield 0.4` waits 0.4 s).
// They use only what every creature can do, so any creature can play any part.
//
// An act gets (S, c, b, task): the stage, the creature, the beat, and a note it can sign: task.done = true means
// "the story may go on", while the creature keeps doing this (napping, guarding, hiding) until its next beat.
import { clamp } from '../../visual-test/src/geom.js';
import { hop, turnTo, walkTo, sit, yawn, feel, nap } from '../../visual-test/src/creature.js';
import { pickUp, toss, chase as kickAndCatch, reach } from '../../visual-test/src/moments.js';
import { EDGE, PLACES, canPull } from './verbs.js';

const over = (c, o) => Object.assign(c.over, o),
  face = (c, o) => Object.assign(c.faceOver, o),
  plain = (c) => {
    c.over = {};
    c.faceOver = {};
  };
const eyes = (o) => () => o.headPoint();
const HAPPY = { up: 0, low: 0, arc: 1 }, // eyes closed in a smile
  SMUG = { up: 0, low: 0, arc: -1 };

// ---- ways of walking -------------------------------------------------------------------------------------------
const STYLE = {
  sneaky: { speed: 0.62, over: { stretch: 0.78, leg: 0.55, lean: 0.2, earUp: -0.6, armOut: 0.5 }, face: { low: 0.72, up: 0.8 } },
  hurried: { speed: 1.9, over: { lean: 0.17, armOut: 0.7 }, face: { open: 0.3, browUp: 0.12, brow: 1 } },
  heavy: { speed: 0.55, over: { bend: 0.24, headA: 0.24, stretch: 0.9, earUp: -0.6, armOut: -0.2 }, face: { up: 0.6 } },
  proud: { speed: 0.85, over: { lean: -0.14, stretch: 1.12, headA: -0.14, tail: 0.4 }, face: { ...SMUG, wide: 1.3 } },
  bouncy: { speed: 1, over: {}, face: { ...HAPPY, open: 0.35 } },
};
function* walk(S, c, x, z, how) {
  const st = STYLE[how],
    hops = c.rec.moves.gait === 'hop';
  x = clamp(x, -EDGE.x, EDGE.x);
  z = clamp(z, EDGE.back, EDGE.front);
  if (how === 'bouncy' && !hops) {
    const dx = x - c.x,
      dz = z - c.z,
      n = Math.max(1, Math.round(Math.hypot(dx, dz) / (0.46 * c.rec.size)));
    if (Math.abs(dx) > 0.05) yield* turnTo(c, Math.sign(dx));
    face(c, st.face);
    for (let i = 0; i < n; i++) yield* hop(c, 1, 0.6, dx / n, dz / n);
    c.faceOver = {};
    return;
  }
  const g = walkTo(c, x, z, st?.speed ?? 1.15);
  if (how === 'hurried') c.fx?.emit('puff', c.worldPoint(-0.15, 0.04), { vx: -0.5 * c.facing, vy: 0.2, size: 0.07 });
  let t0 = c.t,
    side = 1;
  for (;;) {
    const o = g.next();
    if (o.done) break;
    if (st) {
      const { stretch, leg, ...rest } = st.over;
      over(c, hops ? rest : { stretch, leg, ...rest }); // hopping needs its own squash
      if (stretch === undefined) delete c.over.stretch;
      if (leg === undefined) delete c.over.leg;
      face(c, st.face);
      if (how === 'sneaky') {
        if (c.t - t0 > 0.55) (t0 = c.t), (side = -side); // glancing about
        over(c, { look: () => c.worldPoint(side * 1.6, 0.5) });
      }
    }
    yield o.value;
  }
  plain(c);
}
// A free spot beside somebody: on the side it comes from if possible, else the other side, else a step to the front.
function beside(S, c, o, gap) {
  const first = Math.sign(c.x - o.x) || 1,
    others = S.actors.filter((a) => a !== c && a !== o),
    spots = [0.03, 0.36, -0.3].flatMap((dz) => [first, -first].map((side) => ({ x: o.x + side * gap, z: o.z + dz, side }))),
    room = (p) => Math.abs(p.x) <= EDGE.x && p.z <= EDGE.front && p.z >= EDGE.back;
  return (
    spots.find((p) => room(p) && others.every((a) => Math.abs(a.x - p.x) > 0.55 || Math.abs(a.z - p.z) > 0.25)) ??
    spots.find(room) ??
    spots[0]
  );
}
function* goBeside(S, c, o, { gap = reach(c, o), how } = {}) {
  const p = beside(S, c, o, gap);
  if (Math.hypot(p.x - c.x, p.z - c.z) > 0.12) yield* walk(S, c, p.x, p.z, how);
  yield* turnTo(c, Math.sign(o.x - c.x) || -p.side);
  over(c, { look: eyes(o) });
}
// walk to anything that can be pointed at
function* approach(S, c, id, how, near = 0) {
  const o = S.creature(id) ?? S.thing(id)?.held;
  if (o && o !== c) return yield* goBeside(S, c, o, { gap: reach(c, o) + (near ? 0.02 : 0.22), how });
  if (o === c) return;
  if (id === 'egg') yield* walk(S, c, ...S.freeSpot(c, PLACES.nest), how);
  else if (S.thing(id)) {
    const t = S.thing(id),
      side = Math.sign(t.x - c.x) || c.facing,
      gap = c.rig.bw + t.r + (near ? 0.08 : 0.2);
    let x = t.x - side * gap;
    if (Math.abs(x) > EDGE.x) x = t.x + side * gap;
    yield* walk(S, c, x, t.z - 0.03, how);
  } else return yield* walk(S, c, ...S.freeSpot(c, PLACES[id]), how);
  yield* face_(S, c, id);
}
function* face_(S, c, id) {
  const p = S.point(id);
  if (Math.abs(p.x - c.x) > 0.12) yield* turnTo(c, Math.sign(p.x - c.x));
  over(c, { look: () => S.point(id) });
}

// ---- what happens to the other one -------------------------------------------------------------------------------
function* startle(b, a, power = 0.3) {
  plain(b);
  over(b, { look: eyes(a) });
  b.puffs('bang', 1, { size: 0.13, spread: 0.05, vx: 0 });
  face(b, { pupil: 0.65, open: 0.9, wide: 0.75, brow: 1, browUp: 0.3 });
  const away = Math.sign(b.x - a.x) || 1;
  yield* hop(b, 1, power, away * 0.16);
  over(b, { look: eyes(a) });
  yield 0.8;
}
function* attend(b, a, seconds = 6) {
  // stand still and face the one who is coming
  over(b, { look: eyes(a) });
  yield 0.25;
  if (b.stance === 'stand') {
    const d = Math.sign(a.x - b.x) || 1;
    if (Math.abs(a.x - b.x) > 0.2 && b.facing !== d) yield* turnTo(b, d);
  }
  over(b, { look: eyes(a) });
  yield seconds;
}
function* giggle(c, n = 6) {
  face(c, { squeeze: 1, open: 1, wide: 1.4 });
  for (let i = 0; i < n; i++) {
    over(c, { stretch: i % 2 ? 1.06 : 0.9, headA: i % 2 ? -0.12 : 0.04, hands: c.item ? undefined : 'belly' });
    if (c.over.hands === undefined) delete c.over.hands;
    yield 0.13;
  }
  plain(c);
}
function* talk(c, seconds) {
  // the mouth babbles and the body goes along with it
  const t0 = c.t;
  while (c.t - t0 < seconds) {
    const k = Math.sin((c.t - t0) * 21);
    face(c, { open: 0.3 + 0.35 * k });
    over(c, { stretch: 1 + 0.025 * k });
    yield 0.03;
  }
  delete c.over.stretch;
  c.faceOver = {};
}

// ---- running after each other ------------------------------------------------------------------------------------
function* run(c, aim, speed, stop) {
  // like walkTo, but the goal may move; ends when stop() says so
  let turned = 0;
  while (!stop()) {
    const p = aim(),
      dx = p.x - c.x,
      dz = p.z - c.z,
      d = Math.hypot(dx, dz);
    if (d < 0.06) {
      c.vx = c.vz = 0;
      yield 0.05;
      continue;
    }
    if (Math.abs(dx) > 0.12 && Math.sign(dx) !== c.wantFacing() && c.t - turned > 0.4) {
      turned = c.t;
      c.turn(Math.sign(dx));
    }
    if (c.rec.moves.gait === 'hop') {
      const s = Math.min(d, 0.5 * c.rec.size * speed);
      yield* hop(c, 1, 0.35, (dx / d) * s, (dz / d) * s);
      continue;
    }
    const v = Math.min(c.pace * speed, 0.15 + d * 3);
    c.vx += ((dx / d) * v - c.vx) * 0.08;
    c.vz += ((dz / d) * v - c.vz) * 0.08;
    over(c, { lean: 0.16, armOut: 0.8 });
    yield;
  }
  c.vx = c.vz = 0;
}

// ---- the verbs ---------------------------------------------------------------------------------------------------
export const ACTS = {
  *go(S, c, b) {
    yield* approach(S, c, b.to, b.how);
    yield 0.25;
  },
  *look(S, c, b) {
    if (b.how === 'secretly') {
      over(c, { look: () => S.point(b.to), headA: 0.08, stretch: 0.93, earUp: -0.3 });
      face(c, { up: 0.62, low: 0.8 });
      yield 0.8;
      over(c, { look: () => c.worldPoint(0.6, 1.4) }); // "who, me?"
      yield 0.45;
      over(c, { look: () => S.point(b.to) });
      yield 0.6;
      return;
    }
    yield* face_(S, c, b.to);
    if (b.how === 'hard') {
      over(c, { lean: 0.16, headX: 0.1, stretch: 0.96 });
      face(c, { up: 0.6, low: 0.75, brow: 1, tilt: 0.35 });
      yield 2;
    } else {
      over(c, { headX: 0.05, earUp: 0.25 });
      yield 1.2;
    }
  },
  *think(S, c, b) {
    S.bubble(c, 'think', b);
    over(c, { look: () => c.worldPoint(0.5, c.height + 0.7), headA: -0.14 });
    if (!c.item) over(c, { hands: 'mouth' });
    yield 1.9;
  },
  *say(S, c, b) {
    if (b.to) yield* face_(S, c, b.to);
    const o = S.creature(b.to);
    if (o) S.react(o, attend(o, c, 1.6), { mayStaySeated: true });
    S.bubble(c, 'say', b);
    yield* talk(c, 1.2);
    yield 0.6;
  },
  *nod(S, c, b) {
    if (b.to) yield* face_(S, c, b.to);
    S.bubble(c, 'say', { mark: 'yes' });
    for (let i = 0; i < 3; i++) {
      over(c, { headA: 0.24, headY: -0.05, stretch: 0.94 });
      yield 0.16;
      over(c, { headA: -0.08, headY: 0.02, stretch: 1.03 });
      yield 0.16;
    }
    yield 0.3;
  },
  *refuse(S, c, b) {
    if (b.to) yield* face_(S, c, b.to);
    S.bubble(c, 'say', { mark: 'no' });
    face(c, { up: 0, low: 0, arc: -1, mouth: -0.6, brow: 1, tilt: 0.3 });
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1;
      over(c, { look: () => c.worldPoint(0.6 + s * 1.3, c.height * 0.8), headA: 0.1 * s, lean: 0.05 * s });
      yield 0.19;
    }
    yield 0.2;
  },
  *wave(S, c, b) {
    if (b.to) yield* face_(S, c, b.to);
    over(c, { hands: 'wave' });
    face(c, { ...HAPPY, open: 0.4 });
    yield* hop(c, 1, 0.4);
    over(c, { hands: 'wave' });
    yield 1.1;
  },
  *take(S, c, b) {
    const t = S.thing(b.to),
      from = t.held;
    if (!from) {
      if (b.how) yield* approach(S, c, b.to, b.how, 1);
      yield* pickUp(c, t);
      over(c, { look: () => t.worldPos(), lift: 0.06 });
      yield 0.35;
      return;
    }
    yield* goBeside(S, c, from, { how: b.how });
    const works = canPull(c.rec.mind.bold, from.rec.mind.bold, from.stance === 'nap'),
      away = Math.sign(c.x - from.x) || 1;
    over(c, { hands: 'reach', lean: 0.2, look: () => t.worldPos() });
    yield 0.3;
    if (works) {
      S.react(from, startle(from, c), { wakes: true });
      t.hold(c);
      t.kick(5);
      delete c.over.hands;
      yield* hop(c, 1, 0.45, away * 0.3);
      face(c, SMUG);
      yield 0.5;
      return;
    }
    // a tug of war, and the owner wins
    S.react(from, tug(from, c, t));
    for (let i = 0; i < 4; i++) {
      over(c, { hands: 'reach', lean: i % 2 ? 0.22 : -0.16, stretch: i % 2 ? 1.04 : 0.92 });
      face(c, { squeeze: 1, open: 0.3 });
      yield 0.27;
    }
    plain(c);
    yield* hop(c, 1, 0.3, away * 0.3);
    face(c, { up: 0.7, mouth: -0.8, brow: 1, tilt: 0.4 });
    yield 0.6;
  },
  *give(S, c, b) {
    const o = S.creature(b.to),
      t = c.item;
    S.react(o, attend(o, c, 20));
    yield* goBeside(S, c, o);
    over(c, { offer: 1, lean: 0.12, lift: 0.04, look: eyes(o) });
    face(c, { low: 0.45, arc: 1, open: 0.3 });
    yield 0.5;
    S.react(
      o,
      (function* () {
        over(o, { look: () => t.worldPos() });
        face(o, { pupil: 0.8, open: 0.5, wide: 0.7, brow: 1, browUp: 0.28 });
        yield 0.3;
        over(o, { hands: 'reach', lean: 0.12 });
        yield 0.3;
        t.hold(o);
        t.kick(3);
        plain(o);
        over(o, { look: () => t.worldPos(), lift: 0.1 });
        yield 0.7;
        over(o, { look: eyes(c), lift: 0 });
        face(o, { ...HAPPY, blush: 1.7 });
        o.puffs('heart', 1, { size: 0.12 });
        yield 0.8;
      })(),
    );
    let g = 0;
    while (t.held === c && g++ < 240) yield;
    plain(c);
    over(c, { look: eyes(o) });
    face(c, HAPPY);
    yield 1.1;
  },
  *show(S, c, b) {
    const o = S.creature(b.to);
    S.react(o, attend(o, c, 20));
    yield* goBeside(S, c, o, { gap: reach(c, o) + 0.3 });
    over(c, { lift: 0.3, offer: 0.5, stretch: 1.08, look: eyes(o) });
    c.puffs('star', 2, { spread: 0.7 });
    S.react(
      o,
      (function* () {
        over(o, { look: () => c.item?.worldPos() ?? c.headPoint(), lean: 0.12, headX: 0.08 });
        face(o, { pupil: 1.15, open: 0.35, wide: 0.7, brow: 1, browUp: 0.2 });
        yield 1.6;
      })(),
    );
    yield 1.6;
  },
  *put(S, c, b) {
    const t = c.item;
    yield* approach(S, c, b.to, b.how, 1);
    over(c, { stretch: 0.76, lean: 0.24, leg: 0.6, lift: -0.16, look: () => t.worldPos() });
    yield 0.35;
    t.release(S.scene);
    t.z = c.z + 0.05;
    t.vx = t.vz = t.vy = 0;
    t.spin = 0;
    t.kick(-2);
    plain(c);
    over(c, { look: () => t.worldPos() });
    yield 0.6;
  },
  *toss(S, c) {
    yield* toss(c, S.scene, 2);
  },
  *kick(S, c) {
    if (Math.abs(c.x) > 1.2) yield* turnTo(c, -Math.sign(c.x)); // kick it into the open
    yield* kickAndCatch(c, S.scene, EDGE.x - 0.2);
  },
  *inspect(S, c, b) {
    const o = S.creature(b.to);
    if (o) S.react(o, attend(o, c, 5));
    yield* approach(S, c, b.to, null, 1);
    const look = () => S.point(b.to);
    for (let i = 0; i < 2; i++) {
      over(c, { look, lean: 0.2, headX: 0.14, headA: i ? -0.24 : 0.24, stretch: 0.95 });
      face(c, { pupil: 1.15, brow: 1, tilt: 0.12, browUp: 0.16 });
      yield 0.5;
      for (let k = 0; k < 2; k++) {
        over(c, { headX: 0.2 });
        yield 0.1;
        over(c, { headX: 0.12 });
        yield 0.1;
      }
    }
    c.puffs('ask', 1, { size: 0.12, spread: 0.1, vx: 0 });
    yield 0.4;
  },
  *guard(S, c, b, task) {
    const mine = S.thing(b.to)?.held === c;
    if (!mine) yield* approach(S, c, b.to, null, 1);
    const other = S.nearest(c);
    if (other) yield* turnTo(c, Math.sign(other.x - c.x) || c.facing);
    if (!mine) {
      const p = S.point(b.to); // step in front of it
      yield* walk(S, c, p.x, Math.min(EDGE.front, p.z + 0.22));
      if (other) yield* turnTo(c, Math.sign(other.x - c.x) || c.facing);
    }
    S.bubble(c, 'say', { about: b.to, mark: 'mine' });
    const glare = { up: 0.65, low: 0.8, brow: 1, tilt: 0.5, mouth: -0.4 };
    over(c, { stretch: 1.1, lean: -0.05 });
    if (!mine) over(c, { hands: 'hips' });
    face(c, glare);
    c.squashKick += 0.8;
    yield 1.5;
    task.done = true;
    for (;;) {
      const o = S.focus !== c && S.focus ? S.focus : other;
      if (o && Math.sign(o.x - c.x) !== c.facing && Math.abs(o.x - c.x) > 0.3) {
        yield* turnTo(c, Math.sign(o.x - c.x));
        over(c, { stretch: 1.1 });
      }
      yield 0.5;
    }
  },
  *chase(S, c, b) {
    const o = S.creature(b.to),
      t0 = c.t,
      far = o.x >= c.x ? 1 : -1;
    // out to one side, back along the other lane, and out again
    const lane = c.z > 0.35 ? -0.25 : 0.9,
      route = [
        { x: far * 1.9, z: o.z },
        { x: far * 1.9 - far * 0.2, z: lane },
        { x: -far * 1.7, z: lane },
        { x: -far * 1.7, z: 0.35 },
      ];
    let caught = false,
      leg = 0;
    const time = () => c.t - t0,
      over_ = () => caught || time() > 4.6;
    S.react(
      o,
      (function* () {
        face(o, { open: 0.6, wide: 1, brow: 1, browUp: 0.25, pupil: 0.8 });
        yield* run(
          o,
          () => {
            const p = route[leg];
            if (Math.hypot(p.x - o.x, p.z - o.z) < 0.15 && leg < route.length - 1) leg++;
            return route[leg];
          },
          1.75,
          over_,
        );
        plain(o);
        yield* turnTo(o, Math.sign(c.x - o.x) || 1);
        over(o, { look: eyes(c) });
        yield 1.4;
      })(),
    );
    yield 0.3;
    face(c, { open: 0.5, brow: 1, tilt: 0.3 });
    yield* run(c, () => ({ x: o.x, z: o.z + 0.02 }), 2, () => {
      caught ||= time() > 1.8 && Math.abs(o.x - c.x) < reach(c, o) + 0.05 && Math.abs(o.z - c.z) < 0.25;
      return over_();
    });
    plain(c);
    yield* turnTo(c, Math.sign(o.x - c.x) || 1);
    if (caught) {
      o.squashKick += 1.2;
      c.puffs('star', 2, { spread: 0.6 });
      yield* hop(c, 1, 0.4);
    } else {
      for (let i = 0; i < 3; i++) {
        over(c, { stretch: 0.86, bend: 0.15 }); // out of breath
        face(c, { open: 0.7, up: 0.5 });
        yield 0.2;
        over(c, { stretch: 1.02 });
        yield 0.2;
      }
      c.puffs('sweat', 2, { size: 0.06 });
    }
    yield 0.2;
  },
  *flee(S, c, b) {
    const o = S.creature(b.to),
      side = o.x > c.x ? -1 : 1,
      // cornered? then past the other one, along the free lane
      room = side > 0 ? EDGE.x - c.x : c.x + EDGE.x,
      x = room > 0.7 ? side * 1.95 : -side * 1.8,
      z = room > 0.7 ? c.z : o.z > 0.35 ? -0.25 : 0.9;
    c.puffs('sweat', 2, { spread: 0.7, size: 0.06 });
    yield* walk(S, c, ...S.freeSpot(c, { x, z }), 'hurried');
    yield* turnTo(c, Math.sign(o.x - c.x) || 1);
    over(c, { look: eyes(o), stretch: 0.92 });
    yield 0.4;
  },
  *hide(S, c, b, task) {
    const [x, z] = S.freeSpot(c, PLACES.bush);
    yield* walk(S, c, x, z, b.how ?? 'hurried');
    const other = S.nearest(c);
    if (other) yield* turnTo(c, Math.sign(other.x - c.x) || 1);
    const duck = () => over(c, { stretch: 0.62, leg: 0.3, wide: 1.06, earUp: -0.9 });
    duck();
    yield 0.8;
    task.done = true;
    for (;;) {
      yield 0.9;
      const o = S.focus && S.focus !== c ? S.focus : other;
      over(c, { stretch: 1.02, leg: 0.9, earUp: 0.2 }); // a peek
      if (o) over(c, { look: eyes(o) });
      yield 0.9;
      duck();
    }
  },
  *scare(S, c, b) {
    const o = S.creature(b.to);
    yield* goBeside(S, c, o, { how: 'sneaky' });
    over(c, { stretch: 0.7, leg: 0.5 });
    yield 0.35;
    plain(c);
    S.react(o, startle(o, c, 0.9), { mood: o.rec.mind.bold < 0.55 ? 'scared' : 'surprised', wakes: true });
    face(c, { open: 1.2, wide: 1.5, pupil: 0.7, brow: 1, browUp: 0.2 });
    over(c, { hands: 'up', stretch: 1.15 });
    yield* hop(c, 1, 0.8);
    over(c, { hands: 'up', stretch: 1.15 });
    yield 0.6;
  },
  *bump(S, c, b) {
    const o = S.creature(b.to),
      rough = b.how === 'rough';
    yield* goBeside(S, c, o, { gap: reach(c, o) + 0.12 });
    const d = Math.sign(o.x - c.x) || 1;
    over(c, { lean: -0.2, stretch: 0.86 });
    if (rough) face(c, { up: 0.7, brow: 1, tilt: 0.6, mouth: -0.8 });
    else face(c, { ...HAPPY, open: 0.3 });
    yield 0.28;
    over(c, { lean: 0.34, stretch: 1.05 });
    c.vx = d * 1.5;
    yield 0.12;
    c.vx = 0;
    c.squashKick += 0.8;
    c.puffs(rough ? 'steam' : 'star', 2, { spread: 0.5 });
    S.react(
      o,
      (function* () {
        o.squashKick += rough ? 2 : 1;
        face(o, { squeeze: 1, open: 0.5 });
        over(o, { lean: Math.sign(d) === o.facing ? 0.3 : -0.3 });
        yield* hop(o, 1, rough ? 0.5 : 0.3, d * (rough ? 0.5 : 0.22));
        plain(o);
        over(o, { look: eyes(c) });
        if (rough) face(o, { pupil: 0.7, open: 0.6, brow: 1, browUp: 0.3 });
        else face(o, { ...HAPPY, open: 0.3 });
        yield 1;
      })(),
      { wakes: true },
    );
    yield 0.2;
    delete c.over.lean;
    yield 0.9;
  },
  *hug(S, c, b) {
    const o = S.creature(b.to);
    S.react(o, attend(o, c, 20), { wakes: true });
    yield* goBeside(S, c, o, { gap: reach(c, o) * 0.72 });
    const warm = o.rec.mind.cheer > 0.45;
    S.react(
      o,
      (function* () {
        over(o, { lean: warm ? 0.14 : -0.04, stretch: 0.94 });
        if (!o.item) over(o, { hands: warm ? 'reach' : null });
        face(o, warm ? { ...HAPPY, blush: 1.7 } : { pupil: 0.8, open: 0.3, brow: 1, browUp: 0.25, blush: 1.7 });
        yield 1.9;
      })(),
      { wakes: true },
    );
    if (!c.item) over(c, { hands: 'reach' });
    over(c, { lean: 0.2, stretch: 0.95 });
    face(c, { ...HAPPY, blush: 1.6 });
    c.puffs('heart', 3, { size: 0.11 });
    for (let i = 0; i < 4; i++) {
      over(c, { headA: i % 2 ? 0.1 : -0.06 });
      yield 0.45;
    }
  },
  *comfort(S, c, b) {
    const o = S.creature(b.to);
    S.react(o, attend(o, c, 20), { mayStaySeated: true });
    yield* goBeside(S, c, o, { gap: reach(c, o) * 0.86 });
    face(c, { low: 0.6, arc: 1, blush: 1.4 });
    for (let i = 0; i < 4; i++) {
      over(c, { hands: 'reach', lean: 0.2 });
      o.squashKick += 0.25;
      yield 0.2;
      over(c, { lean: 0.08 });
      yield 0.18;
    }
    o.puffs('heart', 1, { size: 0.1 });
    if (['sad', 'scared', 'cross', 'shy'].includes(o.mood)) o.mood = 'calm'; // it helps
    yield 0.4;
  },
  *bow(S, c, b) {
    const o = S.creature(b.to);
    S.react(o, attend(o, c, 20));
    yield* goBeside(S, c, o, { gap: reach(c, o) + 0.18, how: 'heavy' });
    face(c, { up: 0.3, low: 0.9, brow: 1, tilt: -0.5, mouth: -0.5, blush: 1.8 });
    over(c, { bend: 0.5, headA: 0.4, stretch: 0.86, earUp: -0.8, look: () => c.worldPoint(0.5, 0) });
    yield 1.1;
    over(c, { bend: 0.1, headA: 0.1, look: eyes(o) }); // is it all right?
    yield 0.7;
  },
  *dance(S, c, b) {
    const o = S.creature(b.to);
    if (o) {
      S.react(o, attend(o, c, 20));
      yield* goBeside(S, c, o, { gap: reach(c, o) + 0.15 });
      S.react(o, steps(o, 1));
    }
    yield* steps(c, 0);
  },
  *laugh(S, c) {
    yield* giggle(c, 11);
    yield 0.2;
  },
  *stomp(S, c) {
    yield* feel(c, 'cross');
  },
  *sulk(S, c, b, task) {
    const o = S.creature(b.to) ?? S.nearest(c);
    if (o) yield* turnTo(c, -(Math.sign(o.x - c.x) || 1));
    yield* sit(c);
    c.puffs('steam', 1, { spread: 0.2 });
    const pout = () => {
      over(c, { bend: 0.22, headA: 0.2, earUp: -0.7, look: () => c.worldPoint(1, 0.1) });
      face(c, { up: 0.6, mouth: -1.1, brow: 1, tilt: 0.25, blush: 1.4 });
    };
    pout();
    yield 1.1;
    task.done = true;
    for (;;) {
      yield 1.6;
      over(c, { stretch: 1.08 });
      yield 0.4;
      over(c, { stretch: 0.92 }); // a sigh
      c.fx?.emit('puff', c.worldPoint(0.35, c.height * 0.6), { vx: 0.3 * c.facing, size: 0.04, life: 0.7 });
      yield 0.4;
      plain(c);
      pout();
    }
  },
  *sit(S, c) {
    yield* sit(c);
    yield 0.6;
  },
  *nap(S, c, b, task) {
    yield* yawn(c);
    c.stance = 'nap';
    yield 1.1;
    task.done = true;
    yield* nap(c);
  },
  *wait() {
    yield 1.1;
  },
};
function* tug(o, c, t) {
  for (let i = 0; i < 4; i++) {
    over(o, { lean: i % 2 ? -0.18 : 0.16, stretch: i % 2 ? 0.94 : 1.04, look: eyes(c) });
    face(o, { up: 0.7, brow: 1, tilt: 0.6, mouth: -0.7 });
    if (i % 2) t.kick(3);
    yield 0.27;
  }
  yield* turnTo(o, -(Math.sign(c.x - o.x) || 1)); // and turns away with it
  over(o, { look: eyes(c), lean: 0.08 });
  yield 0.8;
}
function* steps(c, beat) {
  for (let i = 0; i < 8; i++) {
    const s = (i + beat) % 2 ? 1 : -1;
    over(c, { lean: 0.14 * s, headA: -0.2 * s, stretch: 0.92, armOut: 1.2 });
    face(c, { ...HAPPY, open: i % 3 ? 0.45 : 0.1 });
    if (i % 3 === beat) c.puffs('note', 1, { size: 0.1 });
    yield 0.17;
    over(c, { stretch: 1.07 });
    yield 0.17;
    if (i === 3) c.turn(-c.facing);
    if (i === 5) c.turn(-c.wantFacing());
  }
  plain(c);
  yield* hop(c, 1, 0.6);
}
// a feeling announces itself with a small sign, so that a change of heart is seen and not only a new face
export function sign(c, feeling) {
  const o = { spread: 0.5 };
  if (feeling === 'joy' || feeling === 'proud') c.puffs('star', 2, o);
  if (feeling === 'love') c.puffs('heart', 2, o);
  if (feeling === 'curious') c.puffs('ask', 1, { size: 0.12, spread: 0.1, vx: 0 });
  if (feeling === 'surprised') c.puffs('bang', 1, { size: 0.13, spread: 0.05, vx: 0 });
  if (feeling === 'scared') c.puffs('sweat', 2, { spread: 0.7, size: 0.06 });
  if (feeling === 'cross') c.puffs('steam', 2, o);
  if (feeling === 'sad') {
    const e = c.facePoint(c.rig.faceBase.spread, c.rig.faceBase.ey - c.rig.faceBase.size * 1.2),
      p = c.worldPoint(e.x, e.y);
    c.fx?.emit('tear', p, { vx: 0.05 * c.facing, vy: 0.05, size: 0.05, g: 3.2, floor: c.y, life: 1.6 });
  }
}
