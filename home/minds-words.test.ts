// The card's "On its mind" line, and when a thought may be seen (minds-words.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ON_MIND } from '../shared/mind.ts';
import type { OnMind } from '../shared/mind.ts';
import { NEAR_ENOUGH, mindShows, mindWords } from './minds-words.ts';
import { piecesOf } from './minds.ts';

const names: Record<string, string> = { pip: 'Pip', 'plum-1': 'the plum', beware: 'Beware' };
const say = (m: OnMind) => mindWords(m, (id) => names[id]);

test('the card says what it has on its mind in a few plain words, and whom it is cross with besides', () => {
  assert.equal(say({ kind: 'wish', of: 'plum-1', cross: 'beware' }), 'On its mind: the plum, its wish. Cross with Beware.');
  assert.equal(say({ kind: 'you', mark: 'love', moment: true }), 'On its mind: you.');
  assert.equal(say({ kind: 'jealous', of: 'pip' }), 'On its mind: your hand on Pip.');
  assert.equal(say({ kind: 'go', sign: 'water' }), 'On its mind: on its way to the water.');
  assert.equal(say({ kind: 'with', of: 'pip', sign: 'play' }), 'On its mind: Pip, and a game.');
  assert.equal(say({ kind: 'cross', of: 'nobody-here' }), 'On its mind: the quarrel with somebody.', 'a name this page does not know');
});

test('every kind of thought has words and something to draw', () => {
  for (const kind of ON_MIND) {
    const m = { kind, of: 'pip', ...(kind === 'go' || kind === 'with' ? { sign: 'water' as const } : {}) } as OnMind;
    assert.match(say(m), /^On its mind: .+\.$/, kind);
    assert.ok(piecesOf(m).length > 0, `${kind} draws a picture`);
  }
  assert.deepEqual(piecesOf({ kind: 'low', mark: 'sad' }), [], 'only a feeling: the mark is drawn large instead');
});

test('a thought shows only over the one you look at, near enough, and never over another bubble; the first one shows anyhow', () => {
  const m: OnMind = { kind: 'wants', of: 'plum-1' };
  assert.ok(mindShows(m, 'pip', [null, 'pip'], 9, false), 'its card is open');
  assert.ok(mindShows(m, 'pip', ['pip', null], NEAR_ENOUGH, false), 'followed');
  assert.ok(!mindShows(m, 'pip', ['beware', 'beware'], 9, false), 'nobody else\'s');
  assert.ok(!mindShows(m, 'pip', ['pip', 'pip'], NEAR_ENOUGH + 1, false), 'not from afar');
  assert.ok(!mindShows(m, 'pip', ['pip', 'pip'], 9, true), 'it is saying something');
  assert.ok(mindShows({ kind: 'you', moment: true }, 'pip', [null, null], 20, false), 'its very first thought');
});
