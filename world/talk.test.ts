// Talking at nine hearts (talk.ts, mind/talk.ts): only at nine; what is sent and what never is; what code does with an answer;
// what is kept; the day's cap and the money; privacy; and that a test home may pay for talking and for nothing else.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { CallFailed } from '../mind/ask/question.ts';
import type { Asker, Question } from '../mind/ask/question.ts';
import { Ledger } from '../mind/money.ts';
import { pretendTalk } from '../mind/pretend/talk.ts';
import { TALK_RULES } from '../mind/prompts/talk.ts';
import { Talker, readTalk } from '../mind/talk.ts';
import type { TalkAnswer } from '../mind/talk.ts';
import { must } from '../shared/check.ts';
import { News } from '../shared/messages.ts';
import { startingSettings } from '../shared/settings.ts';
import { TALK_FACTS } from '../shared/talk.ts';
import { setHearts } from './bonds.ts';
import { makeLife } from './begin.ts';
import { SIGN, newsFor } from './called.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Life } from './life.ts';
import { TEST_TALK_MONEY, connect, testHomeRefused } from './models.ts';
import { Store } from './store.ts';
import { TALK_PER_DAY, VISIT, answered, bubbles, factOf, sayable, talk, talkNow, talksNow } from './talk.ts';
import { welcome } from './welcome.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade-deep.json');
const ROOT = path.resolve(import.meta.dirname, '..');
const MORNING = Date.UTC(2027, 0, 1, 9);
/** Two creatures; selvedge has nine hearts with you, steepwell eight and a bit. You are called "Pim". */
function make(): Life {
  const life = makeLife({ now: MORNING, seed: 5, place: GLADE, creatures: ['steepwell', 'selvedge'] });
  ownerWatches(life, true);
  setHearts(life, life.creature('selvedge')!, 9);
  setHearts(life, life.creature('steepwell')!, 8.9);
  life.world.settings.world.callsYou = 'Pim';
  life.world.called = ['Pim'];
  return life;
}
const answer = (a: Partial<TalkAnswer>): TalkAnswer => ({ says: 'Sea! Big wet floor?', feel: 'curious', does: 'hop', keep: '', madeUp: false, ...a });
const temp = (t: TestContext) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-talk-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
};

test('only one with nine hearts can be talked with; asleep or with nothing typed it is refused', () => {
  const life = make();
  assert.match(talk(life, 'steepwell', 'hello').answer.why ?? '', /nine hearts/);
  assert.match(talk(life, 'selvedge', '   ').answer.why ?? '', /Type something/);
  assert.match(talk(life, 'nobody', 'hi').answer.why ?? '', /nobody/);
  assert.deepEqual(talksNow(life).map((t) => t.who), ['selvedge'], 'the card can talk only with the one at nine');
});

test('your line: it thinks with a hum, and the model is told the moment, with your name, what it knows, and nothing it made up', () => {
  const life = make(), c = life.creature('selvedge')!;
  c.talk = { facts: [`${SIGN} likes the rain`], lines: [{ you: true, words: 'what did you dream?' }, { you: false, words: 'i tink a moon of plum', unsure: true }, { you: true, words: 'and Pim?' }, { you: false, words: 'yes!' }], at: life.world.now };
  const { answer: a, asks } = talk(life, 'selvedge', 'Pim went to the sea today');
  assert.ok(a.ok && asks);
  assert.equal(c.act?.do, 'think', 'it tilts its head and thinks');
  assert.equal(c.act?.words, 'hmm…', 'and hums');
  assert.ok(talkNow(life, c).waiting);
  assert.equal(asks.you, 'Pim');
  assert.ok(asks.knows.includes('Pim likes the rain'), 'what it kept, with your name filled in for the model');
  assert.ok(!asks.lines.some((l) => /moon/.test(l.words)), 'a line it made up is not sent back');
  assert.ok(asks.lines.some((l) => l.words === 'yes!'));
  assert.equal(asks.said, 'Pim went to the sea today');
  assert.ok(c.talk.lines.at(-1)!.words.startsWith(SIGN), 'your name is stored as the sign, never as written');
  assert.match(talk(life, 'selvedge', 'again').answer.why ?? '', /still thinking/);
});

test('the answer: said in bubbles of its own, marked for your page only, with a movement; a fact kept', () => {
  const life = make(), c = life.creature('selvedge')!;
  const { asks } = talk(life, 'selvedge', 'i went to the sea today');
  answered(life, 'selvedge', c.talk!.waits!, { answer: answer({ keep: 'was at the sea today' }) });
  assert.equal(c.talk!.waits, undefined);
  assert.equal(c.plan?.idea, 'answers: talk');
  assert.deepEqual(c.plan!.steps.map((s) => s.do), ['hop', 'say']);
  assert.ok(c.plan!.steps.every((s) => s.do !== 'say' || s.yours));
  assert.deepEqual(c.talk!.facts, ['was at the sea today']);
  assert.equal(c.talk!.lines.length, 2);
  assert.ok(asks);
  // It is said: a page that only looks sees it talk, without the words.
  life.news.length = 0;
  advance(life, life.world.now + 6 * SECOND);
  const said = life.news.find((n): n is Extract<News, { kind: 'act' }> => n.kind === 'act' && n.act.who === 'selvedge' && n.act.do === 'say');
  assert.ok(said?.act.words, 'it says it');
  const looker = newsFor(said, '', ['Pim'], [], false, life.world.hush) as Extract<News, { kind: 'act' }>;
  assert.equal(looker.act.words, undefined, 'a looker gets no words');
  assert.ok((newsFor(said, 'Pim', ['Pim'], [], true, life.world.hush) as Extract<News, { kind: 'act' }>).act.words);
});

test('code decides what is said: actions in stars come out (one becomes a movement), made-up lines say so, cut only past 18 words', () => {
  assert.deepEqual(sayable(answer({ says: 'oh no, Pim sad? *hums softly* pond feel better?', does: 'nothing' })), { says: 'oh no, Pim sad? pond feel better?', does: 'nothing', unsure: false });
  assert.deepEqual(sayable(answer({ says: '*hops* me first!', does: 'nothing' })), { says: 'me first!', does: 'hop', unsure: false });
  assert.equal(sayable(answer({ says: '(giggles) silly', does: 'nod' })).does, 'nod', 'its own movement stays');
  const made = sayable(answer({ says: 'Beware ate the moon!', madeUp: true }));
  assert.equal(made.says, 'i tink beware ate the moon!');
  assert.ok(made.unsure);
  assert.ok(sayable(answer({ says: 'i think Pip took it' })).unsure, 'a hedge marks it even if the model forgot to');
  const seventeen = Array.from({ length: 17 }, (_, i) => `w${i}`).join(' ');
  assert.equal(sayable(answer({ says: seventeen })).says, seventeen, 'a cute longer one stays whole');
  const long = sayable(answer({ says: Array.from({ length: 25 }, (_, i) => `w${i}`).join(' ') })).says;
  assert.equal(long.split(' ').length, 18);
  assert.ok(long.endsWith('…'));
  assert.equal(readTalk({ says: 'hi', feel: 'ecstatic', does: 'tilt' })?.does, 'nothing', 'only the listed movements');
  assert.equal(readTalk({ says: 'hi', feel: 'ecstatic' })?.feel, 'calm');
  assert.equal(readTalk({ feel: 'happy' }), null);
});

test('a line it made up is marked, kept from the next question, and nothing of it is remembered', () => {
  const life = make(), c = life.creature('selvedge')!;
  talk(life, 'selvedge', 'what did you dream?');
  answered(life, 'selvedge', c.talk!.waits!, { answer: answer({ says: 'I dream of a cloud cake!', madeUp: true, keep: 'likes cake' }) });
  assert.equal(c.talk!.facts.length, 0, 'a made-up line keeps nothing');
  assert.ok(c.talk!.lines.at(-1)!.unsure);
  life.world.now += 20 * SECOND;
  const { asks } = talk(life, 'selvedge', 'and then?');
  assert.ok(asks && !asks.lines.some((l) => /cake/.test(l.words)));
});

test('a fact is kept only if it looks like one: short, no long numbers, no @, not your own line, not known yet; twelve at most', () => {
  assert.equal(factOf('likes the rain', 'i like the rain', [], []), 'likes the rain');
  assert.equal(factOf('phone is 555 1234 99', 'x', [], []), null);
  assert.equal(factOf('mail pim@example.org', 'x', [], []), null);
  assert.equal(factOf('a b c d e f g h i', 'x', [], []), null);
  assert.equal(factOf('i like the rain', 'I like the rain!', [], []), null, 'what you said, word for word');
  assert.equal(factOf('Likes the rain.', 'x', ['likes the rain'], []), null, 'known already');
  assert.equal(factOf('Pim likes tea', 'x', [], ['Pim']), `${SIGN} likes tea`);
  const life = make(), c = life.creature('selvedge')!;
  for (let i = 0; i < TALK_FACTS + 3; i++) {
    life.world.now += 30 * SECOND;
    talk(life, 'selvedge', `fact ${i}`);
    answered(life, 'selvedge', c.talk!.waits!, { answer: answer({ keep: `likes colour ${'abcdefghijklmnopq'[i]}` }) });
  }
  assert.equal(c.talk!.facts.length, TALK_FACTS);
  assert.equal(c.talk!.facts[0], 'likes colour d', 'the oldest dropped');
});

test('1000 lines a day for the whole home; then, paused, or with no money: it babbles and is tired of words until tomorrow', () => {
  const life = make(), c = life.creature('selvedge')!;
  life.world.talked = { day: '2027-01-01', lines: TALK_PER_DAY - 1 };
  assert.ok(talk(life, 'selvedge', 'one more').asks, 'the last line is asked');
  answered(life, 'selvedge', c.talk!.waits!, { answer: answer({}) });
  advance(life, life.world.now + 30 * SECOND); // it says that answer
  const tired = talk(life, 'selvedge', 'and another');
  assert.ok(tired.answer.ok && !tired.asks, 'no model is asked');
  assert.ok(talkNow(life, c).tired);
  assert.equal(c.plan?.idea, 'answers: babble');
  life.world.now += 24 * 60 * MINUTE; // the next day
  assert.ok(!talkNow(life, c).tired);
  life.world.settings.money.paused = true;
  assert.ok(talkNow(life, c).tired && !talk(life, 'selvedge', 'hi').asks, 'paused');
  life.world.settings.money.paused = false;
  life.world.now += 30 * SECOND;
  talk(life, 'selvedge', 'hi again');
  answered(life, 'selvedge', c.talk!.waits!, { none: 'money', why: 'the day is spent' });
  assert.ok(talkNow(life, c).tired, 'no money today: tired for the rest of it');
  life.world.now += 30 * SECOND;
  assert.equal(talk(life, 'selvedge', 'hello?').asks, undefined);
});

test('a model that brings nothing usable: it babbles, and the card is not tired', () => {
  const life = make(), c = life.creature('selvedge')!;
  talk(life, 'selvedge', 'hello');
  answered(life, 'selvedge', c.talk!.waits!, { none: 'model', why: 'not the asked-for form' });
  assert.equal(c.plan?.idea, 'answers: babble');
  assert.ok(!talkNow(life, c).tired);
  assert.equal(c.talk!.lines.length, 1, 'no line of its own');
});

test('the visit ends after ten quiet minutes: its lines are gone from the card and from what is sent', () => {
  const life = make(), c = life.creature('selvedge')!;
  talk(life, 'selvedge', 'hello');
  answered(life, 'selvedge', c.talk!.waits!, { answer: answer({}) });
  life.world.now += VISIT + SECOND;
  assert.equal(talkNow(life, c).lines.length, 0);
  assert.deepEqual(talk(life, 'selvedge', 'back again').asks?.lines, []);
});

test('privacy: talking is for the owner\'s pages only, with your name filled in there alone', () => {
  const life = make(), c = life.creature('selvedge')!;
  talk(life, 'selvedge', 'Pim is here');
  answered(life, 'selvedge', c.talk!.waits!, { answer: answer({ says: 'Pim! hello Pim', keep: 'Pim has a cat' }) });
  const news = must(News, { kind: 'talk', number: 1, when: 1, talk: talkNow(life, c) }, 'talk news');
  assert.equal(newsFor(news, '', ['Pim'], [], false), null, 'a page that only looks never hears of it');
  const mine = newsFor(news, 'Pim', ['Pim'], [], true) as Extract<News, { kind: 'talk' }>;
  assert.ok(mine.talk.lines[0].words.startsWith('Pim is here'));
  assert.ok(mine.talk.facts[0].includes('Pim'));
  const hello = welcome(life, 'p', 'look', life.world.now, [], talksNow(life));
  assert.equal((newsFor(hello, '', ['Pim'], [], false) as Extract<News, { kind: 'welcome' }>).talks, undefined);
  assert.ok((newsFor(hello, 'Pim', ['Pim'], [], true) as Extract<News, { kind: 'welcome' }>).talks?.length);
  assert.equal(welcome(life, 'p', 'act', life.world.now).talks, undefined, 'a home where nobody can talk says nothing of it');
});

test('a bubble holds 60 letters: a longer answer is said in two or three, at a full stop where one fits', () => {
  assert.deepEqual(bubbles('short one'), ['short one']);
  const two = bubbles('My room is blue. I hold my jar, and a blue button, and my very good rock.');
  assert.deepEqual(two, ['My room is blue.', 'I hold my jar, and a blue button, and my very good rock.']);
  assert.ok(bubbles('a'.repeat(30) + ' ' + 'b'.repeat(40) + ' ' + 'c'.repeat(50)).every((b) => b.length <= 60));
});

test('one call per line, through the money lock, with thinking off; nothing usable or no money is said so', async () => {
  const asked: Question[] = [];
  const db = new DatabaseSync(':memory:'), money = { ...startingSettings().money };
  const ledger = new Ledger(db, () => money, () => new Date(MORNING));
  const fake = (reply: string | Error): Asker => async (q) => {
    asked.push(q);
    if (reply instanceof Error) throw reply;
    return { text: reply, finished: true, usage: { input: 200, cacheRead: 700, cacheWrite: 0, output: 50 } };
  };
  const moment = { name: 'Mim', note: 'Hums at stones.', temper: 'timid', words: 'still learning', you: '', where: 'by the pond', others: [], things: [], knows: [], lines: [], said: 'hello' };
  const good = await new Talker({ ask: fake('{"says": "hi!", "feel": "happy", "does": "hop", "keep": "", "madeUp": false}'), ledger }).answer(moment);
  assert.ok('answer' in good && good.answer.says === 'hi!');
  assert.ok(asked[0].quick, 'thinking off, at the lowest effort');
  assert.equal(asked[0].rules, TALK_RULES);
  assert.ok(!asked[0].moment.includes('Pim'), 'without a name for you, none is sent');
  assert.equal(ledger.table()[0].job, 'talk');
  const bad = await new Talker({ ask: fake('I will just hum.'), ledger }).answer(moment);
  assert.ok('none' in bad && bad.none === 'model');
  const down = await new Talker({ ask: fake(new CallFailed('busy', { billed: false, again: true })), ledger }).answer(moment);
  assert.ok('none' in down && down.none === 'model');
  assert.equal(ledger.table().reduce((n, r) => n + r.calls, 0), 3, 'every line counts, also one that failed');
  money.paused = true;
  const calls = asked.length, paused = await new Talker({ ask: fake('{}'), ledger }).answer(moment);
  assert.ok('none' in paused && paused.none === 'money');
  assert.equal(asked.length, calls, 'nobody is asked');
});

test('the pretend model answers the things a real one must handle: a fact, a made-up line, a written action, a long line', async () => {
  const ask = pretendTalk(3), q = (said: string) => ({ rules: TALK_RULES, moment: '', facts: { name: 'Mim', note: '', temper: '', words: '', you: 'Pim', where: 'near the pond, in the morning', holds: 'the feather', others: ['Pip'], things: [], knows: [], lines: [], said } }) as unknown as Question;
  const read = async (said: string) => readTalk(JSON.parse((await ask(q(said))).text))!;
  assert.equal((await read('i went to the sea today')).keep, 'went to the sea');
  assert.ok((await read('what did you dream?')).madeUp);
  assert.match((await read('i had a sad day')).says, /\*hums softly\*/);
  assert.ok((await read('tell me everything')).says.split(' ').length > 18);
});

test('a test home may pay for talking and for nothing else, with its own small limits; elsewhere talking needs --paid talk', async (t) => {
  const home = path.join(ROOT, 'data'), port = 8850;
  assert.equal(testHomeRefused({ paid: [], data: '/tmp/try', home, port }), null);
  assert.equal(testHomeRefused({ paid: ['talk'], data: '/tmp/try', home, port }), null);
  for (const word of ['scenes', 'away', 'wishes', 'eggs', 'forms']) assert.ok(testHomeRefused({ paid: ['talk', word], data: '/tmp/try', home, port }), word);
  assert.ok(testHomeRefused({ paid: ['talk'], data: home, home, port }), 'never the running game\'s data');
  assert.ok(testHomeRefused({ paid: [], data: '/tmp/x/data', home, port }), 'nor a folder called data');
  assert.ok(testHomeRefused({ paid: ['talk'], data: '/tmp/try', home, port: 8802 }), 'nor its port');
  // main.ts says no before it reads anything.
  const folder = temp(t);
  const started = spawnSync(process.execPath, [path.join(ROOT, 'world/main.ts'), '0', '--data', folder, '--test-hearts', '--paid', 'talk', '--paid', 'scenes'], { encoding: 'utf8', timeout: 60_000 });
  assert.equal(started.status, 2);
  assert.match(started.stderr, /nothing paid but --paid talk/);
  assert.deepEqual(fs.readdirSync(folder), [], 'nothing was written');

  // What connect() gives: nobody talks without the word, the pretend model in a test home, and real talking there has its own limits.
  const world = make().world, store = () => new Store(temp(t));
  assert.equal((await connect({ paid: [], keys: '/nonexistent', store: store(), world })).talk, undefined);
  assert.ok((await connect({ paid: [], keys: '/nonexistent', store: store(), world, testHome: true })).talk);
  let calls = 0;
  // Each line as dear as a long one could be (400,000 tokens in): the day's limit of the test home comes after about fifty.
  const haiku: Asker = async () => ((calls += 1), { text: '{"says": "hi"}', finished: true, usage: { input: 400_000, cacheRead: 0, cacheWrite: 0, output: 20 } });
  const { talk: paid } = await connect({ paid: ['talk'], keys: '/nonexistent', store: store(), world, testHome: true, models: { haiku }, clock: () => MORNING });
  const moment = { name: 'Mim', note: '', temper: '', words: '', you: '', where: 'here', others: [], things: [], knows: [], lines: [], said: 'x'.repeat(120) };
  let answered = 0;
  for (let i = 0; i < 400; i++) if ('answer' in (await paid!.answer(moment))) answered++;
  assert.equal(answered, calls);
  assert.ok(calls > 0 && calls < 400, `stopped by its own limit of $${TEST_TALK_MONEY.perDay} a day (${calls} lines)`);
});

test('the review document holds the prompt as it is sent, for the owner to read before any paid use', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/reviews/2026-12-30-talking.md'), 'utf8');
  const revised = doc.slice(doc.indexOf('## The revised prompt'));
  assert.ok(revised.length > 100, 'a section "The revised prompt"');
  assert.ok(revised.includes(`~~~text\n${TALK_RULES}\n~~~`), 'with the fixed part word for word');
});
