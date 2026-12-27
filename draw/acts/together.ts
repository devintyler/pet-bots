// What two creatures do with each other. Each of them has an act of its own: one hugs, the other is hugged. They look
// right together because the server starts both at the right time.
import { hop, HAPPY, turnToSee, giggle } from '../motion/moves.ts';
import type { Performance } from './play.ts';

// ---- the one who does it ----
export const chase: Performance = function* ({ m, layer, act, to, left }) {
  layer.wants({ look: to });
  if (act.works) {
    m.sign('star', 2, { spread: 0.6 });
    yield* hop(m, layer, 1, 0.4);
    layer.looks({ ...HAPPY, open: 0.4 });
    return yield left();
  }
  for (let i = 0; i < 3; i++) {
    layer.wants({ stretch: 0.86, bend: 0.15 }); // out of breath
    layer.looks({ open: 0.7, up: 0.5 });
    yield 0.2;
    layer.wants({ stretch: 1.02 });
    yield 0.2;
  }
  m.sign('drop', 2, { size: 0.06 });
};
export const flee: Performance = function* ({ m, layer, to, left }) {
  yield* turnToSee(m, layer, to); // is it still behind me?
  m.sign('drop', 2, { spread: 0.7, size: 0.06 });
  layer.wants({ look: to, stretch: 0.92 });
  yield left();
};
export const scare: Performance = function* ({ m, layer, left }) {
  layer.wants({ stretch: 0.7, leg: 0.5 });
  yield 0.35;
  layer.plain();
  layer.looks({ open: 1.2, wide: 1.5, pupil: 0.7, brow: 1, browUp: 0.2 });
  layer.wants({ hands: 'up' });
  m.lungeTo = 0.1;
  yield* hop(m, layer, 1, 0.8);
  m.lungeTo = 0;
  layer.wants({ stretch: 1.15 });
  yield 0.6;
  layer.plain();
  if (left() > 0.8) yield* giggle(m, layer, 5);
};
export const bump: Performance = function* ({ m, layer, act, to, left }) {
  const rough = act.how === 'rough';
  layer.wants({ look: to, lean: -0.2, stretch: 0.86 });
  layer.looks(rough ? { up: 0.7, brow: 1, tilt: 0.6, mouth: -0.8 } : { ...HAPPY, open: 0.3 });
  yield 0.28;
  layer.wants({ lean: 0.34, stretch: 1.05 });
  m.lungeTo = 0.2;
  yield 0.14;
  m.jolt(0.8);
  m.around.sound('bump', rough ? 1 : 0.6);
  m.sign(rough ? 'steam' : 'star', 2);
  yield 0.15;
  m.lungeTo = 0;
  layer.drop('lean', 'stretch');
  yield left();
};
export const hug: Performance = function* ({ m, layer, left }) {
  if (!m.held) layer.wants({ hands: 'reach' });
  layer.wants({ lean: 0.2, stretch: 0.95 });
  layer.looks({ ...HAPPY, blush: 1.6 });
  m.sign('heart', 3, { size: 0.11 });
  m.around.sound('squeeze', 0.7);
  m.lungeTo = 0.08;
  for (let i = 0; left() > 0.45; i++) {
    layer.wants({ headA: i % 2 ? 0.1 : -0.06 });
    yield 0.45;
  }
  m.lungeTo = 0;
};
export const comfort: Performance = function* ({ layer, to, left }) {
  layer.looks({ low: 0.6, arc: 1, blush: 1.4 });
  for (let i = 0; i < 3 || left() > 0.6; i++) {
    layer.wants({ hands: 'reach', lean: 0.2, look: to }); // pat
    yield 0.2;
    layer.wants({ lean: 0.08 });
    yield 0.18;
  }
};
export const bow: Performance = function* ({ m, layer, to, left }) {
  layer.looks({ up: 0.3, low: 0.9, brow: 1, tilt: -0.5, mouth: -0.5, blush: 1.8 });
  layer.wants({ bend: 0.5, headA: 0.4, stretch: 0.86, earUp: -0.8, look: () => m.toWorld(0.5, 0) });
  yield 1.1;
  layer.wants({ bend: 0.1, headA: 0.1, look: to }); // is it all right?
  yield left();
};

// ---- the one it is done to ----
export const attend: Performance = function* ({ layer, to, left }) {
  layer.wants({ look: to });
  yield left();
};
export const startled: Performance = function* ({ layer, to, left }) {
  layer.looks({ pupil: 0.65, open: 0.9, wide: 0.75, brow: 1, browUp: 0.3 });
  layer.wants({ look: to });
  yield left();
};
export const pushed: Performance = function* ({ layer, act, to, left }) {
  layer.wants({ look: to });
  const minds = act.how === 'rough' || act.feel === 'cross' || act.feel === 'sad' || act.feel === 'scared';
  layer.looks(minds ? { pupil: 0.7, open: 0.6, brow: 1, browUp: 0.3 } : { ...HAPPY, open: 0.3 });
  yield left();
};
export const hugged: Performance = function* ({ m, layer, left }) {
  const glad = m.record.mind.cheer > 0.45; // not everybody likes it
  layer.wants({ lean: glad ? 0.14 : -0.04, stretch: 0.94 });
  if (!m.held && glad) layer.wants({ hands: 'reach' });
  layer.looks(glad ? { ...HAPPY, blush: 1.7 } : { pupil: 0.8, open: 0.3, brow: 1, browUp: 0.25, blush: 1.7 });
  yield left();
};
/** Stroked by you, or patted by a friend. It may go on for a while, so it keeps finding new ways to enjoy it, and never stands like a picture. */
export const patted: Performance = function* ({ m, layer, to, left }) {
  if (m.stance !== 'nap') layer.wants({ look: to });
  for (let i = 0; i < 2 || left() > 0.9; i++) {
    m.jolt(0.25);
    if (i === 2) layer.looks(HAPPY);
    if (i > 2 && m.stance !== 'nap') {
      const side = i % 4 < 2 ? 1 : -1;
      layer.wants({ lean: 0.05 * side, headA: 0.09 * side, stretch: i % 2 ? 0.97 : 1.02, earUp: -0.15 });
      if (i % 11 === 6) layer.looks({ up: 0.7, low: 0.6, arc: 0.4, shine: 1.3, open: 0.15, blush: 1.7 }); // a look at you
      if (i % 11 === 9) layer.looks({ ...HAPPY, open: 0.35, wide: 1.2, blush: 1.7 });
      if (i % 9 === 7) m.sign('heart', 1, { size: 0.09 });
    }
    yield 0.38;
  }
  m.sign('heart', 1, { size: 0.1 });
  yield left();
};
export const tug: Performance = function* ({ m, layer, act, cast, to, left }) {
  const thing = cast.heldBy(m);
  for (let i = 0; i < 2 || (left() > 0.9 && (thing?.holder === m || !thing)); i++) {
    layer.wants({ lean: i % 2 ? -0.18 : 0.16, stretch: i % 2 ? 0.94 : 1.04, look: to });
    layer.looks({ up: 0.7, brow: 1, tilt: 0.6, mouth: -0.7 });
    if (i % 2) thing?.jolt(3);
    yield 0.27;
  }
  if (act.works && !act.faces) m.turn.to(m.turn.towards < 0 ? 1 : -1); // it kept it, and turns away with it
  layer.wants({ lean: 0.08, look: to });
  layer.drop('stretch');
  yield left();
};
export const land: Performance = function* ({ m, layer, left }) {
  while (m.inAir) yield;
  layer.wants({ stretch: 0.84, leg: 0.7 });
  yield 0.12;
  layer.plain();
  layer.looks(m.record.mind.bold > 0.5 ? { ...HAPPY, open: 0.4 } : { pupil: 0.75, brow: 1, browUp: 0.2 });
  yield left();
};
export const wake: Performance = function* ({ m, layer }) {
  layer.looks({ up: 0.4, low: 0.8 });
  m.gaze.blinkSoon();
  yield 0.5;
  layer.wants({ stretch: 1.12, earUp: 0.4, headA: -0.1 });
  layer.looks({ up: 0, low: 0, arc: -1, open: 0.4 });
  yield 0.7;
  layer.plain();
  m.jolt(0.5);
};
