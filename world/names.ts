// The names that you give to things, places and small visitors (`world.given`). They are private like what they call you:
// your own pages and, once you have said yes to the words, the models get them; a page that only looks does not
// (called.ts). The creatures hear a new one only half: for three days each says it its own wrong way, and then right.
import type { Answer, Name } from '../shared/messages.ts';
import { OWNER, DREAM } from '../shared/together.ts';
import { SHOP } from '../shared/shop.ts';
import { SNOWMAN } from '../shared/sky.ts';
import { TREE_FIRE } from '../shared/tree.ts';
import { VISITOR_KINDS, visitorKind } from '../shared/visitor.ts';
import { afterOn } from './after.ts';
import { grow } from './bonds.ts';
import { asleep } from './life.ts';
import type { Life } from './life.ts';
import { one } from './luck.ts';
import { DAY, HOUR, MINUTE } from './state.ts';
import type { Creature, Plan } from './state.ts';
import { View } from './ideas.ts';
import { front } from './ideas/steps.ts';

/** So long a name is new to them. */
export const YOUNG = 3 * DAY;
/** A name is wanted for a thing that was made this long ago at most. */
const STILL_NEW = 10 * MINUTE;
/** What one of them calls a thing when you say nothing. */
const THEIRS = ['Nub', 'Little Sir', 'Mossy', 'Pobble', 'Dimp', 'Old Round', 'Tuppy', 'Bim', 'The Quiet One', 'Snib', 'Wimsy', 'Lumpkin'];

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

/** Under which key a name is kept: a kind of visitor for all of that kind. */
const keyOf = (what: string) => visitorKind(what) ?? what;
export const givenName = (life: Life, what: string): string | undefined => life.world.given?.[keyOf(what)]?.name;
export const namesNow = (life: Life): Name[] =>
  Object.entries(life.world.given ?? {})
    .filter(([what]) => nameable(life, what))
    .slice(-200)
    .map(([what, g]) => ({ what, name: g.name, ...(g.by && { by: g.by }) }));

/** A creature has its name already, and what only is wished for or lies wrapped has none to give. */
function nameable(life: Life, what: string): boolean {
  if ((VISITOR_KINDS as readonly string[]).includes(what)) return true;
  if (life.world.place.points.some((p) => p.id === what) || (what === SNOWMAN && !!life.world.place.snowman)) return true;
  if (what === TREE_FIRE && !!life.world.tree?.rooms.length) return true; // the fire in the old tree
  const t = life.thing(what);
  return !!t && !t.wrapped && t.in !== DREAM && t.in !== SHOP;
}

/** An empty name takes it away. */
export function giveName(life: Life, what: string, name: string, by?: string): Answer {
  const w = life.world, key = keyOf(what);
  if (!nameable(life, key) || (by === undefined && key === OWNER)) return no('that cannot be named');
  const given = (w.given ??= {});
  if (!name) delete given[key];
  else if (given[key]?.name !== name) {
    given[key] = { name: remember(life, name), since: by ? w.now - YOUNG : w.now, ...(by && { by }) };
    for (const c of w.creatures) saysName(life, c, key); // so that how each one will say it is kept too
  }
  life.tell({ kind: 'named', what: key, name, ...(name && by && { by }) });
  const maker = name && !by ? life.creature(life.thing(key)?.by) : undefined;
  if (maker) grow(life, maker, OWNER, 'named'); // you named something that it made
  if (w.wanted?.what === key) {
    delete w.wanted;
    life.tell({ kind: 'name-wanted', what: key });
  }
  return yes;
}

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0, 2166136261);
/** A name as somebody heard it who only half heard: two parts swapped, one dropped, or one said twice. */
export function halfHeard(name: string, seed: number): string {
  const word = name.replace(/^(the|a|old|little|big) /i, '');
  const parts = word.match(/[^aeiouy ]*[aeiouy]+(?:[^aeiouy ]+(?![aeiouy]))?| /gi)?.filter((p) => p !== ' ') ?? [word];
  const variants =
    parts.length > 1
      ? [[parts[1], parts[0], ...parts.slice(2)].join(''), parts.slice(0, -1).join(''), [...parts.slice(0, -1), parts.at(-2)].join(''), parts.slice(1).join('')]
      : [`${word.slice(0, 2)}${word}`, word.length > 2 ? word.slice(0, -1) : `${word}-${word}`, `${word}${word.slice(-1)}${word.slice(-1)}`];
  const able = variants.map((v) => v.toLowerCase()).filter((v) => v && v !== name.toLowerCase() && v !== word.toLowerCase());
  const said = able.length ? able[seed % able.length] : `${word}-${word}`.toLowerCase();
  return /^\p{Lu}/u.test(word) ? said[0].toUpperCase() + said.slice(1) : said;
}
/** How this creature says the name of that, or undefined if you have given it none. */
export function saysName(life: Life, c: Creature, what: string): string | undefined {
  const given = life.world.given?.[keyOf(what)];
  if (!given) return undefined;
  return remember(life, life.world.now - given.since < YOUNG ? halfHeard(given.name, hash(`${c.id} ${given.name}`)) : given.name);
}
/** Words that a scene has written: a name in them comes out as this one says it. */
export function sayNames(life: Life, c: Creature, words: string): string {
  let out = words;
  for (const [what, { name }] of Object.entries(life.world.given ?? {})) {
    const said = saysName(life, c, what)!;
    if (said !== name) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[^\p{L}\p{M}\p{N}' -]/gu, '')}(?![\\p{L}\\p{N}])`, 'giu'), said);
  }
  return out.slice(0, 60);
}
/** Keeps every form of a name that there has ever been: words on their way may still hold one that is gone. */
function remember(life: Life, name: string): string {
  const all = (life.world.everGiven ??= []);
  if (!all.includes(name)) all.push(name);
  return name;
}
/** Every name there has ever been, in every way it was or could now be said, and those a scene may have made of your line. */
export function namesSaid(life: Life): string[] {
  for (const what of Object.keys(life.world.given ?? {})) for (const c of life.world.creatures) saysName(life, c, what);
  return [...(life.world.everGiven ?? []), ...(life.world.hush?.names ?? [])];
}

// ---- now and then one of them wants a name from you ------------------------------------------------------------------

/** Somebody has just made this: it may want a name for it. */
export function noteForName(life: Life, who: string, thing: string): void {
  life.world.toName = { who, thing, at: life.world.now };
}
/** At most once a day in the home: it brings the thing to the front and asks. */
export function asksForName(life: Life, c: Creature): Plan | null {
  const w = life.world, n = w.toName;
  // Nobody steps away from a big moment for it (after.ts).
  if (!n || n.who !== c.id || asleep(c) || life.night || !w.owner.watching || afterOn(w) || w.opening || w.farewell || w.playing) return null;
  if (w.now - n.at > STILL_NEW || w.now - (w.askedName ?? -Infinity) < DAY || w.wanted) {
    delete w.toName; // too late, or enough for today
    return null;
  }
  const t = life.thing(n.thing), holding = life.held(c);
  if (!t || t.wrapped || givenName(life, t.id) || (t.heldBy && t.heldBy !== c.id) || (!t.at && !t.heldBy) || (holding && holding !== t)) return null;
  delete w.toName;
  w.askedName = w.now;
  w.wanted = { who: c.id, what: t.id };
  life.tell({ kind: 'name-wanted', who: c.id, what: t.id });
  life.later({ when: Math.min(w.now + 14 * HOUR, life.nextTime(w.settings.world.nightFrom)), kind: 'name-itself' });
  const v = new View(life, c);
  return {
    idea: 'wants a name', about: t.id,
    steps: [...(holding ? [] : [{ do: 'take' as const, to: t.id }]), { do: 'go', at: front(v, true) }, { do: 'say', about: t.id, mark: 'ask', words: v.mutter('askName', undefined, 0.35), main: true, stay: 25 }, { do: 'put' }],
  };
}
/** The night has come and you have said nothing: it thinks of one itself. */
export function nameItself(life: Life): void {
  const w = life.world, wanted = w.wanted;
  if (!wanted) return;
  if (givenName(life, wanted.what) || !nameable(life, wanted.what)) return void delete w.wanted;
  giveName(life, wanted.what, one(w.luck, THEIRS), wanted.who);
}
