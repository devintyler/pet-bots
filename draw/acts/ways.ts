// Ways of walking, and how a path is walked. Where and when comes from the server; this is only how it looks.
import type { Act } from '../../shared/messages.ts';
import type { How } from '../../shared/verbs.ts';
import { clamp } from '../ink/maths.ts';
import type { Gait } from '../motion/course.ts';
import type { Mover } from '../motion/mover.ts';
import { HAPPY, SMUG } from '../motion/moves.ts';
import type { Ask, FaceAsk } from '../motion/pose.ts';
import type { Script } from '../motion/script.ts';
import type { Play } from './play.ts';

type Style = { ask: Ask; face: FaceAsk };
const STYLES: Partial<Record<How, Style>> = {
  sneaky: { ask: { stretch: 0.78, leg: 0.55, lean: 0.2, earUp: -0.6, armOut: 0.5 }, face: { low: 0.72, up: 0.8 } },
  hurried: { ask: { lean: 0.17, armOut: 0.7 }, face: { open: 0.3, browUp: 0.12, brow: 1 } },
  heavy: { ask: { bend: 0.24, headA: 0.24, stretch: 0.9, earUp: -0.6, armOut: -0.2 }, face: { up: 0.6 } },
  proud: { ask: { lean: -0.14, stretch: 1.12, headA: -0.14, tail: 0.4 }, face: { ...SMUG, wide: 1.3 } },
  bouncy: { ask: {}, face: { ...HAPPY, open: 0.35 } },
};
/** How a verb goes there when nobody has said how. */
const USUAL: Partial<Record<Act['do'], How>> = { hide: 'hurried', scare: 'sneaky', chase: 'hurried', flee: 'hurried', 'run-away': 'hurried', kick: 'hurried', bow: 'heavy' };
const styleOf = (act: Act): How | undefined => act.how && act.how in STYLES ? act.how : USUAL[act.do];

/** On feet, in many hops, or in one leap? */
export function gaitOf(m: Mover, act: Act, length: number, speed: number): Gait {
  const seconds = ((act.arrives - act.starts) / 1000) * speed;
  if (act.do === 'startled' || act.do === 'pushed') {
    // as long in the air as it would be by itself, but never longer than there is time for
    const height = m.hopHeight * (act.do === 'pushed' ? 0.35 : 0.45),
      air = Math.min(2 * Math.sqrt((2 * height) / m.gravity), seconds * 0.8);
    return { kind: 'leap', height: Math.min(height, (m.gravity * air * air) / 8), share: clamp(air / Math.max(seconds, 0.01), 0.2, 0.8) };
  }
  const style = styleOf(act),
    hops = m.record.moves.gait === 'hop' && !m.floats;
  if (!hops && style !== 'bouncy') return { kind: 'walk' };
  const count = Math.max(1, Math.min(Math.round(length / (0.44 * m.bones.size)), Math.floor(seconds / 0.42))),
    air = (seconds / count) * 0.5;
  return { kind: 'hops', count, height: clamp((m.gravity * air * air) / 8, 0.03, m.hopHeight * (style === 'bouncy' ? 0.7 : 0.5)) };
}

/** Everything until it arrives: turning the right way, and walking in style. */
export function* walkThere({ m, layer, act, cast }: Play): Script {
  const course = m.course;
  if (!course) return;
  const how = styleOf(act),
    style = how && STYLES[how],
    hopping = course.gait.kind !== 'walk',
    backwards = act.do === 'startled' || act.do === 'pushed'; // it keeps its eyes on what frightened it
  if (how === 'hurried') m.around.signs.add('puff', m.toWorld(-0.15, 0.04), { vx: -0.5 * m.facing, vy: 0.2, size: 0.07 });
  if (style) {
    const { stretch, leg, ...rest } = style.ask;
    layer.wants(hopping ? rest : style.ask); // hopping needs its own squash
    layer.looks(style.face);
  }
  m.tread = how === 'sneaky' ? 'tiptoe' : how === 'heavy' ? 'thud' : 'step';
  if (act.do === 'chase') layer.wants({ look: () => cast.point(act.to) });
  let glance = 1;
  for (let since = m.time; m.course === course; ) {
    const side = backwards ? 0 : course.side(cast.now());
    if (side) m.turn.to(side < 0 ? -1 : 1);
    if (how === 'sneaky' && m.time - since > 0.55) {
      since = m.time;
      glance = -glance;
      layer.wants({ look: () => m.toWorld(glance * 1.6, 0.5) }); // looking about: does anybody see me?
    }
    yield;
  }
  layer.plain();
}
