// Toasting a marshmallow by the fire in the old tree, on the world's side (docs/notes/marshmallow.md; shared/toasting.ts has
// the steps and the format). The world decides who toasts, whether a friend watches, which ending, and when; it keeps them
// sitting for as long as the steps last. The page plays it.
//
// - From the afternoon into the night (FROM to UNTIL), one sitting by the fire often toasts one: about one sitting in two
//   (AT_THE_FIRE). Never two in a row: after one, something else must have come first (a plain sitting, going out).
// - From outside, now and then, one with a built room goes in to toast (GOES_IN), alone or bringing a friend that may go in too.
// - A friend at the fire comes to sit beside it and watches; the two sit side by side in front of the fire (`pairSeats`).
// - Golden most often (ODDS). Alone, the owner may tap the flame while it burns (`helpToast`); a friend helps by itself.
// - It needs nobody watching, nothing to buy, no hearts, no model. What is being toasted now is kept only while the world
//   runs (a restart ends it): nothing of it is saved.
import { ODDS, PICKED, ENDINGS, lengthOf, pairSeats, plan, rescue, stepsOf, tapWindow } from '../shared/toasting.ts';
import type { Ending, ToastNow } from '../shared/toasting.ts';
import { TREE_FIRE, fireAt, fireSeat, seatFor } from '../shared/tree.ts';
import type { Answer } from '../shared/messages.ts';
import { bondOf, grow } from './bonds.ts';
import { OWNER } from '../shared/together.ts';
import { asleep, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { dice } from './luck.ts';
import type { Creature, Plan, Step, World } from './state.ts';
import { MINUTE, SECOND } from './state.ts';
import { FIRESIDE, HOME, OUT, byTheFire, hasTree, isInside, mayGoIn, roomOf, roundTheFire, spot } from './tree.ts';

/** Ideas, in `lastTime` and `plan.idea`. */
export const TOASTS = 'toasts a marshmallow', WATCHES = 'watches the marshmallow';
/** From the afternoon into the night, by the clock of the home. */
const FROM = 14, UNTIL = 2;
/** How often a sitting by the fire, in those hours, becomes a toasting; how often one outside goes in to toast, at a turn when it might go home. */
export const AT_THE_FIRE = 0.5, GOES_IN = 0.025;
/** How often it brings a friend along from outside; how often a friend in the tree comes over. */
const BRINGS = 0.5, COMES_OVER = 0.7;
/** How long a toaster waits for a friend on its way, before it begins alone. */
const WAITS = 12 * SECOND;
/** One going in to toast does not go again so soon. */
const AGAIN = 20 * MINUTE;

type Running = ToastNow & { act?: number; asked: number; told: number };
/** What is being toasted now. Only while the world runs. */
const running = new WeakMap<World, Running[]>();
const all = (w: World): Running[] => {
  let list = running.get(w);
  if (!list) running.set(w, (list = []));
  return list;
};
/** For the page: everything being toasted now. */
export const toastingNow = (w: World): ToastNow[] => all(w).map(({ who, friend, ending, starts, rescued }) => ({ who, ...(friend && { friend }), ending, starts, ...(rescued !== undefined && { rescued }) }));
const tell = (life: Life) => life.tell({ kind: 'toasting', toasting: toastingNow(life.world) });

/** Is it the time of day for it? */
export const toastingHours = (life: Life): boolean => {
  const h = life.hour();
  return h >= FROM || h < UNTIL;
};
/** May it toast now? In the tree, its hands free, not two in a row, and not one already. */
function mayToast(life: Life, c: Creature): boolean {
  const w = life.world, last = c.lastTime[TOASTS] ?? -Infinity;
  const since = Math.max(c.lastTime[FIRESIDE] ?? -Infinity, c.lastTime[OUT] ?? -Infinity, c.lastTime[HOME] ?? -Infinity);
  return hasTree(w) && mayGoIn(w, c) && toastingHours(life) && !life.held(c) && !c.carried && !asleep(c) && since > last && !all(w).some((t) => t.who === c.id || t.friend === c.id);
}
/** One that is free to come and watch: may go into the tree, awake, not held, not busy with something it sees through. */
function freeFriend(life: Life, c: Creature, inside: boolean): Creature | undefined {
  const w = life.world;
  return w.creatures
    .filter((o) => o !== c && mayGoIn(w, o) && !asleep(o) && !o.carried && !o.upset && !w.playing?.cast.includes(o.id) && isInside(w, o) === inside && !all(w).some((t) => t.who === o.id || t.friend === o.id))
    .filter((o) => !o.plan?.steps.length || [FIRESIDE, 'at home', HOME, 'visits a friend'].includes(o.plan.idea))
    .sort((a, b) => bondOf(w, c, b.id) - bondOf(w, c, a.id))[0];
}

/**
 * The toaster's plan: to its seat (beside the friend's, if one comes), a look at the fire, sitting down, then the toasting itself
 * (the step marked `main`: a sitting as long as the steps of shared/toasting.ts, decided as it begins), and a little while after.
 */
function toastPlan(w: World, c: Creature, seat: { x: number; z: number }, about?: string, holds = false): Plan {
  const at = whereNow(c, w.now).at, on = Math.hypot(at.x - seat.x, at.z - seat.z) < 0.3, roll = dice(`${c.id} ${w.now} toast`);
  return {
    idea: TOASTS, about: about ?? TREE_FIRE,
    steps: [
      ...(holds ? [{ do: 'put' } as Step] : []), // what it has in its hands, first
      ...(on ? [] : [...roundTheFire(w, at, seat), { do: 'go', at: spot(seat), feel: 'happy' } as Step]),
      { do: 'look', to: TREE_FIRE, stay: 1, feel: 'happy' },
      { do: 'sit', stay: 1.5, feel: 'happy' },
      { do: 'sit', stay: 20, feel: 'happy', main: true },
      { do: 'sit', stay: 3 + roll() * 6, feel: 'happy' },
    ],
  };
}
/** The friend comes to sit beside it and watch: as long as it takes, the toasting decides the rest. */
function watchPlan(w: World, o: Creature, seat: { x: number; z: number }, toaster: Creature): Plan {
  const at = whereNow(o, w.now).at;
  return {
    idea: WATCHES, about: toaster.id,
    steps: [...roundTheFire(w, at, seat), { do: 'go', at: spot(seat), feel: 'curious' }, { do: 'look', to: toaster.id, stay: 1, feel: 'curious' }, { do: 'sit', stay: 45, feel: 'curious' }],
  };
}
/** The two places by the fire: on the side where the toaster is. */
function pairFor(w: World, c: Creature) {
  const n = w.tree!.rooms.length, f = fireAt(n);
  return pairSeats(f, seatFor(n), whereNow(c, w.now).at.x <= f.x);
}
/** The two marshmallow seats taken for a toasting with a friend, while it is planned or going on: nobody else sits there. */
const reserved = new WeakMap<World, { who: string; spots: { x: number; z: number }[] }[]>();
/** Is this spot by the fire kept for two who toast? (tree.ts `byTheFire` leaves such seats to them.) */
export function keptForToasting(w: World, at: { x: number; z: number }, who?: string): boolean {
  return (reserved.get(w) ?? []).some((r) => r.who !== who && r.spots.some((s) => Math.hypot(s.x - at.x, s.z - at.z) < 0.8));
}
/**
 * Whoever else sits at either marshmallow seat, or is on its way there, moves to a seat at the back of the fire (I49: nobody
 * blocks the two). One asleep, held or in a scene is left alone.
 */
function makeRoom(life: Life, c: Creature, o: Creature, p: ReturnType<typeof pairFor>): void {
  const w = life.world, n = w.tree!.rooms.length, spots = [p.toaster, p.friend];
  const list = reserved.get(w) ?? [];
  reserved.set(w, [...list.filter((r) => r.who !== c.id), { who: c.id, spots }]);
  const near = (at: { x: number; z: number }) => spots.some((s) => Math.hypot(s.x - at.x, s.z - at.z) < 0.8);
  for (const x of w.creatures) {
    if (x === c || x === o || x.carried || asleep(x) || w.playing?.cast.includes(x.id) || !isInside(w, x)) continue;
    const going = x.plan?.steps.find((s) => s.do === 'go')?.at;
    if (!near(whereNow(x, w.now).at) && !(going && near(going))) continue;
    const back = [2, 1, 3].map((i) => fireSeat(i, n)).filter((s) => !near(s)).sort((a, b) => Math.hypot(b.x - p.toaster.x, b.z - p.toaster.z) - Math.hypot(a.x - p.toaster.x, a.z - p.toaster.z))[0];
    if (!back) continue;
    const at = whereNow(x, w.now).at;
    x.lastTime[FIRESIDE] = w.now;
    Object.assign(x, { plan: { idea: FIRESIDE, about: TREE_FIRE, steps: [...roundTheFire(w, at, back), { do: 'go', at: spot(back) }, { do: 'look', to: TREE_FIRE, stay: 1 }, { do: 'sit', stay: 25, feel: 'calm' }] }, owed: null, freeAt: Math.min(x.freeAt, w.now + 400) });
  }
}

/**
 * Sitting by the fire, in the tree: in the toasting hours, often with a marshmallow (once a sitting), with a friend from
 * the tree if one is free; otherwise the plain sitting of tree.ts. Used wherever the tree sends one to the fire by day.
 */
export function fireside(life: Life, c: Creature): Plan {
  const w = life.world;
  if (mayToast(life, c) && dice(`${c.id} ${w.now} marshmallow`)() < AT_THE_FIRE) return begins(life, c, true);
  c.lastTime[FIRESIDE] = w.now;
  return byTheFire(w, c);
}
/**
 * Outside, at a turn when it might go home: now and then it goes in to toast instead, alone or with a friend. Null: not now.
 */
export function goesInToToast(life: Life, c: Creature): Plan | null {
  const w = life.world;
  if (!roomOf(w, c.id)?.built || life.night || !mayToast(life, c) || w.now - (c.lastTime[TOASTS] ?? -Infinity) < AGAIN) return null;
  if (dice(`${c.id} ${w.now} goes to toast`)() >= GOES_IN) return null;
  c.lastTime[HOME] = w.now; // its stay in the tree begins
  return begins(life, c, false);
}
function begins(life: Life, c: Creature, inside: boolean): Plan {
  const w = life.world, roll = dice(`${c.id} ${w.now} friend`);
  c.lastTime[TOASTS] = w.now;
  const o = roll() < (inside ? COMES_OVER : BRINGS) ? freeFriend(life, c, inside) : undefined;
  const p = pairFor(w, c);
  if (o) {
    makeRoom(life, c, o, p);
    if (!inside) o.lastTime[HOME] = w.now;
    Object.assign(o, { plan: watchPlan(w, o, p.friend, c), owed: null, freeAt: Math.min(o.freeAt, w.now + (inside ? SECOND : 2 * SECOND)) });
    return toastPlan(w, c, p.toaster, o.id);
  }
  return toastPlan(w, c, byTheFire(w, c).steps.find((s) => s.do === 'go')?.at ?? whereNow(c, w.now).at);
}

/**
 * Before the toasting step is done (habits.ts): is it ready? `wait`: a friend is still on its way (a short look meanwhile).
 * `skip`: it cannot be any more (it was picked up meanwhile, holds something, is not by the fire): a plain sitting. `go`: the
 * world has decided the ending, and the sitting is as long as it will take.
 */
export function toastReady(life: Life, c: Creature, step: Step): 'go' | 'wait' | 'skip' {
  const w = life.world, friendId = c.plan?.about !== TREE_FIRE ? c.plan?.about : undefined, o = friendId ? life.creature(friendId) : undefined;
  if (life.held(c) || c.carried || !isInside(w, c) || all(w).some((t) => t.who === c.id)) {
    reserved.set(w, (reserved.get(w) ?? []).filter((r) => r.who !== c.id));
    return (waits.delete(c), delete step.main, 'skip');
  }
  const coming = o?.plan?.idea === WATCHES && o.plan.about === c.id;
  const there = coming && o!.plan!.steps.length <= 1 && !walking(o!, w.now);
  const first = waits.get(c) ?? w.now;
  waits.set(c, first);
  if (coming && !there && w.now - first < WAITS) return 'wait';
  waits.delete(c);
  const friend = there ? o : undefined;
  const roll = dice(`${c.id} ${w.now} ending`);
  let left = roll(), ending: Ending = 'golden';
  for (const e of ENDINGS) if ((left -= ODDS[e]) <= 0) { ending = e; break; }
  ending = staged.get(c) ?? ending;
  staged.delete(c);
  const steps = plan(ending, !!friend, PICKED), window = tapWindow(steps);
  // alone, a tap may turn a burning one into a rescue, which takes a little longer: it sits as long as that could take
  step.stay = Math.max(lengthOf(steps), window ? lengthOf(rescue(window.to)) : 0) + 0.6;
  const t: Running = { who: c.id, ...(friend && { friend: friend.id }), ending, starts: w.now + 400, asked: w.now, told: w.now };
  all(w).push(t);
  if (friend) {
    friend.plan = { idea: WATCHES, about: c.id, steps: [{ do: 'sit', stay: step.stay + 0.5, feel: 'curious' }, { do: 'look', to: c.id, stay: 1.5, feel: 'happy' }] };
    friend.freeAt = Math.min(friend.freeAt, w.now + 200);
  } else {
    if (o?.plan?.idea === WATCHES) o.plan = null; // too late: it does something else
    reserved.set(w, (reserved.get(w) ?? []).filter((r) => r.who !== c.id));
  }
  tell(life);
  return 'go';
}
/** Since when a toaster has been waiting for its friend to sit down. */
const waits = new WeakMap<Creature, number>();
/** The toasting step has begun: from now on another act of the toaster means it was broken off. */
export function toastBegun(life: Life, c: Creature): void {
  const t = all(life.world).find((x) => x.who === c.id && x.act === undefined);
  if (t) t.act = c.act?.act;
}

/** Every turn of the world: what is over is over, and what was broken off (picked up, a scene, a goodbye) ends at once. */
export function tendToasts(life: Life): void {
  const w = life.world, list = all(w);
  if (!list.length) return;
  const kept = list.filter((t) => {
    const c = life.creature(t.who), ends = t.starts + lengthOf(stepsOf(t)) * 1000;
    if (!c || w.now >= ends) return false;
    if (c.carried || (t.act !== undefined && c.act?.act !== t.act) || w.farewell?.who === c.id) return false;
    return true;
  });
  if (kept.length === list.length) return;
  for (const t of list) if (!kept.includes(t) && t.friend) {
    const o = life.creature(t.friend);
    if (o?.plan?.idea === WATCHES && !o.carried) Object.assign(o, { plan: { idea: WATCHES, about: t.who, steps: [{ do: 'look', to: t.who, stay: 1.2, feel: 'happy' }] }, freeAt: Math.min(o.freeAt, w.now + 300) });
  }
  running.set(w, kept);
  const ended = list.filter((t) => !kept.includes(t)).map((t) => t.who);
  reserved.set(w, (reserved.get(w) ?? []).filter((r) => !ended.includes(r.who)));
  tell(life);
}

/** The owner tapped the flame of one toasting alone: put out, if it burns just now. */
export function helpToast(life: Life, who: string): Answer {
  const w = life.world, t = all(w).find((x) => x.who === who);
  if (!t) return { ok: false, why: 'it is not toasting anything', lines: [] };
  if (t.friend) return { ok: false, why: 'its friend helps it', lines: [] };
  const window = t.rescued === undefined ? tapWindow(plan(t.ending, false, PICKED)) : null, at = (w.now - t.starts) / 1000;
  if (!window || at < window.from || at > window.to) return { ok: false, why: 'nothing is burning just now', lines: [] };
  t.rescued = w.now;
  const c = life.creature(who);
  if (c) grow(life, c, OWNER, 'toast');
  tell(life);
  return { ok: true, lines: [] };
}

/** A test home's scene: this ending, whatever the dice say (world/staged.ts). */
const staged = new WeakMap<Creature, Ending>();
/**
 * A TEST HOME's scene (world/staged.ts): it sits down by the fire to toast one now, with `friend` beside it if given, and it
 * goes as `ending` says. Both are in the tree already.
 */
export function stageToast(life: Life, c: Creature, friend: Creature | undefined, ending: Ending): void {
  const w = life.world;
  running.set(w, all(w).filter((t) => t.who !== c.id && t.friend !== c.id));
  delete c.lastTime[TOASTS];
  staged.set(c, ending);
  c.lastTime[TOASTS] = w.now;
  if (friend) {
    const p = pairFor(w, c);
    makeRoom(life, c, friend, p);
    Object.assign(friend, { plan: watchPlan(w, friend, p.friend, c), owed: null, freeAt: w.now + 300 });
    Object.assign(c, { plan: toastPlan(w, c, p.toaster, friend.id, !!life.held(c)), owed: null, freeAt: w.now + 300 });
  } else Object.assign(c, { plan: toastPlan(w, c, byTheFire(w, c).steps.find((s) => s.do === 'go')?.at ?? whereNow(c, w.now).at, undefined, !!life.held(c)), owed: null, freeAt: w.now + 300 });
  tell(life);
}
