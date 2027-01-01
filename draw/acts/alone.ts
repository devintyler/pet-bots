// What a creature does by itself, or says to somebody without touching them.
import { aboutOf, content } from '../motion/content.ts';
import { bob, giggle, hop, sitDown, slumber, standUp, talk, turnTo, turnToSee, yawn, HAPPY } from '../motion/moves.ts';
import { clamp } from '../ink/maths.ts';
import type { Season } from '../../shared/season.ts';
import type { Performance, Play } from './play.ts';
import type { Script } from '../motion/script.ts';

/** An act that takes longer than this is filled with small moments, not stood through. Seconds, at speed 1. */
export const LONG = 5;
export function* linger({ m, layer, cast, to, left }: Play): Script {
  layer.plain();
  while (left() > 1) {
    const at = to() ? () => to()! : aboutOf(m);
    yield* content(m, layer, at, () => cast.watcher(m));
    if (at) layer.wants({ look: at });
    yield Math.min(left(), 0.8 + m.random() * 2.2);
  }
}

export const go: Performance = function* ({ layer, to }) {
  if (to()) layer.wants({ look: to });
  yield 0.6;
};
export const look: Performance = function* (p) {
  const { m, layer, act, cast, to, left } = p;
  const at = to() ? to : () => cast.watcher(m); // without `to` it looks out of the picture, at you
  if (act.how === 'secretly') {
    layer.wants({ look: at, headA: 0.08, stretch: 0.93, earUp: -0.3 });
    layer.looks({ up: 0.62, low: 0.8 });
    yield 0.6;
    layer.wants({ look: () => m.toWorld(0.6, 1.4) }); // "who, me?"
    yield 0.45;
    layer.wants({ look: at });
    yield left();
  }
  layer.wants({ look: at });
  if (act.how === 'hard') {
    layer.wants({ lean: 0.16, headX: 0.1, stretch: 0.96 });
    layer.looks({ up: 0.6, low: 0.75, brow: 1, tilt: 0.35 });
  } else layer.wants({ headX: 0.05, earUp: 0.25 });
  if (left() > LONG) {
    yield 2 + m.random() * 2;
    yield* linger(p);
  }
  yield left();
};
export const think: Performance = function* ({ m, layer, left }) {
  layer.wants({ look: () => m.toWorld(0.5, m.tall + 0.7), headA: -0.14 });
  if (!m.held) layer.wants({ hands: 'mouth' });
  yield left();
};
export const say: Performance = function* ({ m, layer, act, to, left }) {
  if (to()) layer.wants({ look: to });
  yield* talk(m, layer, Math.min(Math.max(0.8, (act.words?.length ?? 14) * 0.075), Math.max(0.3, left() - 0.2)));
  yield left();
};
export const nod: Performance = function* ({ layer, to }) {
  if (to()) layer.wants({ look: to });
  for (let i = 0; i < 3; i++) {
    layer.wants({ headA: 0.24, headY: -0.05, stretch: 0.94 });
    yield 0.16;
    layer.wants({ headA: -0.08, headY: 0.02, stretch: 1.03 });
    yield 0.16;
  }
};
export const refuse: Performance = function* ({ m, layer }) {
  layer.looks({ up: 0, low: 0, arc: -1, mouth: -0.6, brow: 1, tilt: 0.3 });
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    layer.wants({ look: () => m.toWorld(0.6 + s * 1.3, m.tall * 0.8), headA: 0.1 * s, lean: 0.05 * s });
    yield 0.19;
  }
};
export const wave: Performance = function* ({ m, layer, cast, to, left }) {
  layer.wants({ look: to() ? to : () => cast.watcher(m), hands: 'wave' });
  layer.looks({ ...HAPPY, open: 0.4 });
  // four-legged ones have no free hand: they wag with everything they have
  if (m.plan === 'quad') while (left() > 0.2) yield* wag();
  else if (m.stance === 'stand') yield* hop(m, layer, 1, 0.4);
  yield left();
  function* wag() {
    layer.wants({ tail: 0.7, headA: 0.16, headY: 0.08 });
    yield 0.13;
    layer.wants({ tail: -0.5, headA: -0.1 });
    yield 0.13;
  }
};
export const laugh: Performance = function* ({ m, layer, left }) {
  yield* giggle(m, layer, Math.max(4, Math.floor(left() / 0.13) - 1));
};
export const stomp: Performance = function* ({ m, layer, left }) {
  for (let i = 0; i < 3 || left() > 0.5; i++) {
    layer.wants({ stomp: 0.09, stretch: 1.05 });
    yield 0.13;
    layer.wants({ stomp: 0, stretch: 0.9 });
    m.jolt(0.7);
    m.around.signs.add('puff', m.toWorld(-0.1, 0.03), { vx: -0.4 * m.facing, vy: 0.2, size: 0.05 });
    yield 0.18;
  }
  m.sign('steam', 2);
};
export const dance = (beat: 0 | 1): Performance =>
  function* ({ m, layer, to, left }) {
    if (to()) yield* turnToSee(m, layer, to);
    for (let i = 0; left() > 0.9; i++) {
      const s = (i + beat) % 2 ? 1 : -1;
      layer.wants({ lean: 0.14 * s, headA: -0.2 * s, stretch: 0.92, armOut: 1.2 });
      layer.looks({ ...HAPPY, open: i % 3 ? 0.45 : 0.1 });
      if (i % 3 === beat) m.sign('note', 1, { size: 0.1 });
      m.around.sound('dance', i % 2 ? 0.45 : 0.8);
      yield 0.17;
      layer.wants({ stretch: 1.07 });
      yield 0.17;
      if (i % 6 === 3 || i % 6 === 5) m.turn.to(m.turn.towards < 0 ? 1 : -1); // away, and back again
    }
    layer.plain();
    yield* hop(m, layer, 1, 0.6);
  };
/** Up and down for as long as there is time: at a butterfly, or for fun. On something springy each jump goes higher. */
export const hops: Performance = function* (p) {
  if (p.act.beats) return yield* beatHops(p);
  const { m, layer, act, cast, to, left } = p;
  const gives = cast.gives(m),
    { signs } = m.around,
    r = m.random;
  const above = () => (to()?.y ?? 0) > m.root.y + m.tall * 0.5; // something in the air, and not the place it stands on
  for (let i = 0; ; i++) {
    const power = gives === 'spring' ? Math.min(3, 1.1 + i * 0.95) : gives ? 1.15 : 0.9;
    if (i && left() < 2 * Math.sqrt((2 * m.hopHeight * power) / m.gravity) + 0.45) break;
    layer.wants({ stretch: 0.74, leg: 0.5, armOut: -0.2, earUp: -0.15 });
    layer.looks({ open: 0.2, browUp: 0.15, brow: 1 });
    if (act.to && above()) layer.wants({ look: to });
    yield 0.2;
    layer.plain();
    if (act.to && above()) layer.wants({ look: to });
    layer.wants({ hands: 'up', armOut: 1.2, earUp: 0.4 });
    layer.looks({ ...HAPPY, open: 0.8, wide: 1.4 });
    m.dusty = !gives || gives === 'chime'; // no dust comes out of a puddle
    m.jump(power);
    while (m.inAir) yield;
    m.dusty = true;
    layer.drop('hands');
    layer.wants({ stretch: gives === 'spring' ? 0.7 : 0.84, leg: 0.7 });
    if (gives === 'splash') {
      m.around.sound('splash', 0.9);
      for (let k = 0; k < 13; k++) {
        const side = k / 6 - 1;
        signs.add('drop', m.toWorld(side * 0.28, 0.05), { vx: side * (0.7 + r() * 0.7), vy: 1.3 + r() * 1.3, fall: 6.5, size: 0.034 + r() * 0.03, life: 1.2, floor: m.spot.ground });
      }
    }
    if (gives === 'foam') {
      m.around.sound('foam', 0.9);
      for (let k = 0; k < 9; k++) {
        const side = k / 4 - 1;
        signs.add('bubble', m.toWorld(side * 0.42, 0.3 + r() * 0.25), { vx: side * 0.5 + (r() - 0.5) * 0.3, vy: 0.5 + r() * 0.7, size: 0.035 + r() * 0.05, life: 1.6 + r() * 1.4 });
        signs.add('drop', m.toWorld(side * 0.3, 0.3), { vx: side * (0.6 + r() * 0.6), vy: 1.1 + r(), fall: 6.5, size: 0.028 + r() * 0.02, life: 1, floor: m.spot.ground });
      }
    }
    if (gives === 'chime') {
      m.around.sound('chime', (i % 5) / 5 + 0.1); // each landing rings the next crystal
      for (let k = 0; k < 5; k++) signs.add(k % 2 ? 'note' : 'star', m.toWorld((r() - 0.5) * 1.3, 0.4 + r() * 0.5), { vx: (r() - 0.5) * 0.5, vy: 0.45 + r() * 0.3, size: 0.06 + r() * 0.03, life: 1.3, delay: k * 0.05, color: CRYSTAL[(i + k) % CRYSTAL.length] });
    }
    if (gives === 'leaves') {
      const season = cast.season(), heap = LEAVES[season];
      m.around.sound(season === 'winter' ? 'land' : 'leaves', 0.9); // snow only goes flump
      if (season === 'winter') for (let k = 0; k < 9; k++) signs.add('puff', m.toWorld((r() - 0.5) * 0.9, 0.08), { vx: (r() - 0.5) * 1.6, vy: 0.5 + r() * 0.8, size: 0.09 + r() * 0.06, color: [0.95, 0.98, 1] });
      for (let k = 0; k < 12; k++) signs.add('leaf', m.toWorld((r() - 0.5) * 0.9, 0.1 + r() * 0.2), { vx: (r() - 0.5) * 1.9, vy: 1 + r() * 1.5, fall: 1.9, size: 0.05 + r() * 0.03, life: 1.3 + r() * 0.7, color: heap[k % heap.length] });
    }
    yield 0.13;
    layer.drop('stretch', 'leg');
    yield 0.08;
  }
  layer.plain();
  layer.looks({ ...HAPPY, open: 0.4 });
  yield left();
};
/**
 * A rhythm to tap back (heart 8): one small hop for each beat, timed so that it lands right on it, with a thump (`beat`) and a
 * note that rises from its feet. Quick beats get low hops, as low as it takes to be down again in time: one that was still in the air
 * when the next hop was due left that one out, and its thump with it (B59). All in its own time, which is slower than the clock. A page that comes late skips what has passed. Its
 * face says: listen!
 */
function* beatHops({ m, layer, act, cast, left: over }: Play): Script {
  const beats = act.beats!, r = m.random, ms = 1000 / m.around.settings.speed; // of the server's clock, for one second of its own
  yield* standUp(m);
  layer.looks({ open: 1, wide: 1.25, browUp: 0.3 });
  for (let i = 0; i < beats.length; i++) {
    const gap = i ? beats[i] - beats[i - 1] : 900, crouch = Math.min(0.09, (gap / ms) * 0.2), lands = act.arrives + beats[i], left = (lands - cast.now()) / ms;
    if (left < 0.04) continue; // passed while the page was away
    const power = Math.min(clamp(gap / 1100, 0.28, 0.7), (Math.max(0.03, left - crouch - 0.03) / m.airTime(1)) ** 2); // the time in the air grows with the root of the power
    const air = m.airTime(power);
    while (cast.now() < lands - (air + crouch) * ms) yield;
    layer.wants({ stretch: 0.8, leg: 0.55, armOut: -0.1 });
    while (cast.now() < lands - air * ms) yield; // by the clock: `yield crouch` would be over at once after so long a wait (script.ts)
    layer.drop('stretch', 'leg', 'armOut');
    layer.wants({ hands: 'up', armOut: 0.9, earUp: 0.35 });
    m.jump(power);
    while (m.inAir) yield;
    m.around.sound('beat', i === 0 ? 1 : 0.7);
    m.around.signs.add('note', m.toWorld((r() - 0.5) * 0.5, 0.25), { vx: (r() - 0.5) * 0.4, vy: 0.9, size: 0.085, life: 1.1, color: [1, 0.86, 0.5] });
    layer.drop('hands', 'armOut', 'earUp');
    layer.wants({ stretch: 0.82, leg: 0.7 });
    const up = lands + Math.min(0.07 * ms, gap * 0.15);
    while (cast.now() < up) yield;
    layer.drop('stretch', 'leg');
  }
  layer.plain();
  layer.looks({ ...HAPPY, open: 0.5 });
  yield over();
}
const CRYSTAL: [number, number, number][] = [[0.45, 0.8, 1], [0.72, 0.6, 1], [1, 0.72, 0.4], [1, 0.62, 0.82], [0.55, 0.95, 0.8]];
/** What flies up: petals, cut grass, leaves or snow. */
const LEAVES: Record<Season, [number, number, number][]> = {
  spring: [[0.97, 0.72, 0.8], [0.94, 0.55, 0.68], [1, 0.9, 0.93]],
  summer: [[0.72, 0.68, 0.28], [0.55, 0.7, 0.28], [0.85, 0.76, 0.4]],
  autumn: [[0.86, 0.42, 0.12], [0.93, 0.66, 0.2], [0.72, 0.24, 0.14], [0.62, 0.55, 0.2]],
  winter: [[0.95, 0.98, 1], [0.84, 0.91, 1]],
};
export const sit: Performance = function* (p) {
  yield* sitDown(p.m, p.layer);
  if (p.left() > LONG) yield* linger(p);
};
export const nap: Performance = function* ({ m, layer }) {
  if (m.stance !== 'nap') {
    yield* yawn(m, layer);
    m.stance = 'nap';
    yield 1.4;
  }
  yield* slumber(m, layer);
};
export const sulk: Performance = function* ({ m, layer, cast, act }) {
  const from = cast.mover(act.to) ?? cast.nearest(m);
  if (from && !act.faces) yield* turnTo(m, layer, -(Math.sign(from.root.x - m.root.x) || 1)); // its back to them
  yield* sitDown(m, layer);
  m.sign('steam', 1, { spread: 0.2 });
  m.around.sound('huff', 0.7);
  for (;;) {
    layer.wants({ bend: 0.22, headA: 0.2, earUp: -0.7, look: () => m.toWorld(1, 0.1) });
    layer.looks({ up: 0.6, mouth: -1.1, brow: 1, tilt: 0.25, blush: 1.4 });
    yield 2.6 + m.random() * 2;
    layer.wants({ stretch: 1.08 });
    yield 0.4;
    layer.wants({ stretch: 0.92 }); // a sigh
    m.around.sound('sigh', 0.6);
    m.around.signs.add('puff', m.toWorld(0.35, m.tall * 0.6), { vx: 0.3 * m.facing, size: 0.04, life: 0.7 });
    yield 0.4;
    layer.drop('stretch');
  }
};
export const wait: Performance = function* (p) {
  const { m, layer, left } = p;
  if (left() > 2 && m.record.mind.cheer > 0.6) yield* bob(m, layer, 2);
  if (left() > LONG) yield* linger(p);
};
/** Crouches where one can hide, and soon peeks out: over the top, or round the side. Until its next act. */
export const hide: Performance = function* ({ m, layer, cast, left }) {
  for (let i = 0; ; i++) {
    layer.plain();
    m.lungeTo = 0;
    layer.wants({ stretch: 0.62, leg: 0.3, wide: 1.06, earUp: -0.9 });
    yield 0.35 + m.random() * 0.35; // short: it is much too curious
    const other = cast.nearest(m);
    layer.wants({ look: () => other?.headPoint() ?? cast.watcher(m) });
    layer.looks({ pupil: 1.12, brow: 1, browUp: 0.2 });
    if (i % 2 && !left()) {
      // only after its time is over: until then it has to be where the server thinks it is
      layer.wants({ stretch: 0.9, leg: 0.8, lean: 0.2, headA: 0.2, earUp: 0.1 });
      yield 0.12;
      m.lungeTo = 0.55;
    } else {
      layer.wants({ stretch: 1.26, leg: 1.15, earUp: 0.4 });
      if (!m.floats) m.jump(0.35);
    }
    yield 1.1 + m.random() * 0.7;
  }
};
