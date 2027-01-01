// Every verb and every answer, and how each is performed. The table must name them all: the type check sees to that.
import type { Act } from '../../shared/messages.ts';
import type { Touch } from '../../shared/drawing.ts';
import { SEATED } from '../../shared/verbs.ts';
import type { Feel } from '../../shared/verbs.ts';
import type { Mover } from '../motion/mover.ts';
import { HAPPY, hop, standUp, turnTo, turnToSee } from '../motion/moves.ts';
import type { Layer, Script } from '../motion/script.ts';
import * as alone from './alone.ts';
import { busy } from './busy.ts';
import type { Performance, Play } from './play.ts';
import * as together from './together.ts';
import { walkThere } from './ways.ts';
import * as withThings from './with-things.ts';

export const PERFORMANCES: Record<Act['do'], Performance> = {
  go: alone.go,
  look: alone.look,
  think: alone.think,
  say: alone.say,
  nod: alone.nod,
  refuse: alone.refuse,
  wave: alone.wave,
  take: withThings.take,
  give: withThings.give,
  show: withThings.show,
  put: withThings.put,
  toss: withThings.toss,
  kick: withThings.kick,
  inspect: withThings.inspect,
  make: withThings.make,
  eat: withThings.eat,
  guard: withThings.guard,
  chase: together.chase,
  flee: together.flee,
  hide: alone.hide,
  scare: together.scare,
  bump: together.bump,
  hug: together.hug,
  comfort: together.comfort,
  bow: together.bow,
  hop: alone.hops,
  dance: alone.dance(0),
  laugh: alone.laugh,
  stomp: alone.stomp,
  sulk: alone.sulk,
  sit: alone.sit,
  nap: alone.nap,
  wait: alone.wait,
  busy,
  // what the one does to whom something is done
  attend: together.attend,
  startled: together.startled,
  pushed: together.pushed,
  hugged: together.hugged,
  patted: together.patted,
  receive: withThings.receive,
  tug: together.tug,
  'run-away': together.flee,
  'dance-along': alone.dance(1),
  land: together.land,
  wake: together.wake,
};
/** These go on after `ends`, until the next act. */
export const GOES_ON: readonly Act['do'][] = ['guard', 'hide', 'sulk', 'sit', 'nap'];
/** These look away from the one they are about, or do not care. */
const FACES_NOBODY: readonly Act['do'][] = ['sulk', 'hide', 'nap', 'sit', 'wait', 'laugh', 'stomp', 'land', 'wake', 'tug', 'guard', 'kick', 'toss', 'think', 'make', 'eat'];

/** The whole act: get up, go there, turn the right way, do it. */
export function* perform(p: Play): Script {
  const { m, layer, act } = p;
  const sleepsOn = m.stance === 'nap' && (act.do === 'nap' || act.do === 'patted');
  if (!sleepsOn && (m.stance === 'nap' || !SEATED.includes(act.do)) && !(act.do === 'sulk' && m.stance === 'sit')) {
    if (m.course) m.stance = 'stand'; // no time to lose: it gets up while it sets off
    else yield* standUp(m);
  }
  if (act.do === 'startled') m.sign('bang', 1, { size: 0.13, spread: 0.05, vx: 0 });
  if (act.do === 'pushed') m.jolt(act.how === 'rough' ? 2 : 1);
  if (act.do === 'startled' || act.do === 'pushed') yield* turnToSee(m, layer, p.to);
  if (act.do === 'kick' && m.course) withThings.kickAhead(p);
  yield* walkThere(p);
  if (!sleepsOn) {
    if (act.faces) yield* turnTo(m, layer, act.faces === 'left' ? -1 : 1);
    else if (!FACES_NOBODY.includes(act.do)) yield* turnToSee(m, layer, p.to);
  }
  yield* PERFORMANCES[act.do](p);
}

/** A feeling announces itself with a small sign, so that a change of heart is seen and not only a new face. */
export function announce(m: Mover, feel: Feel): void {
  if (feel === 'joy' || feel === 'proud') m.sign('star', 2);
  if (feel === 'love') m.sign('heart', 2);
  if (feel === 'curious') m.sign('ask', 1, { size: 0.12, spread: 0.1, vx: 0 });
  if (feel === 'surprised') m.sign('bang', 1, { size: 0.13, spread: 0.05, vx: 0 });
  if (feel === 'scared') m.sign('drop', 2, { spread: 0.7, size: 0.06 });
  if (feel === 'cross') m.sign('steam', 2);
  if (feel === 'sad') {
    const { eyeSpread, eyeY, eyeSize } = m.bones.face;
    m.around.signs.add('tear', m.facePoint(eyeSpread, eyeY - eyeSize * 1.2), { vx: 0.05 * m.facing, vy: 0.05, size: 0.05, fall: 3.2, floor: m.spot.ground, life: 1.6 });
  }
}

/**
 * It wants out of a hand it does not know yet: eyes squeezed, it squirms from side to side faster and faster, kicks, pushes
 * with its arms, and gives a last big wriggle. About 0.7 s. A movement of its own: whatever wants out of something can use it.
 */
export function* struggle(m: Mover, layer: Layer): Script {
  layer.looks({ squeeze: 0.9, mouth: -0.5, brow: 1, browUp: 0.5, blush: 0.9, open: 0.25 });
  m.around.sound('wriggle', 0.8);
  const beats = [0.11, 0.1, 0.085, 0.075, 0.07, 0.065];
  for (const [i, beat] of beats.entries()) {
    const s = i % 2 ? 1 : -1, more = 0.7 + i * 0.08;
    layer.wants({ lean: 0.32 * s * more, headA: -0.22 * s * more, stretch: i % 2 ? 0.9 : 1.08, wide: i % 2 ? 1.1 : 0.94, armOut: 1.2 + 0.5 * (i % 2), kick: i % 2 ? 1 : 0, stomp: i % 2 ? 0 : 1, earUp: 0.4 });
    m.jolt(0.5 * s);
    if (i === 2 || i === 4) m.around.signs.add('puff', m.toWorld(0.5 * s, 0.1), { vx: 0.5 * s, vy: -0.1, size: 0.045, life: 0.45 });
    yield beat;
  }
  // the last heave: it curls up small, and the page lets it go
  layer.wants({ lean: 0, headA: 0, stretch: 0.82, wide: 1.12, armOut: 0.2, kick: 0, stomp: 0, earUp: -0.3 });
  layer.looks({ squeeze: 1, mouth: -0.2, brow: 1, browUp: 0.6, blush: 1 });
  yield 0.12;
}

/** Too near the fire: little flames over it as hearts are, a "!", a fizz, a jump, and a hand fanning its bottom. */
export function* scorch(m: Mover, layer: Layer): Script {
  layer.looks({ open: 1, pupil: 0.55, brow: 1, browUp: 0.8, mouth: -0.3, blush: 1.2 });
  m.around.sound('sizzle', 0.9);
  m.sign('bang', 1, { size: 0.13, spread: 0.05, vx: 0 });
  for (let i = 0; i < 3; i++) m.sign('flame', 1, { size: 0.085 + 0.02 * m.random(), spread: 0.55, vy: 0.45, life: 1.1, delay: i * 0.12 });
  m.jolt(1.4);
  layer.wants({ stretch: 1.14, leg: 1.12, armOut: 1.6, earUp: 0.6 });
  if (!m.inAir && !m.carried) yield* hop(m, layer, 1, 0.35);
  for (let i = 0; i < 3; i++) {
    layer.wants({ stretch: 1.04, armOut: 1.2 + (i % 2) * 0.5, lean: (i % 2 ? 0.08 : -0.08) });
    yield 0.12;
  }
}

/** What comes off it. */
const MUD: [number, number, number] = [0.3, 0.19, 0.1], DUST: [number, number, number] = [0.72, 0.6, 0.45];
/** The answer to the owner's finger, at once and on top of whatever it was doing. */
export function* touched(m: Mover, layer: Layer, how: Touch, point: () => { x: number; y: number; z: number }): Script {
  const asleep = m.stance === 'nap';
  if (how === 'pet') {
    layer.looks(asleep ? { mouth: 1.2, blush: 1.4 } : { ...HAPPY, blush: 1.6, open: 0.15 });
    const side = Math.sign(point().x - m.root.x) * m.facing || 1;
    m.jolt(0.3);
    m.sign('heart', 1, { size: 0.1 });
    m.around.sound('purr', 0.7);
    for (let i = 0; i < 2; i++) {
      layer.wants({ headA: 0.1 * side, lean: 0.05 * side, earUp: -0.25, stretch: 0.96 }); // it leans into the hand
      yield 0.25;
      layer.wants({ headA: 0.04 * side, stretch: 1.01 });
      yield 0.25;
    }
    return;
  }
  if (how === 'hold') {
    // you have hold of it: it perks up under your finger, and looks at it
    m.jolt(-1.1);
    m.around.sound('squish', 0.25);
    layer.looks(asleep ? { mouth: 0.9, blush: 1.2 } : { open: 0.2, wide: 1.1, pupil: 1.2, shine: 1.3, browUp: 0.4, mouth: 0.7 });
    layer.wants(asleep ? { stretch: 1.04 } : { look: point, stretch: 1.1, earUp: 0.6, headA: -0.05 });
    return yield 0.3;
  }
  if (how === 'struggle') return yield* struggle(m, layer);
  if (how === 'scorch') return yield* scorch(m, layer);
  if (how === 'brush') {
    // it holds quite still for this, and leans against the brush
    const side = Math.sign(point().x - m.root.x) * m.facing || 1, at = point();
    layer.looks(asleep ? { mouth: 1.2 } : { ...HAPPY, blush: 1.3, open: 0.1 });
    m.around.sound('brush', 0.6);
    const dirty = m.dirt > 0.04;
    for (let i = 0; i < (dirty ? 4 : 2); i++) m.around.signs.add(dirty ? 'crumb' : 'star', { x: at.x + (m.random() - 0.5) * 0.16, y: at.y, z: at.z }, { vx: (m.random() - 0.5) * 1.1, vy: 0.3 + m.random() * 0.6, fall: dirty ? 4.5 : 0, size: dirty ? 0.022 + m.random() * 0.02 : 0.05, life: 0.8, floor: undefined, ...(dirty && { color: MUD }) });
    if (dirty) m.around.signs.add('puff', at, { vx: 0.35 * side, vy: 0.2, size: 0.05, color: DUST });
    for (let i = 0; i < 3; i++) m.around.signs.add('bubble', { x: at.x + (m.random() - 0.5) * 0.3, y: at.y + (m.random() - 0.5) * 0.14, z: at.z + 0.02 }, { vx: (m.random() - 0.5) * 0.35, vy: 0.2 + m.random() * 0.35, size: 0.025 + m.random() * 0.045, life: 1 + m.random() }); // soap
    layer.wants({ headA: 0.07 * side, lean: 0.06 * side, stretch: 0.97 });
    yield 0.16;
    layer.wants({ headA: -0.02 * side, lean: 0.02 * side, stretch: 1.01 });
    return yield 0.2;
  }
  m.jolt(1.3);
  m.around.sound('squish', 0.7);
  if (asleep) {
    layer.looks({ mouth: -0.4, brow: 1, tilt: 0.2 }); // it grumbles and sleeps on
    return yield 0.8;
  }
  layer.looks({ squeeze: 1, open: 0.4 });
  yield 0.18;
  layer.looks({ squeeze: 0, pupil: 0.7, brow: 1, browUp: 0.25, open: 0.3 });
  layer.wants({ look: point });
  if (m.record.mind.bold < 0.4 && !m.inAir && !m.course && m.stance === 'stand') yield* hop(m, layer, 1, 0.25);
  yield 0.7;
}
