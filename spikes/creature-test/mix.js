// Puts the three groups together, unlabeled, and remembers which is which on the server's side only.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { SECOND } from './src/records.js';
import { PER_GROUP } from './settings.js';

export const GROUPS = [
  { key: 'own', short: "Visual test's own", title: "The visual test's twelve", about: 'Written by hand during the visual test, by a session that knew the drawing code.' },
  { key: 'blind', short: 'Opus, blind', title: 'Opus, blind', about: 'Written by Opus from the guide alone. It never saw a picture.' },
  { key: 'looking', short: 'Opus, looking', title: 'Opus, after looking', about: 'Written by Opus, which then saw pictures of its creature and could change it up to three times.' },
];
const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export function makeMix(eggs) {
  const by = { own: SECOND.map((record) => ({ group: 'own', record })) };
  for (const g of ['blind', 'looking'])
    by[g] = eggs.filter((e) => e.done && e.group === g).map((e) => ({ group: g, record: e.records.at(-1) }));
  for (const g in by) {
    if (by[g].length !== PER_GROUP) throw new Error(`${by[g].length} of ${PER_GROUP} creatures are ready in one of the groups`);
    by[g] = shuffle(by[g]);
  }
  // every shelf of twelve holds four of each, in random places
  const shelves = [0, 1, 2].map((n) => shuffle(Object.values(by).flatMap((list) => list.slice(n * 4, n * 4 + 4))));
  return shelves.flat().map((c, i) => ({ id: i + 1, ...c }));
}
export function loadMix(dir) {
  const file = path.join(dir, 'mix.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const folder = path.join(dir, 'creatures'),
    eggs = fs.existsSync(folder)
      ? fs.readdirSync(folder).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8')))
      : [];
  const mix = makeMix(eggs);
  fs.writeFileSync(file, JSON.stringify(mix, null, 1));
  return mix;
}

export class Answers {
  constructor(dir) {
    this.mix = loadMix(dir);
    this.file = path.join(dir, 'answers.json');
    this.now = fs.existsSync(this.file) ? JSON.parse(fs.readFileSync(this.file, 'utf8')) : { picks: [], seen: [], done: false };
  }
  // What the page may know. The groups are in it only after Finish.
  view() {
    const { done, picks } = this.now;
    if (!done) return { ...this.now, creatures: this.mix.map(({ id, record }) => ({ id, record })) };
    return {
      ...this.now,
      creatures: this.mix,
      groups: GROUPS.map((g) => {
        const mine = this.mix.filter((c) => c.group === g.key);
        return { ...g, count: mine.length, liked: mine.filter((c) => picks.includes(c.id)).length };
      }),
    };
  }
  save({ picks, seen, done }) {
    if (this.now.done) return this.view(); // finished is finished
    const ok = (list, max, min) => Array.isArray(list) && list.every((n) => Number.isInteger(n) && n >= min && n <= max);
    if (!ok(picks, this.mix.length, 1) || !ok(seen, 2, 0)) throw new Error('not an answer');
    this.now = { picks: [...new Set(picks)], seen: [...new Set(seen)], done: done === true && new Set(seen).size === 3 };
    if (this.now.done) this.now.finished = new Date().toISOString();
    fs.writeFileSync(this.file, JSON.stringify(this.now, null, 1));
    return this.view();
  }
}
