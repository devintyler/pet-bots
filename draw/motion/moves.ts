// Small movements that scripts are put together from. They work for every creature, whatever its body.
import { lerp } from '../ink/maths.ts';
import type { FaceAsk, Vec } from './pose.ts';
import type { Mover } from './mover.ts';
import type { Layer, Script } from './script.ts';
import type { Side } from './turn.ts';

export const HAPPY: FaceAsk = { up: 0, low: 0, arc: 1 }; // eyes shut in a smile
export const SMUG: FaceAsk = { up: 0, low: 0, arc: -1 };

export function* standUp(m: Mover): Script {
  if (m.stance === 'stand') return;
  const slept = m.stance === 'nap';
  m.stance = 'stand';
  yield slept ? 0.45 : 0.25;
}
export function* turnTo(m: Mover, layer: Layer, side: number): Script {
  if (!side || side === m.turn.towards) return;
  yield* standUp(m);
  layer.wants({ stretch: 0.94, leg: 0.85 });
  yield 0.07;
  layer.drop('stretch', 'leg');
  m.turn.to(Math.sign(side) as Side);
  while (m.turn.busy) yield;
}
/** Turns to a point, unless it is right in front or behind. */
export function* turnToSee(m: Mover, layer: Layer, point: () => Vec | null): Script {
  const p = point();
  if (p && Math.abs(p.x - m.root.x) > 0.12) yield* turnTo(m, layer, Math.sign(p.x - m.root.x));
}
/** Hops on the spot. `keep` is what it asks for in between, such as hands in the air. */
export function* hop(m: Mover, layer: Layer, times = 1, power = 1): Script {
  yield* standUp(m);
  const { weight, bounce } = m.record.moves;
  for (let i = 0; i < times; i++) {
    layer.wants({ stretch: lerp(0.82, 0.72, bounce), leg: 0.5, armOut: -0.2, earUp: -0.15 });
    yield lerp(0.15, 0.3, weight) * (i ? 0.7 : 1); // winding up
    layer.drop('stretch', 'leg', 'armOut', 'earUp');
    m.jump(power);
    while (m.inAir) yield;
    layer.wants({ stretch: 0.86, leg: 0.7 });
    yield 0.07;
    layer.drop('stretch', 'leg');
    yield lerp(0.12, 0.26, weight);
  }
}
export function* bob(m: Mover, layer: Layer, times = 4): Script {
  const beat = 0.21 / lerp(0.75, 1.35, m.record.moves.tempo);
  for (let i = 0; i < times; i++) {
    const s = i % 2 ? 1 : -1;
    layer.wants({ stretch: 0.91, lean: 0.05 * s, headA: -0.07 * s });
    yield beat;
    layer.wants({ stretch: 1.05 });
    yield beat;
  }
  layer.drop('stretch', 'lean', 'headA');
}
export function* sitDown(m: Mover, layer: Layer): Script {
  if (m.stance === 'sit') return;
  if (m.stance === 'nap') yield* standUp(m);
  layer.wants({ stretch: 0.9 });
  yield 0.12;
  layer.drop('stretch');
  m.stance = 'sit';
  yield 0.22;
  m.jolt(0.9);
  yield 0.4;
}
export function* stretchUp(m: Mover, layer: Layer): Script {
  layer.wants({ stretch: 0.86 });
  yield 0.25;
  layer.wants({ stretch: 1.17, hands: 'up', earUp: 0.5, tail: 0.5, headA: -0.1 });
  layer.looks({ ...SMUG, open: 0.4 });
  yield 0.9;
  layer.plain();
  m.jolt(0.6);
  yield 0.35;
}
export function* yawn(m: Mover, layer: Layer): Script {
  m.around.sound('yawn', 0.6);
  layer.wants({ stretch: 1.1, headA: -0.16, earUp: -0.2, hands: 'mouth' });
  layer.looks({ ...SMUG, open: 1.1, wide: 1.1 });
  yield 0.95;
  layer.looks({ open: 0.1, up: 0.25, low: 0.9 });
  layer.wants({ stretch: 0.92, headA: 0.1 });
  yield 0.45;
  layer.plain();
}
/** Asleep, for as long as nobody stops it: Zs, and now and then an ear that twitches. */
export function* slumber(m: Mover, layer: Layer): Script {
  for (let n = 0; ; n++) {
    const p = m.topPoint();
    p.x += 0.12 * m.facing;
    m.around.signs.add('z', p, { vx: 0.14 * m.facing, vy: 0.26, size: 0.07 + 0.02 * (n % 3), life: 2.2 });
    if (n % 4 === 3) {
      layer.wants({ earL: 0.5 });
      yield 0.12;
      layer.drop('earL');
    }
    if (n % 7 === 5) {
      // it stirs in its sleep, smiles at something, and settles again
      layer.wants({ stretch: 1.07, headA: 0.1 });
      layer.looks({ ...SMUG, open: 0.25 });
      yield 0.8;
      layer.plain();
      m.jolt(0.3);
    }
    yield 2.1;
  }
}
/** Shakes itself, as after a bath. */
export function* shakeOff(m: Mover, layer: Layer): Script {
  layer.wants({ stretch: 0.9 });
  yield 0.15;
  m.around.sound('shake', 0.7);
  const from = m.time;
  while (m.time - from < 0.62) {
    const t = m.time - from,
      a = Math.sin(t * 46) * (1 - t / 0.7);
    layer.wants({ lean: a * 0.16, headA: -a * 0.22, armOut: 0.5 });
    layer.looks({ squeeze: 1 });
    yield;
  }
  layer.plain();
  yield 0.3;
}
/** The mouth babbles and the body goes along with it. */
export function* talk(m: Mover, layer: Layer, seconds: number): Script {
  const from = m.time;
  while (m.time - from < seconds) {
    const k = Math.sin((m.time - from) * 21) * (0.75 + 0.25 * Math.sin((m.time - from) * 5.3)); // not like a machine
    layer.looks({ open: 0.3 + 0.35 * k });
    layer.wants({ stretch: 1 + 0.025 * k });
    yield 0.03;
  }
  layer.drop('stretch');
  layer.face = {};
}
/** Somebody has spoken to it: the head comes up, the ears go up, and it looks at you. */
export function* looksUp(m: Mover, layer: Layer): Script {
  const you = () => ({ x: m.root.x, y: m.root.y + m.tall * 0.9, z: m.root.z + 4 });
  layer.wants({ look: you, headA: -0.08, stretch: 1.09, earUp: 0.6 });
  layer.looks({ pupil: 1.2, shine: 1.4, open: 0.25, mouth: 0.8, squeeze: 0, up: 1, low: 1 });
  m.sign('bang', 1, { size: 0.12, spread: 0.1, vx: 0 });
  m.jolt(-0.8);
  yield 0.5;
  layer.wants({ headA: 0.2, stretch: 1.02 });
  yield 1.3;
}
export function* giggle(m: Mover, layer: Layer, times: number): Script {
  layer.looks({ squeeze: 1, open: 1, wide: 1.4 });
  if (!m.held) layer.wants({ hands: 'belly' });
  m.around.sound('giggle', 0.7);
  for (let i = 0; i < times; i++) {
    layer.wants({ stretch: i % 2 ? 1.06 : 0.9, headA: i % 2 ? -0.12 : 0.04 });
    yield 0.13;
  }
  layer.plain();
}
