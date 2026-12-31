// Makes PROMPTS-FORMS.md from the code that sends the prompts, so that the owner reads exactly what is sent.
//
//   node studio/tools/form-prompts-page.ts
import fs from 'node:fs';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { firstMessage, lastMessage, lookMessage } from '../form-prompts.ts';
import type { FormKind } from '../forms.ts';
import { CHANGES, KEPT } from '../forms.ts';
import { EFFORT, FORM_REVISIONS, LAST_TOKENS, MAX_TOKENS, PRICE } from '../limits.ts';
import { costOf, pictureTokens } from '../money.ts';
import { GUIDE } from '../prompts.ts';
import { COLUMNS, ROWS, TILE } from '../size.ts';

const tokens = (text: string) => Math.ceil(text.length / 3.5);
const example = (name: string) => must(CreatureFile, JSON.parse(fs.readFileSync(new URL(`../../shared/examples/creatures/${name}.json`, import.meta.url), 'utf8')), name).record;
const [teapot, moth, cloud] = ['steepwell', 'selvedge', 'thunderpuff'].map(example);
/** Lives as world/lives.ts writes them. These two are made up. */
const LIFE = [
  'It has lived here for 31 days.', 'Of all things it was most often played with by the one who looks after the home, and after that stroked.',
  `Its best friend is Selvedge (${moth.note}) They run after each other and comfort each other.`, 'It loves jumping out at others and watching butterflies and other small visitors.', 'It has made: Tiny drum, Stack of pebbles.', 'Its favourite place: the open middle of the path.',
];
const LIVES = [['It has lived here for 40 days.', `Its best friend is Selvedge (${moth.note}) They sit side by side and give each other things.`], ['It has lived here for 38 days.', `Its best friend is Steepwell (${teapot.note}) They sit side by side and talk.`]];
const wanted = (kind: FormKind) => (kind === 'pair' ? { kind, records: [teapot, moth], lives: LIVES } : { kind, records: [cloud], lives: [LIFE] });

/** What one costs with so many changes, if the first answer and each look take so many tokens of thinking and writing. */
export function estimate(kind: FormKind, changes: number, draft: number, look: number): number {
  const pictures = (kind === 'pair' ? 2 : 1) * pictureTokens(COLUMNS * TILE, ROWS * TILE), guide = tokens(GUIDE);
  let stored = guide + pictures + tokens(firstMessage(wanted(kind))), before = stored + draft;
  let dollars = costOf({ input_tokens: 0, cache_creation_input_tokens: stored, output_tokens: draft });
  for (let i = 1; i <= changes + 1; i++) {
    before += pictures + tokens(lookMessage(kind, 1, 1, { repairs: [], problems: [] }));
    const last = i > FORM_REVISIONS;
    dollars += costOf({ input_tokens: last ? before - stored : 0, cache_creation_input_tokens: last ? 0 : before - stored, cache_read_input_tokens: stored, output_tokens: last ? 300 : look });
    if (!last) stored = before;
    before += look;
  }
  return dollars;
}

export function formPromptsPage(): string {
  const row = (what: string, changes: number, draft: number, look: number) => `| ${what} | ${changes + 2} | $${estimate('second-egg', changes, draft, look).toFixed(2)} | $${estimate('pair', changes, draft * 1.3, look * 1.3).toFixed(2)} |`;
  const quoted = (text: string) => `~~~text\n${text}\n~~~`;
  const none = { repairs: [], problems: [] };
  return `# Every prompt for a new form, and what it costs

This page is made by \`studio/tools/form-prompts-page.ts\` from the code that sends the prompts, and a test compares them. **These words have not
been sent yet.** Words much like them were tried in \`spikes/transform-ideas/\`: six forms, $0.16 to $0.28 each.

Opus is only asked if the home is started with \`--paid forms\`. That is off unless you write it down.

## When it happens

- **How often is up to you:** admin panel, "Transformations". It starts at: a first second egg after a week at the earliest and with three hearts, three days between two for the
  whole home, ten days for the same one, and a matching pair four days after the last one, for two who are each other's best friend.
- What can be seen of it begins only by day, and while you are really there: the page is open, and you have touched something in the last minutes.
- Or when you press the button in the admin panel, under "Try a transformation".

## What happens for one form

1. The studio draws the creature as it is now (both, for a pair).
2. Opus gets the picture, the record and what it has lived through, and writes down what changes.
3. The code puts that on top of the old record. What has to stay is not taken from Opus at all.
4. The studio draws it and puts it through every movement. Opus gets the picture, and changes it or says that it is happy. At most ${FORM_REVISIONS} changes.
5. After the last change Opus looks once more and only chooses, or says that none is good enough. Then everybody stays as they are.

Only then does the creature begin to wrap itself up. So nobody ever waits for a model, and nobody wears what was not looked at.

## What it costs

| | Calls | A second egg | A pair |
| --- | --- | --- | --- |
${row('Happy with the first', 0, 2400, 900)}
${row('**My guess: one change**', 1, 3000, 2000)}
${row('Three changes and a last look', 3, 4200, 3600)}

- **Never more than "Dollars for one new creature or transformation"** in the settings (it starts at $1). Before each call the most it could cost is written
  down and has to fit under that, the day and the month, together with eggs and scenes. The pause switch stops it too.
- At the pace it starts with, a home of three has at most about eight second eggs and six pairs in a month: about $4 to $5. More creatures bring it closer to
  one second egg every three days, about $6 a month together.
- Dollars for a million tokens: ${PRICE.input} in, ${PRICE.cacheWrite} to store, ${PRICE.cacheRead} to read back, ${PRICE.output} out (Anthropic's price page, read 2026-12-22).

## What Opus can change

- **A second egg:** ${CHANGES.join(', ')}. At most one old part may go, and at least one has to be added; the code checks both.
- **A pair:** only additions in free places, and the colour of hands and feet.
- **Never:** ${KEPT.join(', ')}.

## 1. The guide (sent with every call)

The same as for an egg: \`draw/creature-guide.md\`, below its line. It is printed in [PROMPTS.md](PROMPTS.md).

## 2. The first question, for a second egg

With the picture. What it has lived through is put together by code from what really happened (\`world/lives.ts\`); this life is made up.

${quoted(firstMessage(wanted('second-egg')))}

## 3. The first question, for a pair

${quoted(firstMessage(wanted('pair')))}

## 4. Each look, for a second egg

${quoted(lookMessage('second-egg', 1, FORM_REVISIONS, none))}

If the code left something out, or something is wrong with it, that is said in the middle, and with a fault it cannot be approved:

${quoted(lookMessage('second-egg', 2, 1, { repairs: ['eyes: this stays as it was.'], problems: ['Too much of the old one is gone (tail, own part 2): at most 1 of its parts may go.'] }))}

## 5. Each look, for a pair

${quoted(lookMessage('pair', 1, FORM_REVISIONS, none))}

## 6. The last look

${quoted(lastMessage('second-egg', 3, [1, 3], none))}

For a pair:

${quoted(lastMessage('pair', 3, [1, 2, 3], none))}

## 7. Sent with every call

At most ${MAX_TOKENS.toLocaleString('en')} tokens for an answer, thinking included (${LAST_TOKENS.toLocaleString('en')} for the last look), adaptive thinking, effort \`${EFFORT}\`. No tools. About you
it says only how the creature was treated ("most often stroked by the one who looks after the home"), and nothing about this project.
`;
}

if (import.meta.main) fs.writeFileSync(new URL('../PROMPTS-FORMS.md', import.meta.url), formPromptsPage());
