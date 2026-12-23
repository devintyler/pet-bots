// Hatching: quiet, a wobble, a longer wobble, cracks with light in them, a held breath, then everything at once. Somebody
// looks out, looks about, and jumps out.
import { clamp } from '../ink/maths.ts';
import { faceRibbon } from '../body/bones.ts';
import { Course } from '../motion/course.ts';
import { shakeOff, HAPPY } from '../motion/moves.ts';
import type { Mover } from '../motion/mover.ts';
import type { Layer, Script } from '../motion/script.ts';
import { EGG } from './egg.ts';
import type { Egg } from './egg.ts';

/** About how long it all takes, in seconds at speed 1. The world should leave the newcomer alone for so long. */
export const HATCH_SECONDS = 9;

type Around = {
  now(): number;
  sound(what: 'egg-moves' | 'egg-cracks' | 'egg-opens', strength: number): void;
  /** Shows the creature from this height on; null: all of it. Not called yet: it cannot be seen at all. */
  reveal(from: number | null): void;
};

export function* hatching(egg: Egg, m: Mover, layer: Layer, around: Around): Script {
  const home = { ...m.spot };
  const { signs } = m.around;
  const crumbs = (count: number, wide: number, up: number) => {
    for (let i = 0; i < count; i++)
      signs.add('crumb', { x: egg.spot.x, y: egg.spot.ground + EGG.tall * 0.55, z: egg.spot.z + 0.08 }, { vx: (i - (count - 1) / 2) * wide, vy: up + (i % 3) * 0.4, fall: 7, size: 0.026, life: 0.9, color: egg.shellColor });
  };
  m.standAt(egg.spot, true);
  egg.nudge(1.2);
  around.sound('egg-moves', 0.3);
  yield 0.7;
  egg.nudge(-1.8);
  around.sound('egg-moves', 0.5);
  yield 0.6;
  egg.nudge(2.4);
  for (let i = 0; i < 3; i++) {
    egg.nudge(i % 2 ? -2.6 : 2.6);
    egg.crack = 0.3 + i * 0.22;
    egg.glow = 0.12 + i * 0.12;
    crumbs(2, 1.4, 1);
    around.sound('egg-cracks', 0.4 + i * 0.2);
    yield 0.36;
  }
  for (let i = 0; i < 14; i++) {
    egg.nudge(i % 2 ? -1.5 : 1.5);
    egg.crack = Math.min(1, egg.crack + 0.03);
    egg.glow += 0.05;
    yield 0.05;
  }
  yield 0.4; // the held breath
  egg.burst();
  around.sound('egg-opens', 1);
  for (let i = 0; i < 10; i++)
    signs.add('star', { x: egg.spot.x, y: egg.spot.ground + EGG.tall * 0.6, z: egg.spot.z }, { vx: Math.cos(i * 0.63) * 1.7, vy: Math.sin(i * 0.63) * 1.2 + 0.6, size: 0.05 + 0.03 * (i % 3), life: 0.9 });
  crumbs(9, 0.42, 1.8);

  // small enough for the shell, and only what is above its rim can be seen
  const { bones } = m,
    rim = EGG.tall * 0.56,
    size = (m.growth = Math.min(0.5, (EGG.half * 1.5) / (2 * Math.max(bones.half, bones.head?.half ?? 0)))),
    chin = faceRibbon(bones).at(0, bones.face.y + (bones.face.eyeY - bones.face.eyeSize * 1.3) * bones.face.unit).y;
  let high = rim - m.tall - 0.05;
  m.raised = high;
  around.reveal(egg.spot.ground + EGG.tall * 0.44);
  layer.looks({ up: 0, low: 0, arc: -1 });
  yield 0.5;
  yield* rise(rim + EGG.half * 0.2 - chin * size);
  layer.looks({ up: 0.5 });
  yield 0.3;
  m.gaze.blinkSoon();
  layer.face = { pupil: 1.2, shine: 1.35, open: 0.12 };
  for (const [x, y] of [[-0.5, 0.2], [1, 0.2], [0, 0.1]]) {
    Object.assign(m.gaze.wander, { x, y, left: 2 });
    yield 0.55;
  }
  layer.wants({ stretch: 0.7 });
  yield 0.25;

  // out it jumps, and grows on the way
  around.reveal(null);
  layer.plain();
  layer.looks({ squeeze: 1, open: 0.8, wide: 1.3 });
  const seconds = 0.75,
    from = { ...egg.spot, ground: egg.spot.ground };
  m.follow(new Course([from, home], around.now(), around.now() + (seconds / m.around.settings.speed) * 1000, { kind: 'leap', height: 0.42, share: 0.85 }));
  let speed = 0;
  const start = m.time;
  while (m.course || Math.abs(1 - m.growth) > 0.01 || Math.abs(speed) > 0.05) {
    speed += ((1 - m.growth) * 120 - speed * 9) / 120;
    m.growth = clamp(m.growth + speed / 120, 0.2, 1.3);
    m.raised = m.course ? high * (1 - clamp((m.time - start) / seconds, 0, 1)) + (m.floats ? m.hover * m.growth : 0) : null;
    if (!m.course) layer.face = {};
    yield;
  }
  finishHatching(egg, m, around);
  egg.faded = 0;
  yield* shakeOff(m, layer);
  layer.looks({ ...HAPPY, open: 0.5, wide: 1.3 });
  m.sign('heart', 2);
  for (let i = 1; i <= 20; i++) {
    egg.faded = i / 20;
    yield 0.03;
  }
  yield 0.5;

  function* rise(to: number): Script {
    for (let i = 0; i < 40; i++) {
      high += (to - high) * 0.11;
      m.raised = high;
      yield;
    }
  }
}
/** Whatever was still going on: now it is hatched. */
export function finishHatching(egg: Egg, m: Mover, around: Pick<Around, 'reveal'>): void {
  egg.faded = 1;
  m.growth = 1;
  m.raised = null;
  around.reveal(null);
}
