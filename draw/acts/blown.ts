// A gust catches it: it leans into the wind with its eyes screwed up and its ears laid back, whatever hangs from it streams
// downwind, and it slides a little. Small and light ones are lifted off the ground and land with a squish.
import { clamp } from '../ink/maths.ts';
import type { Mover } from '../motion/mover.ts';
import type { Layer, Script } from '../motion/script.ts';

/** 0: too big and heavy to be moved off its feet. 1: a gust picks it up. */
export function lightness(m: Mover): number {
  const { body, moves } = m.record;
  return clamp((1.45 - body.size - 0.45 * moves.weight) * 1.7 + (m.floats ? 0.35 : 0), 0, 1);
}

export function* blown(m: Mover, layer: Layer, way: 1 | -1): Script {
  const light = lightness(m),
    asleep = m.stance === 'nap',
    along = way * m.facing, // 1: it comes from behind
    wind = () => (m.blow = way * (14 + 22 * light));
  wind();
  m.jolt(0.8);
  if (asleep) {
    layer.wants({ earUp: -0.3 });
    return yield 0.9;
  }
  layer.looks({ up: 0.24, low: 0.6, brow: 1, tilt: 0.3, mouth: -0.2, open: 0.2 + 0.4 * light });
  layer.wants({ lean: -along * (0.34 - 0.12 * light), stretch: 0.9, wide: 1.04, earUp: -0.9, tail: 0.7, armOut: 0.6 + light, headA: -along * 0.12 });
  m.shove = along * (0.07 + 0.3 * light);
  const lifts = light > 0.2 && !m.inAir && !m.course && !m.held;
  if (lifts) m.jump(0.2 + 0.9 * light);
  for (let i = 0; i < 6; i++) {
    wind();
    // it shudders in the wind
    layer.wants({ earL: i % 2 ? 0.35 : -0.1, earR: i % 2 ? -0.1 : 0.35, lean: -along * (0.34 - 0.12 * light) * (i % 2 ? 1 : 0.75) });
    yield 0.12;
  }
  while (lifts && m.inAir) yield;
  // down again: squish
  m.jolt(0.6 + 1.6 * light);
  layer.wants({ stretch: 0.84, wide: 1.1, lean: 0, earL: 0, earR: 0 });
  yield 0.18;
  layer.plain();
  layer.looks({ squeeze: 1, open: 0.2 });
  layer.wants({ headA: 0.14 });
  yield 0.16;
  layer.wants({ headA: -0.14 });
  yield 0.16;
  layer.plain();
}
