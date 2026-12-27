// Makes four recordings for looking at what can otherwise only be waited for, each from the welcome of deep.json:
//   calls.json    four far apart who talk at once, one of them in the cave: what shows at the edges of the screen
//   eggs.json     an egg that waits for room, a new one and a second one that grow for a minute and a half, and a ready one
//   wind.json     a gust every few seconds, one way and the other, over big and small and some things that lie about
//
//   node home/tools/out-of-sight-recordings.ts
import fs from 'node:fs';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { ItemRecord } from '../../shared/item.ts';
import { FORMAT, Recording } from '../../shared/messages.ts';
import type { CreatureNow, News } from '../../shared/messages.ts';

const file = (name: string) => new URL(`../recordings/${name}.json`, import.meta.url);
const [welcome] = must(Recording, JSON.parse(fs.readFileSync(file('deep'), 'utf8')), 'deep').news;
if (welcome.kind !== 'welcome') throw new Error('deep.json does not begin with a welcome');
const place = JSON.parse(fs.readFileSync(new URL('../places/glade-deep.json', import.meta.url), 'utf8'));
const start = welcome.when;
const thunderpuff = must(CreatureFile, JSON.parse(fs.readFileSync(new URL('../../shared/examples/creatures/thunderpuff.json', import.meta.url), 'utf8')), 'thunderpuff').record;
const [a, b, c] = welcome.creatures;
const on = (who: CreatureNow, patch: string, x: number, z: number, more: Partial<CreatureNow> = {}): CreatureNow => ({ ...who, at: { patch, x, z }, stance: 'stand', feel: 'happy', carried: false, ...more });
const fourth: CreatureNow = { id: 'thunderpuff', record: thunderpuff, at: { patch: 'glade', x: 0, z: 0 }, facing: 'left', feel: 'happy', stance: 'stand', carried: false };

function save(name: string, about: string, creatures: CreatureNow[], rest: (News extends infer N ? (N extends News ? Omit<N, 'number'> : never) : never)[], more: object = {}): void {
  const news = [{ ...welcome, format: FORMAT, place, creatures, things: [], eggs: [], visitors: [], acts: [], names: [], saying: { left: 5, perDay: 5 }, ...more }, ...rest].map((n, i) => ({ ...n, number: i + 1 }) as News);
  fs.writeFileSync(file(name), `${JSON.stringify(must(Recording, { about, news }, name))}\n`);
}

// ---- calls ----
let act = 0;
const says = (who: string, seconds: number, words: string, lasts = 5) => ({
  kind: 'act' as const,
  when: start + seconds * 1000,
  act: { act: ++act, who, do: 'say' as const, words, feel: 'happy' as const, path: [], starts: start + seconds * 1000, arrives: start + seconds * 1000, ends: start + (seconds + lasts) * 1000, works: true },
});
/** It has something on its mind, or sets off to do something: a tab with a picture, if it is out of sight. */
const thinks = (who: string, seconds: number, about: string) => ({
  kind: 'act' as const,
  when: start + seconds * 1000,
  act: { act: ++act, who, do: 'think' as const, about, mark: 'love' as const, feel: 'happy' as const, path: [], starts: start + seconds * 1000, arrives: start + seconds * 1000, ends: start + (seconds + 5) * 1000, works: true },
});
const setsOff = (who: string, seconds: number, from: number, to: number, aim: { to?: string; sign?: 'water' | 'bed' }) => ({
  kind: 'act' as const,
  when: start + seconds * 1000,
  act: { act: ++act, who, do: 'go' as const, aim, feel: 'happy' as const, path: [{ patch: 'glade', x: from, z: 0 }, { patch: 'glade', x: to, z: 0 }], starts: start + seconds * 1000, arrives: start + (seconds + 6) * 1000, ends: start + (seconds + 6) * 1000, works: true },
});
save(
  'calls',
  'Four who stand far apart talk at once, one of them in the cave; later they think of things and set off.',
  [on(a, 'glade', 0.2, 0), on(b, 'glade', -9, 0), on(c, 'glade', 8.8, -0.8), on(fourth, 'cave', 93, 0)],
  [
    says(b.id, 4, 'come see! i find a round one!', 7),
    says(c.id, 4.5, 'who has take my leaf?', 7),
    says('thunderpuff', 5, 'echo echo, it talk back to me', 7),
    says(a.id, 8, 'where is everybody?', 4),
    says(c.id, 14, 'flower so very very big today, i want you look it now', 6),
    says(b.id, 15, 'splash!', 3),
    says(a.id, 22, 'hm.', 3),
    thinks(b.id, 30, a.id),
    setsOff(c.id, 31, 8.8, 7.8, { sign: 'water' }),
    thinks('thunderpuff', 32, a.id),
    setsOff(b.id, 40, -9, -8, { to: c.id, sign: 'bed' }),
    says(c.id, 41, 'who is there?', 4),
  ],
);

// ---- eggs ----
const egg = (id: string, x: number, z: number, main: string, accent: string, more: object = {}) => ({ id, at: { patch: 'glade', x, z }, main, accent, ready: false, ...more });
const young = egg('young', 0.6, 0.7, '#D9A24E', '#FFF3CF', { since: start, about: start + 90_000 });
const second = egg('second', 1.7, 0.2, '#C97B9E', '#FBE3A1', { since: start, about: start + 90_000, of: { who: 'thunderpuff', name: 'Thunderpuff', since: start, about: start + 90_000 } });
save(
  'eggs',
  'Four eggs: one waits for room, a new one and a second one are growing, one is ready.',
  [on(a, 'glade', 0, -0.6), on(b, 'glade', -2.2, 0.3)],
  [{ kind: 'egg', when: start + 90_000, egg: { ...second, ready: true } }, { kind: 'egg', when: start + 110_000, egg: { ...second, ready: true } }],
  { eggs: [egg('resting', 3.1, 0.1, '#7FA8D9', '#F6C177'), young, second, egg('ready', -7.6, 0, '#8DBF6A', '#F7F0C6', { ready: true })] },
);

// ---- wind ----
const plum = must(ItemRecord, JSON.parse(fs.readFileSync(new URL('../../shared/examples/items/bouncing-plum.json', import.meta.url), 'utf8')), 'plum');
const lies = (id: string, x: number, z: number) => ({ id, record: plum, at: { patch: 'glade', x, z } });
save(
  'wind',
  'A gust every few seconds, this way and that.',
  [on(a, 'glade', -0.2, 0), on(b, 'glade', -1.4, 0.4), on(c, 'glade', 1.1, 0.2), on(fourth, 'glade', 2.2, -0.3)],
  [3, 9, 15, 21, 27].map((s, i) => ({ kind: 'gusted' as const, when: start + s * 1000, from: i % 2 ? 4 : -4, to: i % 2 ? -4 : 4, by: 'owner' as const })),
  { things: [lies('plum-1', 0.5, 0.9), lies('plum-2', -0.8, 1)] },
);
