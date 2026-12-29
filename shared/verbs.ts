// The verbs a scene is made of. One table with five readers: the prompt, the checks, the dice, the world that plays a
// scene, and the page that shows it. It comes from the story test, where the owner preferred scenes made with it.
//
// to:      what the verb points at. A trailing ? means it may be left out.
// needs:   'hold' = must be holding something, 'free' = must have empty hands
// how:     words that change the motion. A word that would change nothing on screen is not offered.
// seconds: about how long it takes on screen at speed 0.7, a short walk there included
// text:    what a model is told
export const WALKS = ['sneaky', 'hurried', 'heavy', 'proud', 'bouncy'] as const;
/**
 * What somebody does who stays where it is for a while (the verb `busy`), so that there is something to see:
 * play     with a thing: the one it holds, or the one beside it
 * tend     makes much of a thing, or of a bit of ground
 * study    goes over a thing again, very closely
 * watch    somebody or something that is going on, and shows what it thinks of it
 * build    a small heap of pebbles and such, in front of itself
 * practise steps, jumps, turns
 */
export const PASTIMES = ['play', 'tend', 'study', 'watch', 'build', 'practise'] as const;
/** Those that need something there: it is handled, patted and looked at, and without it that is done to the air. */
export const HANDLES: readonly string[] = ['play', 'tend', 'study'];
export type Pastime = (typeof PASTIMES)[number];
export const HOWS = [...WALKS, 'secretly', 'hard', 'playful', 'rough', ...PASTIMES] as const;
export type How = (typeof HOWS)[number];
type Target = 'creature' | 'thing' | 'place';
export type VerbRules = {
  to?: { kinds: readonly Target[]; optional?: true };
  about?: 'needed' | 'optional'; // the picture in a bubble
  needs?: 'hold' | 'free';
  how?: readonly How[];
  own?: true; // only by themselves: a model is not told of it and cannot ask for it
  seconds: number;
  text: string;
};
const creature = { kinds: ['creature'] } as const,
  creatureMaybe = { kinds: ['creature'], optional: true } as const,
  thing = { kinds: ['thing'] } as const,
  anything = { kinds: ['creature', 'thing', 'place'] } as const;

export const VERBS = {
  go: { to: anything, how: WALKS, seconds: 3, text: 'walk up to somebody, something or a place' },
  look: { to: anything, how: ['secretly', 'hard'], seconds: 2, text: 'turn and look; secretly = only the eyes move, hard = a long stare' },
  think: { about: 'needed', seconds: 3, text: 'a thought bubble with a picture of `about`' },
  say: { to: creatureMaybe, about: 'optional', seconds: 3, text: 'talk, said to `to`: a picture of `about` in a speech bubble, or a few `words`, or both' },
  nod: { to: creatureMaybe, seconds: 2, text: 'yes' },
  refuse: { to: creatureMaybe, seconds: 2, text: 'no: shakes its head' },
  wave: { to: creatureMaybe, seconds: 2, text: 'hello, or goodbye' },
  take: { to: thing, needs: 'free', how: ['sneaky', 'hurried'], seconds: 4, text: "walk there and pick it up, or pull it out of somebody's hands" },
  give: { to: creature, needs: 'hold', seconds: 4, text: 'walk there and hand over what it holds' },
  show: { to: creature, needs: 'hold', seconds: 3, text: 'hold up what it has, without letting go' },
  put: { to: { kinds: ['creature', 'place'], optional: true }, needs: 'hold', how: ['sneaky', 'hurried'], seconds: 3, text: 'walk there and set down what it holds; without `to` right where it stands' },
  toss: { needs: 'hold', seconds: 3, text: 'throw it up and catch it' },
  kick: { needs: 'hold', seconds: 6, text: 'kick it away, run after it and catch it' },
  inspect: { to: { kinds: ['creature', 'thing'] }, seconds: 4, text: 'go close, sniff and study it from both sides' },
  make: { about: 'optional', needs: 'free', seconds: 9, text: 'sit down to it and make something, which it then holds: a drawing of `about`, or without `about` some small thing, such as a stack of pebbles or a bunch of flowers' },
  eat: { needs: 'hold', own: true, seconds: 5, text: 'eat what it holds, if it is food; then it is gone' },
  guard: { to: thing, seconds: 4, text: 'stand in front of it, hands on hips, until its next beat' },
  chase: { to: creature, seconds: 4, text: 'run after somebody, who runs away' },
  flee: { to: creature, seconds: 4, text: 'run away from somebody' },
  hide: { to: { kinds: ['place'], optional: true }, how: ['sneaky', 'hurried'], seconds: 3, text: 'crouch where one can hide and peek out, until its next beat' },
  scare: { to: creature, seconds: 4, text: 'creep up and jump out, to startle somebody' },
  bump: { to: creature, how: ['playful', 'rough'], seconds: 3, text: 'shove somebody' },
  hug: { to: creature, seconds: 3, text: 'go and hold somebody tight' },
  comfort: { to: creature, seconds: 4, text: 'go and pat somebody' },
  bow: { to: creature, seconds: 4, text: 'go and say sorry' },
  hop: { to: { kinds: ['creature', 'thing', 'place'], optional: true }, seconds: 5, text: 'jump up and down on the spot; with `to`, jump up at something in the air. Best where it is springy, wet or full of leaves' },
  dance: { to: creatureMaybe, seconds: 5, text: 'dance; with `to` they dance together' },
  laugh: { seconds: 2, text: 'laugh, holding its belly' },
  stomp: { seconds: 2, text: 'stamp its feet' },
  sulk: { to: creatureMaybe, seconds: 3, text: 'turn its back, sit down and pout, until its next beat' },
  sit: { seconds: 2, text: 'sit down' },
  nap: { seconds: 4, text: 'yawn and fall asleep where it is, until its next beat' },
  wait: { seconds: 2, text: 'do nothing for a moment' },
  busy: { to: { kinds: ['creature', 'thing', 'place'], optional: true }, how: PASTIMES, own: true, seconds: 30, text: 'go on with something for a while; the act says how long' },
} as const satisfies Record<string, VerbRules>;
export type Verb = keyof typeof VERBS;
export const VERB_NAMES = Object.keys(VERBS) as Verb[];
/** The same table, for code that asks any verb the same questions. */
export const rulesOf = (verb: Verb): VerbRules => VERBS[verb];

/** What the one does to whom something is done. The world starts these by itself; a model cannot ask for them. */
export const ANSWERS = ['attend', 'startled', 'pushed', 'hugged', 'patted', 'receive', 'tug', 'run-away', 'dance-along', 'land', 'wake'] as const;

/** What somebody who sits can do without standing up. The world and the page must agree on it, so it stands here. */
export const SEATED: readonly (Verb | (typeof ANSWERS)[number])[] = ['sit', 'look', 'think', 'say', 'nod', 'refuse', 'wave', 'laugh', 'show', 'toss', 'eat', 'wait', 'busy', 'attend', 'patted'];

export const FEELS = ['calm', 'happy', 'joy', 'love', 'curious', 'surprised', 'proud', 'shy', 'sad', 'scared', 'cross', 'sleepy'] as const;
export type Feel = (typeof FEELS)[number];

/** Added to the picture in a bubble. Without one the bubble shows just the picture: "that one", "I want that". */
/** Pictures for where somebody is going, or for what it will do there; a question may show them too (questions.ts). */
export const AIMS = ['bed', 'water', 'view', 'portal', 'nest', 'gifts', 'play', 'hide', 'shelf', 'shop', 'gate', 'stroll', 'make', 'dance', 'sit', 'love', 'give', 'bath', 'eat'] as const;
export const MARKS = { love: 'a heart', ask: 'a question mark', wow: 'an exclamation mark', no: 'a red cross through it', sad: 'a tear' } as const;
export const MARK_NAMES = Object.keys(MARKS) as (keyof typeof MARKS)[];

// ---- walking: the world plans with it and the page draws it, so it exists once ---------------------------------------

/** How much faster or slower each way of walking is. */
export const WALK_SPEED: Record<(typeof WALKS)[number], number> = { sneaky: 0.62, hurried: 1.9, heavy: 0.55, proud: 0.85, bouncy: 1 };

/** How brisk everybody is on their feet: the one number to turn. The ways of walking keep their differences. */
export const BRISK = 1.6;

/** Seconds on the watcher's clock. `speed` is the owner's setting (0.7): at half speed everything takes twice as long. */
export function walkSeconds(distance: number, record: { body: { size: number }; moves: { tempo: number } }, speed: number, how?: How): number {
  const pace = (0.42 + 0.53 * record.moves.tempo) * record.body.size * BRISK; // per second at speed 1; without BRISK as measured in the visual test
  const style = how && how in WALK_SPEED ? WALK_SPEED[how as keyof typeof WALK_SPEED] : 1.15;
  return distance <= 0 ? 0 : (distance / (pace * style) + 0.4) / speed; // 0.4: setting off and coming to a stop
}
