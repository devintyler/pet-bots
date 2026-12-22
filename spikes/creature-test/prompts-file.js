// Makes PROMPTS.md, the file the owner reads before saying yes:   node prompts-file.js
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CAP, EFFORT, LOOKS, MAX_TOKENS, MODEL, PER_GROUP, PRICE } from './settings.js';
import { GUIDE, PLACES, draftMessage, lookMessage } from './prompts.js';
import { costOf, imageTokens, worstCase, mostInput } from './money.js';
import { HERE } from './static.js';

const text = (s) => Math.ceil(s.length / 2.5), // tokens, about
  PICTURE = imageTokens(1680, 1008);

// What the run costs if every first record takes `draft` tokens to write (thinking included), every look `look`,
// and each looking creature takes `looks` rounds. Follows the cache marks exactly as the requests set them.
export function estimate({ draft, look, looks, cache = true }) {
  const guide = text(GUIDE);
  let dollars = 0,
    calls = 0;
  const add = (read, write, fresh, out) => {
    calls++;
    dollars += cache
      ? costOf({ cache_read_input_tokens: read, cache_creation_input_tokens: write, input_tokens: fresh, output_tokens: out })
      : costOf({ input_tokens: read + write + fresh, output_tokens: out });
  };
  for (let i = 0; i < PER_GROUP * 2; i++) {
    const brief = 90 + i * 55; // the list of residents grows by about 55 tokens each time
    add(i ? guide : 0, i ? 0 : guide, brief, draft);
    if (i % 2) continue;
    let kept = guide,
      fresh = brief + draft;
    for (let r = 1; r <= looks; r++) {
      fresh += PICTURE + text(lookMessage(r));
      if (r < LOOKS) {
        add(kept, fresh, 0, look);
        kept += fresh;
        fresh = look;
      } else add(kept, 0, fresh, look);
    }
  }
  return { dollars, calls };
}
const usd = (n) => '$' + n.toFixed(2);
const quote = (s) => '~~~text\n' + s + '\n~~~';

export function promptsFile() {
  const low = estimate({ draft: 2000, look: 1800, looks: 2 }),
    mid = estimate({ draft: 3500, look: 3000, looks: 3 }),
    plain = estimate({ draft: 3500, look: 3000, looks: 3, cache: false }),
    high = estimate({ draft: 5500, look: 4500, looks: 3 }),
    one = worstCase(mostInput({ system: [{ type: 'text', text: GUIDE }], messages: [] }));
  return `# Every prompt of the creature test, and what it costs

Nothing here has been sent. This file is made by \`prompts-file.js\` from the same code that sends the prompts, and the
paid run refuses to start if the two differ.

## What happens

${PER_GROUP * 2} eggs, one after the other, with \`${MODEL}\` (effort \`${EFFORT}\`).

- **${PER_GROUP} blind:** one question, one record. The record is used as it comes.
- **${PER_GROUP} with looking:** the same question, then up to ${LOOKS} times: our code draws the creature, Opus sees the picture, and
  changes the record or says it is happy.
- Blind and looking take turns, so neither has the easier half of the list.
- An answer that cannot be used (broken, or cut off) is asked for once more.

Opus is **not** told about your taste, the visual test's creatures, or that this is a test. The guide's old example was
one of the twelve creatures it is compared with (Steepwell), so it is replaced by an empty form.

## What it costs

| | Calls | Cost |
| --- | --- | --- |
| Short answers, two looks each | ${low.calls} | ${usd(low.dollars)} |
| **My guess: three looks each** | **${mid.calls}** | **${usd(mid.dollars)}** |
| Long answers, three looks each | ${high.calls} | ${usd(high.dollars)} |

- **How long Opus thinks is a guess** (3,500 tokens for a first record and 3,000 for a look). It is most of the cost.
- **Never more than ${usd(CAP)}.** Before each call the program adds the most that call could cost (about ${usd(one)} for a first record)
  to what is already spent, and refuses if it does not fit. The total is kept in a file, so it also holds when the run
  is started again. If money gets short, looks are skipped first, so that every egg still gets a record.
- Prompt caching is included. It saves about ${usd(plain.dollars - mid.dollars)} on the middle row: the guide is stored once and read by every call, and each
  creature's earlier pictures are read back during its looks. The last look is not stored, because nothing reads it.
- Prices per million tokens: ${usd(PRICE.input)} in, ${usd(PRICE.cacheWrite)} to store, ${usd(PRICE.cacheRead)} to read back, ${usd(PRICE.output)} out (Anthropic's price page, 2026-12-22).

## 1. The guide (sent with every call)

${quote(GUIDE)}

## 2. The question for each egg

The first egg:

${quote(draftMessage(PLACES[0], []))}

Later eggs also get the list of creatures Opus itself has written so far. With two (these are stand-ins):

${quote(
  draftMessage(PLACES[2], [
    { name: '(first name)', note: '(its note)', body: { plan: 'blob' }, skin: 'fuzz', colors: { main: '#rrggbb' } },
    { name: '(second name)', note: '(its note)', body: { plan: 'quad' }, skin: 'stone', colors: { main: '#rrggbb' } },
  ]),
)}

The places, one for each egg in this order. They are only there to make the eggs differ:

${PLACES.map((p, i) => `${i + 1}. ${p}`).join('\n')}

## 3. Each look (only the ${PER_GROUP} with looking)

A picture like this one (this creature is rolled with dice), and then the text below it:

![An example of the picture Opus gets](sample/sheet.jpg)

${quote(lookMessage(1))}

If the code had to repair something, that is listed in the middle, for example:

${quote(lookMessage(2, { replaced: ['tail: "feathery" is not known, used "none"'], problems: ['walking: a part stretched far away from the body'] }))}

The last look ends differently:

${quote(lookMessage(LOOKS).split('\n').at(-1))}

## 4. Settings sent with every call

\`model: ${MODEL}\`, \`max_tokens: ${MAX_TOKENS}\` (thinking included), \`thinking: adaptive\`, \`effort: ${EFFORT}\`. No tools, no
other text, and nothing about you or the project.
`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(path.join(HERE, 'PROMPTS.md'), promptsFile());
  console.log('Wrote PROMPTS.md');
}
