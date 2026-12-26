// What can be told of how somebody has grown: the difference between two records of the same creature. The server asks it
// whether there is enough to tell of, and the page to put it into words, so that a sign never comes with nothing to say.
import type { CreatureRecord } from './creature.ts';

export type Change =
  | { what: 'wears'; kind: string } // something new at the neck or on the head
  | { what: 'colour' } // hands and feet have gone towards another colour
  | { what: 'bigger' }
  | { what: 'voice' } // a little lower
  | { what: 'awake' } // the eyes are wider open
  | { what: 'cheer' | 'bold' | 'curious' | 'bounce' | 'tempo'; more: boolean };

/** So much is enough to speak of. A night moves a number by about 0.01, so these take a week or two of nights. */
const MIND = 0.08, MOVES = 0.06, AWAKE = 0.1, PITCH = 0.03, BIGGER = 1.018, COLOUR = 40;

const apart = (a: string, b: string) => Math.hypot(...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));

/** What can be seen comes first. */
export function changes(was: CreatureRecord, now: CreatureRecord): Change[] {
  const all: Change[] = [];
  for (const on of ['top', 'neck'] as const) if (now[on] && now[on].kind !== was[on]?.kind) all.push({ what: 'wears', kind: now[on].kind });
  const limb = (r: CreatureRecord, at: 'hands' | 'paws') => r.colors[at] ?? r.colors.main;
  if (apart(limb(was, 'hands'), limb(now, 'hands')) >= COLOUR || apart(limb(was, 'paws'), limb(now, 'paws')) >= COLOUR) all.push({ what: 'colour' });
  if (now.body.size >= was.body.size * BIGGER) all.push({ what: 'bigger' });
  if (was.eyes.sleepy - now.eyes.sleepy >= AWAKE) all.push({ what: 'awake' });
  if (was.voice.pitch - now.voice.pitch >= PITCH) all.push({ what: 'voice' });
  const traits = [...(['cheer', 'bold', 'curious'] as const).map((what) => [what, now.mind[what] - was.mind[what], MIND] as const), ...(['bounce', 'tempo'] as const).map((what) => [what, now.moves[what] - was.moves[what], MOVES] as const)];
  for (const [what, by, enough] of traits) if (Math.abs(by) >= enough) all.push({ what, more: by > 0 });
  return all;
}
