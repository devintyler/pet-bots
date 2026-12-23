// A week of life in one night, as text to read: the real world, its habits and its clock, with a mind that remembers.
//
//   node mind/tools/week.ts                      free: the pretend model. Writes mind/samples/week.md
//   node mind/tools/week.ts --days 2 --seed 5 --out /tmp/x.md
//   node mind/tools/week.ts --paid --days 1 --keys FILE      the real models. Costs money: only with the owner's go
//
// `--paid` may never spend more than CAP, all paid runs of this file together (mind/trial/spent.sqlite remembers), and it
// refuses to start if PROMPTS.md does not show what would be sent.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import type { WorldEvent } from '../../shared/event.ts';
import type { Act } from '../../shared/messages.ts';
import type { Scene, Situation } from '../../shared/scene.ts';
import { loadCreature, makeLife } from '../../world/begin.ts';
import { ownerWatches, pet, pickUp, drop, poke } from '../../world/owner.ts';
import { happeningDue } from '../../world/away.ts';
import { advance } from '../../world/run.ts';
import { situationNow, startScene } from '../../world/scenes.ts';
import { DAY, HOUR, MINUTE, SECOND, addCreature } from '../../world/state.ts';
import { sentence } from '../../world/tell.ts';
import type { Asker } from '../ask/question.ts';
import { likeness } from '../choose.ts';
import { YOU } from '../memory.ts';
import { Mind } from '../mind.ts';
import type { Kept } from '../night.ts';
import { catchUp } from '../ready.ts';
import { pretend } from '../pretend/model.ts';
import { tellActs } from './telling.ts';
import { CAP } from './cap.ts';

/** Dollars, for every paid run there will ever be of this file. No switch raises it. */
export { CAP };
const HERE = path.resolve(import.meta.dirname, '..');
const ARRIVE = ['steepwell', 'selvedge', 'beware']; // one a day
/** When the owner looks in: hour and minutes. Nobody comes on the fifth day. */
const VISITS: [number, number][][] = [[[9.5, 25], [19, 20]], [[8, 15], [18.5, 30]], [[12.5, 20], [20, 25]], [[19.5, 40]], [], [[10, 30], [17, 20]], [[9, 20], [21, 25]]];

export type Told = { day: number; at: number; scene: Scene; model: string; acts: Act[]; works: boolean; game: boolean; away: boolean };
export type Week = { mind: Mind; told: Told[]; nights: { day: number; who: string; kept: Kept }[]; asked: number; events: number; names: (id?: string) => string; visits: number };

export async function live(o: { days: number; seed: number; models: ConstructorParameters<typeof Mind>[0]['models'] | 'pretend'; purse?: { db: DatabaseSync; cap: number }; mishaps?: number; each?: (week: Week, days: number) => void }): Promise<Week> {
  const start = Date.UTC(2027, 0, 4, 7), wallOffset = 0;
  const life = makeLife({ now: start, offset: wallOffset, seed: o.seed, place: path.resolve(HERE, '../home/places/glade.json'), creatures: [ARRIVE[0]] });
  const w = life.world, log: WorldEvent[] = [], told: Told[] = [], nights: Week['nights'] = [];
  const play = o.models === 'pretend' ? pretend(o.seed, { clock: () => w.now, mishaps: o.mishaps }) : null;
  const mind = new Mind({
    db: new DatabaseSync(':memory:'), settings: () => w.settings, clock: () => w.now, offset: () => wallOffset, seed: o.seed, purse: o.purse,
    models: play ? { haiku: play, deepseek: play } : (o.models as Exclude<typeof o.models, 'pretend'>), ...(play ? {} : { priceClock: Date.now }),
  });
  const names = (id?: string) => (id === YOU ? 'you' : life.creature(id)?.record.name ?? (life.thing(id) ? `the ${life.thing(id)!.record.name.toLowerCase()}` : w.place.points.some((p) => p.id === id) ? `the ${id}` : (id ?? '')));
  const plain = (id?: string) => life.creature(id)?.record.name ?? life.thing(id)?.record.name ?? id;
  let asked = 0, waiting: Situation | null = null, visits = 0;
  life.onScene = (s) => void (waiting = s);

  // What the server does after every tick: hand on the news and the events.
  const flush = () => {
    const { news, events } = life;
    life.news = [];
    life.events = [];
    log.push(...events);
    mind.hear(events);
    for (const e of events) {
      if (e.kind === 'scene-began') {
        const p = mind.state.played.find((x) => x.number === e.scene);
        if (p) told.push({ day: Math.floor((e.when - start) / DAY), at: e.when, scene: p.scene, model: p.game ? 'nobody' : 'model', acts: [], works: false, game: !!p.game, away: !w.owner.watching });
      }
      if (e.kind === 'scene-ended' && told.at(-1)) told.at(-1)!.works = !!e.works;
    }
    const now = told.at(-1), ended = log.findLast((e) => e.kind === 'scene-ended');
    // Only those who have a part: what somebody else does meanwhile is its own affair.
    const plays = (who: string) => now!.scene.beats.some((b) => b.who === who);
    if (now) now.acts.push(...news.flatMap((n) => (n.kind === 'act' && plays(n.act.who) && n.act.starts >= now.at && (!ended || ended.when < now.at || n.act.starts <= ended.when - 250) ? [n.act] : [])));
  };
  const until = async (time: number) => {
    while (w.now < time) {
      advance(life, Math.min(time, w.now + (w.owner.watching ? 2 * SECOND : 10 * MINUTE)));
      flush();
      if (happeningDue(life)) {
        const situation = situationNow(life);
        w.nextHappening = w.now + HOUR;
        const scene = await mind.happening(situation, (w.now - w.owner.since) / HOUR);
        if (scene) {
          w.nextHappening = w.now + 4.5 * HOUR;
          advance(life, w.now + MINUTE);
          flush();
          startScene(life, { ...catchUp(scene, situation, situationNow(life)), leaves: [] }, { away: true });
        }
      }
      if (!waiting) continue;
      const situation = waiting;
      waiting = null;
      asked++;
      const scene = await mind.scene(situation);
      advance(life, w.now + 25 * SECOND); // about as long as a model needs. The world does not wait for it
      flush();
      if (scene) startScene(life, catchUp(scene, situation, situationNow(life)));
    }
  };

  const week = (): Week => ({ mind, told, nights, asked, events: log.length, names, visits });
  for (let day = 0; day < o.days; day++) {
    const morning = start + day * DAY;
    if (day && ARRIVE[day]) addCreature(w, loadCreature(ARRIVE[day]));
    for (const [i, [hour, minutes]] of (VISITS[day % 7] ?? []).entries()) {
      const at = morning + (hour - 7) * HOUR;
      await until(at);
      visits++;
      ownerWatches(life, true);
      // A few touches, as an owner would.
      const who = w.creatures[(day + i) % w.creatures.length].id;
      await until(at + 4 * MINUTE + 40 * SECOND);
      pet(life, who);
      await until(at + 11 * MINUTE + 20 * SECOND);
      if ((day + i) % 3 === 1) poke(life, who);
      if ((day + i) % 3 === 2) {
        pickUp(life, who);
        await until(w.now + 3 * SECOND);
        const c = life.creature(who)!;
        drop(life, who, { ...c.at, x: c.at.x + 1 });
      }
      await until(at + minutes * MINUTE);
      ownerWatches(life, false);
    }
    await until(morning + 22 * HOUR + 10 * MINUTE); // ten past five
    if (mind.nightIsDue) {
      const now = situationNow(life);
      // `situationNow` leaves out who sleeps; at night that is everybody.
      const cast = w.creatures.map((c) => ({ ...now.cast[0], who: c.id, name: c.record.name, note: c.record.note, mind: { ...c.record.mind }, at: c.at, feel: 'calm' as const, asleep: true, opinions: [] }));
      const things = w.things.map((t) => ({ id: t.id, name: t.record.name, fixed: false }));
      const since = mind.lookedUntil(cast.map((c) => c.who));
      for (const n of await mind.lookBack({ cast, things, points: now.points, events: log.filter((e) => e.number > since), say: (e) => sentence(e, plain) })) nights.push({ day, ...n });
    }
o.each?.(week(), day + 1);
  }
  return week();
}

/** Scenes of which one is much like another in the day before. */
export function repeats(told: Told[]): number {
  return told.filter((t, i) => !t.game && told.slice(0, i).some((x) => !x.game && t.at - x.at < 1.5 * DAY && likeness(t.scene, x.scene) > 0.6)).length;
}

/** Beats that were written and never seen: the world had moved on, or there was no way to get there. */
export function unseen(told: Told[]): { lost: number; all: number } {
  const n = { lost: 0, all: 0 };
  for (const { scene: { beats }, acts } of told.filter((x) => x.works)) {
    // The longest row of beats that also happened in this order.
    let row = new Array<number>(acts.length + 1).fill(0);
    for (const b of beats) {
      const next = [0];
      acts.forEach((a, i) => next.push(a.who === b.who && a.do === b.do ? row[i] + 1 : Math.max(row[i + 1], next[i])));
      row = next;
    }
    n.all += beats.length;
    n.lost += beats.length - row[acts.length];
  }
  return n;
}

export function report({ mind, told, nights, asked, events, names, visits }: Week, days: number, real: boolean): string {
  const clock = (at: number) => new Date(at).toISOString().slice(11, 16), out: string[] = [];
  out.push(`# ${days === 7 ? 'A week' : `${days} day${days > 1 ? 's' : ''}`} of life, in one night

${real
    ? 'Written by real models. Habits, places and touches come from the world as it runs on the server.'
    : '**Written by the pretend model:** a few dozen little stories made up by hand, put together by dice. It shows that memory, nights, games, speech and money work. How well a real model writes, only a trial can show.'}

${told.length} scenes in ${visits} visits; ${events} events in the log. Every line below was really acted out: where a plan failed, it failed in the world.`);
  for (let day = 0; day < days; day++) {
    out.push(`## Day ${day + 1}${ARRIVE[day] ? ` (${names(ARRIVE[day])} arrives)` : ''}`);
    const scenes = told.filter((t) => t.day === day);
    if (!scenes.some((t) => !t.away)) out.push('Nobody came to watch.');
    scenes.forEach((t, i) => {
      const title = `**${clock(t.at)}${t.away ? ' · nobody watches' : ''} · ${t.scene.why}**${t.works ? '' : ' (broken off)'}`;
      out.push(i % 4 === 0 || t.game || t.away ? `${title}\n\n${tellActs(t.acts, names)}` : `${title}${t.acts.some((a) => a.words) ? `  \n${t.acts.flatMap((a) => (a.words ? [`${names(a.who)}: “${a.words}”`] : [])).join(' · ')}` : ''}`);
    });
    const night = nights.filter((n) => n.day === day);
    if (night.length) out.push(`### The night after day ${day + 1}`);
    for (const { who, kept: k } of night)
      out.push([`**${names(who)}**${k.diary ? `: “${k.diary}”` : ''}`, ...k.opinions.map((o) => `- thinks now: ${o}`), ...k.changed.map((o) => `- changed its mind: ${o}`), ...k.forgotten.map((o) => `- has forgotten: ${o}`), ...(k.project ? [`- in its head: ${k.project}`] : []), ...(k.word ? [`- a word of its own: ${k.word}`] : []), ...(k.game ? [`- a new game: ${k.game}`] : []), ...k.refused.map((r) => `- *not kept, ${r}*`)].join('\n'));
  }
  out.push('## What is in their heads now');
  for (const h of mind.state.heads) out.push(`**${h.name}**\n${[...h.opinions.map((o) => `- ${o.text} (about ${names(o.about)}; from event ${o.because.join(', ')}; strength ${o.strength})`), ...(h.project ? [`- project: ${h.project.text} Next: ${h.project.next}`] : []), ...h.words.map((x) => `- says “${x.says}” for ${names(x.means)}`)].join('\n')}`);
  if (mind.state.games.length) out.push(`Games: ${mind.state.games.map((g) => `“${g.name}” (${g.know.map(names).join(', ')}; played ${g.times} times)`).join('; ')}`);
  const rows = mind.ledger.table(), total = rows.reduce((n, r) => n + r.dollars, 0), model = told.filter((t) => !t.game && !t.away).length, away = told.filter((t) => t.away).length, beats = unseen(told);
  out.push(`## In numbers

| Job | Model | Calls | Not usable | Cost | Saved by the cache |
| --- | --- | --- | --- | --- | --- |
${rows.map((r) => `| ${r.job} | ${r.model} | ${r.calls} | ${r.bad} | $${r.dollars.toFixed(4)} | $${r.saved.toFixed(4)} |`).join('\n')}

- **$${total.toFixed(2)} for ${days} day${days > 1 ? 's' : ''}${real ? '' : ', counted as if real'},** which is about $${((total / days) * 30).toFixed(2)} a month at this rate of watching. The budget is $30 a month and $3 a day.
- ${asked} times it was time for a scene; ${model} came from the model and ${told.length - model - away} were games they know, which cost nothing.
- ${away} things happened while nobody watched.
- Beats that were written and could not be played: ${beats.lost} of ${beats.all}.
- Scenes much like one of the day before: **${repeats(told)} of ${model + away}**.${real ? '' : ' (The pretend model has only two dozen stories.)'}`);
  return `${out.join('\n\n')}\n`;
}

if (import.meta.main) {
  const { values: ask } = parseArgs({ options: { days: { type: 'string', default: '7' }, seed: { type: 'string', default: '3' }, out: { type: 'string' }, paid: { type: 'boolean', default: false }, keys: { type: 'string' } } });
  const days = Math.min(7, Math.max(1, Math.round(Number(ask.days)))), seed = Number(ask.seed);
  // Written after every day: a run that breaks off in the middle has not been paid for in vain.
  const writer = (file: string, real: boolean) => (week: Week, day: number) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, report(week, day, real));
    console.log(`day ${day} of ${days}: ${week.told.filter((t) => t.day === day - 1).length} scenes, $${week.mind.ledger.total.toFixed(4)} ${real ? 'spent in all paid runs' : 'if it were real'}${week.mind.desk.silent ? `; the last question got no answer: ${week.mind.desk.silent}` : ''}`);
  };
  if (!ask.paid) {
    const file = ask.out ?? path.join(HERE, 'samples/week.md');
    await live({ days, seed, models: 'pretend', each: writer(file, false) });
    console.log(`Read it in ${file}`);
  } else {
    if (!ask.keys) throw new Error('--paid needs --keys FILE, the .env file with the two keys');
    const { everyPrompt } = await import('./prompts-file.ts');
    if (fs.readFileSync(path.join(HERE, 'PROMPTS.md'), 'utf8') !== everyPrompt()) throw new Error('PROMPTS.md does not show what would be sent. Run node mind/tools/prompts-file.ts, and let the owner read it first.');
    const { realModels } = await import('../ask/real.ts');
    const folder = path.join(HERE, 'trial'), name = `days-${days}-seed-${seed}-${new Date().toISOString().slice(0, 16).replace(':', '')}`;
    fs.mkdirSync(folder, { recursive: true });
    // Every answer is kept as it came, also those that were not used.
    const kept = (ask: Asker): Asker => async (q) => {
      const reply = await ask(q);
      fs.appendFileSync(path.join(folder, `${name}.jsonl`), `${JSON.stringify({ what: q.what, moment: q.moment, ...reply })}\n`);
      return reply;
    };
    const models = Object.fromEntries(Object.entries(realModels(ask.keys)).map(([who, asker]) => [who, kept(asker)]));
    const purse = { db: new DatabaseSync(path.join(folder, 'spent.sqlite')), cap: CAP }, file = ask.out ?? path.join(folder, `${name}.md`);
    await live({ days, seed, models, purse, each: writer(file, true) });
    console.log(`Read it in ${file}`);
  }
}
