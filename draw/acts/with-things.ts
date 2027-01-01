// Taking, giving, holding, throwing. Who has a thing is news from the server and comes when it comes. So these scripts
// hold out their hands and wait for the moment.
import { colourOf } from '../ink/colour.ts';
import { BRISK } from '../../shared/verbs.ts';
import { Course } from '../motion/course.ts';
import { hop, HAPPY, SMUG, turnTo } from '../motion/moves.ts';
import { LONG, linger } from './alone.ts';
import type { Performance, Play } from './play.ts';

export const take: Performance = function* ({ m, layer, act, cast, left }) {
  const thing = cast.thing(act.to);
  if (!thing) return;
  const from = thing.holder;
  layer.wants({ look: thing.point });
  if (!act.works) return yield* tugAt();
  // down to the ground for it, or over to the other one
  layer.wants(from ? { hands: 'reach', lean: 0.2 } : { stretch: 0.8, lean: 0.24, leg: 0.6, hands: 'reach' });
  if (from) layer.looks({ squeeze: 1, open: 0.3 });
  while (thing.holder !== m && left() > 0.1) yield;
  layer.plain();
  m.jolt(0.5);
  layer.wants({ look: thing.point, lift: 0.08 });
  if (from && from !== m) {
    yield* hop(m, layer, 1, 0.4);
    layer.looks(SMUG);
  } else layer.looks({ pupil: 1.15, shine: 1.3, open: 0.15 });
  yield left();

  // a tug of war that it is going to lose
  function* tugAt() {
    for (let i = 0; left() > 0.9 || i < 2; i++) {
      layer.wants({ hands: 'reach', lean: i % 2 ? 0.22 : -0.16, stretch: i % 2 ? 1.04 : 0.92 });
      layer.looks({ squeeze: 1, open: 0.3 });
      yield 0.27;
    }
    layer.plain();
    yield* hop(m, layer, 1, 0.25);
    layer.looks({ up: 0.7, mouth: -0.8, brow: 1, tilt: 0.4 });
    yield left();
  }
};
export const give: Performance = function* ({ m, layer, cast, to, left }) {
  const thing = cast.heldBy(m);
  if (m.record.mind.bold < 0.4) {
    // shy ones hesitate first
    layer.looks({ blush: 2, low: 0.7 });
    layer.wants({ look: thing?.point, bend: 0.1, headA: 0.1 });
    yield 0.45;
    layer.drop('bend', 'headA');
  }
  layer.wants({ offer: 1, lean: 0.12, lift: 0.04, look: to });
  layer.looks({ low: 0.45, arc: 1, open: 0.3 });
  while (thing?.holder === m && left() > 0.1) yield;
  layer.plain();
  layer.wants({ look: to });
  yield 0.3;
  layer.looks(m.record.mind.bold > 0.6 ? { ...SMUG, wide: 1.3, mouth: 1.3 } : { ...HAPPY, blush: 1.9 });
  yield left();
};
export const receive: Performance = function* ({ m, layer, act, cast, to, left }) {
  const giver = cast.mover(act.to),
    thing = giver && cast.heldBy(giver);
  if (thing) {
    layer.wants({ look: thing.point });
    layer.looks({ pupil: 0.8, open: 0.5, wide: 0.7, brow: 1, browUp: 0.28 });
    yield 0.35;
    layer.wants({ hands: 'reach', lean: 0.12 });
    while (thing.holder !== m && left() > 0.1) yield;
    layer.plain();
    layer.wants({ look: thing.point, lift: 0.1 });
    layer.looks({ pupil: 1.18, shine: 1.3, open: 0.12 });
    yield 0.55;
  }
  layer.drop('lift');
  layer.wants({ look: to });
  layer.looks({ ...HAPPY, blush: 1.7 });
  m.sign('heart', 1, { size: 0.12 });
  yield left();
};
export const show: Performance = function* (p) {
  const { m, layer, to, left } = p;
  layer.wants({ lift: m.plan === 'quad' ? 0.1 : 0.3, offer: 0.5, stretch: 1.08, look: to });
  layer.looks({ ...HAPPY, open: 0.3 });
  m.sign('star', 2, { spread: 0.7 });
  if (left() > LONG) {
    yield 3;
    yield* linger(p);
  }
  yield left();
};
export const put: Performance = function* ({ m, layer, cast, left }) {
  const thing = cast.heldBy(m);
  if (!thing) return;
  layer.wants({ stretch: 0.76, lean: 0.24, leg: 0.6, lift: -0.16, offer: 0.6, look: thing.point });
  while (thing.holder === m && left() > 0.1) yield;
  if (thing.away) return yield* putAway();
  yield 0.12;
  layer.plain();
  layer.wants({ look: thing.point });
  yield left();

  // Put away (I42): the bend was the wind-up. Up it springs and throws it high, and watches it fly to where it belongs.
  function* putAway() {
    layer.plain();
    m.jolt(-0.6);
    layer.wants({ stretch: 1.14, leg: 1.1, hands: 'reach', lift: 0.08, look: thing!.point });
    layer.looks({ pupil: 1.15, open: 0.2, wide: 1.2, up: 0.6 });
    yield 0.22;
    layer.drop('stretch', 'leg', 'lift');
    while (thing!.away && !thing!.gone && left() > 0.3) yield;
    layer.drop('hands');
    m.jolt(0.5);
    layer.looks({ ...HAPPY, open: 0.35 });
    m.sign('heart', 1, { size: 0.1 });
    yield left();
  }
};
export const toss: Performance = function* (p) {
  const { m, layer, cast, left } = p;
  const thing = cast.heldBy(m);
  if (!thing) return;
  layer.wants({ look: thing.point });
  // a few throws: after that it has it in its hands and looks at it, however long the act still is
  for (let i = 0; i < 1 || (i < 5 && left() > 1.5); i++) {
    layer.wants({ stretch: 0.8, leg: 0.6, lift: -0.06 });
    yield 0.2;
    layer.drop('lift');
    layer.wants({ stretch: 1.12, leg: 1.1, hands: 'reach' });
    m.jolt(-0.4);
    thing.toss(2.4 + 0.3 * (i % 3));
    yield 0.16;
    layer.drop('stretch', 'leg');
    while (thing.tossed) yield;
    layer.drop('hands');
    if (thing.holder !== m) {
      // it came down beside it
      layer.looks({ pupil: 0.7, open: 0.6, wide: 0.75, brow: 1, browUp: 0.3 });
      return yield left();
    }
    m.jolt(0.8); // caught with the whole body
    layer.looks({ ...HAPPY, open: 0.35 });
    yield 0.26;
    layer.face = {};
  }
  m.sign('star', 3, { spread: 0.7 });
  layer.looks({ low: 0.3, arc: 1, open: 0.5, wide: 1.3 });
  if (left() > LONG) {
    yield 1;
    yield* linger(p);
  }
  yield left();
};

/** Bent over something on the ground, busy with both hands; now and then it leans back and has a look. */
export const make: Performance = function* ({ m, layer, cast, left }) {
  const work = () => m.onGround(0.42 * m.bones.size, 0.08);
  layer.looks({ up: 0.4, low: 0.4, brow: 1, tilt: 0.2, pupil: 1.1 });
  for (let i = 0; left() > 1.1 && !cast.heldBy(m); i++) {
    if (i % 7 === 6) {
      layer.wants({ look: work, stretch: 1.04, lean: -0.1, headA: i % 2 ? 0.16 : -0.16, hands: 'mouth' }); // hm. is that right?
      yield 0.6;
      continue;
    }
    layer.wants({ look: work, stretch: i % 2 ? 0.78 : 0.84, lean: 0.24, leg: 0.6, hands: 'reach', headA: i % 2 ? 0.1 : -0.04 });
    if (i % 3 === 0) m.around.signs.add('puff', work(), { vx: (m.random() - 0.5) * 0.5, vy: 0.25, size: 0.04 });
    yield 0.24;
  }
  while (!cast.heldBy(m) && left() > 0.2) yield;
  layer.plain();
  const thing = cast.heldBy(m);
  m.sign('star', 3, { spread: 0.8 });
  layer.looks({ ...HAPPY, open: 0.4 });
  layer.wants({ lift: 0.2, look: thing?.point });
  yield left();
};

/** Bite after bite, with crumbs, until it is gone; and then it has to be chewed. */
export const eat: Performance = function* ({ m, layer, cast, left }) {
  const thing = cast.heldBy(m);
  const chew = function* (times: number) {
    for (let i = 0; i < times; i++) {
      layer.looks({ open: 0.05, wide: 1.25, blush: 1.4 });
      layer.wants({ stretch: 0.96, headA: 0.04 });
      yield 0.12;
      layer.looks({ open: 0.3, wide: 0.9, blush: 1.4 });
      layer.wants({ stretch: 1.02, headA: -0.02 });
      yield 0.12;
    }
  };
  if (thing) {
    layer.wants({ lift: 0.14, look: thing.point });
    layer.looks({ pupil: 1.18, shine: 1.3 });
    yield 0.35;
    const crumb = colourOf(thing.record.layers[0].color);
    for (let bite = 1; thing.holder === m && left() > 0.4; bite++) {
      layer.wants({ lift: 0.2, headA: 0.16, lean: 0.08, look: thing.point });
      layer.looks({ open: 1.1, wide: 1.2, up: 0.3 });
      yield 0.17;
      thing.bitten = Math.min(0.75, bite * 0.24);
      thing.jolt(-4);
      m.jolt(0.35);
      m.around.sound('munch', 0.7);
      for (let k = 0; k < 5; k++) m.around.signs.add('crumb', thing.point(), { vx: (m.random() - 0.5) * 1.1, vy: 0.4 + m.random() * 0.6, fall: 5.5, size: 0.016 + m.random() * 0.014, life: 0.9, color: crumb });
      layer.plain();
      layer.wants({ lift: 0.1 });
      yield* chew(2);
    }
  }
  layer.plain();
  yield* chew(3);
  layer.looks({ ...HAPPY, blush: 1.7 });
  if (!m.held) layer.wants({ hands: 'belly' });
  yield left();
};

/** Kicks it away, runs after it, and catches it. It ends where it began, or at the end of its path if it has one. */
export const kick: Performance = function* (p) {
  const { m, layer, cast, left } = p,
    thing = cast.heldBy(m);
  if (thing && left() > 2.5) yield* excursion(p, thing);
  layer.plain();
  yield* hop(m, layer, 1, 0.5);
  m.sign('star', 2);
  layer.looks({ ...HAPPY, open: 0.4 });
  yield left();
};
/** With a path: the thing rolls ahead, all the way. */
export function kickAhead({ m, layer, act, cast }: Play): void {
  const thing = cast.heldBy(m);
  if (!thing || !m.course) return;
  const time = act.arrives - act.starts;
  thing.rolls = new Course(m.course.corners, act.starts, act.arrives - time * 0.12, { kind: 'hops', count: Math.max(2, Math.round(m.course.length / 0.5)), height: 0.22 });
  thing.jolt(3);
  m.around.sound('roll', 0.6);
  layer.wants({ look: thing.point, hands: 'down' });
}
function* excursion({ m, layer, cast, left }: Play, thing: NonNullable<ReturnType<Play['cast']['heldBy']>>) {
  const ms = 1000 / m.around.settings.speed, // of the server's clock, for one second of its own
    all = left() - 1.3,
    run = all * 0.42;
  const pace = (0.42 + 0.53 * m.record.moves.tempo) * m.bones.size * 1.9 * BRISK, // as `walkSeconds` has it, hurried
    far = Math.min(1.4, pace * run),
    { x, z, ground } = m.spot;
  // into the open: ahead if there is room, else behind, else not so far
  const goal = [1, -1, 0.6, -0.6, 0.35, -0.35].map((k) => x + k * far * m.facing).find((gx) => cast.free(m, gx, z) && cast.free(m, (gx + x) / 2, z));
  if (goal === undefined) return;
  yield* turnTo(m, layer, Math.sign(goal - x));
  layer.wants({ look: thing.point, hands: 'down', kick: 1 });
  const start = cast.now(),
    away = { x: goal, z, ground },
    here = { x, z, ground };
  thing.rolls = new Course([here, { ...away, x: goal + Math.sign(goal - x) * 0.12 }], start, start + run * ms, { kind: 'hops', count: 3, height: 0.24 });
  thing.jolt(4);
  m.jolt(0.5);
  m.around.sound('roll', 0.6);
  yield 0.25;
  layer.drop('kick');
  layer.wants({ lean: 0.17, armOut: 0.7 });
  const gait = m.record.moves.gait === 'hop' && !m.floats ? ({ kind: 'hops', count: 3, height: m.hopHeight * 0.4 } as const) : ({ kind: 'walk' } as const);
  m.trip = new Course([here, away], cast.now(), cast.now() + run * ms, gait);
  while (m.trip) yield;
  while (thing.rolls) yield;
  layer.drop('hands');
  yield* turnTo(m, layer, -Math.sign(goal - x));
  m.trip = new Course([away, here], cast.now(), cast.now() + run * ms, gait);
  while (m.trip) yield;
  yield* turnTo(m, layer, Math.sign(goal - x));
}
export const guard: Performance = function* ({ m, layer, act, cast }) {
  const mine = cast.thing(act.to)?.holder === m;
  layer.wants({ stretch: 1.1, lean: -0.05 });
  if (!mine) layer.wants({ hands: 'hips' });
  layer.looks({ up: 0.65, low: 0.8, brow: 1, tilt: 0.5, mouth: -0.4 });
  m.jolt(0.8);
  for (;;) {
    // it keeps an eye on whoever is near
    const other = cast.nearest(m);
    if (other && Math.abs(other.root.x - m.root.x) > 0.3) {
      layer.wants({ look: () => other.headPoint() });
      if (Math.sign(other.root.x - m.root.x) !== m.turn.towards) {
        yield* turnTo(m, layer, Math.sign(other.root.x - m.root.x));
        layer.wants({ stretch: 1.1 });
      }
    }
    yield 0.6;
  }
};
export const inspect: Performance = function* (p) {
  const { m, layer, to, left } = p;
  layer.looks({ pupil: 1.15, brow: 1, tilt: 0.12, browUp: 0.16 });
  for (let i = 0; i < 2 || (i < 4 && left() > 1.4); i++) {
    layer.wants({ look: to, lean: 0.2, headX: 0.14, headA: i % 2 ? -0.24 : 0.24, stretch: 0.95 });
    yield 0.5;
    for (let k = 0; k < 2; k++) {
      layer.wants({ headX: 0.2 }); // sniff, sniff
      yield 0.1;
      layer.wants({ headX: 0.12 });
      yield 0.1;
    }
  }
  m.sign('ask', 1, { size: 0.12, spread: 0.1, vx: 0 });
  if (left() > LONG) yield* linger(p);
};
