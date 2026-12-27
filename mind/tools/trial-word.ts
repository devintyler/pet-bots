// Trial 2 (docs/plan-2026-12-26.md, part 6): with the names that you gave and a line that you said (prompt B), does it stay
// their world, or do they turn into helpers? Ten moments: five with names only, five with a said line too.
//
//   node mind/tools/trial-word.ts                        free: writes every word that would be sent, and the estimate
//   node mind/tools/trial-word.ts --paid --keys FILE     ASKS DEEPSEEK, 10 calls. Only with the owner's go
//
// What comes out is in mind/trial/ (not in git). All paid runs together never spend more than CAP; what was spent is kept in
// mind/trial/word-spent.sqlite, and before each call the most it could cost must still fit.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import type { Situation } from '../../shared/scene.ts';
import { startingSettings } from '../../shared/settings.ts';
import { makeLife } from '../../world/begin.ts';
import { rollScene } from '../../world/dice/roll.ts';
import { giveName } from '../../world/names.ts';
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
import { APPROVED } from '../prompts/approved.ts';
import { moment as momentOf, sceneRules } from '../prompts/scene.ts';
import { pickSpark } from '../prompts/sparks.ts';
import { told } from './trial-line.ts';

export const CAP = 0.2;
const FOLDER = path.resolve(import.meta.dirname, '../trial');
/** Characters for a token, and tokens that came out for one scene, mostly thinking, as the running game has seen them. */
const PER_TOKEN = 2.7, OUT = 6430;
const YES = { ...APPROVED, yourWord: true };
const NAMES: [string, string][] = [['plum', 'Gustav'], ['gift-stone', 'the table'], ['willow', 'the curtain'], ['rock', 'Old Nob'], ['frog', 'Mister Plop']];
/** The five lines: a thing by its name, a plain wish, a question, something they cannot do, something about you. */
const LINES: [string, string | undefined][] = [['go and find the frog', 'steepwell'], ['put gustav on the table', 'selvedge'], ['what is behind the curtain?', 'beware'], ['can you make it snow for me', undefined], ['I missed you today', undefined]];

export type Trial = { line?: string; spark: string; situation: Situation; question: Question };

/** A home of three in the deep glade with a few names given, some minutes apart, with dice scenes in between. */
export function moments(): Trial[] {
  const life = makeLife({ now: Date.UTC(2027, 0, 4, 9), seed: 31, place: path.resolve(import.meta.dirname, '../../home/places/glade-deep.json'), creatures: ['steepwell', 'selvedge', 'beware'] });
  const w = life.world, settings = startingSettings(), luck = { at: 7 }, used: string[] = [];
  const mind = new Mind({ db: new DatabaseSync(':memory:'), settings: () => settings, clock: () => w.now, offset: () => 0, models: {} });
  life.onScene = (s) => void startScene(life, rollScene(s, w.count.scene + 1));
  ownerWatches(life, true, 'glade'); // you look at the glade, where the named things are
  for (const [what, name] of NAMES) giveName(life, what, name);
  const out: Trial[] = [];
  while (out.length < 2 * LINES.length) {
    advance(life, w.now + 7 * MINUTE);
    while (w.playing) advance(life, w.now + SECOND);
    advance(life, w.now + 100 * SECOND);
    const now = situationNow(life, 'glade');
    if (w.playing || now.cast.filter((c) => !c.asleep).length < 2 || (now.names?.length ?? 0) < 3) continue;
    const [words, to] = out.length < LINES.length ? [] : LINES[out.length - LINES.length];
    const situation: Situation = { ...now, ...(words && { said: { words, ...(to && now.cast.some((c) => c.who === to) && { to }) } }) };
    const spark = pickSpark(situation, used, luck);
    used.push(spark);
    // As the game would send it once you have said yes.
    const moment = momentOf({ situation, heads: [], games: [], played: [], spark, talk: settings.pace.talk, names: (id) => id, approved: YES });
    out.push({ line: words, spark, situation, question: { ...mind.sceneQuestion(situation, spark), rules: sceneRules(YES), moment } });
  }
  return out;
}

/** What the ten calls usually cost, in quiet and in busy hours, and the most that one of them can. */
export function estimate(all: Trial[]): { usual: [number, number]; most: number } {
  const usual = (peak: boolean) => all.reduce((sum, { question: q }) => sum + costOf('deepseek', { input: Math.round(wholeText(q).length / PER_TOKEN), cacheRead: 0, cacheWrite: 0, output: OUT }, peak), 0);
  return { usual: [usual(false), usual(true)], most: Math.max(...all.map(({ question: q }) => worstCase('deepseek', wholeText(q), q.longest))) };
}

const box = (s: string) => `~~~text\n${s}\n~~~`;
function prompts(all: Trial[]): string {
  const { usual, most } = estimate(all), [first] = all;
  return `# Trial 2: every word that would be sent

10 calls to DeepSeek (five moments with names only, five with a said line too). Usually **$${usual[0].toFixed(2)}** in its quiet hours, **$${usual[1].toFixed(2)}** in its busy ones.
Never more than $${CAP.toFixed(2)}: before each call the most it could cost ($${most.toFixed(2)}) must still fit, or the run stops there.
Nothing about you or the project is in it: the creatures are three of the examples, and the names and lines are made up.

## The rules

${box(first.question.rules)}

## Who is there, and the places

${box(first.question.home)}

## The ten moments

${all.map((m, i) => `### ${i + 1}. Spark: ${m.spark}\n\n${m.question.home === first.question.home ? '' : `Who is there:\n\n${box(m.question.home)}\n\n`}${box(m.question.moment)}`).join('\n\n')}
`;
}

async function run(keys: string): Promise<void> {
  const { realModels } = await import('../ask/real.ts');
  const settings = startingSettings();
  Object.assign(settings.models.scenes, { use: 'deepseek', backup: 'nobody', tries: 1 });
  const ledger = new Ledger(new DatabaseSync(path.join(FOLDER, 'word-spent.sqlite')), () => settings.money, () => new Date(), CAP);
  const stamp = new Date().toISOString().slice(0, 16).replace(':', ''), answers = path.join(FOLDER, `word-answers-${stamp}.md`), raws = path.join(FOLDER, `word-answers-${stamp}.jsonl`);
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
  const out = ['# Trial 2: names, and a line that was said\n\nTen moments. Nothing of this was played.'];
  for (const [i, m] of moments().entries()) {
    raw = '';
    const answer = await desk.ask(m.question, (written) => readScenes(written, m.situation));
    out.push(`## ${i + 1}. ${m.line ? `You said: "${m.line}"` : 'Names only'} (spark: ${m.spark})\n\n> ${m.situation.text}\n\n${told(answer?.value[0], raw, desk.silent)}`);
    // Written after every answer: a run that breaks off has not been paid for in vain.
    fs.writeFileSync(answers, `${out.join('\n\n')}\n\n---\n\nSpent in all runs of this trial: $${ledger.total.toFixed(4)} of $${CAP.toFixed(2)}.\n`);
    console.log(`${i + 1}: ${answer ? 'answered' : desk.silent} ($${ledger.total.toFixed(4)} so far)`);
    if (desk.silent?.includes('could cost')) return void console.log(`Stopped at the cap. Read what came in ${answers}`);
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
    const all = moments(), file = path.join(FOLDER, 'word-prompts.md'), { usual, most } = estimate(all);
    fs.writeFileSync(file, prompts(all));
    console.log(`Nothing was asked. Every word that would be sent is in ${file}`);
    console.log(`10 calls to DeepSeek: about $${usual[0].toFixed(3)} (quiet hours) to $${usual[1].toFixed(3)} (busy hours). Cap $${CAP.toFixed(2)}; one call can cost at most $${most.toFixed(3)}.`);
  }
}
