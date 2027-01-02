// One question of the kind a room's colour asks (mind/room.ts), for a made-up creature: to read before it is switched on, and to prove
// once that the paid way works. No saved world is read.
//
//   node mind/tools/trial-room.ts                       free: writes out exactly what would be sent, and what it could cost
//   node mind/tools/trial-room.ts --paid --keys FILE    ASKS CLAUDE HAIKU, one call. Only with the owner's go
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { startingSettings } from '../../shared/settings.ts';
import { wholeText } from '../ask/question.ts';
import { MODELS, costOf, worstCase } from '../models.ts';
import { Ledger } from '../money.ts';
import type { RoomMoment } from '../prompts/room.ts';
import { Chooser, roomQuestion } from '../room.ts';

export const EXAMPLE: RoomMoment = {
  name: 'Mim', note: 'A moss-eared thing that hums at stones. Collects what nobody looks at', temper: 'timid, cheerful, very curious', own: 'moss green',
  offers: [
    { name: 'moss green', like: 'the soft moss on the big stone' }, { name: 'leaf green', like: 'new leaves in spring' },
    { name: 'lilac', like: 'the light in the crystal cave' }, { name: 'ember orange', like: 'the embers of the fire in the old tree' },
  ],
  place: 'behind the big mossy stone', things: ['the very good rock', 'the paper boat'], others: ['Pip', 'Thimble', 'Oona'],
};
/** What one usually costs: about 2.7 letters a token (measured for Haiku), and some forty tokens of answer. */
export const usually = (m: RoomMoment): number => costOf('haiku', { input: Math.round(wholeText(roomQuestion(m)).length / 2.7), cacheRead: 0, cacheWrite: 0, output: 40 }, false);

if (import.meta.main) {
  const { values } = parseArgs({ options: { paid: { type: 'boolean', default: false }, keys: { type: 'string' } } });
  const q = roomQuestion(EXAMPLE);
  console.log(`${q.rules}\n\n--------\n\n${q.moment}\n\n--------\n${MODELS.haiku.model}, thinking off. Usually $${usually(EXAMPLE).toFixed(5)}, at the very most $${worstCase('haiku', wholeText(q), q.longest).toFixed(5)}.`);
  if (values.paid) {
    if (!values.keys) throw new Error('--keys FILE is needed.');
    const [{ claude }, { readKey }] = await Promise.all([import('../ask/claude.ts'), import('../ask/key.ts')]);
    const wall = () => new Date(), ledger = new Ledger(new DatabaseSync(':memory:'), () => startingSettings().money, wall, 0.01);
    console.log(await new Chooser({ ask: claude(readKey('PETS_CLAUDE_KEY', values.keys)), ledger, wall }).ask(EXAMPLE), `\nSpent: $${ledger.total.toFixed(6)}`);
  }
}
