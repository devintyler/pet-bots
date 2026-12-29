// One line that you say to them, to one or to all. At once, without a model, whoever hears it reacts: one turns to you and
// comes a step nearer; of all on your screen each does something else, one a moment after the other. Then a scene is asked
// for that hears the line. The line is kept only until that scene, never in the log, and nobody else's page hears of it.
// So many a day (`world.saying`).
import type { Answer, SayingNow } from '../shared/messages.ts';
import { areaAt, canStand } from '../shared/place.ts';
import { OWNER } from '../shared/together.ts';
import { begin } from './acts.ts';
import { grow } from './bonds.ts';
import { asleep, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, weighted } from './luck.ts';
import { askSaid } from './scenes.ts';
import { DAY, MINUTE, SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { View } from './ideas.ts';
import { free } from './touched.ts';
import { turnedTo } from './upset.ts';

/** After so long without a chance to ask, the line is only heard if some other scene comes. */
const GIVE_UP = 5 * MINUTE;

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

const today = (life: Life) => (life.world.sayings ?? []).filter((when) => life.world.now - when < DAY);
export function sayingNow(life: Life): SayingNow {
  const perDay = life.world.settings.world.saying;
  return { perDay, left: Math.max(0, perDay - today(life).length) };
}

/** Who hears a line to all: everybody who is awake among those on your screen. A page that cannot say: those where you look. */
function everybody(life: Life, seen?: string[]): Creature[] {
  const w = life.world;
  const onScreen = (c: Creature) => (seen ? seen.includes(c.id) : !w.owner.area || areaAt(w.place, whereNow(c, w.now).at.x)?.id === w.owner.area);
  return w.creatures.filter((c) => !asleep(c) && !c.carried && onScreen(c));
}

/** A step towards you, or null if it already stands at the front. */
function nearer(life: Life, c: Creature): Step | null {
  const w = life.world, { at } = whereNow(c, w.now);
  for (const step of [0.5, 0.35, 0.2]) {
    const to = { ...at, z: at.z + step };
    if (canStand(w.place, to)) return { do: 'go', at: to };
  }
  return null;
}

/**
 * It begins after `wait`. What it was doing is dropped, unless something is about to come of it (a thing changing hands):
 * then it finishes that first, or the plum would stay in the air.
 */
function reacts(life: Life, c: Creature, steps: (Step | null)[], wait: number): void {
  const w = life.world, mid = !!c.act && w.later.some((l) => l.by?.who === c.id && l.by.act === c.act!.act);
  const glad: Step[] = turnedTo(life, c) ? [{ do: 'hop', feel: 'joy' }] : []; // you have spoken to the upset one
  Object.assign(c, { plan: { idea: 'answers: said', steps: [...glad, ...steps.filter((s) => s !== null)] }, owed: null, freeAt: mid ? c.act!.ends : w.now + wait });
}

/** To that one alone: it turns to you, comes a step nearer, and answers. */
function answersYou(life: Life, c: Creature): void {
  const v = new View(life, c), near = v.hand ?? v.thing();
  const answer = weighted<Step[]>(life.world.luck, [
    [[{ do: 'nod', feel: 'happy' }, { do: 'say', words: v.mutter('heard', undefined, 0.35) }], 2],
    [[{ do: 'think', about: near?.id, mark: 'ask', feel: 'curious' }], near ? 1.5 : 0],
    [[{ do: 'say', words: v.mutter('heard', undefined, 0.35), feel: 'curious' }], 1],
  ])!;
  reacts(life, c, [{ do: 'look', takes: 0.7, feel: 'surprised' }, nearer(life, c), { do: 'look', stay: 0.6, feel: 'curious' }, ...answer], 0);
}

/** To all: each does another of these, so that it is not one movement done by all of them. */
const EACH: ((v: View, step: Step | null) => (Step | null)[])[] = [
  (v) => [{ do: 'look', stay: 0.6, feel: 'surprised' }, { do: 'say', words: v.mutter('heard', undefined, 0.35) }],
  () => [{ do: 'hop', feel: 'joy' }, { do: 'look', stay: 1 }],
  (_v, step) => [{ do: 'look', takes: 0.7, feel: 'curious' }, step, { do: 'look', stay: 1 }],
  () => [{ do: 'wave', feel: 'happy' }, { do: 'look', stay: 1 }],
  (v) => [{ do: 'nod', feel: 'proud' }, { do: 'look', stay: 0.5 }, { do: 'say', words: v.mutter('heard', undefined, 0.35) }],
  () => [{ do: 'dance', feel: 'happy' }],
];
function allAnswer(life: Life, hearers: Creature[]): void {
  const w = life.world, first = Math.floor(between(w.luck, 0, EACH.length));
  // In a jumbled order, the first at once and each of the others a moment later.
  const order = hearers.filter((c) => free(life, c)).map((c) => [between(w.luck, 0, 1), c] as const).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  let wait = 0;
  order.forEach((c, i) => {
    reacts(life, c, EACH[(first + i) % EACH.length](new View(life, c), nearer(life, c)), wait);
    wait += between(w.luck, 200, 550);
  });
}

/** Too busy to do anything about it: it still looks up at you, if that breaks nothing off. The page shows it too (`heard`). */
function glancesUp(life: Life, c: Creature): void {
  const w = life.world, { act } = c;
  if (walking(c, w.now) || c.carried || c.enjoys || (act && (['guard', 'hide', 'sulk'].includes(act.do) || (act.do !== 'attend' && w.now < act.ends)))) return;
  begin(life, c, { do: 'look', takes: 1.2, feel: 'curious' });
}

export function say(life: Life, words: string, to?: string, seen?: string[]): Answer {
  const w = life.world;
  if (!w.settings.world.saying) return no('that is switched off');
  if (!sayingNow(life).left) return no('no more today');
  if (w.settings.money.paused) return no('calls are paused');
  if (w.said && !w.said.asked && w.now - w.said.at < GIVE_UP) return no('they are still waiting to think about the last one');
  const c = to === undefined ? undefined : life.creature(to);
  if (to !== undefined && !c) return no('nobody here is called that');
  if (c && asleep(c)) return no('it is asleep');
  const hearers = c ? [c] : everybody(life, seen);
  if (!hearers.length) return no('nobody who is awake is near enough to hear');
  w.sayings = [...today(life), w.now];
  w.hush ??= { acts: [], scenes: [], names: [] }; // from here on a page that only looks gets none of a model's words (called.ts)
  w.said = { words, ...(to !== undefined ? { to } : { heard: hearers.map((h) => h.id) }), at: w.now };
  life.note({ kind: 'owner-said', from: 'owner', ...(to !== undefined && { whom: to }) });
  life.tell({ kind: 'saying', ...sayingNow(life) });
  life.tell({ kind: 'heard', who: hearers.map((h) => h.id), ...(to !== undefined && { to }) });
  if (to === undefined) allAnswer(life, hearers);
  else if (free(life, c!)) answersYou(life, c!);
  for (const h of hearers) if (!free(life, h)) (turnedTo(life, h), glancesUp(life, h));
  for (const h of hearers) grow(life, h, OWNER, 'spoke');
  hearSaid(life);
  return yes;
}

/** Asks for a scene that hears the line; if something else is going on, a little later. */
export function hearSaid(life: Life): void {
  const w = life.world, s = w.said;
  if (!s || s.asked || w.now - s.at >= GIVE_UP) return;
  if (askSaid(life)) s.asked = true;
  else if (!w.later.some((l) => l.kind === 'hear-said')) life.later({ when: w.now + 5 * SECOND, kind: 'hear-said' });
}
