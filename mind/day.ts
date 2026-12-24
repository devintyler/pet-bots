// What a creature could remember of its day: hundreds of events boiled down to some thirty numbered lines. Each line
// keeps the numbers of its events, so that a model can point at a line and the memory still points at facts.
import type { WorldEvent } from '../shared/event.ts';
import type { Played } from './memory.ts';
import { watcher } from './prompts/scene.ts';

export type Line = { text: string; events: number[] };
/** An event as a sentence with names in it, or null if it is nothing to speak of. `world/tell.ts` has it. */
export type Say = (e: WorldEvent) => string | null;
const MOST = 30;

export function dayOf(who: string, events: WorldEvent[], played: Played[], say: Say): Line[] {
  const tell = (e: WorldEvent) => watcher(say(e) ?? '') || null;
  const mine = events.filter((e) => e.kind !== 'left' && (e.who === who || e.whom === who));
  const big: Line[] = [], small = new Map<string, Line>();
  const often = (text: string, e: WorldEvent, into = small) => {
    const line = into.get(text) ?? { text, events: [] };
    line.events.push(e.number);
    into.set(text, line);
  };
  const visit = visits(events);
  if (visit) big.push(visit);
  for (const e of events) if (e.kind === 'left') big.push({ text: `${tell(e) ?? 'Somebody left.'} It will not come back.`, events: [e.number] }); // everybody was there

  for (const p of played.filter((x) => events.some((e) => e.number === x.event) && x.scene.beats.some((b) => b.who === who || b.to === who))) {
    const failed = events.flatMap((e) => (e.kind === 'did' && e.scene === p.number && e.works === false ? (tell(e) ?? []) : []));
    big.push({ text: [watcher(p.scene.why), ...failed, ...(p.works ? [] : ['It broke off in the middle.'])].join(' '), events: [p.event] });
  }
  const touched = new Map<string, Line>();
  for (const e of mine) {
    if (e.from === 'scene') continue; // told by the scene as a whole
    const text = tell(e);
    if (!text) continue;
    if (e.kind.startsWith('owner-')) often(text, e, touched);
    else if (e.kind === 'thing-made' || e.kind === 'closer' || e.kind === 'thing-given' || (e.kind === 'thing-taken' && e.whom)) often(text, e, touched);
    else if (e.kind === 'did' || (e.kind === 'felt' && ['sad', 'scared', 'cross', 'love', 'proud'].includes(e.feel!))) often(text, e);
  }
  const rest = [...small.values()].sort((a, b) => b.events.length - a.events.length);
  // What it did most, and a few things it did only once: those are often the better story.
  const chosen = [...rest.slice(0, 8), ...rest.slice(8).reverse().slice(0, 5)];
  return [...big, ...touched.values(), ...chosen]
    .slice(0, MOST)
    .sort((a, b) => a.events[0] - b.events[0])
    .map((l) => ({ text: l.events.length > 1 && l !== visit ? `${l.text.replace(/\.$/, '')} (${l.events.length} times).` : l.text, events: l.events.slice(0, 3) }));
}

/** How long somebody watched, in one line. Null if nobody came or was there: then the line says that. */
function visits(events: WorldEvent[]): Line | null {
  if (!events.length) return null;
  let minutes = 0, came: number | null = null;
  const at: number[] = [];
  for (const e of events) {
    if (e.kind === 'owner-came') (came = e.when), at.push(e.number);
    if (e.kind === 'owner-went' && came !== null) (minutes += (e.when - came) / 60_000), (came = null);
  }
  if (!at.length) return { text: 'Nobody watched all day.', events: [events[0].number] };
  const time = minutes >= 90 ? `${Math.round(minutes / 60)} hours` : `${Math.max(1, Math.round(minutes))} minutes`;
  return { text: `The one who watches came ${at.length === 1 ? 'once' : `${at.length} times`} and stayed ${time} in all.`, events: at };
}
