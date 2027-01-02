// The pretend model for the colour of a room: answers for free, in a test home, from what code knows (`facts`, never sent). Now and
// then (`mishaps`) it fails as a real one does. It shows that everything round an answer works, not how well a real one puts it.
import { chance, one } from '../../world/luck.ts';
import type { Luck } from '../../world/luck.ts';
import { CallFailed } from '../ask/question.ts';
import type { Asker } from '../ask/question.ts';
import type { RoomMoment } from '../prompts/room.ts';

export function pretendRoom(seed: number, { mishaps = 0, wait = 0 }: { mishaps?: number; wait?: number } = {}): Asker {
  const luck: Luck = { at: seed >>> 0 };
  return async (q) => {
    if (wait) await new Promise((done) => setTimeout(done, wait));
    const m = q.facts as RoomMoment, bad = chance(luck, mishaps);
    if (bad && chance(luck, 0.5)) throw new CallFailed('the pretend model did not answer', { billed: false, again: false });
    const offer = one(luck, m.offers), friend = m.others[0], thing = m.things[0]?.replace(/^(a|an|the) /, '');
    const why = one(luck, [
      `${cap(offer.name)}! Same as ${offer.like.split(',')[0]}.`,
      ...(friend ? [`${cap(offer.name)}. ${friend} will be so jealous!`] : []),
      ...(thing ? [`${cap(offer.name)} goes with my ${thing}. I checked.`] : []),
      `${cap(offer.name)}. I saw it first, so mine.`,
    ]);
    const text = bad ? 'I would love the blue one, thank you!' : JSON.stringify({ colour: offer.name, why });
    const tokens = (s: string) => Math.ceil(s.length / 4);
    return { text, finished: true, usage: { input: tokens(q.rules + q.moment), cacheRead: 0, cacheWrite: 0, output: tokens(text) + 6 } };
  };
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
