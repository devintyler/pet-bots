// The music for a finished room: each take is short, lands with the party, and stays where a small speaker can play it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS } from '../../shared/ceremony.ts';
import { JINGLES, LANDS, jingleLength, jingleNotes } from './jingle.ts';

test('every take begins with the colours, lands as the party begins, and is over before everybody goes', () => {
  assert.ok(Math.abs(STEPS.colours + LANDS - STEPS.party) < 0.15);
  for (const which of JINGLES) {
    const notes = jingleNotes(which);
    assert.ok(Math.min(...notes.map((n) => n.at)) < 0.3 && notes.some((n) => Math.abs(n.at - LANDS) < 0.01), which);
    assert.ok(STEPS.colours + jingleLength(which) < STEPS.ends + 1, `${which}: ${jingleLength(which)}`);
    assert.ok(notes.every((n) => n.key >= 36 && n.key <= 100 && n.long > 0), which);
  }
});
