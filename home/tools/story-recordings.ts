// Makes the recordings for being told the story and for staying in the moment:
//
//   node home/tools/story-recordings.ts        writes home/recordings/{calm,told,sitting-back,dream}.json
//
// The creatures, their ways and their acts come from the real world. What the server does not send yet is added here by hand:
// the scenes' lines and the dreams. `calm` is acted: each creature is given long, quiet things to do, so that one can see what
// the page does with somebody who stays. How long they really stay is the world's business (world/pace.ts).
import fs from 'node:fs';
import { must } from '../../shared/check.ts';
import { Recording } from '../../shared/messages.ts';
import type { News } from '../../shared/messages.ts';
import { makeLife } from '../../world/begin.ts';
import { rollScene } from '../../world/dice/roll.ts';
import { ownerWatches } from '../../world/owner.ts';
import { advance } from '../../world/run.ts';
import { startScene } from '../../world/scenes.ts';
import { MINUTE, SECOND } from '../../world/state.ts';
import type { Step } from '../../world/state.ts';
import { welcome } from '../../world/welcome.ts';
import type { Life } from '../../world/life.ts';

const names = ['steepwell', 'selvedge', 'thunderpuff'];
function begin(hour: number, seed: number, before = 30 * SECOND): Life {
  const life = makeLife({ now: Date.UTC(2027, 0, 1) + hour * 60 * MINUTE, seed, place: 'home/places/glade-deep.json', creatures: names });
  ownerWatches(life, true);
  advance(life, life.world.now + before);
  life.news = [];
  return life;
}
type Extra = Extract<News, { kind: 'scene' | 'scene-over' | 'dream' }>;
function save(name: string, about: string, life: Life, first: News, extra: Extra[]): void {
  const news = [first, ...[...life.news, ...extra].sort((a, b) => a.when - b.when)].map((n, i) => ({ ...n, number: i + 1 }));
  const recording = must(Recording, JSON.parse(JSON.stringify({ about, news })), name);
  const file = new URL(`../recordings/${name}.json`, import.meta.url);
  fs.writeFileSync(file, `{\n"about": ${JSON.stringify(recording.about)},\n"news": [\n${recording.news.map((n) => JSON.stringify(n)).join(',\n')}\n]\n}\n`);
  console.log(`${name}: ${recording.news.length} news, ${(fs.statSync(file).size / 1024).toFixed(0)} kB`);
}

// ---- ten calm minutes ---------------------------------------------------------------------------------------------------
/** What each of them does, one after the other. Long stays: that is what there is to look at. */
/** Open ground at the front, side by side, where nothing of the scenery stands before them. */
const HOME: Record<string, number> = { selvedge: 0.5, steepwell: 1.9, thunderpuff: 3.3 };
const spot = (x: number): Step => ({ do: 'go', at: { patch: 'glade', x, z: 0.7 } });
const QUIET: Record<string, Step[][]> = {
  steepwell: [
    [spot(1.9), { do: 'sit', stay: 6 }, { do: 'look', to: 'thunderpuff', stay: 70 }],
    [spot(1.4), { do: 'sit', stay: 20 }, { do: 'look', to: 'selvedge', stay: 60 }, { do: 'say', to: 'selvedge', words: 'nice here', stay: 20 }],
    [spot(1.9), { do: 'sit', stay: 10 }, { do: 'nap', stay: 120 }, { do: 'look', stay: 20 }],
    [spot(2.1), { do: 'make', stay: 80 }],
  ],
  selvedge: [
    [spot(0.5), { do: 'make', stay: 90 }, { do: 'show', to: 'steepwell', stay: 30 }],
    [spot(0.7), { do: 'sit', stay: 8 }, { do: 'look', to: 'thunderpuff', stay: 90 }],
    [spot(0.2), { do: 'look', to: 'flowers', stay: 40 }, { do: 'sit', stay: 40 }],
  ],
  thunderpuff: [
    [spot(3.3), { do: 'sit', stay: 4 }, { do: 'look', to: 'nest', stay: 60 }],
    [spot(3.0), { do: 'sit', stay: 100 }],
    [spot(2.9), { do: 'sit', stay: 5 }, { do: 'look', to: 'steepwell', stay: 80 }],
    [spot(3.5), { do: 'sit', stay: 90 }],
  ],
};
function quiet(): void {
  const life = begin(14, 5), w = life.world, next: Record<string, number> = Object.fromEntries(names.map((n) => [n, 0]));
  w.settings.world.weather = false;
  for (const c of w.creatures) c.plan = { idea: 'stays', steps: [spot(HOME[c.id]), { do: 'sit', stay: 40 }] };
  advance(life, w.now + 30 * SECOND);
  life.news = [];
  const first = welcome(life, 'page-1', 'act'), end = w.now + 10 * MINUTE;
  while (w.now < end) {
    for (const c of w.creatures)
      if (!c.plan?.steps.length) {
        const list = QUIET[c.id];
        c.plan = { idea: 'stays', steps: structuredClone(list[next[c.id]++ % list.length]) };
      }
    advance(life, w.now + SECOND);
  }
  save('calm', 'Ten quiet minutes: each of them stays with what it is doing.', life, first, []);
}

// ---- scenes, with a line for each --------------------------------------------------------------------------------------
const LINES: ((a: string, b: string) => string)[] = [
  (a, b) => `${a} has something to tell ${b}.`,
  (a, b) => `${a} wonders what ${b} is up to.`,
  (a) => `${a} has found something and cannot decide about it.`,
  (a, b) => `${a} would like ${b} to come and see.`,
];
function told(name: string, about: string, view: 'big-moments' | 'sitting-back', minutes: number, seed: number): void {
  const life = begin(11, seed), w = life.world;
  w.settings.world.weather = false;
  w.settings.feel.view = view;
  const first = welcome(life, 'page-1', 'act'), extra: Extra[] = [], start = w.now, end = start + minutes * MINUTE;
  let playing: number | null = null, again = start + 4 * SECOND, count = 0;
  const nobody = life.onScene;
  while (w.now < end) {
    if (!playing && w.now >= again && end - w.now > 40 * SECOND) {
      // the dice write it, about whoever is in the part of the place that is looked at
      life.onScene = (situation) => {
        const scene = rollScene(situation, seed * 100 + count, 25);
        if (startScene(life, scene).ok) {
          const { number, cast, area } = w.playing!, [a, b = a] = cast.map((id) => life.creature(id)!.record.name);
          const x = cast.reduce((sum, id) => sum + life.creature(id)!.at.x, 0) / cast.length;
          extra.push({ kind: 'scene', number: 1, when: w.now, scene: number, cast, area, at: { x }, upto: LINES[count % LINES.length](a, b === a ? 'somebody' : b), ends: w.now + 30 * SECOND });
          playing = number;
          count++;
        }
      };
      life.later({ when: w.now, kind: 'ask-scene' });
      again = Infinity;
    }
    advance(life, w.now + 500);
    life.onScene = nobody;
    if (playing && w.playing?.number !== playing) {
      extra.push({ kind: 'scene-over', number: 1, when: w.now, scene: playing });
      playing = null;
      again = w.now + 45 * SECOND;
    }
  }
  if (!count) throw new Error('no scene was played');
  save(name, about, life, first, extra);
}

// ---- a night with dreams ------------------------------------------------------------------------------------------------
function night(): void {
  const life = begin(23.2, 9, 40 * MINUTE), w = life.world;
  w.settings.world.weather = false;
  const first = welcome(life, 'page-1', 'act'), start = w.now, extra: Extra[] = [];
  const things = w.things.filter((t) => t.at || t.heldBy).map((t) => t.id);
  const DREAMS = [
    { who: 'steepwell', pictures: ['selvedge', things[0] ?? 'flowers', 'toadstool'], feel: 'love', mark: 'love', words: 'lil light' },
    { who: 'selvedge', pictures: ['thunderpuff', 'nest'], feel: 'happy', mark: 'ask', words: 'egg? egg?' },
    { who: 'thunderpuff', pictures: ['stone-ring', 'steepwell'], feel: 'surprised', mark: 'wow', words: 'nuh, mine' },
    { who: 'steepwell', pictures: ['island', 'thunderpuff'], feel: 'curious', mark: undefined, words: undefined },
  ] as const;
  let at = start + 3 * SECOND;
  for (let i = 0; at < start + 3 * MINUTE; i++) {
    const d = DREAMS[i % DREAMS.length];
    extra.push({ kind: 'dream', number: 1, when: at, ...d, pictures: [...d.pictures], until: at + 20 * SECOND });
    at += 26 * SECOND;
  }
  advance(life, start + 3 * MINUTE);
  if (w.creatures.some((c) => c.stance !== 'sleep' && c.stance !== 'nap')) console.warn('not everybody is asleep:', w.creatures.map((c) => `${c.id} ${c.stance}`).join(', '));
  save('dream', 'A night: they sleep, and dream one after the other.', life, first, extra);
}

quiet();
told('told', 'Scenes, each with its line of what is going on.', 'big-moments', 5, 3);
told('sitting-back', 'Sitting back: the view goes to whoever does the most.', 'sitting-back', 6, 4);
night();
