// One question of the kind a room's colour asks (mind/room.ts), for a made-up creature: to read before it is switched on, and to prove
// once that the paid way works. No saved world is read.
//
//   node mind/tools/trial-room.ts                       free: writes out exactly what would be sent, and what it could cost
//   node mind/tools/trial-room.ts --one                 the same for a creature whose room was there already: one colour on offer
//   node mind/tools/trial-room.ts --paid --keys FILE    ASKS CLAUDE HAIKU, one call (with --one: that question). Only with the owner's go
//
// After a real answer it says what the game would do with it: the words as they would be said, or why they would not be used.
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { startingSettings } from '../../shared/settings.ts';
import { wholeText } from '../ask/question.ts';
import { MODELS, costOf, worstCase } from '../models.ts';
import { Ledger } from '../money.ts';
import type { RoomMoment } from '../prompts/room.ts';
import { Chooser, roomQuestion } from '../room.ts';
import type { Chosen } from '../room.ts';
import { PAINTS, heardWhy, paintMeant } from '../../world/choosing.ts';

export const EXAMPLE: RoomMoment = {
  name: 'Mim', note: 'A moss-eared thing that hums at stones. Collects what nobody looks at', temper: 'timid, cheerful, very curious', own: 'moss green',
  offers: [
    { name: 'moss green', like: 'the soft moss on the big stone' }, { name: 'leaf green', like: 'new leaves in spring' },
    { name: 'lilac', like: 'the light in the crystal cave' }, { name: 'ember orange', like: 'the embers of the fire in the old tree' },
  ],
  place: 'behind the big mossy stone', things: ['the very good rock', 'the paper boat'], others: ['Pip', 'Thimble', 'Oona'],
};
/** The other form of the question: it had this room, in honey yellow, before rooms were opened. */
export const ONE_COLOUR: RoomMoment = { ...EXAMPLE, offers: [{ name: 'honey yellow', like: 'honey, sunshine on sand' }] };
/** What the game makes of an answer (world/choosing.ts). */
export function used(m: RoomMoment, { colour, why }: Chosen): string {
  const paint = paintMeant(PAINTS.filter((p) => m.offers.some((o) => o.name === p.name)), colour), heard = heardWhy({ luck: { at: 1 }, called: [] }, why);
  return `The game would ${paint && 'says' in heard ? `use it, in ${paint.name}: ${heard.says}` : `NOT use it: ${[!paint && 'the colour is not on offer', 'not' in heard && `the words: ${heard.not}`].filter(Boolean).join('; ')}`}`;
}
/** What one usually costs: about 2.7 letters a token (measured for Haiku), and some forty tokens of answer. */
export const usually = (m: RoomMoment): number => costOf('haiku', { input: Math.round(wholeText(roomQuestion(m)).length / 2.7), cacheRead: 0, cacheWrite: 0, output: 40 }, false);

if (import.meta.main) {
  const { values } = parseArgs({ options: { paid: { type: 'boolean', default: false }, keys: { type: 'string' }, one: { type: 'boolean', default: false } } });
  const m = values.one ? ONE_COLOUR : EXAMPLE, q = roomQuestion(m);
  console.log(`${q.rules}\n\n--------\n\n${q.moment}\n\n--------\n${MODELS.haiku.model}, thinking off. Usually $${usually(m).toFixed(5)}, at the very most $${worstCase('haiku', wholeText(q), q.longest).toFixed(5)}.`);
  if (values.paid) {
    if (!values.keys) throw new Error('--keys FILE is needed.');
    const [{ claude }, { readKey }] = await Promise.all([import('../ask/claude.ts'), import('../ask/key.ts')]);
    const wall = () => new Date(), ledger = new Ledger(new DatabaseSync(':memory:'), () => startingSettings().money, wall, 0.01);
    const why = await new Chooser({ ask: claude(readKey('PETS_CLAUDE_KEY', values.keys)), ledger, wall }).ask(m);
    console.log(why, `\n${'answer' in why ? used(m, why.answer) : 'No answer to use.'}\nSpent: $${ledger.total.toFixed(6)}`);
  }
}
