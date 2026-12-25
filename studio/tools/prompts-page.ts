// Makes PROMPTS.md from the code that sends the prompts, so that the owner reads exactly what is sent.
//
//   node studio/tools/prompts-page.ts
import fs from 'node:fs';
import { MATERIALS, PLACES, THINGS, WORDS } from '../dice.ts';
import { EFFORT, FIRST, FIRST_EGGS_CAP, LAST_TOKENS, MAX_TOKENS, PRICE, REVISIONS } from '../limits.ts';
import { costOf, pictureTokens } from '../money.ts';
import { GUIDE, draftMessage, lastMessage, lookMessage } from '../prompts.ts';
import { COLUMNS, ROWS, TILE } from '../size.ts';

const tokens = (text: string) => Math.ceil(text.length / 3.5);
const START = { place: PLACES[0], thing: THINGS[0], material: MATERIALS[0], word: WORDS[0] };

/** What one creature costs with so many changes, if a first record and a look take so many tokens of thinking and writing. */
export function estimate(changes: number, draft: number, look: number): number {
  const guide = tokens(GUIDE);
  let before = guide + tokens(draftMessage(START, [])), // what has been said so far
    stored = guide,
    dollars = costOf({ input_tokens: before - guide, cache_creation_input_tokens: guide, output_tokens: draft });
  before += draft;
  for (let i = 1; i <= changes + 1; i++) {
    before += pictureTokens(COLUMNS * TILE, ROWS * TILE) + tokens(lookMessage(1));
    const last = i > REVISIONS;
    dollars += costOf({ input_tokens: last ? before - stored : 0, cache_creation_input_tokens: last ? 0 : before - stored, cache_read_input_tokens: stored, output_tokens: look });
    if (!last) stored = before;
    before += look;
  }
  return dollars;
}

export function promptsPage(): string {
  const low = estimate(1, 2000, 1500), middle = estimate(2, 3500, 3000), high = estimate(3, 6000, 5000);
  const row = (what: string, one: number, calls: number) => `| ${what} | ${calls} | $${one.toFixed(2)} | $${(one * FIRST).toFixed(2)} |`;
  const quoted = (text: string) => `~~~text\n${text}\n~~~`;
  const list = (items: readonly string[]) => items.join(' · ');
  return `# Every prompt for a new creature, and what it costs

**Real creatures have been made this way:** the first three, on 2026-12-23, cost $0.71 together. This page is made by \`studio/tools/prompts-page.ts\` from the
code that sends the prompts. A test compares them, and the paid program refuses to start if they differ.

## What happens for one egg

1. Dice roll a starting point.
2. Opus writes a first record.
3. The studio draws it and puts it through the soak test. Opus gets the picture and what went wrong, and changes the
   record or says that it is happy. At most ${REVISIONS} changes.
4. After the last change Opus looks once more and only chooses: which of the pictures hatches, or none.

So whoever hatches was seen exactly as it is. An answer that is no use is asked for once more; after that the egg rests.

## What it costs

| | Calls for one | One creature | The first ${FIRST} |
| --- | --- | --- | --- |
${row('Short answers, one change', low, 3)}
${row('**My guess: two changes**', middle, 4)}
${row('Long answers, all three changes', high, 5)}

- **How long Opus thinks is a guess,** and it is most of the cost. In the creature test, 24 records (12 of them with looking)
  cost $3.00 together.
- **Never more than $${FIRST_EGGS_CAP.toFixed(2)} for the first eggs together,** and never more than $1.00 for one: this is in the code, and no switch raises
  it. Before each call the most it could cost is written down and has to fit; if it does not, the call is not made.
- Afterwards the settings rule: $30 a month, $3 a day, $1 for one creature. One egg a week is about $${(middle * 4.3).toFixed(2)} a month.
- Prompt caching is included: the guide and earlier pictures are read back at a twentieth of the price.
- Dollars for a million tokens: ${PRICE.input} in, ${PRICE.cacheWrite} to store, ${PRICE.cacheRead} to read back, ${PRICE.output} out (Anthropic's price page, read 2026-12-22, for the model of the
  creature test).

## 1. The guide (sent with every call)

It is \`draw/creature-guide.md\`, below its line.

${quoted(GUIDE)}

## 2. The question for each egg

${quoted(draftMessage(START, []))}

If somebody lives here already or waits in an egg, that part reads:

${quoted(draftMessage(START, ['- (name): (its note) (blob, fuzz, #rrggbb)', '- (name): (its note) (quad, stone, #rrggbb)']).split('\n\n').at(-2)!)}

The dice choose one from each list. None comes back until half of its list has been used.

- **Places:** ${list(PLACES)}
- **Things:** ${list(THINGS)}
- **Materials:** ${list(MATERIALS)}
- **Odd words:** ${list(WORDS)}

## 3. Each look

One picture with twelve tiles (standing, the other way, walking, sitting, asleep, holding something, six feelings), and:

${quoted(lookMessage(1))}

If the code had to repair a value, if the soak test found something, or if it is much like somebody else, that is said in
the middle, and with a problem in its movements it cannot be approved:

${quoted(lookMessage(2, { repairs: ['tail.kind: "feathery" is not a known word'], problems: ['resting: ear still swings (31% of its length)'], alike: '(name)' }))}

## 4. The last look

${quoted(lastMessage(4, { able: [1, 3, 4] }))}

## 5. Sent with every call

At most ${MAX_TOKENS.toLocaleString('en')} tokens for an answer, thinking included (${LAST_TOKENS.toLocaleString('en')} for the last look), adaptive thinking, effort \`${EFFORT}\`. No tools. Nothing about
the owner, what they like or do, or this project.
`;
}

if (import.meta.main) fs.writeFileSync(new URL('../PROMPTS.md', import.meta.url), promptsPage());
