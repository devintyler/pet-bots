// Somebody who stays where it is and goes on with something (the verb `busy`), for half a minute or more. The point is
// that one sees what it is at: each kind is a string of small moments with something moving or coming off it, and never
// more than a breath between them.
import { HANDLES } from '../../shared/verbs.ts';
import type { Pastime } from '../../shared/verbs.ts';
import type { Colour } from '../ink/colour.ts';
import { HAPPY, SMUG, giggle, hop, turnTo } from '../motion/moves.ts';
import type { Layer, Script } from '../motion/script.ts';
import type { Performance, Play } from './play.ts';

type Moment = (p: Play) => Script;

export const busy: Performance = function* (p) {
  const { m, layer, act, left } = p;
  let last = -1;
  while (left() > 1.2) {
    // Looked at anew each time: the thing may be taken away in the middle of it.
    const how = HANDLES.includes(act.how ?? '') && !there(p) ? 'practise' : ((act.how ?? 'build') as Pastime);
    const moments = PASTIMES_DONE[how] ?? PASTIMES_DONE.build;
    // Never the same one twice running.
    let next = Math.floor(m.random() * (moments.length - (last < 0 ? 0 : 1)));
    if (last >= 0 && next >= last) next++;
    yield* moments[(last = next)](p);
    layer.plain();
    yield 0.3 + m.random() * 0.4;
  }
  yield left();
};

/** Within this of its middle, a thing is beside it. */
const REACH = 1.2;
/** The thing it is busy with: in its hands, or lying beside it. */
const its = ({ m, act, cast }: Play) => {
  const held = cast.heldBy(m), thing = held ?? cast.thing(act.to);
  return held ?? (thing && !thing.holder && !thing.carried && Math.hypot(thing.at.x - m.root.x, thing.at.z - m.root.z) < REACH ? thing : null);
};
/** Is there anything to be busy with: its thing, or somebody or a spot that the act is about? */
const there = (p: Play) => !!its(p) || (!p.cast.thing(p.act.to) && !!p.to());
/** Where its work lies: at the thing, or on the ground in front of it. */
const work = (p: Play) => its(p)?.point() ?? p.to() ?? p.m.onGround(0.4 * p.m.bones.size, 0.08);

// ---- with a thing -----------------------------------------------------------------------------------------------------

const throwsIt: Moment = function* (p) {
  const { m, layer } = p, thing = p.cast.heldBy(m);
  if (!thing) return yield* patsIt(p);
  for (let i = 0; i < 2 && p.left() > 1.5; i++) {
    layer.wants({ look: thing.point, stretch: 0.82, leg: 0.6, lift: -0.06 });
    yield 0.18;
    layer.drop('lift');
    layer.wants({ stretch: 1.12, leg: 1.1, hands: 'reach' });
    thing.toss(1.9 + 0.5 * m.random());
    yield 0.16;
    while (thing.tossed) yield;
    if (thing.holder !== m) return;
    m.jolt(0.8);
    layer.looks({ ...HAPPY, open: 0.35 });
    yield 0.3;
    layer.face = {};
  }
};
/** Turns it this way and that, and holds it up. */
const turnsIt: Moment = function* (p) {
  const { m, layer } = p, thing = p.cast.heldBy(m);
  if (!thing) return yield* looksClose(p);
  layer.wants({ look: thing.point, lift: 0.1, offer: 0.2 });
  layer.looks({ pupil: 1.18, shine: 1.3 });
  const from = m.time, long = 2 + m.random();
  while (m.time - from < long) {
    const k = Math.sin(((m.time - from) / long) * Math.PI * 4);
    m.tilt = 0.8 * k;
    layer.wants({ headA: 0.12 * k });
    yield;
  }
  m.tilt = 0;
  layer.wants({ lift: 0.26, headA: -0.1, look: thing.point });
  m.sign('star', 1, { size: 0.08 });
  yield 0.9;
};
/** Rocks it in its arms, or nuzzles it where it lies. */
const cuddlesIt: Moment = function* (p) {
  const { m, layer } = p;
  layer.looks({ ...HAPPY, blush: 1.7 });
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    layer.wants({ look: () => work(p), lean: 0.08 * s, headA: 0.14 * s, offer: p.cast.heldBy(m) ? 0.1 : 0, hands: p.cast.heldBy(m) ? undefined : 'reach' });
    yield 0.34;
  }
  m.sign('heart', 1, { size: 0.1 });
  yield 0.4;
};
/** Pats it, so that it wobbles. */
const patsIt: Moment = function* (p) {
  const { m, layer } = p, thing = its(p);
  for (let i = 0; i < 4 + m.random() * 3; i++) {
    layer.wants({ look: () => work(p), hands: 'reach', lean: 0.24, stretch: 0.82, leg: 0.6 });
    yield 0.2;
    thing?.jolt(i % 2 ? 3 : -3);
    m.jolt(0.25);
    m.around.sound('step', 0.25);
    m.around.signs.add('puff', work(p), { vx: (m.random() - 0.5) * 0.6, vy: 0.25, size: 0.035, life: 0.7 });
    layer.wants({ lean: 0.1, stretch: 0.94 });
    yield 0.2;
  }
};
/** Rubs at it until it shines. */
const polishesIt: Moment = function* (p) {
  const { m, layer } = p, thing = its(p);
  layer.looks({ up: 0.3, low: 0.5, brow: 1, tilt: 0.25, open: 0.1 });
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1;
    layer.wants({ look: () => work(p), hands: 'rub', lean: 0.18 + 0.05 * s, headA: 0.08 * s, stretch: 0.9 });
    if (i % 3 === 2) thing?.jolt(2 * s);
    yield 0.15;
  }
  layer.plain();
  layer.looks({ ...HAPPY, open: 0.3 });
  m.around.sound('sparkle', 0.5);
  m.around.signs.add('star', work(p), { vy: 0.3, size: 0.09, life: 1 });
  m.around.signs.add('star', { ...work(p), x: work(p).x + 0.14 }, { vy: 0.2, size: 0.06, life: 1, delay: 0.15 });
  yield 0.8;
};
/** Goes right up to it with its nose, wonders, and finds out. */
const looksClose: Moment = function* (p) {
  const { m, layer } = p, at = () => work(p);
  layer.wants({ look: at, lean: 0.28, headX: 0.12, stretch: 0.88, earUp: 0.3 });
  layer.looks({ pupil: 1.2, brow: 1, browUp: 0.18 });
  yield 1.1 + m.random() * 0.6;
  layer.wants({ look: at, lean: -0.08, headA: m.random() < 0.5 ? 0.24 : -0.24, hands: 'mouth', stretch: 1.02 });
  m.sign('ask', 1, { size: 0.11 });
  yield 1.2;
  its(p)?.jolt(3);
  if (m.random() < 0.5) return;
  layer.plain();
  layer.looks({ ...HAPPY, open: 0.3 });
  m.sign('bang', 1, { size: 0.1 });
  for (let i = 0; i < 2; i++) {
    layer.wants({ look: at, headA: 0.2, stretch: 0.94 });
    yield 0.16;
    layer.wants({ headA: -0.08, stretch: 1.03 });
    yield 0.16;
  }
};

// ---- watching ---------------------------------------------------------------------------------------------------------

const clap: Moment = function* ({ m, layer, to }) {
  layer.looks({ ...HAPPY, open: 0.5 });
  for (let i = 0; i < 5; i++) {
    layer.wants({ look: to, hands: 'up', armOut: 0.3, stretch: 1.06 });
    yield 0.13;
    layer.wants({ hands: 'mouth', stretch: 0.95 });
    m.around.sound('clap', 0.5);
    yield 0.13;
  }
  m.sign('star', 2);
};
const laughs: Moment = function* ({ m, layer, to }) {
  layer.wants({ look: to });
  yield 0.5;
  yield* giggle(m, layer, 7);
};
const gasps: Moment = function* ({ m, layer, to }) {
  layer.wants({ look: to, lean: -0.18, headA: -0.14, stretch: 1.1, earUp: 0.6, hands: 'mouth' });
  layer.looks({ pupil: 0.7, open: 0.6, wide: 0.8, brow: 1, browUp: 0.3 });
  m.sign('bang', 1, { size: 0.12 });
  m.jolt(0.9);
  yield 1.3;
  layer.wants({ look: to, lean: 0.14, headA: 0.08, stretch: 0.96, earUp: 0.1 });
  yield 1;
};
const cheersOn: Moment = function* ({ m, layer, to, left }) {
  layer.wants({ look: to });
  layer.looks({ ...HAPPY, open: 0.7 });
  if (left() > 3) yield* hop(m, layer, 2, 0.45);
  layer.wants({ look: to, hands: 'wave' });
  m.sign('note', 2, { size: 0.09 });
  yield 0.9;
};
const agrees: Moment = function* ({ m, layer, to }) {
  for (let i = 0; i < 3; i++) {
    layer.wants({ look: to, headA: 0.22, stretch: 0.94 });
    yield 0.2;
    layer.wants({ headA: -0.08, stretch: 1.03 });
    yield 0.2;
  }
  if (m.random() < 0.5) m.sign('heart', 1, { size: 0.09 });
};
const leansToSee: Moment = function* ({ m, layer, to }) {
  layer.wants({ look: to, lean: 0.24, headX: 0.12, stretch: 0.94, earUp: 0.3 });
  layer.looks({ pupil: 1.18 });
  yield 1.4 + m.random();
  layer.wants({ look: to, headA: m.random() < 0.5 ? 0.22 : -0.22 });
  m.sign('ask', 1, { size: 0.09 });
  yield 0.9;
};

// ---- building -----------------------------------------------------------------------------------------------------------

const PEBBLES: Colour[] = [[0.62, 0.6, 0.66], [0.8, 0.68, 0.5], [0.5, 0.64, 0.7], [0.78, 0.52, 0.42], [0.9, 0.86, 0.74]];
const ROCKS: Colour[] = [[0.46, 0.47, 0.58], [0.56, 0.52, 0.6], [0.4, 0.5, 0.57], [0.62, 0.55, 0.52]];
/** Stacks pebbles one on the other, pats them, and is pleased; sometimes the whole heap tumbles. In the cave they are rocks. */
const stacks: Moment = function* ({ m, layer, left, cast }) {
  const rocky = cast.roofed(m), name = rocky ? 'rock' : 'crumb', colours = rocky ? ROCKS : PEBBLES;
  const size = m.bones.size, stones = 3 + Math.floor(m.random() * 3), tumbles = m.random() < 0.3;
  const spot = (dx: number, up: number) => m.onGround(0.46 * size + dx, up);
  const stays = stones * 0.75 + 2;
  layer.looks({ up: 0.4, low: 0.4, brow: 1, tilt: 0.2, pupil: 1.1 });
  for (let i = 0; i < stones && left() > 2; i++) {
    layer.wants({ look: () => spot(0, 0.1), hands: 'reach', lean: -0.04, stretch: 0.98 }); // picks one up
    yield 0.28;
    layer.wants({ look: () => spot(0, 0.1 + i * 0.1), lean: 0.22, stretch: 0.82, leg: 0.6 });
    yield 0.2;
    // Outside they melt away one after the other; rocks stand, and then tumble down, the top one first.
    const lasts = rocky ? { life: stays + 1.8, topples: stays - i * 0.7, floor: spot(0, 0).y } : { life: stays - i * 0.55 };
    m.around.signs.add(name, spot((m.random() - 0.5) * 0.04, 0.05 + i * 0.1), { size: 0.125 - i * 0.012, ...lasts, color: colours[Math.floor(m.random() * colours.length)] });
    m.around.sound('step', 0.2);
    yield 0.27;
  }
  layer.plain();
  if (tumbles) {
    layer.looks({ pupil: 0.7, open: 0.6, brow: 1, browUp: 0.3 });
    for (let i = 0; i < 7; i++) m.around.signs.add(name, spot(0, 0.2), { vx: (m.random() - 0.5) * 1.4, vy: 0.3 + m.random() * 0.7, fall: 4, size: 0.04, life: rocky ? 2 : 0.8, color: colours[i % colours.length], ...(rocky && { floor: spot(0, 0).y }) });
    m.around.sound('land', 0.4);
    yield 0.6;
    yield* giggle(m, layer, 5);
  } else {
    layer.wants({ look: () => spot(0, 0.15), lean: -0.12, headA: -0.1, hands: 'hips' });
    layer.looks({ ...SMUG, mouth: 1.2 });
    m.sign('star', 2);
    yield 1;
  }
};
/** Makes something of leaves and grass in front of it: scoops them up, and lets them fall. */
const leafs: Moment = function* ({ m, layer }) {
  const at = () => m.onGround(0.45 * m.bones.size, 0.1);
  for (let i = 0; i < 3; i++) {
    layer.wants({ look: at, hands: 'reach', lean: 0.24, stretch: 0.8, leg: 0.6 });
    yield 0.3;
    layer.wants({ look: at, hands: 'up', lean: -0.06, stretch: 1.08 });
    for (let k = 0; k < 5; k++) m.around.signs.add('leaf', at(), { vx: (m.random() - 0.5) * 0.8, vy: 0.6 + m.random() * 0.8, fall: 2.2, size: 0.05, life: 1.1, color: [0.55, 0.68, 0.28] });
    m.around.sound('leaves', 0.25);
    yield 0.45;
  }
  layer.looks({ ...HAPPY, open: 0.35 });
  yield 0.6;
};

// ---- practising -------------------------------------------------------------------------------------------------------

const jumps: Moment = function* ({ m, layer, left }) {
  if (left() < 3) return;
  layer.looks({ brow: 1, tilt: 0.25, open: 0.2 });
  yield* hop(m, layer, 3, 0.7);
  layer.looks({ ...HAPPY, open: 0.4 });
  m.sign('star', 2);
  yield 0.4;
};
/** Stands as still as it can, arms out, wobbles, and sometimes sits down with a bump. */
const balances: Moment = function* ({ m, layer }) {
  layer.looks({ up: 0.3, brow: 1, tilt: 0.3, open: 0.05 });
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1;
    layer.wants({ armOut: 1.2, lean: 0.03 * s * (1 + i / 3), headA: -0.03 * s * (1 + i / 3), stretch: 1.08, leg: 1.15 });
    yield 0.2;
  }
  layer.plain();
  if (m.random() < 0.4) {
    layer.wants({ stretch: 0.7, leg: 0.3 });
    layer.looks({ squeeze: 1, open: 0.5 });
    m.jolt(1.2);
    m.around.signs.add('puff', m.toWorld(0, 0.05), { vy: 0.2, size: 0.07 });
    yield 0.7;
  } else {
    layer.looks({ ...HAPPY, open: 0.3 });
    m.sign('star', 1, { size: 0.1 });
    yield 0.6;
  }
};
const steps: Moment = function* ({ m, layer }) {
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    layer.wants({ lean: 0.14 * s, headA: -0.18 * s, stretch: 0.92, armOut: 1.1 });
    layer.looks({ ...HAPPY, open: i % 3 ? 0.4 : 0.1 });
    if (i % 3 === 0) m.sign('note', 1, { size: 0.09 });
    m.around.sound('dance', i % 2 ? 0.3 : 0.55);
    yield 0.18;
    layer.wants({ stretch: 1.07 });
    yield 0.18;
  }
};
const twirls: Moment = function* ({ m, layer }) {
  const side = m.turn.towards;
  layer.wants({ armOut: 1.2 });
  layer.looks({ ...HAPPY, open: 0.3 });
  yield* turnTo(m, layer, -side);
  yield 0.25;
  yield* turnTo(m, layer, side);
  m.sign('star', 1, { size: 0.09 });
  yield 0.4;
};

const PASTIMES_DONE: Record<Pastime, Moment[]> = {
  play: [throwsIt, turnsIt, cuddlesIt, patsIt],
  tend: [patsIt, polishesIt, cuddlesIt],
  study: [looksClose, turnsIt, patsIt],
  watch: [clap, laughs, gasps, cheersOn, agrees, leansToSee],
  build: [stacks, stacks, leafs],
  practise: [jumps, balances, steps, twirls],
};
