// Prints a piece of life as text, to read how it goes without a page.
//
//   node world/tools/day.ts                             ten minutes of Steepwell, act by act
//   node world/tools/day.ts --minutes 5 --seed 3 --with selvedge [--dice]
//   node world/tools/day.ts --days 1                    a whole day, only what is worth telling
import { parseArgs } from 'node:util';
import { rollScene } from '../dice/roll.ts';
import { makeLife } from '../begin.ts';
import type { Life } from '../life.ts';
import { startScene } from '../scenes.ts';
import { ownerWatches } from '../owner.ts';
import { advance } from '../run.ts';
import { DAY, HOUR, MINUTE } from '../state.ts';
import { sentence } from '../tell.ts';

const { values: ask } = parseArgs({ options: { minutes: { type: 'string', default: '10' }, days: { type: 'string' }, seed: { type: 'string', default: '1' }, hour: { type: 'string', default: '10' }, place: { type: 'string', default: 'home/places/glade-deep.json' }, with: { type: 'string', multiple: true, default: [] }, dice: { type: 'boolean', default: false }, alone: { type: 'boolean', default: false } } });
const start = Date.UTC(2027, 0, 1, Number(ask.hour));
const life = makeLife({ now: start, seed: Number(ask.seed), place: ask.place, creatures: ['steepwell', ...ask.with!] });
const w = life.world;
if (ask.dice) life.onScene = (situation) => void startScene(life, rollScene(situation, w.count.scene + 1));
if (!ask.alone) ownerWatches(life, true);
advance(life, start + (ask.days ? Number(ask.days) * DAY : Number(ask.minutes) * MINUTE));

const name = (id?: string) => life.nameOf(id);
const clock = (when: number) => new Date(when).toISOString().slice(11, 19);
if (ask.days) printTold(life);
else printActs(life);

function printTold({ events }: Life): void {
  for (const e of events) {
    const line = sentence(e, name);
    if (line) console.log(`${clock(e.when)}  ${line}`);
  }
  const hours = (w.now - start) / HOUR;
  console.log(`\n${events.length} events, ${w.count.act} acts, ${(events.length / hours).toFixed(0)} events an hour`);
}
function printActs({ news }: Life): void {
  let quiet = start;
  for (const n of news) {
    if (n.kind === 'thing') console.log(`${clock(n.when)}      (the ${n.thing.record.name} ${n.thing.heldBy ? `is now held by ${name(n.thing.heldBy)}` : n.thing.at ? `lies at ${n.thing.at.x}, ${n.thing.at.z}` : 'is put away'})`);
    if (n.kind === 'visitor') console.log(`${clock(n.when)}          ~ ${n.visitor.id} ${n.visitor.on ? `lands on ${name(n.visitor.on)}` : 'flies on'}`);
    if (n.kind === 'gone') console.log(`${clock(n.when)}          ~ ${n.id} has gone`);
    if (n.kind !== 'act') continue;
    const a = n.act, end = a.path.at(-1);
    if (a.starts - quiet > 2500 && w.creatures.length === 1) console.log(`              ... ${((a.starts - quiet) / 1000).toFixed(0)} seconds of nothing special`);
    quiet = Math.max(quiet, a.ends);
    const walk = end ? ` (walks ${((a.arrives - a.starts) / 1000).toFixed(1)} s to ${end.x}, ${end.z})` : '';
    const words = [name(a.who), a.do, a.how ? `[${a.how}]` : '', a.to ? `-> ${name(a.to)}` : '', a.about ? `about ${name(a.about)}${a.mark ? ` (${a.mark})` : ''}` : '', a.words ? `"${a.words}"` : '', a.works ? '' : 'FAILS', a.feel !== 'calm' ? `{${a.feel}}` : ''];
    console.log(`${clock(a.starts)}  ${words.filter(Boolean).join(' ')}${walk}, ${((a.ends - a.arrives) / 1000).toFixed(0)} s`);
  }
}
