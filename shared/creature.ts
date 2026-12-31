// The creature record: everything that makes a creature look, move and sound the way it does. Opus writes it, `mend`
// repairs it, and `draw/` turns it into a living drawing. Nothing else defines a creature.
//
// The words below are what the drawing code can draw. A new word is added here and in `draw/` together (see README.md).
import { colour, finish, list, maybe, mend, moment, number, object, oneOf, shorthand, text, whole, yesNo, id } from './check.ts';
import type { Format, Result, Typed } from './check.ts';

export const PLANS = ['blob', 'biped', 'quad', 'float'] as const; // blob = head and body in one
export const SHAPES = ['pear', 'egg', 'round', 'gumdrop', 'drop', 'loaf', 'bell', 'onion', 'pumpkin', 'triangle', 'topheavy', 'peanut', 'cheeky', 'wide', 'square', 'peach'] as const;
export const SKINS = ['smooth', 'fuzz', 'jelly', 'stone', 'cloud', 'gem', 'wood', 'knit', 'glaze', 'leaf'] as const;
export const SURFACES = [...SKINS, 'petal', 'horn', 'glow', 'metal', 'night'] as const; // for parts and items
export const PATTERNS = ['spots', 'freckles', 'bands', 'stripes', 'belly', 'dip', 'cap', 'patches', 'rings', 'stars', 'scales', 'checks', 'cracks', 'swirls'] as const;
export const EYES = ['button', 'glossy', 'iris', 'glow'] as const;
export const PUPILS = ['round', 'slit', 'bar', 'star', 'heart'] as const;
export const MOUTHS = ['smile', 'cat', 'beak', 'tiny', 'wide', 'wavy', 'fang', 'buck'] as const;
export const NOSES = ['none', 'dot', 'button', 'heart'] as const;
export const CHEEKS = ['none', 'blush', 'dash', 'swirl', 'dots'] as const;
export const EARS = ['round', 'cat', 'bunny', 'floppy', 'leaf', 'fin', 'feather', 'blanket', 'petal'] as const;
export const TOPS = ['sprout', 'flower', 'mushroom', 'horns', 'nubs', 'antlers', 'unicorn', 'crystals', 'flame', 'antenna', 'lure', 'swirl', 'acorn', 'tuft', 'halo', 'cloudlet', 'crown'] as const;
export const BACKS = ['shell', 'wings', 'batwings', 'leafwings', 'spikes', 'mushrooms', 'bud'] as const;
export const TAILS = ['puff', 'long', 'curl', 'leaf', 'fish', 'lizard', 'fox', 'flame', 'star', 'ribbon'] as const;
export const NECKS = ['mane', 'scarf', 'leaves', 'bow'] as const;
export const ARMS = ['nub', 'mitten', 'paw', 'claw', 'leaf', 'fin', 'noodle', 'wing'] as const;
export const LEGS = ['stub', 'paw', 'boot', 'hoof', 'bird', 'root'] as const;
export const HEARTS = ['orb', 'star', 'heart', 'moon', 'gem', 'leaf', 'keyhole'] as const;
export const GAITS = ['step', 'hop', 'slide'] as const; // a `float` body floats, whatever its gait says
export const VOICES = ['chirp', 'coo', 'squeak', 'hum', 'growl', 'chime'] as const;

/**
 * What the owner has set by ear on top of a voice, each left at rest unless said. Not written by a model: a creature has
 * this only if somebody tuned it. `home/babble.ts` and `home/voices.ts` say what each does.
 */
export const Tuned = object({
  pitch: number(-14, 14, 0), // halftones
  speed: number(0.6, 1.6, 1), // times
  gaps: number(0, 2, 1), // times: the pauses between words and sentences
  melody: number(0, 2.5, 1), // times: how far the tune moves
  variety: number(0, 1, 0), // how differently one line goes from another
  bright: number(-12, 12, 0), // dB above 2 kHz
  punch: number(-1, 1, 0), // below 0 a gentle start of a syllable, above 0 a snappy one
});
export type Tuned = Typed<typeof Tuned>;

/** A part chosen from a list: a bare word, or a word with a size and a colour. "none" is the same as leaving it out. */
const part = <const W extends string>(words: readonly W[], least = 0.5, most = 1.5) =>
  shorthand(maybe(object({ kind: oneOf(words), size: number(least, most, 1), color: maybe(colour()) })), (data) => {
    const long = typeof data === 'string' ? { kind: data } : data;
    return (long as { kind?: unknown } | null)?.kind === 'none' ? undefined : long;
  });

/** An outline: a word from SHAPES, or 3 to 9 half-widths of its own, from the feet up. */
const outline = (or: (typeof SHAPES)[number]): Format<(typeof SHAPES)[number] | number[]> => {
  const word = oneOf(SHAPES, or);
  const widths = list(number(0.08, 1.4), { least: 3, most: 9 });
  return { ...word, read: (data, where, notes) => (Array.isArray(data) ? widths : word).read(data, where, notes) };
};

/** A part that is in no list: a tapering strip that bends and swings. Lengths are in half-widths of the head or body. */
const ownPart = object({
  on: oneOf(['head', 'body', 'face'], 'body'),
  at: number(-180, 180, 0), // degrees; on head and body 0 is the top, on the face 0 points down
  len: number(0.12, 2.4, 0.6),
  widths: list(number(0, 1.2), { least: 2, most: 9 }), // from the root to the end
  curl: number(-600, 600, 0), // degrees, over the whole length
  count: whole(1, 9, 1),
  spread: maybe(number(4, 340)), // degrees from the first to the last
  both: yesNo(false), // the same on the other side too
  behind: yesNo(true),
  color: maybe(colour()),
  mat: oneOf(SURFACES, 'petal'),
  tip: oneOf(['round', 'point', 'ball', 'star', 'diamond', 'heart'], 'round'),
  tipSize: maybe(number(0.02, 1)),
  tipColor: maybe(colour()),
  tipMat: oneOf(SURFACES, 'smooth'),
  wobble: number(0, 1, 0.5), // 0 stiff, 1 loose
});

/** So many parts of its own a creature is made with. */
export const MOST_OWN = 4;

const written = object({
  name: text(24),
  note: text(200, 'Nobody knows yet.'), // one or two short sentences: the little story in the idea
  body: object({ plan: oneOf(PLANS, 'blob'), shape: outline('pear'), tall: number(0.6, 1.7, 1), size: number(0.72, 1.3, 1) }),
  head: object({ shape: outline('wide'), size: number(0.7, 1.3, 1) }), // a blob has none, and ignores this
  skin: oneOf(SKINS, 'smooth'),
  colors: object({
    main: colour(),
    second: colour(),
    accent: colour(),
    fade: maybe(colour()), // towards the feet
    paws: maybe(colour()),
    hands: maybe(colour()),
  }),
  pattern: list(
    shorthand(
      object({ kind: oneOf(PATTERNS), color: maybe(colour()), scale: number(0.5, 2.2, 1), where: oneOf(['all', 'body', 'head', 'limbs'], 'all') }),
      (data) => (typeof data === 'string' ? { kind: data } : data),
    ),
    { most: 2 },
  ),
  eyes: object({
    kind: oneOf(EYES, 'glossy'),
    count: whole(1, 3, 2),
    size: number(0.6, 1.5, 1),
    spread: number(0.6, 1.5, 1),
    height: number(-1, 1, 0),
    tall: number(0.75, 1.4, 1.05),
    pupil: oneOf(PUPILS, 'round'),
    color: maybe(colour()),
    sleepy: number(0, 1, 0),
    follow: oneOf(['face', 'pupils'], 'face'), // what turns towards the thing it looks at: the whole face, or only the pupils
  }),
  mouth: oneOf(MOUTHS, 'smile'),
  nose: oneOf(NOSES, 'none'),
  muzzle: yesNo(false),
  cheeks: oneOf(CHEEKS, 'blush'),
  ears: part(EARS),
  top: part(TOPS),
  back: part(BACKS),
  tail: part(TAILS),
  neck: part(NECKS),
  arms: oneOf(ARMS, 'nub'),
  armLength: number(0.7, 1.7, 1),
  legs: oneOf(LEGS, 'stub'),
  legLength: number(0.6, 1.8, 1),
  heart: part(HEARTS, 0.5, 1.4), // a light in the chest
  own: list(ownPart, { most: MOST_OWN + 1 }), // the one more is only for what a matching look borrows (studio/forms.ts)
  moves: object({ weight: number(0, 1, 0.5), bounce: number(0, 1, 0.5), tempo: number(0, 1, 0.5), gait: oneOf(GAITS, 'step') }),
  mind: object({ bold: number(0, 1, 0.5), cheer: number(0, 1, 0.6), curious: number(0, 1, 0.5) }),
  voice: maybe(
    object({ kind: oneOf(VOICES, 'chirp'), pitch: number(0, 1, 0.5), speed: number(0, 1, 0.5), wobble: number(0, 1, 0.3), tuned: maybe(Tuned) }),
  ),
});

/** A checked record. It always has a voice: without one in the record, big and heavy sounds low, quick talks fast. */
export const CreatureRecord = finish(written, (r) => ({ ...r, voice: r.voice ?? voiceFor(r) }));
export type CreatureRecord = Typed<typeof CreatureRecord>;

function voiceFor({ body, moves, mind }: Typed<typeof written>): NonNullable<Typed<typeof written>['voice']> {
  const big = (body.size - 0.72) / (1.3 - 0.72);
  const kind = moves.weight > 0.7 ? 'growl' : moves.weight < 0.3 ? 'chirp' : mind.cheer < 0.4 ? 'hum' : 'coo';
  const two = (n: number) => Math.round(n * 100) / 100;
  return { kind, pitch: two(1 - (big + moves.weight) / 2), speed: moves.tempo, wobble: two(0.15 + moves.bounce * 0.3) };
}

/** For what a model wrote. Whoever calls this keeps the repairs: they tell which words the guide should explain better. */
export const mendCreature = (data: unknown): Result<CreatureRecord> => mend(CreatureRecord, data);

/**
 * A creature as it is saved, and the only form in which one may enter the world.
 * No creature is shown that was not looked at first: `looked` says who looked at the drawn pictures, and when. Without
 * it the checker refuses the file, so nobody has to remember the rule.
 */
export const CreatureFile = object({
  id: id(),
  record: CreatureRecord,
  looked: object({ by: oneOf(['owner', 'opus', 'session']), at: moment() }),
});
export type CreatureFile = Typed<typeof CreatureFile>;
