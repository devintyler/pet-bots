// Memory, speech and nights, and a few days of the whole thing with the pretend model.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { check } from '../shared/check.ts';
import type { WorldEvent } from '../shared/event.ts';
import { readScene } from '../shared/scene.ts';
import type { Scene, Situation } from '../shared/scene.ts';
import { startingSettings } from '../shared/settings.ts';
import type { Asker, Question } from './ask/question.ts';
import { freshest, likeness } from './choose.ts';
import { dayOf } from './day.ts';
import { MindState, fade, headOf, newMind, think } from './memory.ts';
import { Mind, leavesTrace, readScenes } from './mind.ts';
import { keepNight, readNight } from './night.ts';
import { catchUp } from './ready.ts';
import { everyPrompt, example } from './tools/prompts-file.ts';
import { live, repeats } from './tools/week.ts';
import { childlike } from './words.ts';

const beats = (...lines: string[]): Scene => ({ why: lines.join(', '), leaves: [], beats: lines.map((l) => { const [who, verb, to] = l.split(' '); return { who, do: verb as 'go', ...(to && { to }), with: false }; }) });
const scene = beats('beware go steepwell', 'beware wave', 'steepwell nod', 'steepwell refuse', 'beware laugh', 'beware sit');

// ---- speech ----------------------------------------------------------------------------------------------------------

test('whatever a model writes, it comes out short and childlike', () => {
  const luck = { at: 1 }, said: string[] = [];
  const lines = ['I was here first, moon', 'However, I truly appreciate this wonderful opportunity to share my treasure with you!', '*giggles* "Is this… mine?" 🎉', 'Where is the thing that was there', 'you go. I look', 'THE STAR IS SLEEPING'];
  for (let i = 0; i < 300; i++) for (const line of lines) said.push(childlike(line, [], luck));
  for (const s of said) {
    assert.ok(s.length > 0 && s.length <= 60 && s.split(' ').length <= 7, s);
    assert.doesNotMatch(s, /[*"“🎉;:]|however|opportunity|treasure/i);
  }
  const wrong = said.filter((s) => !lines.some((l) => l.toLowerCase().includes(s.toLowerCase().replace(/\.+$/, ''))));
  assert.ok(wrong.length > said.length * 0.6, 'most lines are a little wrong');
  assert.ok(said.some((s) => /wh?ere .*(ding|fing|dat|dere)/.test(s)), 'with the same mistakes as in the habits');
});
test('its own words are said the same way every time', () => {
  const luck = { at: 5 };
  for (let i = 0; i < 200; i++) assert.match(childlike('the three-trotter is my rolling thing', ['three-trotter', 'rolling thing'], luck), /three-trotter .*rolling thing/);
});

// ---- memory ----------------------------------------------------------------------------------------------------------

test('an opinion needs a reason, there is room for ten, and unused ones fade', () => {
  const mind = newMind(1), head = headOf(mind, 'hush');
  assert.equal(think(mind, head, 'plum', 'The plum is a liar.', [], 0), null);
  const first = think(mind, head, 'plum', 'The plum comes back by itself.', [4], 0)!;
  think(mind, head, 'plum', 'The plum always comes back by itself.', [9], 1);
  assert.equal(head.opinions.length, 1, 'nearly the same thought makes the old one fresh');
  assert.deepEqual(first.because, [4, 9]);
  for (let i = 0; i < 20; i++) think(mind, head, `thing-${i}`, `Number ${i} is ${'abcdefghijklmnopqrstuvwxyz'.slice(i, i + 5)} today.`, [10 + i], i);
  assert.equal(head.opinions.length, 10);
  const kept = head.opinions[3];
  let nights = 0;
  while (head.opinions.length > 1 && nights < 20) (fade(head, [kept.number]), nights++);
  assert.deepEqual(head.opinions, [kept]);
  assert.ok(nights >= 4 && nights <= 8, `gone after ${nights} nights`);
});

test('a night keeps what has a reason, and refuses the rest', () => {
  const mind = newMind(1), head = headOf(mind, 'hush'), known = new Set(['hush', 'plum', 'beware']);
  const old = think(mind, head, 'plum', 'The plum is asleep.', [1], 0)!;
  mind.played.push({ number: 7, event: 70, when: 0, works: true, scene: { ...scene, beats: scene.beats.map((b) => ({ ...b, who: 'hush' })) } }, { number: 8, event: 80, when: 0, works: false, scene });
  const day = [{ text: 'a', events: [50, 51] }, { text: 'the scene', events: [70] }, { text: 'a broken scene', events: [80] }];
  const answer = (o: object) => { const r = readNight(o); assert.ok(r.ok, JSON.stringify(r)); return r.value; };
  const kept = keepNight(mind, head, answer({ opinions: [{ about: 'beware', opinion: 'Beware is loud on the inside', lines: [1] }, { about: 'nobody', opinion: 'x', lines: [1] }], changed: [{ number: old.number, opinion: 'The plum only looks asleep.', lines: [2] }], project: { text: 'It counts things', next: 'It starts with one', lines: [1] }, word: { says: 'Roll-Fruit!', means: 'plum' }, game: { line: 2, name: 'Say It Again' }, diary: 'I was busy.' }), day, known, 5, '2027-01-04');
  assert.deepEqual(head.opinions.map((o) => [o.text, o.because]), [['The plum only looks asleep.', [70]], ['Beware is loud on the inside.', [50, 51]]]);
  assert.deepEqual([kept.refused.length, head.words[0].says, mind.games[0].name, head.project!.next], [1, 'roll-fruit', 'Say It Again', 'It starts with one.']);
  const second = keepNight(mind, head, answer({ opinions: [{ about: 'plum', opinion: 'Out of thin air', lines: [] }], word: { says: 'three whole words', means: 'plum' }, game: { line: 3, name: 'Broken' }, diary: 'x' }), day, known, 6, '2027-01-05');
  assert.equal(second.refused.length, 3);
  assert.ok(check(MindState, mind).ok);
  for (const nonsense of [undefined, 'hello', [], {}, { opinions: 'many' }]) assert.equal(readNight(nonsense).ok, false);
});

test('a day of many events becomes a few lines that still know their events', () => {
  const events: WorldEvent[] = [{ number: 1, when: 0, kind: 'owner-came', from: 'owner' }];
  for (let i = 2; i < 900; i++) events.push({ number: i, when: i * 1000, kind: 'did', from: 'habit', who: 'hush', thing: ['plum', 'rock'][i % 2], verb: 'inspect', works: true });
  events.push({ number: 900, when: 1_800_000, kind: 'owner-petted', from: 'owner', who: 'hush' }, { number: 901, when: 1_800_000, kind: 'owner-went', from: 'owner' });
  const day = dayOf('hush', events, [], (e) => (e.kind === 'did' ? `Hush studied the ${e.thing}.` : e.kind === 'owner-petted' ? 'You stroked Hush.' : null));
  assert.deepEqual(day.map((l) => l.text), ['The one who watches came once and stayed 30 minutes in all.', 'Hush studied the plum (449 times).', 'Hush studied the rock (449 times).', 'The one who watches stroked Hush.']);
  assert.deepEqual(day[3].events, [900]);
});

// ---- scenes ----------------------------------------------------------------------------------------------------------

test('of several scenes the one least like the last ones is taken', () => {
  const other = beats('steepwell look plum', 'steepwell think', 'steepwell stomp', 'beware flee steepwell', 'steepwell sulk', 'beware nap');
  assert.equal(likeness(scene, scene), 1);
  assert.ok(likeness(scene, other) < 0.2);
  assert.equal(freshest([{ scene }, { scene: other }], [other, scene]).scene, other, 'what was longer ago weighs less');
});
test('one good scene in the answer is enough, and nonsense is refused', () => {
  const { situation } = example();
  assert.equal((readScenes({ scenes: [{ beats: [{ who: 'x', do: 'fly' }] }, scene] }, situation) as { value: Scene[] }).value.length, 1);
  for (const bad of [undefined, {}, { scenes: [] }, { scenes: [beats('beware nod')] }]) assert.equal(readScenes(bad, situation).ok, false);
});
test('what happens while nobody watches has to leave a trace, and is told that nobody is there', async () => {
  const { situation } = example(), at = { now: Date.UTC(2027, 0, 5, 12) };
  const away = (...lines: string[]) => ({ scenes: [beats('steepwell look plum', 'steepwell nod', 'steepwell sit', ...lines)] });
  const trace = (...lines: string[]) => leavesTrace(beats(...lines), situation);
  assert.deepEqual([trace('steepwell take plum', 'steepwell put loft'), trace('steepwell take plum', 'steepwell put loft', 'steepwell take plum'), trace('steepwell nod'), trace('beware put')], [true, false, false, true]);
  const answers = [away('steepwell nod', 'steepwell sit', 'beware sit'), away('steepwell take plum', 'steepwell put loft', 'steepwell nod')], asked: Question[] = [];
  const model: Asker = async (q) => (asked.push(q), { text: JSON.stringify(answers[Math.min(asked.length - 1, 1)]), finished: true, usage: { input: 1, cacheRead: 0, cacheWrite: 0, output: 1 } });
  const mind = new Mind({ db: new DatabaseSync(':memory:'), settings: startingSettings, clock: () => at.now, offset: () => 0, models: { deepseek: model } });
  assert.ok(await mind.happening(situation, 7));
  assert.match(asked[0].moment, /gone for about 7 hours/);
  assert.match(asked[1].moment, /nothing is left behind/);
  assert.doesNotMatch(mind.sceneQuestion(situation, 'show').moment, /Nobody is watching/);
  assert.ok(await mind.happening(situation, 12));
  assert.ok(await mind.happening(situation, 14));
  assert.ok(await mind.happening(situation, 15));
  assert.equal(await mind.happening(situation, 17), null, 'five calls are used up');
  assert.equal(asked.length, 5);
  at.now += 25 * 3_600_000;
  assert.ok(await mind.happening(situation, 40));
});
test('at night they look back on a goodbye, and may think something about the one who left', async () => {
  const { night } = example(), asked: Question[] = [];
  const written = { opinions: [{ about: 'hush', opinion: 'Hush went to look for a bigger pond', lines: [1] }], diary: 'It was quiet.' };
  const model: Asker = async (q) => (asked.push(q), { text: JSON.stringify(written), finished: true, usage: { input: 1, cacheRead: 0, cacheWrite: 0, output: 1 } });
  const mind = new Mind({ db: new DatabaseSync(':memory:'), settings: startingSettings, clock: () => 1e12, offset: () => 0, models: { haiku: model } });
  const events: WorldEvent[] = [{ number: 5, when: 0, kind: 'left', from: 'owner', who: 'hush' }, ...['nod', 'sit', 'dance'].map((verb, i) => ({ number: 6 + i, when: i, kind: 'did' as const, from: 'habit' as const, who: 'beware', verb: verb as 'nod', works: true }))];
  await mind.lookBack({ ...night, gone: [{ who: 'hush', name: 'Hush' }], events, say: (e) => (e.kind === 'left' ? 'Hush said goodbye and left.' : `Beware did ${e.verb}.`) });
  assert.match(asked[0].home, /gone for good\*\*\n- `hush`: Hush/);
  assert.match(asked[0].moment, /Hush said goodbye and left\. It will not come back\./);
  assert.deepEqual(mind.head('beware')!.opinions.map((o) => [o.about, o.because]), [['hush', [5]]]);
});
test('hands are put back as they were when the question was asked', () => {
  const { situation } = example();
  const now: Situation = { ...situation, things: situation.things.map((t) => (t.id === 'boat' ? { ...t, heldBy: 'steepwell' } : t)) };
  assert.deepEqual(catchUp(scene, situation, situation), scene);
  const ready = catchUp(scene, situation, now);
  assert.deepEqual(ready.beats.slice(0, 2).map((b) => `${b.who} ${b.do} ${b.to ?? ''}`), ['steepwell put ', 'beware take boat']);
  const read = readScene(ready, now);
  assert.ok(read.ok && !read.leftOut.length);
});

test('a scene leaves something behind only if it was played to its end; and a restart forgets nothing', async () => {
  const { situation } = example(), db = new DatabaseSync(':memory:'), asked: Question[] = [], at = { now: Date.UTC(2027, 0, 5, 20) };
  const model: Asker = async (q) => (asked.push(q), { text: JSON.stringify({ scenes: [{ ...scene, beats: [...scene.beats, { who: 'beware', do: 'say', words: 'I am the wind' }], leaves: [{ who: 'steepwell', about: 'beware', opinion: `Beware waves at nobody, take ${asked.length === 1 ? 'one' : 'twenty more'}` }] }] }), finished: true, usage: { input: 1, cacheRead: 0, cacheWrite: 0, output: 1 } });
  const open = () => new Mind({ db, settings: startingSettings, clock: () => at.now, offset: () => 0, models: { haiku: model } });
  const mind = open(), event = (number: number, kind: 'scene-began' | 'scene-ended', of: number, works = true): WorldEvent => ({ number, when: at.now, kind, from: 'world', who: 'beware', scene: of, works });
  const [first, meanwhile] = await Promise.all([mind.scene(situation), mind.scene(situation)]);
  assert.ok(first && meanwhile === null, 'one question at a time');
  mind.hear([event(1, 'scene-began', 1), event(2, 'scene-ended', 1, false)]);
  assert.equal(mind.head('steepwell')!.opinions.length, 0);
  at.now += 180_000;
  await mind.scene(situation);
  const played = [event(3, 'scene-began', 2), event(4, 'scene-ended', 2)];
  mind.hear(played);
  mind.hear(played); // twice does no harm
  assert.deepEqual(mind.head('steepwell')!.opinions.map((o) => o.because), [[3]]);
  assert.equal(asked[0].rules + asked[0].home, asked[1].rules + asked[1].home, 'the start is the same to the letter, so it can be reread from the cache');
  assert.match(asked[1].moment, /The last scenes/);
  const again = open();
  assert.deepEqual(again.state, JSON.parse(JSON.stringify(mind.state)));
  assert.equal(again.whyOf(2), scene.why);
  assert.ok(again.health().spentToday > 0);
});

test('without a model or without money there is no scene, except a game they know', async () => {
  const { situation } = example(), settings = startingSettings();
  settings.money.paused = true;
  const mind = new Mind({ db: new DatabaseSync(':memory:'), settings: () => settings, clock: () => 1e12, offset: () => 0, models: { haiku: async () => assert.fail('nobody may be asked') } });
  assert.equal(await mind.scene(situation), null);
  mind.state.games.push({ name: 'Wave First', scene: { ...scene, beats: scene.beats.map((b) => ({ ...b, who: b.who === 'beware' ? 'hush' : b.who })) }, players: ['hush', 'steepwell'], know: ['hush', 'steepwell'], since: 0, played: 0, times: 1, because: 1 });
  assert.match((await mind.scene(situation))!.why, /Wave First.*Beware learns it/, 'and somebody new can learn it');
});

// ---- the whole -------------------------------------------------------------------------------------------------------

test('three days: the same twice, within the budget, and every word is childlike', async () => {
  const run = () => live({ days: 3, seed: 7, models: 'pretend' });
  const a = await run(), b = await run();
  assert.deepEqual(a.mind.state, b.mind.state);
  assert.ok(a.told.length > 20 && a.nights.length === 6, `${a.told.length} scenes, ${a.nights.length} nights`); // six minutes between scenes, and each keeps its end
  assert.ok(a.mind.ledger.total > 0.02 && a.mind.ledger.total < 0.3);
  assert.ok(repeats(a.told) <= a.told.length * 0.2);
  assert.ok(a.mind.state.heads.every((h) => h.opinions.every((o) => o.because.length)));
  const said = a.told.flatMap((t) => t.acts.flatMap((x) => x.words ?? [])), written = new Set(a.told.flatMap((t) => t.scene.beats.flatMap((x) => x.words ?? [])));
  assert.ok(said.length > 60 && said.every((s) => s.split(' ').length <= 7));
  assert.ok(said.filter((s) => !written.has(s)).length > said.length * 0.5);
});
test('a week in which models fail half the time goes on, and costs no more', async () => {
  const w = await live({ days: 3, seed: 2, models: 'pretend', mishaps: 0.6 });
  assert.ok(w.told.length > 10);
  assert.ok(w.mind.ledger.table().some((r) => r.model === 'deepseek'));
  assert.ok(w.mind.ledger.total < 1);
});
test('the name they have for the owner is told to the models only if there is one, and is said right', () => {
  const { situation, night, day } = example(), settings = startingSettings();
  const mind = new Mind({ db: new DatabaseSync(':memory:'), settings: () => settings, clock: () => 0, offset: () => 0, models: {} });
  const head = { who: 'steepwell', name: 'Steepwell', opinions: [], words: [], diary: [] };
  const all = () => [mind.sceneQuestion(situation, 'show'), mind.happeningQuestion(situation, 'waiting', 5), mind.nightQuestion(night, head, day, true)];
  const before = all();
  settings.world.callsYou = 'Quillon';
  all().forEach((q, i) => {
    assert.match(q.home, /call the one who watches Quillon\./);
    assert.ok(q.home.replace(/\n\n\*\*The name of the one who watches\*\*\n.*/, '') === before[i].home && q.rules === before[i].rules && !/name of the one/.test(before[i].home), 'without a name nothing is different');
  });
  assert.doesNotMatch(JSON.stringify(mind.wishQuestion({ who: 'a', name: 'A', note: '', mind: { bold: 0, cheer: 0, curious: 0 } }, [])), /Quillon/);
  const luck = { at: 3 };
  for (let i = 0; i < 300; i++) {
    assert.match(childlike('is QUILLON there with the string', [], luck, ['Quillon']), /¤/);
    assert.doesNotMatch(childlike('mo, look. aunt li has a string', [], luck, ['Quillon', 'Mo Li']), /quillon|\bmo\b|\bli\b/i, 'also an old one, and every part of it');
  }
});
test('PROMPTS.md holds every prompt, and the names in the fixed rules belong to nobody here', (t) => {
  const file = fs.readFileSync(path.resolve(import.meta.dirname, 'PROMPTS.md'), 'utf8'), now = everyPrompt();
  // Somebody else's new verb in shared/ changes the prompts too. That must not stop them; the paid run does insist.
  if (file !== now) t.diagnostic('PROMPTS.md is out of date: run node mind/tools/prompts-file.ts before a trial');
  for (const part of ['## Scenes', '## The look back at night', '### The sparks', 'Never more than $1.00']) assert.ok(file.includes(part));
  const { mind, situation, night, day } = example();
  for (const q of [mind.sceneQuestion(situation, 'show'), mind.nightQuestion(night, mind.head('beware')!, day, true)]) assert.doesNotMatch(q.rules, /steepwell|selvedge|beware|thunderpuff|plum|boat/i);
});
