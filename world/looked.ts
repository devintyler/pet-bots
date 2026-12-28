// You have come close to one of them and stayed: after a moment it notices, looks back out of the picture at you, and
// maybe says something. A small moment for the two of you. No hearts for it: what raises those is for their rework.
import type { Answer } from '../shared/messages.ts';
import { LOOKED } from './habits.ts';
import { View } from './ideas.ts';
import { asleep, hatching } from './life.ts';
import type { Life } from './life.ts';
import { chance } from './luck.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Step } from './state.ts';
import { free } from './touched.ts';

/** Not more often than this, each one: it stays something that happens, not a button. */
const REST = 5 * MINUTE;

export function lookedAt(life: Life, who: string): Answer {
  const c = life.creature(who), w = life.world;
  if (!c) return { ok: false, why: 'nobody here is called that', lines: [] };
  const yes: Answer = { ok: true, lines: [] };
  // In a story, upset, or with something better to do, it does not notice.
  if (c.carried || asleep(c) || c.upset || c.enjoys || hatching(c, w.now) || w.playing?.cast.includes(who) || w.farewell || w.opening || !free(life, c)) return yes;
  if (w.now - (c.lastTime['looked at'] ?? -Infinity) < REST) return yes;
  c.lastTime['looked at'] = w.now;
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
