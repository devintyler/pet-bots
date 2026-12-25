// How much do they make? Lives a few weeks in a world of their own, without files, models or money, and counts.
//
//   node world/tools/made.ts                        3 creatures, 14 days, two hours of watching a day
//   node world/tools/made.ts --watched 6 --scenes 3 --days 30 --seed 5
//
// The dice that stand in for a model never `make` anything. So that scenes count too, a share of them (`--scenes`: one in
// so many; 0 for none) is given a making at the start, half of them a drawing. A real model may do it more or less often.
import { parseArgs } from 'node:util';
import { rollScene } from '../dice/roll.ts';
import { makeLife } from '../begin.ts';
import { startScene } from '../scenes.ts';
import { ownerWatches } from '../owner.ts';
import { advance } from '../run.ts';
import { DAY, HOUR, MINUTE } from '../state.ts';

const { values: ask } = parseArgs({ options: { days: { type: 'string', default: '14' }, watched: { type: 'string', default: '2' }, scenes: { type: 'string', default: '4' }, seed: { type: 'string', default: '1' } } });
const days = Number(ask.days), watched = Number(ask.watched), share = Number(ask.scenes);
const midnight = Date.UTC(2027, 0, 1);
const life = makeLife({ now: midnight + 8 * HOUR, seed: Number(ask.seed), place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] });
const w = life.world;
let asked = 0;
life.onScene = (situation) => {
  const scene = rollScene(situation, ++asked + Number(ask.seed) * 1000), who = scene.beats[0].who;
  if (share && asked % share === 0) scene.beats.unshift({ who, do: 'make', with: false, ...(asked % (2 * share) === 0 && { about: situation.cast.at(-1)!.who }) });
  startScene(life, scene);
};

const made: Record<string, number> = {}, days2: number[] = [];
let things = 0, drawings = 0, wishes = 0;
for (let day = 0; day < days; day++) {
  const today: Record<string, number> = {};
  // Half of the watching in the morning, half in the evening.
  for (const [from, watching] of [[9, true], [9 + watched / 2, false], [19, true], [19 + watched / 2, false], [24 + 9, false]] as const) {
    ownerWatches(life, watching);
    const until = midnight + day * DAY + from * HOUR;
    while (w.now < until) {
      advance(life, Math.min(until, w.now + 10 * MINUTE));
      for (const e of life.events) {
        if (e.kind !== 'thing-made' && e.kind !== 'wished') continue;
        today[e.who!] = (today[e.who!] ?? 0) + 1;
        if (e.kind === 'wished') wishes++;
        else {
          things++;
          const paper = life.thing(e.thing)?.record.layers[0];
          if (paper?.form === 'box' && paper.w === 0.98 && paper.h === 0.84) drawings++;
        }
      }
      life.events.length = 0;
      life.news = [];
    }
  }
  for (const c of w.creatures) {
    days2.push(today[c.id] ?? 0);
    made[c.id] = (made[c.id] ?? 0) + (today[c.id] ?? 0);
  }
}
const each = days2.reduce((a, b) => a + b, 0) / days2.length;
console.log(`${watched} h watched a day, ${share ? `one scene in ${share} makes something` : 'no making in scenes'}: ${each.toFixed(1)} a creature a day (most ${Math.max(...days2)}); ${things} things, ${drawings} of them drawings (${Math.round((100 * drawings) / Math.max(1, things))}%), ${wishes} wishes`);
