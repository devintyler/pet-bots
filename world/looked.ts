// You have come close to one of them and stayed: after a moment it notices, looks back out of the picture at you, and
// maybe says something. A small moment for the two of you, and a little toward a heart. Followed from further off (`quiet`),
// it counts the same, and it goes on with what it does.
import type { Answer } from '../shared/messages.ts';
import { OWNER } from '../shared/together.ts';
import { grow } from './bonds.ts';
import { LOOKED } from './habits.ts';
import { View } from './ideas.ts';
import { asleep, hatching } from './life.ts';
import type { Life } from './life.ts';
import { chance } from './luck.ts';
import { SECOND } from './state.ts';
import type { Step } from './state.ts';
import { free } from './touched.ts';

export function lookedAt(life: Life, who: string, quiet = false): Answer {
  const c = life.creature(who), w = life.world;
  if (!c) return { ok: false, why: 'nobody here is called that', lines: [] };
  const yes: Answer = { ok: true, lines: [] };
  // Awake and not in your hand, it counts, whether or not it notices.
  if (!c.carried && !asleep(c) && !hatching(c, w.now)) grow(life, c, OWNER, 'looked');
  if (quiet) return yes;
  // In a story, upset, or with something better to do, it does not notice.
  if (c.carried || asleep(c) || c.upset || c.enjoys || hatching(c, w.now) || w.playing?.cast.includes(who) || w.farewell || w.opening || !free(life, c)) return yes;
  c.mood.affection = Math.min(1, c.mood.affection + 0.02); // watching counts
  const v = new View(life, c), shy = c.record.mind.bold < 0.35;
  const steps: Step[] = [
    { do: 'look', stay: 1.5, main: true, ...(shy && { how: 'secretly' }), ...v.feel(shy ? 'shy' : 'curious') },
    ...v.say('watcher', undefined, 0.8),
    chance(w.luck, 0.6) ? { do: 'wave', ...v.feel(c.mood.affection > 0.5 ? 'love' : 'happy') } : { do: 'look', ...v.feel(shy ? 'shy' : 'happy') },
    { do: 'look', stay: 3 },
  ];
  c.plan = { idea: LOOKED, steps };
  c.owed = null;
  c.freeAt = w.now + SECOND / 2;
  return yes;
}
