// What the owner changes about one creature on its own page: its name, and its voice a little. A creature keeps several
// records (as it is now, as it hatched, what hangs in its wardrobe, what is being drawn for it): every one of them gets the
// change, or an older one would bring the old name or voice back.
import { check, nameOrNothing } from '../shared/check.ts';
import type { CreatureRecord } from '../shared/creature.ts';
import type { Answer } from '../shared/messages.ts';
import { AS_IT_WAS, UNTUNED, gone } from '../shared/own-voice.ts';
import type { Way } from '../shared/own-voice.ts';
import { renameIn, renamed } from '../shared/rename.ts';
import { holdsName } from './called.ts';
import { secondEgg } from './forms.ts';
import { asNow } from './life.ts';
import type { Life } from './life.ts';
import type { Creature, World } from './state.ts';
import { everyRecord } from './tune-voices.ts';
import { tellWardrobe } from './wardrobe.ts';

export const LONGEST_NAME = 20;
/** Words that the game's own sentences need: a creature called so would change them when it is renamed again. */
const TAKEN = ['you', 'the', 'it', 'me', 'we', 'they', 'everybody', 'somebody', 'nobody', 'something', 'egg', 'present'];
const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

/** Why it cannot be called so, or null. */
function whyNot(life: Life, c: Creature, name: string): string | null {
  const w = life.world, same = (other: string) => other.toLowerCase() === name.toLowerCase();
  if (TAKEN.some(same)) return `“${name}” is a word the game needs for other things`;
  const others = [...w.creatures, ...(w.forms?.wrapped ? [w.forms.wrapped.creature] : [])].filter((o) => o !== c);
  if (others.some((o) => same(o.record.name))) return `somebody at home is called ${name} already`;
  if (Object.values(w.given ?? {}).some((g) => same(g.name))) return `something at home is called ${name} already`;
  // What they call you is private: a creature of that name would be hidden from whoever only looks.
  if (holdsName(name, w.called)) return 'that is what they call you';
  return null;
}

/** Gives the old name too when it worked, for whoever else remembers it (mind/). */
export function rename(life: Life, who: string, wanted: string): { answer: Answer; from?: string; to?: string } {
  const c = life.creature(who);
  if (!c) return { answer: no('nobody here is called that') };
  const asked = wanted.replace(/\s+/g, ' ').trim();
  if (!asked) return { answer: no('a name is needed') };
  if (asked.length > LONGEST_NAME) return { answer: no(`that name is too long: at most ${LONGEST_NAME} letters`) };
  const read = check(nameOrNothing(LONGEST_NAME), asked);
  if (!read.ok) return { answer: no("a name has letters and numbers, and may have spaces, ' and -") };
  const to = read.value, from = c.record.name;
  if (to === from) return { answer: yes };
  const why = whyNot(life, c, to);
  if (why) return { answer: no(why) };
  everywhere(life, from, to);
  life.onGrown?.(c); // the history of records gets the new one
  return { answer: yes, from, to };
}

/** Not looked into: what is the owner's own (settings, their names for things), who has left, and what nobody knows yet. */
const LEFT_ALONE = ['place', 'settings', 'called', 'everGiven', 'given', 'recent', 'left', 'nest', 'egg'];

function everywhere(life: Life, from: string, to: string): void {
  const w: World = life.world;
  const things = new Map(w.things.map((t) => [t.id, JSON.stringify(t.record)]));
  // `egg` is left alone for the egg that is for sale (shop.egg), so a second egg's name is put right by itself.
  renameIn(w, from, to, LEFT_ALONE);
  renameIn(life.kept, from, to);
  for (const [id, name] of Object.entries(w.names)) w.names[id] = renamed(name, from, to, 24);
  for (const l of w.left) if (l.words) l.words = renamed(l.words, from, to, 60);
  // Every open page hears of it.
  for (const c of w.creatures) {
    life.tell({ kind: 'creature', creature: asNow(c, w.now) });
    tellWardrobe(life, c);
  }
  for (const t of w.things) if (things.get(t.id) !== JSON.stringify(t.record)) life.tellThing(t);
  const egg = secondEgg(w);
  if (egg) {
    w.eggs = w.eggs.map((e) => (e.id === egg.id ? egg : e));
    life.tell({ kind: 'egg', egg });
  }
}

/** A way of no change gives back exactly the voice it had. */
export function tuneVoice(life: Life, who: string, way: Way): Answer {
  const c = life.creature(who);
  if (!c) return no('nobody here is called that');
  const was = c.voiceWas ?? { ...UNTUNED, ...c.record.voice.tuned };
  const back = way.pitch === AS_IT_WAS.pitch && way.speed === AS_IT_WAS.speed;
  if (back && !c.voiceWas) return yes;
  if (back) delete c.voiceWas;
  else c.voiceWas = was;
  const next = back ? was : gone(was, way);
  everyRecord(life.world, c.id, JSON.stringify(next) === JSON.stringify(UNTUNED) ? undefined : next);
  life.tellCreature(c);
  tellWardrobe(life, c);
  life.onGrown?.(c);
  return yes;
}

/**
 * A new form that was ordered before a change still has the old name and voice: it gets those of now before it is hung
 * anywhere. forms.ts asks when a drawing arrives.
 */
export function keepsItsOwn(c: Creature, record: CreatureRecord): void {
  const old = record.name, tuned = c.record.voice.tuned;
  if (old !== c.record.name) renameIn(record, old, c.record.name);
  if (tuned) record.voice.tuned = { ...tuned };
  else delete record.voice.tuned;
}
