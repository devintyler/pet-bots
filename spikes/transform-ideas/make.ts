// Lets Opus draw the "after" forms, and look at what it drew. THIS COSTS MONEY, and it has never been run with --paid: the
// forms on the page were written by hand (after.ts). The owner's go was for the night of 2026-12-24 only, so ask again first.
//
//   node spikes/transform-ideas/make.ts                 writes PROMPTS.md and says what it would do; free
//   node spikes/transform-ideas/make.ts --paid          does it, for every job that has no result yet
//   node spikes/transform-ideas/make.ts --paid --only journey
//
// Every call sets its worst case aside in spending.jsonl first and is refused if that does not fit under CAP. What a call
// really cost takes its place afterwards. If the program dies in between, the worst case stays counted.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { must } from '../../shared/check.ts';
import { CreatureRecord, mendCreature } from '../../shared/creature.ts';
import { MODELS } from '../../mind/models.ts';
import { LAST_TOKENS, MAX_TOKENS, PRICE } from '../../studio/limits.ts';
import { readAnswer } from '../../studio/maker.ts';
import { CallFailed, Opus, readKey } from '../../studio/model.ts';
import type { Reply } from '../../studio/model.ts';
import { FilePurse, inputOf, mostTokens, pictureTokens, worstCase } from '../../studio/money.ts';
import { GUIDE, lookTurn, request } from '../../studio/prompts.ts';
import type { Turn } from '../../studio/prompts.ts';
import { COLUMNS, ROWS, TILE } from '../../studio/size.ts';
import { firefoxStudio } from '../../studio/studio.ts';
import { JOBS, firstMessage, lastMessage, loadRecord, lookMessage } from './ideas.ts';
import type { Job } from './ideas.ts';

/** Dollars for everything ever in spending.jsonl. The owner allowed 5 (2026-12-24, this session only); less will do. */
const CAP = 3;
const CHANGES = 2; // after the first record

const HERE = import.meta.dirname, RESULTS = path.join(HERE, 'results');
const PICTURE = pictureTokens(COLUMNS * TILE, ROWS * TILE);
const { values: ask } = parseArgs({ options: { paid: { type: 'boolean', default: false }, only: { type: 'string' } } });
const purse = new FilePurse(path.join(HERE, 'spending.jsonl'), () => ({ perMonth: CAP, perDay: CAP, perCreature: 1, paused: false }), { cap: CAP });

const old = (job: Job) => must(CreatureRecord, loadRecord(job.who), job.who);
const result = (id: string) => path.join(RESULTS, `${id}.json`);
const partnerOf = (job: Job): CreatureRecord | undefined => (job.after && fs.existsSync(result(job.after)) ? must(CreatureRecord, loadRecord(result(job.after)), job.after) : undefined);

// ---- every prompt, to read ----
const words = JOBS.map((job) => `## ${job.id}\n\nWith a picture of the creature as it is now.\n\n\`\`\`\n${firstMessage(job, old(job), partnerOf(job))}\n\`\`\``);
fs.writeFileSync(path.join(HERE, 'PROMPTS.md'), `# What Opus would be asked for the transformation ideas

Made by \`make.ts\` from \`ideas.ts\`. Model: Opus, as named in \`mind/models.ts\`, effort high, at most ${MAX_TOKENS} tokens an answer. At most $${CAP} in all, counted in
\`spending.jsonl\`. The fixed text in front of everything is the creature guide, \`draw/creature-guide.md\`, below its line.

${words.join('\n\n')}

## After each picture

\`\`\`
${lookMessage(1, CHANGES, ['(what the soak test found, if anything)'], false)}
\`\`\`

## The last picture

\`\`\`
${lastMessage(CHANGES + 1, [], [1, 2, 3])}
\`\`\`
`);
console.log(`$${purse.spent().ever.toFixed(3)} of $${CAP} is used. Counted with $${PRICE.input} in and $${PRICE.output} out for a million tokens.`);
if (!ask.paid) {
  console.log('PROMPTS.md is written. Nothing was asked and nothing was spent; that needs --paid.');
  process.exit(0);
}
if (MODELS.opus.price.input !== PRICE.input || MODELS.opus.price.output !== PRICE.output) throw new Error('the locks count with another price than mind/models.ts');

const opus = new Opus(MODELS.opus.model, readKey());

/** One conversation: a first record, looks and changes, and a choice at the end. */
async function transform(job: Job): Promise<void> {
  const before = old(job), partner = partnerOf(job);
  if (job.after && !partner) throw new Error(`${job.after} has to be finished first`);
  const talk: Turn[] = [];
  let tokens = mostTokens(GUIDE) + 500;
  const versions: { record: CreatureRecord; repairs: string[]; problems: string[]; said: string }[] = [];

  const say = async (what: string, png: Buffer, text: string, longest: number, again: boolean): Promise<Record<string, unknown>> => {
    const turn = lookTurn(png.toString('base64'), text, again), most = worstCase(tokens + PICTURE + mostTokens(text), longest);
    for (let tries = 1; ; tries++) {
      const call = purse.reserve({ what: `${job.id}, ${what}`, creature: job.id, most });
      let reply: Reply;
      try {
        reply = await opus.ask(request([...talk, turn], longest));
      } catch (e) {
        if (!(e instanceof CallFailed)) throw e;
        if (!e.billed) purse.release(call, e.message);
        if (!e.again || tries >= 3) throw e;
        await new Promise((ok) => setTimeout(ok, 20_000 * tries));
        continue;
      }
      console.log(`${job.id}, ${what}: $${purse.settle(call, reply.usage).toFixed(3)} (at most $${most.toFixed(3)})`);
      const answer = readAnswer(reply);
      if (!answer) {
        if (tries >= 2) throw new Error(`${job.id}, ${what}: no useful answer (${reply.stop})`);
        continue;
      }
      talk.push(turn, { role: 'assistant', content: reply.content });
      tokens = inputOf(reply.usage) + reply.usage.output_tokens;
      return answer;
    }
  };
  /** Mends what came, puts back what has to stay, draws it and lets it go through every movement. */
  const take = async (answer: Record<string, unknown>): Promise<Buffer> => {
    const mended = mendCreature({ ...(answer.record as object), ...Object.fromEntries(job.keeps.map((k) => [k, before[k]])) });
    if (!mended.ok) throw new Error(`${job.id}: not a record: ${mended.problems.join('; ')}`);
    const { png, problems } = await firefoxStudio.draw(mended.value, partner ?? before);
    versions.push({ record: mended.value, repairs: mended.repairs, problems, said: String(answer.looks ?? '') });
    fs.writeFileSync(path.join(RESULTS, `${job.id}-look-${versions.length}.png`), png);
    return png;
  };

  const { png: now } = await firefoxStudio.draw(before, partner ?? before);
  let png = await take(await say('first record', now, firstMessage(job, before, partner), MAX_TOKENS, true));
  let chosen = 0;
  while (!chosen) {
    const look = versions.length, { repairs, problems } = versions[look - 1], left = CHANGES + 1 - look;
    const wrong = [...repairs.map((r) => `The code could not use a value and changed it. ${r}`), ...problems.map((p) => `When it was put through its movements, something went wrong. ${p}`)];
    if (left > 0) {
      const answer = await say(`look ${look}`, png, lookMessage(look, left, wrong, problems.length > 0), MAX_TOKENS, look < 3);
      if (answer.record) png = await take(answer);
      else if (answer.done === true && !problems.length) chosen = look;
      else throw new Error(`${job.id}: neither done nor a record`);
    } else {
      const able = versions.flatMap((v, i) => (v.problems.length ? [] : [i + 1]));
      if (!able.length) throw new Error(`${job.id}: nothing passed the soak test`);
      const show = Number((await say('last look', png, lastMessage(look, wrong, able), LAST_TOKENS, false)).show) - 1;
      chosen = able.includes(show) ? show : able.at(-1)!;
    }
  }
  fs.writeFileSync(result(job.id), `${JSON.stringify({ job: job.id, chosen, said: versions[chosen - 1].said, record: versions[chosen - 1].record, versions }, null, 1)}\n`);
  console.log(`${job.id}: look ${chosen} of ${versions.length}, $${purse.spentOn(job.id).toFixed(3)} in all`);
}

fs.mkdirSync(RESULTS, { recursive: true });
for (const job of JOBS) {
  if ((ask.only && ask.only !== job.id) || fs.existsSync(result(job.id))) continue;
  try {
    await transform(job);
  } catch (e) {
    console.error(`${job.id} stopped: ${(e as Error).message}`); // the others go on
  }
}
console.log(`Spent so far: $${purse.spent().ever.toFixed(3)} of $${CAP}.`);
