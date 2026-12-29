// The wardrobe: every form that a creature has earned hangs there for good, and its original too. It changes when it likes, AT MOST
// ONCE A DAY: on about half the days it picks a moment by day (`changeAt`) and puts on something else, if what it wears is not new.
// The owner may change it freely, at any time; their choice holds a day, and then it chooses for itself again. A creature without
// a wardrobe has only its original, and nothing in here touches it, or its dice.
import type { CreatureFile, CreatureRecord } from '../shared/creature.ts';
import { ORIGINAL } from '../shared/forms.ts';
import type { Wardrobe as Shown } from '../shared/forms.ts';
import type { Answer } from '../shared/messages.ts';
import type { FormKind } from '../studio/forms.ts';
import { grownRecord } from './growth.ts';
import { asleep, hatching } from './life.ts';
import type { Life } from './life.ts';
import { between, chance, weighted } from './luck.ts';
import { DAY, HOUR, dayOf } from './state.ts';
import type { Creature, Plan, Step } from './state.ts';
import { mutter } from './words.ts';
import type { Topic } from './words.ts';

/** How long the owner's choice holds. After that it chooses for itself again. They may change it at any time. */
export const OWNERS_CHOICE = DAY;
/** A new form is worn for so long before it thinks of anything else. */
const PROUD = 2 * DAY;
/** No answer to "keep it?" for so long means yes: it is in the wardrobe either way. */
const NO_ANSWER = 3 * DAY;
const CHANGES_ITS_MIND = 0.5; // on so many days it changes its mind once, at a moment of its choosing

export type Form = {
  id: string;
  kind: FormKind;
  record: CreatureRecord; // exactly as it was looked at
  looked: CreatureFile['looked'];
  since: number;
  liking: number; // how much it likes this one, about 1
  friend?: string; // `pair`: whom it matches, or matched
  ended?: true;
  declined?: true;
};
export type Wardrobe = {
  original: CreatureRecord;
  liking: number; // for the original
  forms: Form[]; // nothing is ever taken out
  wears: string;
  before: string; // what it wore before that: where "go back" and the end of a pair lead
  until?: number; // chosen by the owner, until then
  asks?: string; // this form has just come out: keep it?
  day?: number; // the day for which `changeAt` was chosen
  changeAt?: number; // that day it changes its mind at this moment; left out: not today, or done
};

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

/** How it hatched, whatever it wears and however far it has grown. */
export const originalOf = (c: Creature): CreatureRecord => c.wardrobe?.original ?? c.growth?.born ?? c.record;
export const formOf = (c: Creature, id = c.wardrobe?.wears): Form | undefined => c.wardrobe?.forms.find((f) => f.id === id);

/**
 * The record it is drawn from now. Growing up shows on the original as always. On any other form only the numbers of growing show
 * (how it moves, sounds and feels, and a little of its size): what it wears was looked at as it is, and nothing is hung on it.
 */
export function wornRecord(life: Life, c: Creature, form = c.wardrobe?.wears ?? ORIGINAL): CreatureRecord {
  const f = formOf(c, form), base = f?.record ?? originalOf(c);
  if (!life.world.settings.world.growing || !c.growth) return base;
  return grownRecord(f ? { ...c.growth, born: base, friend: undefined } : c.growth);
}
/** Shows it as it should look now, if that is something new. */
export function dress(life: Life, c: Creature): void {
  const record = wornRecord(life, c);
  if (JSON.stringify(record) === JSON.stringify(c.record)) return;
  c.record = record;
  life.onGrown?.(c);
  life.tellCreature(c);
}

/** Hangs a new one in the wardrobe. It does not wear it yet. */
export function hang(life: Life, c: Creature, file: CreatureFile, kind: FormKind, friend?: string): Form {
  const { luck, now } = life.world;
  const w = (c.wardrobe ??= { original: originalOf(c), liking: between(luck, 0.7, 1.3), forms: [], wears: ORIGINAL, before: ORIGINAL });
  const form: Form = { id: file.id, kind, record: file.record, looked: file.looked, since: now, liking: between(luck, 0.7, 1.5), ...(friend && { friend }) };
  w.forms.push(form);
  return form;
}
/** Puts one of its own on. `quietly`: another event tells of it. */
export function putOn(life: Life, c: Creature, form: string, from: 'world' | 'owner' | 'quietly' = 'world'): void {
  const w = c.wardrobe!;
  if (w.wears === form) return;
  // "Before" is never a matching look: when that ends, it goes back to something of its own.
  if (formOf(c)?.kind !== 'pair') w.before = w.wears;
  w.wears = form;
  dress(life, c);
  if (from !== 'quietly') life.note({ kind: 'dressed', from, who: c.id });
}

// ---- what it chooses ---------------------------------------------------------------------------------------------------

/** `pair`: the matching look that it wears at the moment, while that lasts. */
export function dressesInTheMorning(life: Life, c: Creature, pair: string | undefined): Step[] {
  const w = c.wardrobe, { now, luck } = life.world;
  if (!w || hatching(c, now)) return [];
  const worn = formOf(c), was = w.wears;
  if (w.asks && worn && now - worn.since > NO_ANSWER) delete w.asks;
  if (w.asks || (w.until && now < w.until)) return [];
  const ownersChoice = !!w.until;
  delete w.until;
  // In the morning only a matching look, or the end of your choice: changing its mind comes at a moment by day (`changesItsMind`).
  if (pair) putOn(life, c, pair);
  else if (ownersChoice) putOn(life, c, choose(life, c));
  void luck;
  if (ownersChoice || w.wears !== was) tellWardrobe(life, c);
  return w.wears === was ? [] : looksAtItself(life, 'dressed');
}
/** By day, as soon as the owner's choice is over: habits.ts asks when it has nothing else to do. */
export function dressesAgain(life: Life, c: Creature): Plan | null {
  const w = c.wardrobe;
  if (!w || life.night || hatching(c, life.world.now)) return null;
  if (!w.until) return changesItsMind(life, c);
  if (life.world.now < w.until) return null;
  const steps = dressesInTheMorning(life, c, matchingLook(life, c));
  return steps.length ? { idea: 'something else on', steps } : null;
}
/** At most once a day, when it likes: something else on. Not while it is new in what it wears, or matches a friend, or is asked about. */
function changesItsMind(life: Life, c: Creature): Plan | null {
  const w = c.wardrobe!, { now, luck, offset } = life.world, day = dayOf(now, offset);
  if (w.day !== day) {
    w.day = day;
    if (chance(luck, CHANGES_ITS_MIND)) w.changeAt = now + between(luck, 0.3, 9) * HOUR;
    else delete w.changeAt;
  }
  if (w.changeAt === undefined || now < w.changeAt || w.asks) return null;
  delete w.changeAt; // today's is used up, whatever comes of it
  const worn = formOf(c), was = w.wears;
  if ((worn && now - worn.since < PROUD) || matchingLook(life, c)) return null;
  putOn(life, c, choose(life, c));
  if (w.wears === was) return null;
  tellWardrobe(life, c);
  return { idea: 'something else on', steps: looksAtItself(life, 'dressed') };
}
/** Rather something new, and rather something else than now. Never what the owner did not want, or a look whose friend is gone. */
function choose(life: Life, c: Creature): string {
  const w = c.wardrobe!, { now, luck } = life.world;
  const rather = (id: string) => (id === w.wears ? 0.4 : 1);
  const able = w.forms.filter((f) => f.kind !== 'pair' && !f.declined);
  return weighted(luck, [[ORIGINAL, w.liking * rather(ORIGINAL)] as const, ...able.map((f) => [f.id, f.liking * rather(f.id) * (now - f.since < 4 * PROUD ? 2 : 1)] as const)]) ?? ORIGINAL;
}
export const says = (life: Life, topic: Topic, to?: string): Step => ({ do: 'say', to, words: mutter(life.world.luck, topic, undefined, 0.35) });
export const looksAtItself = (life: Life, topic: Topic): Step[] => [{ do: 'look', stay: 1, feel: 'proud' }, { do: 'dance', feel: 'joy' }, says(life, topic)];

// ---- what the owner says -----------------------------------------------------------------------------------------------

/** After a second egg: keep the new form, or go back. It stays in the wardrobe in any case. */
export function answerForm(life: Life, who: string, keep: boolean): Answer {
  const c = life.creature(who), w = c?.wardrobe, form = c && w?.asks ? formOf(c, w.asks) : undefined;
  if (!c || !w || !form) return no('it has nothing to ask at the moment');
  delete w.asks;
  if (!keep) {
    form.declined = true;
    if (w.wears === form.id) putOn(life, c, w.before, 'owner');
  }
  react(life, c, keep ? looksAtItself(life, 'newMe') : [{ do: 'look', stay: 1, feel: 'calm' }, says(life, 'oldMe'), { do: 'nod', feel: 'happy' }]);
  tellWardrobe(life, c);
  return yes;
}
/** The owner takes something out of the wardrobe for it, for a day; or lets it choose again. */
export function wear(life: Life, who: string, form: string | undefined): Answer {
  const c = life.creature(who), w = c?.wardrobe;
  if (!c || !w) return no('it has nothing else to wear');
  if (hatching(c, life.world.now)) return no('it is only just coming out of its egg');
  if (form !== undefined && form !== ORIGINAL && !formOf(c, form)) return no('that is not in its wardrobe');
  delete w.asks; // whatever it was, the owner has decided now
  if (form === undefined) {
    delete w.until;
    const pair = matchingLook(life, c);
    putOn(life, c, pair ?? choose(life, c));
  } else {
    w.until = life.world.now + OWNERS_CHOICE;
    const f = formOf(c, form);
    if (f) delete f.declined; // they like it after all
    putOn(life, c, form, 'owner');
  }
  react(life, c, looksAtItself(life, 'dressed'));
  tellWardrobe(life, c);
  return yes;
}
/** What it does about it, if it is free to. */
function react(life: Life, c: Creature, steps: Step[]): void {
  const w = life.world;
  if (asleep(c) || c.carried || w.playing?.cast.includes(c.id) || w.opening || w.farewell) return;
  c.plan = { idea: 'something else on', steps };
  c.freeAt = Math.min(c.freeAt, w.now + 600);
}
/** The look that it shares with a friend right now. */
export function matchingLook(life: Life, c: Creature): string | undefined {
  const pair = life.world.forms?.pair, i = pair ? pair.who.indexOf(c.id) : -1;
  return i < 0 ? undefined : pair!.looks[i];
}

// ---- for the page ------------------------------------------------------------------------------------------------------

export function wardrobeNow(life: Life, c: Creature): Shown | null {
  const w = c.wardrobe;
  if (!w) return null;
  // As many as the format takes: the original, and the newest.
  const forms = w.forms.slice(-39);
  return {
    who: c.id, wears: w.wears, by: w.until ? 'owner' : 'itself', ...(w.until && { until: Math.round(w.until) }), ...(w.asks && life.world.opening?.hatched !== c.id && { asks: w.asks, before: w.before }),
    forms: [
      { id: ORIGINAL, kind: 'original', record: wornRecord(life, c, ORIGINAL), ended: false, declined: false },
      ...forms.map((f) => ({ id: f.id, kind: f.kind, record: f.record, since: Math.round(f.since), ...(f.friend && { friend: (life.nameOf(f.friend) ?? f.friend).slice(0, 24) }), ended: !!f.ended, declined: !!f.declined })),
    ],
  };
}
export function tellWardrobe(life: Life, c: Creature): void {
  const wardrobe = wardrobeNow(life, c);
  if (wardrobe) life.tell({ kind: 'wardrobe', wardrobe });
}
