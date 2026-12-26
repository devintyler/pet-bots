// Somebody who stays with something must look alive, not parked. It keeps attending to what it is busy with: looks at it,
// looks up at you and back, turns over what it holds, chins its hands, lies back. One small moment of that at a time, with a
// stretch of just looking in between. Used by idle.ts, and by the acts that take long (acts/).
import { lerp } from '../ink/maths.ts';
import { HAPPY, yawn } from './moves.ts';
import type { Mover } from './mover.ts';
import type { Vec } from './pose.ts';
import type { Layer, Script } from './script.ts';

/** What it is busy with, if that is near enough to be attended to. */
export function aboutOf(m: Mover): (() => Vec) | null {
  if (m.held) {
    const { size } = m.held;
    return () => {
      const p = m.holdPoint(m.held?.size ?? size);
      return m.toWorld(p.x, p.y);
    };
  }
  const p = m.about?.();
  return p && Math.hypot(p.x - m.root.x, p.z - m.root.z) < FAR ? () => m.about?.() ?? p : null;
}
const FAR = 4; // lengths: farther off is only scenery

type Moment = (m: Mover, layer: Layer, at: () => Vec, watcher: () => Vec) => Script;

export function* content(m: Mover, layer: Layer, at: (() => Vec) | null, watcher: () => Vec = () => ({ x: m.root.x, y: m.root.y + m.tall * 0.9, z: m.root.z + 4 })): Script {
  const bag: [weight: number, what: Moment][] = [
    [2.2, gazes],
    [1, toYou],
    [0.8, sighs],
    [0.7, hums],
    [0.9, leansBack],
    [0.6, smiles],
  ];
  if (m.held) bag.push([2.5, turnsIt]);
  else bag.push([0.8, chins], [at ? 0.9 : 0.2, leansIn]);
  if (m.stance === 'sit') bag.push([0.8, lounges]);
  if (m.feel === 'sleepy') bag.push([1.5, (m, l) => yawn(m, l)]);
  let r = m.random() * bag.reduce((sum, [w]) => sum + w, 0);
  const [, what] = bag.find(([w]) => (r -= w) <= 0) ?? bag[0];
  // with nothing to look at, it looks out into the distance, somewhere ahead
  const far = { x: m.root.x + m.facing * (1 + m.random() * 2), y: m.root.y + m.tall * (0.4 + m.random() * 1.2), z: m.root.z + 1 };
  yield* what(m, layer, at ?? (() => far), watcher);
  layer.plain();
}

/** Just looks, with its head on one side, and then the other. */
const gazes: Moment = function* (m, layer, at) {
  const s = m.random() < 0.5 ? 1 : -1;
  layer.wants({ look: at, headA: 0.11 * s, lean: 0.04 * s });
  yield 1.4 + m.random() * 2;
  layer.wants({ headA: -0.07 * s, lean: -0.02 * s });
  m.gaze.blinkSoon();
  yield 1.2 + m.random() * 1.6;
};
/** Looks up at you, pleased, and back. */
const toYou: Moment = function* (m, layer, at, watcher) {
  layer.wants({ look: watcher, headA: -0.06, earUp: 0.2 });
  layer.looks({ pupil: 1.12, open: 0.2, blush: 1.3 });
  yield 0.9 + m.random() * 0.8;
  layer.looks({ ...HAPPY, blush: 1.5 });
  yield 0.5;
  layer.face = {};
  layer.wants({ look: at, headA: 0.06 });
  yield 1;
};
const sighs: Moment = function* (m, layer, at) {
  layer.wants({ look: at, stretch: 1.08, headA: -0.07 });
  yield 0.8;
  layer.wants({ stretch: 0.9, headA: 0.05, earUp: -0.2 });
  layer.looks({ up: 0.35, open: 0.18 });
  const p = m.headPoint();
  m.around.signs.add('puff', { ...p, x: p.x + 0.24 * m.facing, y: p.y - 0.08 }, { vx: 0.3 * m.facing, vy: 0.02, size: 0.035, life: 0.7 });
  yield 1.6;
};
const hums: Moment = function* (m, layer, at) {
  layer.wants({ look: at });
  for (let i = 0; i < 6 + m.random() * 5; i++) {
    const s = i % 2 ? 1 : -1;
    layer.wants({ lean: 0.05 * s, headA: 0.09 * s });
    layer.looks({ up: 0, low: 0, arc: 1, open: i % 3 ? 0.2 : 0.05, wide: 0.6 });
    if (i % 3 === 1) m.sign('note', 1, { size: 0.08 });
    yield 0.45;
  }
};
/** Leans back and takes it all in, eyes half shut. */
const leansBack: Moment = function* (m, layer, at) {
  layer.wants({ look: at, lean: -0.13, headA: -0.09, stretch: 1.03, earUp: -0.15 });
  layer.looks({ up: 0.4, low: 0.3, mouth: 0.9 });
  yield 3 + m.random() * 3;
};
const smiles: Moment = function* (m, layer, at) {
  layer.wants({ look: at });
  layer.looks({ ...HAPPY, blush: 1.6 });
  m.jolt(0.25);
  if (m.random() < 0.35) m.sign('heart', 1, { size: 0.08 });
  yield 1.2 + m.random();
};
/** Its chin in its hands. */
const chins: Moment = function* (m, layer, at) {
  layer.wants({ look: at, hands: 'mouth', bend: 0.1, lean: 0.07, headA: m.random() < 0.5 ? 0.12 : -0.12 });
  layer.looks({ pupil: 1.1 });
  yield 2.5 + m.random() * 3;
};
const leansIn: Moment = function* (m, layer, at) {
  layer.wants({ look: at, lean: 0.17, headX: 0.09, stretch: 0.95, earUp: 0.3 });
  layer.looks({ pupil: 1.18, brow: 1, browUp: 0.14 });
  yield 1.5 + m.random() * 1.5;
  layer.wants({ headA: m.random() < 0.5 ? 0.2 : -0.2 });
  yield 1.2;
};
/** Slumps down comfortably, as flat as sitting allows. */
const lounges: Moment = function* (m, layer, at) {
  const s = m.random() < 0.5 ? 1 : -1;
  layer.wants({ look: at, stretch: lerp(0.86, 0.9, m.random()), wide: 1.08, pear: 0.07, leg: 0.7, lean: 0.11 * s, headA: -0.09 * s });
  layer.looks({ up: 0.3, mouth: 0.8 });
  yield 4 + m.random() * 4;
};
/** Turns what it holds this way and that, and holds it up to the light. */
const turnsIt: Moment = function* (m, layer, at) {
  layer.wants({ look: at, lift: 0.07, offer: 0.15 });
  layer.looks({ pupil: 1.16, shine: 1.2 });
  const from = m.time, long = 2.2 + m.random() * 2, far = 0.5 + m.random() * 0.6;
  while (m.time - from < long) {
    const k = Math.sin(((m.time - from) / long) * Math.PI * 3);
    m.tilt = k * far;
    layer.wants({ headA: 0.1 * k });
    yield;
  }
  if (m.random() < 0.5) {
    layer.wants({ lift: 0.24, headA: -0.08, look: at });
    yield 1.4;
  }
};
