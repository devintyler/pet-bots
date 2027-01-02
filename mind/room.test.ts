// The one question for the colour of a room (room.ts): what is sent, what comes back, and that it can never cost much.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { startingSettings } from '../shared/settings.ts';
import { CallFailed, wholeText } from './ask/question.ts';
import type { Question } from './ask/question.ts';
import { worstCase } from './models.ts';
import { Ledger } from './money.ts';
import { pretendRoom } from './pretend/room.ts';
import type { RoomMoment } from './prompts/room.ts';
import { Chooser, ROOM_CALLS, roomQuestion } from './room.ts';

const mim: RoomMoment = { name: 'Mim', note: 'Hums at stones', temper: 'timid, cheerful, very curious', own: 'moss green', offers: [{ name: 'moss green', like: 'moss' }, { name: 'peach', like: 'a ripe peach' }], things: ['the very good rock'], others: ['Pip'] };
function setup(reply: string | Error) {
  const asked: Question[] = [], money = { ...startingSettings().money }, now = { at: Date.UTC(2027, 0, 1, 10) };
  const ledger = new Ledger(new DatabaseSync(':memory:'), () => money, () => new Date(now.at));
  const ask = async (q: Question) => {
    asked.push(q);
    if (reply instanceof Error) throw reply;
    return { text: reply, finished: true, usage: { input: 1000, cacheRead: 0, cacheWrite: 0, output: 40 } };
  };
  return { asked, money, now, ledger, chooser: new Chooser({ ask, ledger, wall: () => new Date(now.at) }) };
}

test('one small question: Haiku, thinking off, and what it may cost is set aside first', async () => {
  const { asked, ledger, chooser } = setup('{"colour": "moss green", "why": "Soft like my stone."}');
  assert.deepEqual(await chooser.ask(mim), { answer: { colour: 'moss green', why: 'Soft like my stone.' } });
  assert.ok(asked[0].quick && asked[0].job === 'rooms');
  assert.match(asked[0].moment, /You are Mim\. About you: Hums at stones\. Timid, cheerful/);
  assert.match(asked[0].moment, /- peach \(a ripe peach\)/);
  const [row] = ledger.table();
  assert.ok(row.job === 'rooms' && row.model === 'haiku' && row.dollars < 0.0003, `$${row.dollars}`);
  assert.ok(worstCase('haiku', wholeText(roomQuestion(mim)), 150) < 0.001, 'at the very most a tenth of a cent');
});
test('nothing usable, silence, a pause and the cap: no answer, and why', async () => {
  for (const reply of ['Blue!', '{"colour": "peach"}', '{"why": "warm"}', new CallFailed('busy', { billed: false, again: true })]) {
    const none = await setup(reply).chooser.ask(mim);
    assert.ok('none' in none && none.none === 'model', String(reply));
  }
  const { asked, money, now, chooser } = setup('{"colour": "peach", "why": "Warm as you."}');
  for (let i = 0; i < ROOM_CALLS; i++) assert.ok('answer' in (await chooser.ask(mim)));
  const over = await chooser.ask(mim);
  assert.ok('none' in over && over.none === 'money' && asked.length === ROOM_CALLS, 'no more in 24 hours');
  now.at += 25 * 3_600_000;
  money.paused = true;
  const paused = await chooser.ask(mim);
  assert.ok('none' in paused && paused.none === 'money' && asked.length === ROOM_CALLS);
});
test('the pretend model takes a colour on offer', async () => {
  const ask = pretendRoom(1);
  for (let i = 0; i < 20; i++) {
    const { colour, why } = JSON.parse((await ask(roomQuestion(mim))).text);
    assert.ok(mim.offers.some((o) => o.name === colour) && why.split(' ').length <= 13, why);
  }
});
