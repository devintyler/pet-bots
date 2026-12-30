import { id, maybe, moment, object, oneOf } from './check.ts';
import type { Typed } from './check.ts';
// Toasting a marshmallow by the fire in the old tree: what happens when, as plain steps. The world decides who toasts,
// whether a friend watches, which ending and when it begins (world/toasting.ts), and keeps them busy for as long as these
// steps last; the page plays them (home/toasting/, and the samples in home/marsh/): the creatures' moves are little scripts,
// the marshmallow is drawn there, the sounds are made there. Not a saved format: nothing of it is kept.
//
// One play is about 18 seconds. The marshmallow appears on the stick, is held over the fire and browns; then one of three
// endings (docs/notes/marshmallow.md): golden (blown on, eaten, a happy wiggle, a bit left on its face); it catches fire and is
// saved (wide eyes, puffing, the friend helps, it eats the black one and pulls a face); it catches fire and is lost (it drops
// into the fire, a sad look at the empty stick). With nobody there the creature tries alone, and the owner may tap the flame.

export const ENDINGS = ['golden', 'saved', 'lost'] as const;
export type Ending = (typeof ENDINGS)[number];

/**
 * One marshmallow being toasted now. `starts`: when the steps below begin (on the world's clock). `friend`: who watches and helps,
 * sitting beside it. `rescued`: when the owner tapped the flame and put it out (alone only): from then on it ends as `rescue`.
 */
export const ToastNow = object({ who: id(), friend: maybe(id()), ending: oneOf(ENDINGS, 'golden'), starts: moment(), rescued: maybe(moment()) });
export type ToastNow = Typed<typeof ToastNow>;
/** The steps of one toasting, from its start: a rescue by the owner included. */
export function stepsOf(t: ToastNow, c: Choices = PICKED): Step[] {
  const steps = plan(t.ending, !!t.friend, c);
  if (t.rescued === undefined) return steps;
  const at = (t.rescued - t.starts) / 1000;
  return [...steps.filter((s) => s.at < at && s.do !== 'tap-help'), ...rescue(at)];
}

/** The matters of taste the owner chooses between: each has two or three versions (choices.ts says what they are). */
export type Choices = { hold: 'A' | 'B' | 'C'; brown: 'A' | 'B' | 'C'; burn: 'A' | 'B'; help: 'A' | 'B' | 'C'; sound: 'A' | 'B' };
export const FIRST: Choices = { hold: 'A', brown: 'A', burn: 'A', help: 'A', sound: 'A' };
/** What the owner picked on the samples (2026-12-30): what the game plays. */
export const PICKED: Choices = { hold: 'C', brown: 'A', burn: 'A', help: 'A', sound: 'A' };

/**
 * The window in which the owner may tap the flame, alone: from when it catches until it is out or falls, in seconds from the
 * start. Null: nothing to tap (golden, or a friend helps).
 */
export function tapWindow(steps: readonly Step[]): { from: number; to: number } | null {
  const on = steps.find((s) => s.do === 'tap-help' && s.on), off = steps.find((s) => s.do === 'tap-help' && !s.on);
  return on && off ? { from: on.at, to: off.at } : null;
}

/** How often each ending comes (golden most often). */
export const ODDS: Record<Ending, number> = { golden: 0.6, saved: 0.25, lost: 0.15 };

/**
 * Where the two sit when a friend watches: across the fire from each other, one on each side and a little in front (the owner
 * liked these on the first samples better; I49), the toaster on the side where it is (`left`). The friend is never behind it,
 * and the gap towards the door (60 degrees wide, in front) stays free. `fire` is the middle of the fire, `r` how far from it one
 * sits (`seatFor`).
 */
export function pairSeats(fire: { x: number; z: number }, r: number, left: boolean): { toaster: { x: number; z: number }; friend: { x: number; z: number } } {
  const at = (deg: number) => ({ x: fire.x + Math.cos((deg * Math.PI) / 180) * r, z: fire.z + Math.sin((deg * Math.PI) / 180) * r });
  return left ? { toaster: at(138), friend: at(42) } : { toaster: at(42), friend: at(138) };
}

/** Where the marshmallow is held: over the fire, shown in front of the face, up by the mouth to blow on, at the mouth, shaken. */
export type Pose = 'rest' | 'over' | 'show' | 'blow' | 'mouth' | 'shake';
export type Who = 'toaster' | 'friend';
/** The creatures' own little moves (moves.ts). */
export const MOVES = ['admire', 'toast', 'chat', 'gasp', 'blow', 'panic', 'eat', 'yuck', 'wiggle', 'sad', 'watch', 'help', 'cheer', 'giggle', 'comfort', 'thanks', 'stare', 'lick'] as const;
export type Move = (typeof MOVES)[number];

export type Step =
  | { at: number; do: 'appear' } // the marshmallow is on the stick, with a little pop
  | { at: number; do: 'pose'; pose: Pose; seconds: number } // the stick goes there in so many seconds
  | { at: number; do: 'move'; who: Who; move: Move; seconds: number }
  | { at: number; do: 'toast'; to: number; seconds: number } // browns to this (0 white, 0.6 golden, 1 black)
  | { at: number; do: 'turn' } // turned on the stick, so that the other side browns (browning B)
  | { at: number; do: 'golden' } // it is just right
  | { at: number; do: 'catch' } // it bursts into flame
  | { at: number; do: 'flame'; to: number; seconds: number } // the flame grows or shrinks (1 full)
  | { at: number; do: 'out' } // the flame is out: a wisp of smoke
  | { at: number; do: 'drop' } // it slides off and falls into the fire
  | { at: number; do: 'bite'; left: number } // so much of it is left after this bite
  | { at: number; do: 'lick' } // the bit left on its face is licked off
  | { at: number; do: 'say'; who: Who; words: string; feel: 'happy' | 'joy' | 'surprised' | 'scared' | 'sad' | 'curious' | 'calm' }
  | { at: number; do: 'tap-help'; on: boolean } // from now on (or no longer) the owner may tap the flame
  | { at: number; do: 'end' };

/** How long the toasting takes, from when it is over the fire until it is just right. */
const TOASTING = 7;

/** Everything up to the moment it is golden, or catches fire: the same start for all three endings. */
function start(ending: Ending, friend: boolean, c: Choices): { steps: Step[]; at: number } {
  const steps: Step[] = [
    { at: 0.4, do: 'appear' },
    { at: 0.4, do: 'move', who: 'toaster', move: 'admire', seconds: 1.5 },
    { at: 0.4, do: 'pose', pose: 'show', seconds: 0.5 },
    { at: 0.7, do: 'say', who: 'toaster', words: 'Ooh!', feel: 'joy' },
    { at: 2.0, do: 'pose', pose: 'over', seconds: 1.1 },
    { at: 2.0, do: 'move', who: 'toaster', move: 'toast', seconds: TOASTING + 1 },
  ];
  if (friend) steps.push({ at: 2.6, do: 'move', who: 'friend', move: 'watch', seconds: TOASTING + 0.8 });
  const over = 3.1; // it is over the fire
  const burns = ending !== 'golden';
  // it browns slowly to golden; for the two that burn it is held on a little too long, while the toaster looks away
  steps.push({ at: over, do: 'toast', to: 0.6, seconds: TOASTING });
  if (c.brown === 'B') for (const t of [2.2, 4.4]) steps.push({ at: over + t, do: 'turn' });
  if (!burns) return { steps, at: over + TOASTING };
  // the toaster is talking to its friend (or looking about), and it goes on browning
  steps.push({ at: over + 4.4, do: 'move', who: 'toaster', move: 'chat', seconds: 2.4 });
  if (friend) steps.push({ at: over + 4.6, do: 'say', who: 'toaster', words: 'Is warm, yes?', feel: 'happy' });
  const caught = over + 6.6;
  steps.push({ at: over + 5, do: 'toast', to: 0.88, seconds: caught - over - 5 });
  return { steps, at: caught };
}

/** A play from the beginning: what happens, step by step, in the order of time. */
export function plan(ending: Ending, friend: boolean, c: Choices): Step[] {
  const { steps, at: t } = start(ending, friend, c);
  if (ending === 'golden') steps.push(...golden(t, friend));
  else steps.push(...caught(t, ending, friend, c));
  return steps.sort((a, b) => a.at - b.at);
}

/** Just right: out of the fire, a happy sound, blown on, eaten in three bites, a bit left on its face, a wiggle. */
function golden(t: number, friend: boolean): Step[] {
  const s: Step[] = [
    { at: t, do: 'golden' },
    { at: t, do: 'pose', pose: 'show', seconds: 0.6 },
    { at: t, do: 'move', who: 'toaster', move: 'admire', seconds: 1.2 },
    { at: t + 0.3, do: 'say', who: 'toaster', words: 'Mmm!', feel: 'joy' },
    { at: t + 1.2, do: 'pose', pose: 'blow', seconds: 0.4 },
    { at: t + 1.2, do: 'move', who: 'toaster', move: 'blow', seconds: 1.6 },
    ...eat(t + 3, [0.62, 0.28, 0]),
    { at: t + 5.6, do: 'pose', pose: 'rest', seconds: 0.6 },
    { at: t + 5.4, do: 'move', who: 'toaster', move: 'wiggle', seconds: 2.4 },
    { at: t + 5.6, do: 'say', who: 'toaster', words: 'Yummy!', feel: 'joy' },
    // a few seconds after the last bite the bit left on its face is licked off (I50)
    { at: t + 7.9, do: 'move', who: 'toaster', move: 'lick', seconds: 1.3 },
    { at: t + 8.3, do: 'lick' },
    { at: t + 9.4, do: 'end' },
  ];
  if (friend) s.push({ at: t + 0.2, do: 'move', who: 'friend', move: 'cheer', seconds: 2 }, { at: t + 2.3, do: 'move', who: 'friend', move: 'watch', seconds: 3 }, { at: t + 5.8, do: 'move', who: 'friend', move: 'giggle', seconds: 1.6 });
  return s;
}

/** Bites at these moments, each leaving so much. The first leaves a bit on its face. */
function eat(t: number, left: number[]): Step[] {
  return [
    { at: t, do: 'pose', pose: 'mouth', seconds: 0.35 },
    { at: t, do: 'move', who: 'toaster', move: 'eat', seconds: 0.75 * left.length + 0.6 },
    ...left.map((l, i): Step => ({ at: t + 0.45 + i * 0.75, do: 'bite', left: l })),
  ];
}

/**
 * It catches fire. Saved: the friend helps blow it out (alone: it puffs and waves until it is out). Lost: it drops into the
 * fire. Alone, the owner may tap the flame until then (`rescue`).
 */
function caught(t: number, ending: 'saved' | 'lost', friend: boolean, c: Choices): Step[] {
  const s: Step[] = [
    { at: t, do: 'catch' },
    { at: t, do: 'flame', to: 1, seconds: 0.5 },
    { at: t, do: 'move', who: 'toaster', move: 'gasp', seconds: 0.9 },
    { at: t + 0.1, do: 'say', who: 'toaster', words: 'Eep!', feel: 'surprised' },
    { at: t + 0.7, do: 'pose', pose: 'blow', seconds: 0.4 },
  ];
  if (friend) s.push({ at: t + 0.15, do: 'move', who: 'friend', move: 'gasp', seconds: 0.8 });
  else s.push({ at: t + 0.6, do: 'tap-help', on: true });
  const help = t + 1.1;
  if (ending === 'saved') {
    if (friend) {
      // the friend leans in and helps (help A: both blow; B: the friend alone, one big puff; C: the friend fans it)
      const long = c.help === 'B' ? 1.9 : 2.2;
      s.push({ at: help, do: 'move', who: 'friend', move: 'help', seconds: long });
      s.push({ at: help, do: 'move', who: 'toaster', move: c.help === 'A' ? 'blow' : 'panic', seconds: long });
      if (c.help === 'B') s.push({ at: help + 1.2, do: 'flame', to: 0, seconds: 0.25 });
      else s.push({ at: help + 0.4, do: 'flame', to: 0.6, seconds: 0.4 }, { at: help + 1.2, do: 'flame', to: 0.3, seconds: 0.4 }, { at: help + 1.8, do: 'flame', to: 0, seconds: 0.3 });
      return [...s, ...afterSaved(help + (c.help === 'B' ? 1.5 : 2.1), friend, false)];
    }
    // alone: it puffs three times, and the flame gives in
    s.push({ at: help, do: 'move', who: 'toaster', move: 'blow', seconds: 2.6 });
    s.push({ at: help + 0.5, do: 'flame', to: 0.7, seconds: 0.4 }, { at: help + 1.4, do: 'flame', to: 0.4, seconds: 0.4 }, { at: help + 2.2, do: 'flame', to: 0, seconds: 0.3 });
    return [...s, ...afterSaved(help + 2.5, friend, false)];
  }
  // lost: puffing and shaking only makes it worse, and it slides off into the fire
  s.push({ at: help, do: 'move', who: 'toaster', move: 'blow', seconds: 1.2 });
  s.push({ at: help + 1.2, do: 'pose', pose: 'shake', seconds: 0.2 }, { at: help + 1.2, do: 'move', who: 'toaster', move: 'panic', seconds: 1.4 });
  if (friend) s.push({ at: help + 0.2, do: 'move', who: 'friend', move: 'help', seconds: 2.2 });
  s.push({ at: help + 0.6, do: 'flame', to: 1.25, seconds: 1.2 });
  const drop = help + 2.6;
  s.push(
    { at: drop, do: 'tap-help', on: false },
    { at: drop, do: 'drop' },
    { at: drop + 0.1, do: 'pose', pose: 'show', seconds: 0.6 },
    { at: drop + 0.6, do: 'move', who: 'toaster', move: 'sad', seconds: 3.4 },
    { at: drop + 1.0, do: 'say', who: 'toaster', words: 'Oh no…', feel: 'sad' },
    { at: drop + 4.2, do: 'pose', pose: 'rest', seconds: 0.9 },
    { at: drop + 5.6, do: 'end' },
  );
  if (friend) s.push({ at: drop + 0.9, do: 'move', who: 'friend', move: 'comfort', seconds: 3.4 });
  return s;
}

/** The flame is out: a wisp of smoke, a stare at the black one, eaten anyway, a face, and a giggle after all. */
function afterSaved(t: number, friend: boolean, byYou: boolean): Step[] {
  const s: Step[] = [
    { at: t, do: 'out' },
    { at: t, do: 'toast', to: 1, seconds: 0.3 },
    { at: t, do: 'tap-help', on: false },
    { at: t + 0.2, do: 'pose', pose: 'show', seconds: 0.5 },
    { at: t + 0.2, do: 'move', who: 'toaster', move: byYou ? 'thanks' : 'stare', seconds: 1.4 },
    ...eat(t + 1.8, [0.45, 0]),
    { at: t + 3.6, do: 'pose', pose: 'rest', seconds: 0.6 },
    { at: t + 3.5, do: 'move', who: 'toaster', move: 'yuck', seconds: 1.6 },
    { at: t + 5.2, do: 'move', who: 'toaster', move: 'giggle', seconds: 1.3 },
    { at: t + 7, do: 'end' },
  ];
  if (byYou) s.push({ at: t + 0.4, do: 'say', who: 'toaster', words: 'Thank you!', feel: 'happy' });
  if (friend) s.push({ at: t + 0.3, do: 'move', who: 'friend', move: 'watch', seconds: 3 }, { at: t + 3.7, do: 'move', who: 'friend', move: 'giggle', seconds: 2.4 });
  return s;
}

/** The owner tapped the flame at `t`: a puff from the finger puts it out, and it ends as when saved, with a thank you. */
export function rescue(t: number): Step[] {
  const out: Step = { at: t, do: 'flame', to: 0, seconds: 0.35 };
  return [out, ...afterSaved(t + 0.4, false, true)].sort((a, b) => a.at - b.at);
}

/** How long a play lasts: up to its end. */
export const lengthOf = (steps: readonly Step[]): number => Math.max(...steps.map((s) => s.at));
