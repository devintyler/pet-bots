// What must stay true of the fresh voices. Free: nothing here needs a browser or a model.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CreatureFile } from '../../../shared/creature.ts';
import { must } from '../../../shared/check.ts';
import { report } from './analyse.ts';
import { CAST, LINES } from './cast.ts';
import { understood } from './listen-server.ts';
import { speak, syllables, throat } from './speak.ts';
import { FIRST } from './takes.ts';
import { SECOND } from './takes2.ts';

const RATE = 22050; // enough to judge by, and quick

test('the first version still sounds exactly as it did when it was first measured', () => {
  // If this fails after a change to engine.ts or speak.ts, the change reached the first version, which is kept to
  // compare against. The sums were taken once more after Steepwell's wobble was corrected from 0.23 to its record's 0.22;
  // nothing else has changed since the first measuring. (A new version of Node could in principle move a last digit too; then take the new sums.)
  const sums: Record<string, string> = { patter: '95f6b42b31220356', chatter: '68681aaad8f9c15a', coo: 'fc03545628021b06', singsong: 'e0d11989ab3d2f7e' };
  for (const take of FIRST) {
    const h = createHash('sha1');
    for (const who of [CAST[0]!, CAST[2]!, CAST[5]!]) {
      for (const l of [LINES[0]!, LINES[2]!, LINES[7]!]) h.update(Buffer.from(Int16Array.from(speak(l.text, who, l.feel, take, RATE), (v) => Math.round(v * 30000)).buffer));
    }
    assert.equal(h.digest('hex').slice(0, 16), sums[take.id], take.id);
  }
});

test('the four creatures of the examples speak with the voice their records give', () => {
  for (const c of CAST.filter((m) => m.id)) {
    const file = JSON.parse(readFileSync(new URL(`../../../shared/examples/creatures/${c.id}.json`, import.meta.url), 'utf8'));
    const { record } = must(CreatureFile, file, c.id);
    assert.deepEqual({ name: c.name, size: c.size, voice: c.voice }, { name: record.name, size: record.body.size, voice: record.voice });
  }
});

test('a larger body speaks lower, and everybody within a human range', () => {
  for (const take of SECOND) {
    const hz = CAST.map((c) => throat({ ...c, voice: { ...c.voice, kind: 'coo', pitch: 0.5 } }, take.next).hz);
    for (let i = 1; i < hz.length; i++) assert.ok(hz[i]! <= hz[i - 1]!, `${take.id}: ${hz}`);
    for (const c of CAST) assert.ok(throat(c, take.next).hz > 200 && throat(c, take.next).hz < 430, `${take.id} ${c.name}`);
  }
});

test('every line of the second version: never at the top, no long gap, a clean tone, a talking pace, and no racing pitch', () => {
  for (const take of SECOND) {
    for (const who of [CAST[0]!, CAST[2]!, CAST[5]!]) {
      for (const l of LINES) {
        const x = speak(l.text, who, l.feel, take, RATE);
        const r = report({ rate: RATE, x });
        const what = `${take.id}, ${who.name}, ${l.feel}`;
        assert.equal(r.clipped, 0, what);
        assert.ok(r.peak <= 0.9, what);
        assert.ok(r.longestGapMs <= 110, `${what}: a gap of ${r.longestGapMs} ms`);
        assert.ok(r.clean > 0.95, `${what}: clean ${r.clean}`);
        assert.ok(r.pitchHighHz < 700 && r.pitchLowHz > 150, `${what}: ${r.pitchLowHz} to ${r.pitchHighHz} Hz`);
        const pace = syllables(l.text, who, take).length / r.seconds;
        assert.ok(pace > 2.5 && pace < 8, `${what}: ${pace} syllables a second`);
        assert.ok(r.seconds < 4, what);
      }
    }
  }
});

test('the same line from the same creature is the same sound, and its words are its own', () => {
  const [take] = SECOND;
  const a = speak('Is that for me?', CAST[2]!, 'curious', take!, RATE);
  assert.deepEqual(a, speak('Is that for me?', CAST[2]!, 'curious', take!, RATE));
  const said = (who: number) => syllables('Good morning! I found a shiny thing.', CAST[who]!, take!).map((s) => s.onset + s.vowel + s.coda).join(' ');
  assert.notEqual(said(2), said(3));
  // No sound twice running inside a word, and none of the sounds the second version left out.
  for (const t of SECOND) {
    for (const who of CAST) {
      for (const l of LINES) {
        const list = syllables(l.text, who, t);
        assert.ok(list.length <= t.inLine);
        list.forEach((s, i) => {
          assert.ok(!/[hxgy]/.test(s.onset + s.vowel), `${t.id}: ${s.onset}${s.vowel}`);
          const was = list[i - 1];
          if (was && was.word === s.word && s.onset) assert.notEqual(was.onset, s.onset);
        });
      }
    }
  }
});

test('the test server takes only what the page sends', () => {
  assert.ok(understood({ visit: 'visit-2026-12-26-abc123', marks: { bounce: { pick: 'yes', text: 'nice' } } }));
  assert.equal(understood({ visit: '../../x', marks: {} }), null);
  assert.equal(understood({ visit: 'visit-1234', marks: { a: { deep: { er: 'x' } } } }), null);
  assert.equal(understood({ visit: 'visit-1234', marks: [] }), null);
});
