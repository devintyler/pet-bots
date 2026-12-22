// Counting, kept apart so that it can be tested without a page.
// The chance of at least `k` out of `n` when somebody only tosses a coin.
export function luck(k, n) {
  let sum = 0;
  for (let i = k; i <= n; i++) {
    let c = 1;
    for (let j = 0; j < i; j++) c = (c * (n - j)) / (j + 1);
    sum += c;
  }
  return sum / 2 ** n;
}
export const oneIn = (p) => (p > 0.5 ? 'more often than not' : `1 time in ${Math.round(1 / p)}`);

// picks[i] is 0 (first scene) or 1 (second); key.pairs[i].side says which of the two the model wrote
export function score(picks, key) {
  const groups = Object.keys(key.models).map((id) => ({ id, name: key.models[id], won: 0, of: 0 })),
    all = { won: 0, of: 0 };
  key.pairs.forEach((p, i) => {
    const won = picks[i] === p.side ? 1 : 0,
      g = groups.find((x) => x.id === p.model);
    g.won += won;
    g.of++;
    all.won += won;
    all.of++;
  });
  return { all, groups };
}
// Fixed before anybody voted.
export function verdict({ won, of }) {
  if (of !== 12) return 'This was only practice: both sides were dice.';
  if (won >= 10) return 'The models beat the dice. That is what the plan needs.';
  if (won >= 8) return 'It leans towards the models, but luck alone does this fairly often. A second round of 12 would settle it.';
  if (won >= 5) return 'No real difference shown. The scenes, not the models, need work before more is built on them.';
  return 'The dice did better. The plan for scenes has to change.';
}
export function report(test, picks, key) {
  const s = score(picks, key),
    lines = [`story-test ${test}`, `models over dice: ${s.all.won} of ${s.all.of}`];
  for (const g of s.groups) lines.push(`${g.name} over dice: ${g.won} of ${g.of}`);
  key.pairs.forEach((p, i) =>
    lines.push(`${i + 1}. ${p.id}: picked ${picks[i] ? 'second' : 'first'} = ${picks[i] === p.side ? key.models[p.model] : 'dice'} (against ${picks[i] === p.side ? 'dice' : key.models[p.model]})`),
  );
  return lines.join('\n');
}
