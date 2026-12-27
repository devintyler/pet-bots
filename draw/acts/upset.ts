// Upset and wanting you (`upset` of a creature, world/upset.ts). The world says that it is and has it wait and sulk by
// turns; this is how that looks while it is not busy walking or doing a trick. While it waits it tries to get your eye;
// while it sulks it turns its back, folds its arms and peeks. All of it is meant to read from across the screen, so the
// moves are large. The faces and the sign are the ones the owner chose from a test page.
import type { Upset } from '../../shared/messages.ts';
import { hop, sitDown, standUp, turnTo } from '../motion/moves.ts';
import type { Mover } from '../motion/mover.ts';
import type { FaceAsk, Vec } from '../motion/pose.ts';
import type { Layer, Script } from '../motion/script.ts';

/** Worn all the time it is upset: it looks at you close to tears. */
export const TEARY: FaceAsk = { puff: 0, pout: 0, pupil: 1.35, shine: 1.6, tear: 1, brow: 1, tilt: -0.75, browUp: 0.16, slope: -0.5, mouth: -1.15, wide: 0.75, open: 0.12, blush: 1.1 };
/** While it has its back turned. */
const GLOOM: FaceAsk = { puff: 0.35, pout: 1, up: 0.5, low: 0.85, slope: -0.6, brow: 1, tilt: -0.55, pupil: 1.1, shine: 1.2, blush: 0.7, open: 0 };
/** A short look over at whoever it is about. */
const SIDE_EYE: FaceAsk = { tear: 0, mouth: 0, wide: 1, pupil: 1, puff: 0.5, pout: 1, up: 0.48, low: 0.72, slope: 0.4, brow: 1, tilt: 0.4, browUp: -0.06, aside: -0.9, blush: 1.2, open: 0 };

/** The sign over the head, seen from across the screen. The cracked green heart is for jealousy alone. */
export const MARK_OF = { jealous: 'envy', 'fell out': 'scribble', 'left alone': null } as const satisfies Record<Upset, string | null>;

export type Moping = 'sulk' | 'seek';

type Sees = {
  /** Where the one is that it is about: whom your hand was on, or whom it fell out with. */
  rival: () => Vec | null;
  you: () => Vec;
};

/** A look over at that one, and back. */
function* sideEye(layer: Layer, them: () => Vec | null): Script {
  const there = them();
  if (!there) return;
  layer.plain();
  layer.looks(SIDE_EYE);
  layer.wants({ look: () => ({ x: there.x, y: there.y + 0.5, z: there.z }), hands: 'cross' });
  yield 1.2;
}

/** Back turned, arms folded, cheeks full. Now and then it peeks whether you are looking, and snaps away again. */
export function* sulking(m: Mover, layer: Layer, { rival, you }: Sees): Script {
  const them = rival();
  if (them) yield* turnTo(m, layer, -(Math.sign(them.x - m.root.x) || 1));
  yield* sitDown(m, layer);
  const away = () => m.toWorld(1.4, m.tall * 1.1);
  for (let n = 0; ; n++) {
    // hmph: chin up and away
    layer.plain();
    layer.looks(GLOOM);
    layer.wants({ hands: 'cross', headA: -0.2, headX: -0.03, bend: -0.08, stretch: 1.07, earUp: -0.75, tail: -0.5, look: away });
    m.jolt(-0.7);
    m.around.signs.add('puff', m.toWorld(0.4, m.tall * 0.55), { vx: 0.45 * m.facing, vy: 0.1, size: 0.06, life: 0.8 });
    yield 1.7 + m.random() * 0.8;
    // the tail thumps
    for (let i = 0; i < 3; i++) {
      layer.wants({ tail: 0.65 });
      yield 0.16;
      layer.wants({ tail: -0.6 });
      m.jolt(0.35);
      yield 0.2;
    }
    // a great sigh: it sinks together
    layer.wants({ stretch: 1.1 });
    yield 0.45;
    layer.wants({ stretch: 0.82, wide: 1.08, headA: 0.3, bend: 0.28, headY: -0.05, earUp: -1 });
    layer.looks(GLOOM);
    yield 1.4 + m.random();
    if (n % 2) {
      yield* sideEye(layer, rival);
      continue;
    }
    // and a peek over the shoulder, to see whether that was noticed
    layer.plain();
    layer.looks({ ...TEARY, up: 0.6, low: 0.8 });
    layer.wants({ hands: 'cross', look: you, earUp: 0.15, lean: -0.08 });
    yield 1.3;
    // caught
    layer.looks({ squeeze: 1, pout: 1, puff: 1 });
    layer.wants({ look: away, headA: -0.25, stretch: 0.93 });
    m.jolt(0.9);
    yield 0.5;
  }
}

/** It wants your eye: waving and hopping, big eyes close to the glass, a stamp of the foot, and a turn about. */
export function* seeking(m: Mover, layer: Layer, { rival, you }: Sees): Script {
  yield* standUp(m);
  const quad = m.plan === 'quad';
  for (let n = 0; ; n++) {
    // here! here!
    layer.plain();
    layer.looks({ ...TEARY, pout: 0, open: 0.85, wide: 1.2, puff: 0 });
    layer.wants({ look: you, hands: 'up', earUp: 0.6, tail: 0.7 });
    m.sign('bang', 1, { size: 0.15, spread: 0.3 });
    for (let i = 0; i < 2; i++) {
      yield* hop(m, layer, 1, 0.95);
      for (let k = 0; k < 2; k++) {
        layer.wants({ lean: 0.12, headA: 0.16, stretch: 1.04, armOut: 1.7, ...(quad && { headY: 0.12 }) });
        yield 0.14;
        layer.wants({ lean: -0.12, headA: -0.16, armOut: 0.8 });
        yield 0.14;
      }
      layer.drop('lean', 'headA', 'stretch', 'armOut', 'headY');
    }
    // no? then close up, with the biggest eyes it has
    layer.plain();
    layer.looks(TEARY);
    layer.wants({ look: you, hands: 'mouth', stretch: 1.1, headX: 0.16, lean: 0.12, headA: 0.18, earUp: 0.3 });
    yield 1.6;
    layer.wants({ headA: -0.2, lean: 0.1 });
    yield 1;
    // a stamp of the foot
    layer.plain();
    layer.looks({ ...TEARY, brow: 1, tilt: 0.55, slope: 0.6 });
    layer.wants({ look: you, hands: 'hips' });
    for (let i = 0; i < 3; i++) {
      layer.wants({ stomp: 0.1, stretch: 1.06 });
      yield 0.14;
      layer.wants({ stomp: 0, stretch: 0.88 });
      m.jolt(0.9);
      m.around.sound('step', 1);
      m.around.signs.add('puff', m.toWorld(-0.12, 0.03), { vx: -0.45 * m.facing, vy: 0.22, size: 0.06 });
      yield 0.2;
    }
    // and it waits, arms folded, looking at you
    layer.plain();
    layer.looks(TEARY);
    layer.wants({ look: you, hands: 'cross', stretch: 0.96, wide: 1.04 });
    yield 2 + m.random() * 1.5;
    yield* sideEye(layer, rival);
    if (n % 2) {
      const facing = m.turn.towards;
      yield* turnTo(m, layer, -facing);
      yield 0.5;
      yield* turnTo(m, layer, facing);
    }
  }
}

/** The script for it, and the face it keeps meanwhile. */
export const moping = (which: Moping, m: Mover, sees: Sees): Script => (which === 'sulk' ? sulking : seeking)(m, m.layers.mood, sees);
