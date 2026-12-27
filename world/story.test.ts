// Being told the story: the line that says what is going on, and what sleepers dream.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { News, Recording } from '../shared/messages.ts';
import { APPROVED } from '../mind/prompts/approved.ts';
import { LINE_ANSWER, sceneRules } from '../mind/prompts/scene.ts';
import { DREAM, nightRules } from '../mind/prompts/night.ts';
import { keepNight, readNight } from '../mind/night.ts';
import { headOf, newMind } from '../mind/memory.ts';
import { makeLife } from './begin.ts';
import { newsFor } from './called.ts';
import { dreamsOf } from './dreams.ts';
import { asleep } from './life.ts';
import type { Life } from './life.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { endScene, situationNow, startScene } from './scenes.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import { welcome } from './welcome.ts';

const three = ['steepwell', 'selvedge', 'beware'];
const make = (hour = 10) => makeLife({ now: Date.UTC(2027, 0, 1, hour), seed: 3, place: 'home/places/glade-deep.json', creatures: three });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const of = <K extends News['kind']>(life: Life, kind: K) => life.news.filter((n): n is Extract<News, { kind: K }> => n.kind === kind);
const scene = (upto?: string) => ({ ...(upto && { upto }), why: 'x', beats: three.flatMap((who) => [{ who, do: 'wave' }, { who, do: 'laugh' }]), leaves: [] });

test('a scene is told as it begins, with its line, and again when it is over', () => {
  const life = make(), w = life.world;
  ownerWatches(life, true);
  run(life, SECOND);
  life.news = [];
  assert.ok(startScene(life, scene('Beware wants somebody to jump.')).ok);
  const [began] = of(life, 'scene');
  must(News, JSON.parse(JSON.stringify(began)), 'news');
  assert.equal(began.upto, 'Beware wants somebody to jump.');
  assert.deepEqual([...began.cast].sort(), [...three].sort());
  assert.ok(began.ends > w.now && began.area === 'glade' && began.big === undefined);
  assert.equal(welcome(life, 'page-1', 'act').scene?.scene, began.scene, 'a page that opens in the middle knows');
  while (w.playing) run(life, SECOND);
  assert.deepEqual(of(life, 'scene-over').map((n) => n.scene), [began.scene]);
  assert.equal(welcome(life, 'page-1', 'act').scene, undefined);
  // Broken off, it is over too; without a line there is none, and never `why`, which gives away the ending.
  life.news = [];
  assert.ok(startScene(life, scene()).ok);
  endScene(life, false);
  assert.equal(of(life, 'scene')[0].upto, undefined);
  assert.equal(of(life, 'scene-over').length, 1);
});

test('the name of the owner reaches only their own pages, also through the line and a dream', () => {
  const life = make(), w = life.world;
  w.settings.world.callsYou = 'Pim';
  w.called = ['Pim'];
  ownerWatches(life, true);
  assert.ok(startScene(life, scene('Beware has a thing for Pim.')).ok);
  const [began] = of(life, 'scene'), hello = welcome(life, 'page-1', 'look');
  const dreamt = { who: 'beware', pictures: ['selvedge'], feel: 'calm' as const, words: 'pim stay', until: w.now + 1000 };
  for (const news of [began, hello, { kind: 'dream' as const, number: 1, when: w.now, ...dreamt }, { ...(hello as Extract<News, { kind: 'welcome' }>), dreams: [dreamt] }]) {
    assert.doesNotMatch(JSON.stringify(newsFor(news, '', w.called)), /pim/i);
    must(News, JSON.parse(JSON.stringify(newsFor(news, '', w.called))), 'news');
  }
  assert.match(JSON.stringify(newsFor(began, 'Pim', w.called)), /for Pim\./);
  // Run into another word it is not found as a word: then a looker gets no text at all.
  const joined = newsFor({ ...began, upto: 'Beware calls it Pimsday.' } as News, '', ['Pim'])!;
  assert.ok(joined.kind === 'scene' && joined.upto === undefined);
});

test('sleepers dream while you look at night, one at a time, of what there is', () => {
  const life = make(22), w = life.world;
  ownerWatches(life, true);
  const first = welcome(life, 'page-1', 'act');
  life.news = [];
  w.count.news = first.number;
  run(life, 3 * HOUR);
  const dreams = of(life, 'dream');
  assert.ok(dreams.length > 30, `${dreams.length}`);
  dreams.forEach((d, i) => {
    if (i) assert.ok(d.when >= dreams[i - 1].until + 19 * SECOND, 'one at a time, with a pause');
  });
  must(Recording, JSON.parse(JSON.stringify({ about: 'a night', news: [first, ...life.news] })), 'a night');
});

test('a dream of the night comes before what code would pick, and nobody dreams unwatched', () => {
  const life = make(1), w = life.world;
  run(life, HOUR);
  assert.equal(of(life, 'dream').length, 0);
  ownerWatches(life, true);
  dreamsOf(w).said = Object.fromEntries(three.map((id) => [id, { pictures: ['nest', 'gone-thing'], feel: 'love' as const, words: 'come back' }]));
  let seen = 0;
  for (let i = 0; i < 30 * 60 && seen < 1; i++) {
    life.news = [];
    run(life, SECOND);
    for (const d of of(life, 'dream')) {
      assert.deepEqual([d.pictures, d.mark, d.words], [['nest'], 'love', 'come back']);
      assert.ok(asleep(life.creature(d.who)!));
      assert.equal(welcome(life, 'page-1', 'act').dreams?.[0].who, d.who);
      seen++;
    }
  }
  assert.ok(seen);
});

test('the night keeps a dream only of what there is, and a new night replaces it', () => {
  const mind = newMind(1), head = headOf(mind, 'beware');
  const night = (dream?: object) => {
    const read = readNight({ diary: 'a day', ...(dream && { dream }) });
    assert.ok(read.ok);
    return keepNight(mind, head, read.value, [], new Set(['nest', 'selvedge']), 0, '2027-01-01');
  };
  night({ pictures: ['nest', 'selvedge'], feel: 'happy', words: 'mine' });
  assert.deepEqual(head.dream, { pictures: ['nest', 'selvedge'], feel: 'happy', words: 'mine' });
  assert.match(night({ pictures: ['a-dragon'] }).refused.join(), /not there/);
  assert.equal(head.dream, undefined);
  night();
  assert.equal(head.dream, undefined);
});

// ---- words that wait for the owner -----------------------------------------------------------------------------------

test('new words are in what is sent only once they are switched on', () => {
  const off = { line: false, fromWhereTheyAre: false, dreams: false, yourWord: false }, on = { line: true, fromWhereTheyAre: true, dreams: true, yourWord: true };
  assert.ok(!sceneRules(off).includes('upto') && !sceneRules(off).includes('grows out of what they are doing') && !nightRules(off).includes('dream'));
  assert.ok(sceneRules(on).includes(LINE_ANSWER) && sceneRules(on).includes('grows out of what they are doing') && nightRules(on).includes(DREAM));
  // What the owner has said yes to (2026-12-26, after trial 1). Dreams wait for trial 3.
  assert.deepEqual(APPROVED, { line: true, fromWhereTheyAre: true, dreams: false, yourWord: false });
});
test('what somebody is in the middle of is told only once that is approved', () => {
  const life = make();
  Object.assign(life.creature('beware')!, { plan: { idea: 'sit and look', steps: [], about: 'selvedge', till: life.world.now + MINUTE } });
  assert.doesNotMatch(situationNow(life, undefined, false).text, /in no hurry/);
  assert.match(situationNow(life, undefined, true).text, /Beware is staying by Selvedge, in no hurry\./);
});
