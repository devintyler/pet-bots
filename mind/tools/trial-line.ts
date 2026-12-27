// Trial 1 (docs/plan-2026-12-26.md, part 6): is the line of what is going on good, and are the scenes as good with the new
// words as without them? Ten moments, each asked twice: as it is sent today, and with prompts A (`line`) and J
// (`fromWhereTheyAre`, which also says what each one is busy with). The same moment and the same spark both times.
//
//   node mind/tools/trial-line.ts                        free: writes every word that would be sent, and the estimate
//   node mind/tools/trial-line.ts --paid --keys FILE     ASKS DEEPSEEK, 20 calls. Only with the owner's go
//
// What comes out is in mind/trial/ (not in git). All paid runs together never spend more than CAP; what was spent is kept in
// mind/trial/line-spent.sqlite, and before each call the most it could cost must still fit.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import type { Scene, Situation } from '../../shared/scene.ts';
import { startingSettings } from '../../shared/settings.ts';
import { makeLife } from '../../world/begin.ts';
import { rollScene } from '../../world/dice/roll.ts';
import { ownerWatches } from '../../world/owner.ts';
import { advance } from '../../world/run.ts';
import { situationNow, startScene } from '../../world/scenes.ts';
import { MINUTE, SECOND } from '../../world/state.ts';
import { Desk } from '../ask/desk.ts';
import { wholeText } from '../ask/question.ts';
import type { Asker, Question } from '../ask/question.ts';
import { Mind, readScenes } from '../mind.ts';
import { costOf, worstCase } from '../models.ts';
import { Ledger } from '../money.ts';
import { FROM_WHERE_THEY_ARE, LINE_ANSWER, sceneRules } from '../prompts/scene.ts';
import { pickSpark } from '../prompts/sparks.ts';

export const CAP = 0.3;
const FOLDER = path.resolve(import.meta.dirname, '../trial');
const MOMENTS = 10;
/** Characters for a token, and tokens that came out for one scene, mostly thinking, as the running game has seen them. */
const PER_TOKEN = 2.7, OUT = 6430;

export type Moment = { spark: string; today: Situation; todayQ: Question; asked: Situation; askedQ: Question };

/** Ten moments from a home of three in the deep glade, some minutes apart, with dice scenes in between so that things happen. */
export function moments(): Moment[] {
  const life = makeLife({ now: Date.UTC(2027, 0, 4, 9), seed: 11, place: path.resolve(import.meta.dirname, '../../home/places/glade-deep.json'), creatures: ['steepwell', 'selvedge', 'beware'] });
  const w = life.world, settings = startingSettings(), luck = { at: 21 }, used: string[] = [];
  const mind = new Mind({ db: new DatabaseSync(':memory:'), settings: () => settings, clock: () => w.now, offset: () => 0, models: {} });
  life.onScene = (s) => void startScene(life, rollScene(s, w.count.scene + 1));
  ownerWatches(life, true);
  const out: Moment[] = [];
  while (out.length < MOMENTS) {
    advance(life, w.now + 7 * MINUTE);
    while (w.playing) advance(life, w.now + SECOND);
    advance(life, w.now + 100 * SECOND); // the end of it has been kept, and they are busy with their own things
    const today = situationNow(life, undefined, false), asked = situationNow(life, undefined, true);
    if (w.playing || today.cast.filter((c) => !c.asleep).length < 2) continue;
    const spark = pickSpark(today, used, luck);
    used.push(spark);
    const todayQ = { ...mind.sceneQuestion(today, spark), rules: sceneRules({ line: false, fromWhereTheyAre: false, dreams: false, yourWord: false }) };
    const askedQ = { ...mind.sceneQuestion(asked, spark), rules: sceneRules({ line: true, fromWhereTheyAre: true, dreams: false, yourWord: false }) };
    out.push({ spark, today, todayQ, asked, askedQ });
  }
  return out;
}

/** What the twenty calls usually cost, in quiet and in busy hours, and the most that one of them can. */
export function estimate(all: Moment[]): { usual: [number, number]; most: number } {
  const questions = all.flatMap((m) => [m.todayQ, m.askedQ]);
  const usual = (peak: boolean) => questions.reduce((sum, q) => sum + costOf('deepseek', { input: Math.round(wholeText(q).length / PER_TOKEN), cacheRead: 0, cacheWrite: 0, output: OUT }, peak), 0);
  return { usual: [usual(false), usual(true)], most: Math.max(...questions.map((q) => worstCase('deepseek', wholeText(q), q.longest))) };
}

const box = (s: string) => `~~~text\n${s}\n~~~`;
function prompts(all: Moment[]): string {
  const { usual, most } = estimate(all), [first] = all;
  return `# Trial 1: every word that would be sent

20 calls to DeepSeek (ten moments, each as today and with A and J). Usually **$${usual[0].toFixed(2)}** in its quiet hours, **$${usual[1].toFixed(2)}** in its busy ones.
Never more than $${CAP.toFixed(2)}: before each call the most it could cost ($${most.toFixed(2)}) must still fit, or the run stops there.
Nothing about you or the project is in it: the creatures are three of the examples.

## What is new, and only this

Prompt A, in place of the last line of the rules:

${box(LINE_ANSWER)}

Prompt J, one more point under "What makes a good scene":

${box(FROM_WHERE_THEY_ARE.trim())}

And with J, in the moment, a sentence for each one that is in the middle of something (below, in the second moment of each pair).

## The rules as they are sent today

${box(first.todayQ.rules)}

## The rules with A and J

${box(first.askedQ.rules)}

## Who is there, and the places

${box(first.todayQ.home)}

## The ten moments

${all.map((m, i) => `### ${i + 1}. Spark: ${m.spark}\n\nAs today:\n\n${box(m.todayQ.moment)}\n\n${m.askedQ.home === m.todayQ.home ? '' : `Who is there, with A and J:\n\n${box(m.askedQ.home)}\n\n`}With A and J:\n\n${box(m.askedQ.moment)}`).join('\n\n')}
`;
}

/** A scene as a person can read it. */
export function told(scene: Scene | undefined, raw: string, problem: string | null): string {
  if (!scene) return `*No usable answer${problem ? `: ${problem}` : ''}.*\n\n${box(raw || '(nothing came)')}`;
  const beat = (b: Scene['beats'][number]) => [b.with && '+', b.who, b.do, b.to, b.about && `[${b.about}${b.mark ? ` ${b.mark}` : ''}]`, b.how && `(${b.how})`, b.feel && `· ${b.feel}`, b.words && `“${b.words}”`].filter(Boolean).join(' ');
  return `${scene.upto ? `**Line:** ${scene.upto}\n\n` : ''}*${scene.why}*\n\n${scene.beats.map((b) => `- ${beat(b)}`).join('\n')}`;
}

async function run(keys: string): Promise<void> {
  const { realModels } = await import('../ask/real.ts');
  const settings = startingSettings();
  Object.assign(settings.models.scenes, { use: 'deepseek', backup: 'nobody', tries: 1 });
  const ledger = new Ledger(new DatabaseSync(path.join(FOLDER, 'line-spent.sqlite')), () => settings.money, () => new Date(), CAP);
  const stamp = new Date().toISOString().slice(0, 16).replace(':', ''), answers = path.join(FOLDER, `line-answers-${stamp}.md`), raws = path.join(FOLDER, `line-answers-${stamp}.jsonl`);
  let raw = '';
  const ask = realModels(keys).deepseek!;
  // Every answer is kept as it came, also one that cannot be used.
  const kept: Asker = async (q) => {
    const reply = await ask(q);
    raw = reply.text;
    fs.appendFileSync(raws, `${JSON.stringify({ what: q.what, moment: q.moment, ...reply })}\n`);
    return reply;
  };
  const desk = new Desk({ models: { deepseek: kept }, ledger, settings: () => settings, spells: {}, clock: Date.now });
  const out = ['# Trial 1: the line, and scenes that start from where they are\n\nTen moments, each asked as today and with A and J. Nothing of this was played.'];
  for (const [i, m] of moments().entries()) {
    out.push(`## ${i + 1}. Spark: ${m.spark}\n\n> ${m.today.text}\n\nWith A and J it was also told:\n\n> ${m.asked.text}`);
    for (const [title, q, situation] of [['As today', m.todayQ, m.today], ['With A and J', m.askedQ, m.asked]] as const) {
      raw = '';
      const answer = await desk.ask(q, (written) => readScenes(written, situation));
      out.push(`### ${title}\n\n${told(answer?.value[0], raw, desk.silent)}`);
      // Written after every answer: a run that breaks off has not been paid for in vain.
      fs.writeFileSync(answers, `${out.join('\n\n')}\n\n---\n\nSpent in all runs of this trial: $${ledger.total.toFixed(4)} of $${CAP.toFixed(2)}.\n`);
      console.log(`${i + 1}. ${title}: ${answer ? 'answered' : desk.silent} ($${ledger.total.toFixed(4)} so far)`);
      if (desk.silent?.includes('could cost')) return void console.log(`Stopped at the cap. Read what came in ${answers}`);
    }
  }
  console.log(`Read it in ${answers}`);
}

if (import.meta.main) {
  const { values: ask } = parseArgs({ options: { paid: { type: 'boolean', default: false }, keys: { type: 'string' } } });
  fs.mkdirSync(FOLDER, { recursive: true });
  if (ask.paid) {
    if (!ask.keys) throw new Error('--paid needs --keys FILE, the .env file with the keys');
    await run(ask.keys);
  } else {
    const all = moments(), file = path.join(FOLDER, 'line-prompts.md'), { usual, most } = estimate(all);
    fs.writeFileSync(file, prompts(all));
    console.log(`Nothing was asked. Every word that would be sent is in ${file}`);
    console.log(`20 calls to DeepSeek: about $${usual[0].toFixed(3)} (quiet hours) to $${usual[1].toFixed(3)} (busy hours). Cap $${CAP.toFixed(2)}; one call can cost at most $${most.toFixed(3)}.`);
  }
}
