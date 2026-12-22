// Makes PROMPTS.md, the file the owner reads before saying yes:   node prompts-file.js
import './hooks.js';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CAP, MAX_TOKENS, MODELS, TRIES } from './settings.js';
import { costOf, worstCase } from './money.js';
const { SYSTEM, moment } = await import('./prompts.js');
const { SITUATIONS } = await import('./situations.js');
const { RECORDS } = await import('./cast.js');

const usd = (n, d = 2) => '$' + n.toFixed(d);
const quote = (s) => '~~~text\n' + s + '\n~~~';
const HALF = SITUATIONS.length / 2;
export function estimate(output, calls = HALF) {
  const input = SITUATIONS.reduce((n, s) => n + (SYSTEM + moment(s, RECORDS)).length / 2.5, 0) / SITUATIONS.length,
    each = Object.fromEntries(Object.keys(MODELS).map((m) => [m, calls * costOf(m, { input, output: output[m] })]));
  return { ...each, total: each.deepseek + each.haiku, input };
}
export function promptsFile() {
  const low = estimate({ deepseek: 2500, haiku: 1500 }),
    mid = estimate({ deepseek: 7000, haiku: 3500 }),
    high = estimate({ deepseek: MAX_TOKENS, haiku: MAX_TOKENS }, HALF * 2),
    row = (name, e) => `| ${name} | ${usd(e.deepseek, 3)} | ${usd(e.haiku, 3)} | ${usd(e.total)} |`,
    worst = Object.keys(MODELS).map((m) => `${usd(Math.max(...SITUATIONS.map((s) => worstCase(m, SYSTEM + moment(s, RECORDS)))), 3)} for ${MODELS[m].name}`);
  return `# Every prompt of the story test, and what it costs

Nothing here has been sent. This file is made by \`prompts-file.js\` from the same code that sends the prompts, and the
paid run refuses to start if the two differ.

## What happens

${SITUATIONS.length} moments, one scene for each: ${HALF} by \`${MODELS.deepseek.model}\` and ${HALF} by \`${MODELS.haiku.model}\`. There are two moments of each kind, and a
lot decides which model gets which. Every scene is one question and one answer: the text in part 1, then one of the
moments in part 2. Both models get exactly the same words. The first answer that can be played is used as it is.

- An answer that cannot be played is asked for again, at most ${TRIES} times in all. That means: broken or cut off, more than
  a quarter of the beats impossible, or too short.
- The dice side is made here, for free.
- Nothing about you, the project or the test is sent. The creatures' names and notes are (your favourites from the
  creature test, which are invented).

## What it costs

| | DeepSeek | Haiku | Together |
| --- | --- | --- | --- |
${row('Little thinking', low)}
${row('**My guess**', mid)}
${row('Every answer as long as allowed, and every one asked twice', high)}

- **How long they think is a guess** (${(7000).toLocaleString('en')} tokens for DeepSeek and ${(3500).toLocaleString('en')} for Haiku, answer included). It is nearly all of the cost.
- **Never more than ${usd(CAP)}, both together.** Before each call the program adds the most that call could cost
  (${worst.join(', ')}) to what is already spent, and refuses if it does not fit. The total is kept in a file, so it
  also holds when the run is started again.
- DeepSeek is counted at its busy-hour price here, which is double. Its documentation does not say whether the limit on
  an answer includes thinking, so the program sets aside enough for both.
- Prices per million tokens: DeepSeek ${usd(MODELS.deepseek.price.input * 2)} in and ${usd(MODELS.deepseek.price.output * 2)} out at busy hours; Haiku ${usd(MODELS.haiku.price.input)} in and ${usd(MODELS.haiku.price.output)} out
  (both price pages, 2026-12-22).

## Settings

| | Model | Thinking | Longest answer |
| --- | --- | --- | --- |
${Object.values(MODELS).map((m) => `| ${m.name} | \`${m.model}\` | \`${m.effort}\`, its maker's standard | ${MAX_TOKENS.toLocaleString('en')} tokens |`).join('\n')}

## 1. The text sent with every question

${quote(SYSTEM)}

## 2. The ${SITUATIONS.length} moments

${SITUATIONS.map((s, i) => `### ${i + 1}. ${s.id}\n\n${quote(moment(s, RECORDS))}`).join('\n\n')}
`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(path.join(import.meta.dirname, 'PROMPTS.md'), promptsFile());
  console.log('Wrote PROMPTS.md');
}
