import '../hooks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const { SITUATIONS, TRY_OUT } = await import('../situations.js');
const { RECORDS } = await import('../cast.js');
const { State, check } = await import('../play/check.js');
const { rehearse } = await import('../play/stage.js');
const { VERBS, FEELS, MARKS, PLACES } = await import('../play/verbs.js');
const { ACTS } = await import('../play/acts.js');
const { rollScene } = await import('../dice.js');
const { rng } = await import('../../visual-test/src/geom.js');

const star = SITUATIONS.find((s) => s.id === 'star');
const holdsAfter = (s, beats) => {
  const st = new State(s, RECORDS);
  beats.forEach((b) => st.apply(b));
  return st.holds;
};

test('every verb can be acted, and every act is a verb', () => {
  assert.deepEqual(Object.keys(ACTS).sort(), Object.keys(VERBS).sort());
});
test('impossible beats go, meaningless words go, the rest stays', () => {
  const r = check(
    [
      { who: 'beware', do: 'toss' }, // holds nothing
      { who: 'Beware ', do: 'take', to: 'star', how: 'grumpily', feel: 'peckish' },
      { who: 'beware', do: 'toss', with: true }, // cannot, at the same moment
      { who: 'selvedge', do: 'fly' },
      { who: 'selvedge', do: 'go', to: 'constructor' },
      { who: 'selvedge', do: 'take', to: 'star' }, // too timid: a tug of war, so it stays in the scene
      { who: 'beware', do: 'give', to: 'selvedge' },
      null,
    ],
    star, RECORDS,
  );
  assert.deepEqual(r.beats, [
    { who: 'beware', do: 'take', to: 'star' },
    { who: 'beware', do: 'toss' },
    { who: 'selvedge', do: 'take', to: 'star' },
    { who: 'beware', do: 'give', to: 'selvedge' },
  ]);
  assert.equal(r.dropped.length, 4);
});
test('two things at once only if they share nobody and nothing', () => {
  const r = check([{ who: 'selvedge', do: 'toss' }, { who: 'beware', do: 'take', to: 'star', with: true }, { who: 'beware', do: 'sit' }, { who: 'selvedge', do: 'laugh', with: true }], star, RECORDS);
  assert.deepEqual(r.beats.map((b) => !!b.with), [false, false, false, true]);
});
test('dice scenes can all be played, and the rules and the stage agree on who holds what', () => {
  for (const s of [...SITUATIONS, ...TRY_OUT])
    for (const seed of [1, 2]) {
      const c = check(rollScene(s, RECORDS, seed, 55), s, RECORDS),
        r = rehearse(s, RECORDS, c.beats);
      assert.deepEqual(c.dropped, [], s.id);
      assert.deepEqual(r.wrong, [], s.id);
      assert.deepEqual(r.holds, holdsAfter(s, c.beats), s.id);
      assert.ok(r.seconds > 44 && r.seconds < 64, `${s.id} ${r.seconds}`);
    }
});
test('even nonsense can be played once it is checked', () => {
  // a model may write anything: random verbs on random targets, many at the same moment
  const r = rng(5),
    any = (a) => a[Math.floor(r() * a.length)];
  for (const s of SITUATIONS) {
    const all = [...s.cast.map((c) => c.who), ...s.things.map((t) => t.id), 'egg', ...Object.keys(PLACES)],
      wild = Array.from({ length: 60 }, () => ({ who: any(s.cast).who, do: any(Object.keys(VERBS)), to: any(all), about: any(all), mark: any(Object.keys(MARKS)), how: any(['sneaky', 'hurried', 'bouncy', 'rough', 'hard']), feel: any(FEELS), with: r() < 0.4 })),
      c = check(wild, s, RECORDS),
      p = rehearse(s, RECORDS, c.beats);
    assert.deepEqual(p.wrong, [], s.id);
    assert.deepEqual(p.holds, holdsAfter(s, c.beats), s.id);
  }
});
test('the same scene is the same every time', () => {
  const b = rollScene(star, RECORDS, 3, 50);
  assert.deepEqual(b, rollScene(star, RECORDS, 3, 50));
  assert.equal(rehearse(star, RECORDS, b).seconds, rehearse(star, RECORDS, b).seconds);
});
test('the moments are two of a kind, and the text names everybody', () => {
  const kinds = {};
  for (const s of SITUATIONS) kinds[s.kind] = (kinds[s.kind] ?? 0) + 1;
  assert.deepEqual(Object.values(kinds), [2, 2, 2, 2, 2, 2]);
  for (const s of SITUATIONS) for (const c of s.cast) assert.ok(RECORDS[c.who].name.split(' ').some((w) => s.text.includes(w)), `${s.id} ${c.who}`);
});
