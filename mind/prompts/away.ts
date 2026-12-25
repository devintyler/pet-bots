// What a model is told when it writes something that happens while nobody watches. The rules, the creatures and the places
// are the same as for an everyday scene (scene.ts); only the end of the question is different: one bigger story, and
// something that can still be found hours later.
import type { SparkBook } from './sparks.ts';

const loose = (s: { things: { heldBy?: string; fixed: boolean }[] }) => s.things.filter((t) => !t.heldBy && !t.fixed).length;

/** Nudges, picked by dice as in sparks.ts. The place to add to when the stories start to look alike. */
export const AWAY: SparkBook = {
  // both
  'pile': { text: 'Things are brought to one place, for a reason that made sense at the time.', when: (s) => loose(s) > 1 },
  'present': { text: 'Something is laid out for the one who watches, to be found later. Choosing it was not easy.', weight: 1.5 },
  'made': { text: 'Something is made with great care, for somebody. It does not look as planned, and is given or laid out all the same.', weight: 0.5 },
  'wrong place': { text: 'A thing ends up in the last place where anybody would put it.' },
  'expedition': { text: 'A long way to the far end of the place, with a thing that had to come along. It is left there as proof.' },
  'waiting': { text: 'Somebody misses the one who watches, does something about it, and is a little sad all the same.', weight: 1.5 },
  'test': { text: 'Something is tried out, properly and more than once, to find out how a thing works. The answer is wrong.' },
  // alone
  'house for a thing': { for: 'alone', text: 'A thing gets a home of its own, and is told to stay there.' },
  'too quiet': { for: 'alone', text: 'It is too quiet, so it makes company for itself out of what there is.' },
  // together
  'quarrel': { for: 'together', text: 'A quarrel over something small. It is not settled at the end, and one can see who won.', weight: 1.5 },
  'hidden': { for: 'together', text: 'One hides a thing from another, who looks for it everywhere else.', when: (s) => s.points.some((p) => p.hide) },
  'work': { for: 'together', text: 'They do a big piece of work together, and each believes to have done most of it.' },
  'game': { for: 'together', text: 'A game with rules that change on the way. The thing that was played with is left where it ended.' },
  'keeper': { for: 'together', text: 'One is made the keeper of a thing, and takes that far too seriously.' },
};

export const awayMoment = (hours: number): string => `**Nobody is watching**
The one who watches has been gone for about ${Math.max(1, Math.round(hours))} hours, and sees nothing of this. When they come back they find what is left of it, and can read your \`why\`. So this once:
- Something bigger happens than in an everyday scene: about 14 to 20 beats, also for one alone.
- **It leaves a trace.** At the end at least one thing lies somewhere else than before, set down with \`put\` at a place, and not picked up again. Somebody who finds it there should wonder how it got there. A thing that was there already, in a surprising place or laid out on the flat stone, is a good trace. Something newly made (\`make\`) is a rare one.
- It need not end well. Somebody may still be cross or sad about it hours later. By and by it passes.
- Nobody talks to the one who watches, waves at them or shows them anything: they are not there. The creatures may miss them.
- \`why\` is the story itself, as one would tell it afterwards to the one who watches, who is "you" there: past tense, one or two plain sentences, at most 180 characters. Only what the beats show, with names, and without saying what it means.`;
