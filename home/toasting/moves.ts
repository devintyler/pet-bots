// The creatures' little moves for the marshmallow, written as the game's acts are (draw/acts/): scripts that ask the soft
// body for a pose and a face, and leave the moving to its springs. The world does not send them: it keeps the creatures
// sitting while a marshmallow is toasted (world/toasting.ts), and the page plays these on its own stage as the act `wait`
// with words such as "marsh:blow" (`install`): only for these words; every other act is performed as the game performs it.
import { PERFORMANCES } from '../../draw/acts/index.ts';
import type { Performance, Play } from '../../draw/acts/play.ts';
import { HAPPY, SMUG, giggle, talk } from '../../draw/motion/moves.ts';
import type { Mover } from '../../draw/motion/mover.ts';
import type { Vec } from '../../draw/motion/pose.ts';
import type { Layer, Script } from '../../draw/motion/script.ts';
import type { Choices, Move } from '../../shared/toasting.ts';

/** What the moves need from the page. */
export type Context = {
  choices: () => Choices;
  /** Where the marshmallow is, in the world; null when there is none to look at. */
  marsh: () => Vec | null;
  /** The end of the stick, where the marshmallow was. */
  tip: () => Vec | null;
  /** How toasted it is: 0 white, 0.6 golden, 1 black. */
  toasted: () => number;
  /** Does it hold the stick in its mouth (a four-legged one)? Then it lays it down to blow on it and eat it, and bends to it. */
  mouth: (m: Mover) => boolean;
  /** A sound of the marshmallow's own (noises.ts): breath, a hum, a gulp. */
  cue: (what: 'blow' | 'big-blow' | 'fan' | 'hum' | 'gulp' | 'yuck', m: Mover, strength: number) => void;
};

/** Breath from its mouth towards the marshmallow: a few little puffs that fly there and fade. */
function breathe(m: Mover, to: Vec | null, much: number): void {
  const f = m.bones.face, from = m.facePoint(0, f.mouthY);
  const aim = to ?? m.toWorld(1, m.tall * 0.6);
  const dx = aim.x - from.x, dy = aim.y - from.y, far = Math.max(0.05, Math.hypot(dx, dy));
  for (let i = 0; i < Math.round(3 + 3 * much); i++) {
    // fast enough to get there (across the fire, from the friend) before it fades: a sign without weight slows down by
    // itself, and goes about speed / 2.2 far in all (draw/motion/signs.ts)
    const speed = Math.max((0.9 + 0.5 * m.random()) * (0.8 + 0.6 * much), far * 2.3 * (0.9 + 0.2 * m.random()));
    m.around.signs.add('puff', { x: from.x + (dx / far) * 0.04, y: from.y + (dy / far) * 0.04, z: from.z + 0.1 }, {
      vx: (dx / far) * speed + (m.random() - 0.5) * 0.2, vy: (dy / far) * speed + (m.random() - 0.5) * 0.2,
      size: (0.03 + 0.025 * m.random()) * (0.8 + 0.7 * much), life: far > 0.8 ? 0.8 : 0.45 + 0.2 * much, delay: i * 0.035, color: [0.97, 0.97, 1],
    });
  }
}

const WIDE_EYES = { up: 1, low: 1, pupil: 0.55, shine: 1.8, open: 0.9, wide: 0.7, brow: 1, browUp: 0.9, mouth: -0.1, squeeze: 0 };
const SCARED = { up: 1, low: 1, pupil: 0.6, shine: 1.5, open: 0.55, wide: 0.9, brow: 1, browUp: 0.85, slope: -0.35, mouth: -0.7, blush: 1.2 };

/** Cheeks full, then a long breath out at the marshmallow, again and again. `much`: how hard. */
function* blowing(m: Mover, layer: Layer, c: Context, left: () => number, much: number, lean = 0.06): Script {
  if (c.mouth(m) && c.toasted() < 0.7) layer.wants({ bend: 0.3, headA: 0.25 }); // to the one laid down in front of it
  for (let i = 0; left() > 0.45; i++) {
    layer.wants({ stretch: 1.07, lean: -0.02, look: c.marsh, earUp: 0.3 });
    layer.looks({ puff: 1.2, pout: 0.6, open: 0, up: 1, low: 0.9, pupil: 0.8, brow: 1, browUp: 0.3 });
    yield 0.28;
    layer.wants({ stretch: 0.93, lean, look: c.marsh });
    layer.looks({ puff: 0.15, pout: 1, open: 0.32, wide: 0.42, up: 0.75, low: 0.7 });
    c.cue('blow', m, much);
    breathe(m, c.marsh(), much);
    yield 0.42;
  }
}

const SCRIPTS: Record<Move, (p: Play, c: Context) => Script> = {
  /** Delighted with it: eyes big and shining on the marshmallow, a little bounce. */
  *admire({ m, layer }, c) {
    layer.wants({ look: c.marsh, stretch: 1.06, earUp: 0.5 });
    layer.looks({ pupil: 1.3, shine: 1.7, mouth: 1.25, open: 0.35, wide: 1.2, blush: 1.4 });
    m.jolt(-0.6);
    yield 0.25;
    for (let i = 0; i < 2; i++) {
      layer.wants({ stretch: 0.95 });
      yield 0.14;
      layer.wants({ stretch: 1.06 });
      yield 0.14;
    }
  },
  /** Holding it over the fire, eyes on it, content; a small wiggle and a hum now and then. Held closer, it leans in. */
  *toast({ m, layer, left }, c) {
    const hold = c.choices().hold, lean = hold === 'C' ? 0.2 : hold === 'B' ? -0.03 : 0.07;
    for (let i = 0; left() > 0.1; i++) {
      layer.wants({ look: c.marsh, lean, headX: hold === 'C' ? 0.35 : 0.1, offer: hold === 'C' ? 0.5 : 0.3, lift: hold === 'B' ? 0.12 : 0, earUp: 0.2 });
      layer.looks({ low: 0.72, mouth: 1.15, open: 0.08, pupil: 1.18, shine: 1.35, blush: 1.15 });
      yield 1.1 + m.random() * 0.4;
      if (i % 2 === 1) c.cue('hum', m, 0.5);
      layer.wants({ stretch: 0.97, headA: 0.06 });
      layer.looks({ ...HAPPY, mouth: 1.2, open: 0.2 });
      yield 0.22;
      layer.wants({ stretch: 1.02, headA: -0.03 });
      yield 0.22;
      layer.drop('headA', 'stretch');
    }
  },
  /** It turns to its friend (or to you) and talks, while the marshmallow goes on browning. */
  *chat({ m, layer, cast, left }, c) {
    const friend = cast.mover('friend');
    const at = () => friend?.headPoint() ?? cast.watcher(m);
    layer.wants({ look: at, lean: 0, headA: -0.05 });
    layer.looks({ ...HAPPY, mouth: 1.2, blush: 1.2 });
    yield 0.3;
    layer.looks({ up: 1, low: 0.85, mouth: 1.1, blush: 1.2 });
    yield* talk(m, layer, Math.max(0.8, left() - 0.6));
    layer.wants({ look: at });
    layer.looks({ ...HAPPY, mouth: 1.25, open: 0.3, blush: 1.3 });
    void c;
    yield left();
  },
  /** Wide eyes, a start, ears up. */
  *gasp({ m, layer }, c) {
    layer.wants({ look: c.marsh, stretch: 1.16, earUp: 0.9, lean: -0.08 });
    layer.looks(WIDE_EYES);
    m.sign('bang', 1, { size: 0.13, spread: 0.05, vx: 0 });
    m.jolt(1.3);
    m.around.sound('bang', 0.6);
    yield 0.5;
    layer.wants({ stretch: 1.08 });
    layer.looks({ ...WIDE_EYES, open: 0.5, wide: 0.45 });
  },
  /** Puffing at it: to cool a golden one, or at a flame. */
  *blow({ m, layer, left }, c) {
    const flame = c.toasted() > 0.7;
    yield* blowing(m, layer, c, left, flame ? 0.8 : 0.45);
    layer.plain();
    layer.wants({ look: c.marsh });
    layer.looks(flame ? SCARED : { pupil: 1.2, shine: 1.4, mouth: 1.1 });
  },
  /** It shakes the stick about, scared, drops of sweat flying. */
  *panic({ m, layer, left }, c) {
    layer.looks(SCARED);
    m.sign('drop', 2, { spread: 0.7, size: 0.06 });
    for (let i = 0; left() > 0.1; i++) {
      const s = i % 2 ? 1 : -1;
      layer.wants({ lean: 0.1 * s, headA: -0.1 * s, armOut: 0.6, stretch: 1.05, earUp: 0.6, look: c.marsh });
      if (i % 4 === 0) m.sign('drop', 1, { spread: 0.8, size: 0.05 });
      if (i % 3 === 0) m.around.sound('shake', 0.4);
      yield 0.11;
    }
  },
  /** Bite after bite (the story says when, and how much is left), and chewing. Happy with a golden one. */
  *eat({ m, layer, left }, c) {
    const good = c.toasted() < 0.9, low = c.mouth(m) ? { bend: 0.75, headA: 0.55, headY: -0.25, lean: 0.25 } : {};
    yield 0.2;
    for (let i = 0; left() > 0.4; i++) {
      layer.wants({ look: c.marsh, headA: 0.12, lean: 0.07, stretch: 1.03, ...low });
      layer.looks({ open: 1.1, wide: 1.2, up: good ? 0.6 : 1, low: good ? 0.6 : 1, pupil: 1.1 });
      yield 0.22;
      m.jolt(0.35);
      m.around.sound('munch', 0.7);
      for (let k = 0; k < 4; k++) {
        const p = c.marsh() ?? m.facePoint(0, m.bones.face.mouthY);
        m.around.signs.add('crumb', p, { vx: (m.random() - 0.5) * 0.9, vy: 0.3 + m.random() * 0.5, fall: 5.5, size: 0.012 + m.random() * 0.012, life: 0.8, color: good ? [0.97, 0.88, 0.7] : [0.15, 0.1, 0.08] });
      }
      for (let k = 0; k < 2; k++) {
        layer.wants({ stretch: 0.96, headA: 0.04, lean: 0.02, ...low });
        layer.looks({ open: 0.05, wide: 1.25, blush: good ? 1.5 : 0.9, ...(good ? HAPPY : { up: 0.85, low: 0.85 }) });
        yield 0.13;
        layer.wants({ stretch: 1.02, headA: -0.02, ...low });
        layer.looks({ open: 0.28, wide: 0.9 });
        yield 0.13;
      }
    }
    c.cue('gulp', m, 0.6);
    layer.looks(good ? { ...HAPPY, mouth: 1.25, blush: 1.7 } : { up: 0.9, low: 0.9, mouth: 0.2 });
  },
  /** The face one pulls at a burnt one: eyes screwed shut, mouth down, a shudder; carefree, it is soon over. */
  *yuck({ m, layer }, c) {
    c.cue('yuck', m, 0.7);
    layer.looks({ squeeze: 1, mouth: -1.1, pout: 1, wide: 1.3, open: 0.2, blush: 1.5, brow: 1, tilt: 0.45 });
    m.sign('scribble', 1, { size: 0.11, spread: 0.1, vx: 0 });
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1;
      layer.wants({ headA: 0.16 * s, lean: -0.03, stretch: 0.9, earUp: -0.5 });
      yield 0.09;
    }
    layer.wants({ headA: 0, stretch: 0.94 });
    layer.looks({ squeeze: 0.6, mouth: -0.8, pout: 0.6, open: 0.1, tilt: 0.3, brow: 1 });
    yield 0.5;
  },
  /** A happy wiggle: side to side, eyes shut in a smile, a star or two. */
  *wiggle({ m, layer, left }) {
    m.sign('star', 2, { spread: 0.7 });
    for (let i = 0; left() > 0.3; i++) {
      const s = i % 2 ? 1 : -1;
      layer.wants({ lean: 0.13 * s, headA: -0.18 * s, stretch: i % 2 ? 1.06 : 0.93, armOut: 0.8, earUp: 0.5, tail: 0.6 });
      layer.looks({ ...HAPPY, mouth: 1.3, open: i % 3 ? 0.45 : 0.15, blush: 1.7 });
      if (i % 2) m.around.sound('dance', 0.5);
      if (i === 3) m.sign('heart', 1, { size: 0.09 });
      yield 0.19;
    }
    layer.plain();
    layer.looks({ ...HAPPY, mouth: 1.2, blush: 1.5 });
  },
  /** A sad look at the empty stick: a tear, ears down, a sigh. */
  *sad({ m, layer, left }, c) {
    layer.wants({ look: c.tip, bend: 0.12, headA: 0.12, earUp: -0.8, stretch: 0.92 });
    layer.looks({ pupil: 1.35, shine: 1.6, tear: 1, brow: 1, tilt: -0.75, browUp: 0.16, slope: -0.5, mouth: -1.1, wide: 0.75, open: 0.08, blush: 1.1 });
    yield 0.7;
    const { eyeSpread, eyeY, eyeSize } = m.bones.face;
    m.around.signs.add('tear', m.facePoint(eyeSpread, eyeY - eyeSize * 1.2), { vx: 0.05 * m.facing, vy: 0.05, size: 0.05, fall: 3.2, floor: m.spot.ground, life: 1.6 });
    m.around.sound('sigh', 0.6);
    layer.wants({ stretch: 0.88 });
    yield 0.6;
    layer.wants({ stretch: 0.92 });
    yield Math.max(0, left() - 0.4);
  },
  /** It looks at the black thing it is holding: a blink, its head on one side. */
  *stare({ m, layer }, c) {
    layer.wants({ look: c.marsh, headA: 0.14, earUp: -0.1 });
    layer.looks({ up: 0.85, low: 0.85, pupil: 0.9, mouth: 0.1, open: 0, brow: 1, browUp: 0.3 });
    yield 0.5;
    layer.looks({ up: 0, low: 0 });
    yield 0.12;
    layer.looks({ up: 0.85, low: 0.85 });
    yield 0.3;
    m.sign('ask', 1, { size: 0.1, spread: 0.1, vx: 0 });
    layer.wants({ headA: -0.1 });
  },
  /** You put it out: it looks up at you, glad, with a heart. */
  *thanks({ m, layer, cast }) {
    layer.wants({ look: () => cast.watcher(m), stretch: 1.08, earUp: 0.6 });
    layer.looks({ ...HAPPY, mouth: 1.3, open: 0.35, blush: 1.7 });
    m.sign('heart', 1, { size: 0.1 });
    m.around.sound('heart', 0.6);
    m.jolt(-0.6);
    yield 0.6;
  },
  /** The friend leans in to watch: eyes on the marshmallow, curious and glad. */
  *watch({ m, layer, left }, c) {
    for (let i = 0; left() > 0.1; i++) {
      layer.wants({ look: c.marsh, lean: 0.34, headX: 0.6, headY: -0.05, earUp: 0.45, stretch: 1.04 });
      layer.looks({ pupil: 1.28, shine: 1.6, mouth: 1.05, open: 0.12, blush: 1.2, ...(c.toasted() > 0.4 && { mouth: 1.2, open: 0.3 }) });
      yield 1.3 + m.random() * 0.6;
      layer.wants({ stretch: 0.96 });
      yield 0.16;
      layer.wants({ stretch: 1.03 });
      yield 0.16;
    }
  },
  /** The friend is glad for it: arms up, stars, a clap. */
  *cheer({ m, layer, left }, c) {
    m.sign('star', 2, { spread: 0.6 });
    for (let i = 0; left() > 0.2; i++) {
      layer.wants({ look: c.marsh, stretch: i % 2 ? 1.08 : 0.95, armOut: 1.3, hands: i < 4 ? 'up' : 'heart', earUp: 0.6 });
      layer.looks({ ...HAPPY, mouth: 1.3, open: 0.5, blush: 1.5 });
      if (i % 2 === 0 && i < 4) m.around.sound('clap', 0.5);
      yield 0.18;
    }
  },
  /**
   * The friend helps put it out. A: it blows with the toaster. B: one deep breath, and one big puff. C: it fans the flame
   * with its arms (its wings, if it has them).
   */
  *help({ m, layer, left }, c) {
    const how = c.choices().help;
    layer.wants({ look: c.marsh, lean: 0.28, headX: 0.5, earUp: 0.7 });
    if (how === 'B') {
      layer.wants({ stretch: 1.2, lean: -0.04, wide: 1.08 });
      layer.looks({ puff: 1.6, pout: 0.7, open: 0, brow: 1, browUp: 0.5, up: 1, low: 0.8, pupil: 0.8 });
      yield 0.75;
      layer.wants({ stretch: 0.86, lean: 0.32, wide: 0.95 });
      layer.looks({ puff: 0, pout: 1, open: 0.45, wide: 0.5, up: 0.6, low: 0.6 });
      c.cue('big-blow', m, 1);
      breathe(m, c.marsh(), 1.6);
      yield 0.1;
      breathe(m, c.marsh(), 1.4);
      yield 0.6;
      layer.plain();
      layer.wants({ look: c.marsh, lean: 0.1 });
      layer.looks({ ...HAPPY, mouth: 1.2, blush: 1.3 });
      return;
    }
    if (how === 'C') {
      for (let i = 0; left() > 0.3; i++) {
        const s = i % 2 ? 1 : -1;
        layer.wants({ hands: 'wave', armOut: 1.2 + 0.5 * s, lean: 0.22 + 0.05 * s, stretch: 1.02, look: c.marsh });
        layer.looks({ ...SCARED, mouth: -0.3, open: 0.4 });
        c.cue('fan', m, 0.7);
        const to = c.marsh();
        if (to && i % 2) {
          const from = m.toWorld(m.bones.half + 0.15, m.tall * 0.5);
          for (let k = 0; k < 3; k++) m.around.signs.add('puff', from, { vx: (to.x - from.x) * 1.9, vy: (to.y - from.y) * 1.9 + (m.random() - 0.5) * 0.3, size: 0.035 + 0.025 * m.random(), life: 0.6, delay: k * 0.04, color: [0.97, 0.97, 1] });
        }
        yield 0.16;
      }
      return;
    }
    yield* blowing(m, layer, c, left, 0.8, 0.3);
  },
  /** It laughs, holding its belly (or just shaking with it, with its hands full). */
  *giggle({ m, layer, left }) {
    for (let i = 0; left() > 0.5; i++) yield* giggle(m, layer, 6);
    layer.looks({ ...HAPPY, mouth: 1.2, blush: 1.4 });
  },
  /** A bit is left on its face: its eyes go to it, its tongue comes out (stick.ts draws it) and licks it off, and it is pleased. */
  *lick({ m, layer }) {
    layer.wants({ headA: 0.14, headX: 0.1, look: () => m.facePoint(m.bones.face.eyeSpread * 1.6, m.bones.face.mouthY - 0.1) });
    layer.looks({ aside: 0.7, pupil: 1.1, mouth: 0.6, open: 0.5, wide: 0.75, pout: 0.3 });
    yield 0.35;
    m.around.sound('squish', 0.35);
    layer.wants({ headA: -0.06 });
    yield 0.4;
    layer.looks({ ...HAPPY, aside: 0, open: 0.05, mouth: 1.25, blush: 1.6 });
    m.sign('heart', 1, { size: 0.07 });
    yield 0.5;
  },
  /** The friend leans to the toaster, sorry for it, and sends it a heart. */
  *comfort({ m, layer, cast }) {
    const toaster = cast.mover('toaster');
    layer.wants({ look: () => toaster?.headPoint() ?? null, lean: 0.18, headA: 0.12, earUp: -0.3 });
    layer.looks({ slope: -0.25, mouth: 0.4, pupil: 1.25, shine: 1.5, blush: 1.4, low: 0.85, brow: 1, browUp: 0.2 });
    yield 1.2;
    m.sign('heart', 1, { size: 0.09 });
    m.around.sound('purr', 0.5);
    layer.wants({ stretch: 0.96 });
    yield 0.4;
    layer.wants({ stretch: 1 });
  },
};

/** What the page knows, for one creature: its marshmallow (as toaster or friend). */
export type Sources = { [K in Exclude<keyof Context, 'mouth' | 'cue'>]: (m: Mover) => ReturnType<Context[K]> } & Pick<Context, 'mouth' | 'cue'>;
/**
 * From now on, on this page, the act `wait` with words "marsh:<move>" plays that move; any other act as before. A move that
 * is through keeps its last pose and face until the next act comes.
 */
export function install(from: Sources): void {
  const plain = PERFORMANCES.wait;
  const ours: Performance = function* (p) {
    const move = p.act.words?.startsWith('marsh:') ? (p.act.words.slice(6) as Move) : null;
    if (!move || !SCRIPTS[move]) return yield* plain(p);
    const m = p.m, c: Context = { choices: () => from.choices(m), marsh: () => from.marsh(m), tip: () => from.tip(m), toasted: () => from.toasted(m), mouth: from.mouth, cue: from.cue };
    yield* SCRIPTS[move](p, c);
    for (;;) yield 1;
  };
  PERFORMANCES.wait = ours;
}
export const wordsFor = (move: Move): string => `marsh:${move}`;
