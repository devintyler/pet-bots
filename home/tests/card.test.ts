// The card's one feeling, with what it is about (card.ts): only what is true now, and never what comes next.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CreatureNow, Act } from '../../shared/messages.ts';
import { feelingWords } from '../card.ts';

const c = (more: Partial<CreatureNow> = {}): CreatureNow => ({ id: 'mim', record: {} as CreatureNow['record'], at: { patch: 'p', x: 0, z: 0 }, facing: 'right', feel: 'calm', stance: 'stand', carried: false, ...more });
const act = (more: Partial<Act>): Act => ({ act: 1, who: 'mim', do: 'look', path: [], starts: 0, arrives: 0, ends: 1, works: true, ...more });
const names = (id: string) => ({ jar: 'Jar of evening', pip: 'Pip' })[id];

test('the card says one feeling, and what it is about when that is known', () => {
  assert.equal(feelingWords(c({ feel: 'proud' }), act({ about: 'jar', feel: 'proud' }), undefined, 5, names), 'Proud of the jar of evening');
  assert.equal(feelingWords(c({ upset: { why: 'jealous', of: 'pip', since: 1 } }), undefined, undefined, 5, names), 'Jealous: your hand was on Pip');
  assert.equal(feelingWords(c(), undefined, { who: 'mim', lonely: true, full: false, knows: [] }, 5, names), 'Would like to be stroked');
  assert.equal(feelingWords(c(), undefined, undefined, 1, names), 'Shy of you');
  assert.equal(feelingWords(c(), undefined, undefined, 4, names), 'Calm');
  assert.equal(feelingWords(c({ stance: 'sleep' }), undefined, undefined, 4, names), 'Asleep');
  assert.equal(feelingWords(c({ carried: true }), undefined, undefined, 2, names), 'Wants to be put down');
});
