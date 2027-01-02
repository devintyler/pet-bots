// Saying goodbye to a creature. You have confirmed it; then:
//
//   1. everybody comes to the gate (sleepers are woken for it), the one who leaves too
//   2. a small party, played like a scene but written here: dancing, a hug from its best friends, last words
//   3. it walks slowly to the gate, looks back once more, waves, and goes out; the others look after it
//   4. they miss it for one to three days, less and less
//
// It is not deleted: the whole creature, as it was, moves from `world.creatures` to `world.left`.
import { actOver } from './pace.ts';
import type { Answer, LeftHome } from '../shared/messages.ts';
import type { Spot } from '../shared/place.ts';
import type { Beat } from '../shared/scene.ts';
import { perform, wake } from './acts.ts';
import { basketOf, dropWish, roomThings } from './baskets.ts';
import { bondOf } from './bonds.ts';
import { ceremonyOn } from './ceremony.ts';
import { OWNER } from '../shared/together.ts';
import { heard } from './called.ts';
import { whirling } from './forms.ts';
import { View } from './ideas.ts';
import { asleep, hatching, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, chance } from './luck.ts';
import { drop } from './owner.ts';
import { endScene, startScene } from './scenes.ts';
import { DAY, MINUTE, SECOND, nearThings } from './state.ts';
import type { Creature, Farewell, Step } from './state.ts';
import { shooOff } from './visitors.ts';
import { apart, freeSpot } from './walk.ts';
import { mutter } from './words.ts';

const NEAR = 2.6; // so near the gate counts as being there
const PATIENCE = 80 * SECOND; // whoever is not there by then misses the start
const BLOCKED = 2 * SECOND; // somebody stands in the way: try again after this
const AT_MOST = 9 * MINUTE; // a safety net: by then it leaves from wherever it is

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

export function sayGoodbye(life: Life, who: string): Answer {
  const w = life.world, c = life.creature(who);
  if (!c) return no('nobody here is called that');
  if (w.farewell) return w.farewell.who === who ? yes : no('one goodbye at a time');
  if (w.opening) return no('first the egg, then the goodbye'); // everybody is wanted at both
  if (ceremonyOn(w)) return no('first the room, then the goodbye');
  if (whirling(w)) return no('two of them are just changing; in a moment');
  if (hatching(c, w.now)) return no('it is only just coming out of its egg');
  if (w.playing) endScene(life, false);
  if (c.carried) drop(life, who, c.at);
  w.farewell = { who, since: w.now, stage: 'gather' };
  c.plan = null;
  if (asleep(c)) wake(life, c);
  const gate = partyAt(life);
  others(life, c).forEach((o, i) => {
    if (asleep(o)) wake(life, o);
    o.owed = null;
    o.plan = { idea: 'farewell', steps: [{ do: 'look', to: who, feel: 'surprised' }, { do: 'go', at: behind(gate), how: 'hurried' }, { do: 'look', to: who, stay: 90 }] };
    o.freeAt = Math.max(w.now + 400 * (i + 1), o.stance === 'stand' && o.act?.do === 'wake' ? o.act.ends : 0);
  });
  life.later({ when: w.now, kind: 'farewell' });
  return yes;
}
const others = (life: Life, c: Creature) => life.world.creatures.filter((o) => o !== c && !o.carried && !hatching(o, life.world.now));

/** The gate; a place without one has its goodbyes at the point farthest to the right. */
function gateOf({ world: { place } }: Life): Spot {
  return (place.points.find((p) => p.kind === 'farewell') ?? [...place.points].sort((a, b) => b.at.x - a.at.x)[0]).at;
}
/** The party is some way in from the gate: at the very edge of the place one would see only half of it. */
function partyAt(life: Life): Spot {
  const gate = gateOf(life), { place } = life.world, xs = place.patches.find((p) => p.id === gate.patch)!.corners.map((c) => c.x), [low, high] = [Math.min(...xs), Math.max(...xs)];
  const inwards = Math.min(2.1, (high - low) * 0.16) * (high - gate.x <= gate.x - low ? -1 : 1);
  return freeSpot(place, { ...gate, x: gate.x + inwards }, []);
}
/** The one who leaves stands nearer to the watcher, or its friends would hide it at its own party. */
const inFront = (gate: Spot): Spot => ({ ...gate, z: gate.z + 0.5 });
const behind = (gate: Spot): Spot => ({ ...gate, z: gate.z - 0.3 });

/** The last spot of ground behind it, on the side that is nearer. */
function wayOut(life: Life): Spot {
  const gate = gateOf(life), { place } = life.world, xs = place.patches.find((p) => p.id === gate.patch)!.corners.map((c) => c.x);
  const [low, high] = [Math.min(...xs), Math.max(...xs)];
  return freeSpot(place, { ...gate, x: high - gate.x <= gate.x - low ? high - 0.08 : low + 0.08 }, []);
}

/** Called once a second or so while a goodbye is going on. Every step can be broken off by your hand, and goes on then. */
export function farewellGoesOn(life: Life): void {
  const w = life.world, f = w.farewell, c = life.creature(f?.who);
  if (!f || !c) return void (w.farewell = null);
  const again = (ms: number) => life.later({ when: w.now + ms, kind: 'farewell' });
  const at = whereNow(c, w.now).at, gate = partyAt(life);
  if (c.carried) return again(SECOND); // you hold it a moment longer
  if (w.now - f.since > AT_MOST) return leave(life, c, f);
  switch (f.stage) {
    case 'gather': {
      if (apart(at, gate) > NEAR || walking(c, w.now)) {
        if (w.now - f.since < 3 * PATIENCE) return again(headFor(life, c, inFront(gate)));
      } else {
        const late = others(life, c).some((o) => walking(o, w.now) || apart(whereNow(o, w.now).at, gate) > NEAR);
        if (late && w.now - f.since < PATIENCE) return again(SECOND);
      }
      f.stage = 'party';
      f.words = mutter(w.luck, 'goodbye', undefined, 0.35, !!w.settings.world.callsYou);
      startScene(life, { upto: `Everybody says goodbye to ${c.record.name}.`, why: `Everybody says goodbye to ${c.record.name}.`, beats: party(life, c, f.words), leaves: [] }, { from: 'owner' });
      return again(SECOND);
    }
    case 'party': {
      if (w.playing) return again(SECOND);
      f.stage = 'go';
      for (const o of others(life, c)) {
        if (asleep(o)) continue;
        o.plan = { idea: 'farewell', steps: [{ do: 'look', to: c.id, feel: 'sad', stay: 30 }] };
        o.freeAt = w.now + 300;
      }
      life.tell({ kind: 'farewell', who: c.id });
      return again(900);
    }
    case 'go': {
      const out = wayOut(life);
      if (actOver(c) > w.now) return again(actOver(c) - w.now + 50);
      // Slowly to the gate, a last look back, a wave, and only then through it.
      const friend = others(life, c).filter((o) => !asleep(o)).sort((a, b) => bondOf(life.world, b, c.id) - bondOf(life.world, a, c.id))[0]?.id;
      const slowly: Step[] = [{ do: 'go', at: inFront(gateOf(life)), how: 'heavy', feel: 'sad' }, { do: 'look', to: friend, feel: 'love' }, { do: 'wave', to: friend, feel: 'love' }];
      const next = slowly[f.steps ?? 0];
      if (next) {
        const went = perform(life, c, next, 'habit');
        if (went !== 'later') f.steps = (f.steps ?? 0) + 1;
        return again(went === 'cannot' ? 200 : Math.max(200, c.freeAt - w.now + (next.do === 'look' ? 900 : 100)));
      }
      if (apart(at, out) < 0.1 && !walking(c, w.now)) return leave(life, c, f);
      const wait = headFor(life, c, out);
      // Somebody stands right in the gate: near enough counts too, rather than waiting for minutes.
      return wait === BLOCKED && apart(at, out) < 1 ? leave(life, c, f) : again(wait);
    }
  }
}
/** One more try to get there; gives how long to wait before looking again. */
function headFor(life: Life, c: Creature, to: Spot): number {
  const { now } = life.world;
  if (actOver(c) > now) return actOver(c) - now + 50;
  if (perform(life, c, { do: 'go', at: to, ...(life.world.farewell?.stage === 'go' && { how: 'heavy' as const }) }, 'habit') === 'cannot') return BLOCKED;
  return Math.max(200, c.freeAt - now + 50);
}

function party(life: Life, c: Creature, words: string): Beat[] {
  const { luck } = life.world, me = c.id;
  const beat = (who: string, what: Verb, more: Partial<Beat> = {}): Beat => ({ who, do: what, with: false, ...more });
  type Verb = Beat['do'];
  const friends = others(life, c).sort((a, b) => bondOf(life.world, b, me) - bondOf(life.world, a, me)).slice(0, 5);
  const [first] = friends, near = friends.slice(0, 3);
  return [
    ...(life.held(c) ? [beat(me, 'put')] : []), // what it holds stays here
    beat(me, 'wave', { feel: 'happy' }),
    ...(first ? [beat(first.id, 'say', { words: mutter(luck, 'party', undefined, 0.35), feel: 'joy' })] : []),
    beat(me, 'dance', { feel: 'joy' }),
    ...friends.map((o) => beat(o.id, 'dance', { feel: 'joy', with: true })),
    beat(me, 'laugh'),
    // Whoever was cross with it says sorry while there is time.
    ...near.map((o) => beat(o.id, o.sore?.who === me ? 'bow' : chance(luck, 0.75) ? 'hug' : 'comfort', { to: me, feel: 'love' })),
    beat(me, 'say', { words, feel: 'shy' }),
    ...near.slice(0, 2).map((o) => beat(o.id, 'wave', { to: me, feel: 'sad' })),
    beat(me, 'look'), // at you
    beat(me, 'wave', { feel: 'love' }),
  ];
}

function leave(life: Life, c: Creature, f: Farewell): void {
  const w = life.world, { luck } = w, held = life.held(c), at = whereNow(c, w.now).at;
  if (w.playing) endScene(life, false);
  if (held) {
    delete held.heldBy;
    delete held.hand;
    held.at = freeSpot(w.place, at, nearThings(w));
    life.tellThing(held);
  }
  // What is in its basket stays with the others; what you gave it, kept in its room, comes back to your basket. A wish goes along with it.
  for (const t of basketOf(w, c.id)) {
    delete t.in;
    t.at = freeSpot(w.place, at, nearThings(w));
    life.tellThing(t);
  }
  for (const t of roomThings(w, c.id)) {
    delete t.room;
    t.in = OWNER;
    life.tellThing(t);
  }
  // And a present that it never opened is opened by nobody else: then it is simply a thing.
  for (const t of w.things) if (t.wrapped && t.for === c.id) {
    delete t.wrapped;
    life.tellThing(t);
  }
  dropWish(life, c);
  shooOff(life, c);
  const because = life.note({ kind: 'left', from: 'owner', who: c.id });
  w.farewell = null;
  w.creatures = w.creatures.filter((o) => o !== c);
  w.left.push({ creature: { ...c, at, act: null, plan: null }, when: w.now, words: f.words });
  w.later = w.later.filter((l) => !(l.by?.who === c.id || ('who' in l && l.who === c.id) || ('to' in l && l.to === c.id) || ('from' in l && l.from === c.id)));
  life.tell({ kind: 'gone', what: 'creature', id: c.id });
  w.creatures.forEach((o, i) => {
    if (o.sore?.who === c.id) o.sore = null;
    if (o.owed?.by === c.id) o.owed = null;
    const share = 0.4 + 0.6 * bondOf(life.world, o, c.id);
    o.misses.push({ who: c.id, since: w.now, until: w.now + share * between(luck, 2, 3) * DAY, share, point: c.dear.point });
    if (o.carried || asleep(o)) return;
    const v = new View(life, o);
    const steps: Step[] = [{ do: 'look', to: gatePoint(life), feel: 'sad', stay: v.between(2, 5), main: true }, ...v.maybe(0.7, { do: 'say', words: mutter(luck, 'absent', c.record.name, 0.35) }), v.sit(8, 20)];
    o.plan = { idea: 'somebody left', because, steps };
    o.freeAt = w.now + 500 * (i + 1);
  });
}
const gatePoint = ({ world: { place } }: Life) => (place.points.find((p) => p.kind === 'farewell') ?? [...place.points].sort((a, b) => b.at.x - a.at.x)[0]).id;

/** For the page about who left. `came`: when somebody was first seen here. */
export const whoLeft = (life: Life, came: (id: string) => number | undefined): LeftHome => ({
  who: life.world.left.slice(-500).map(({ creature: c, when, words }) => ({ id: c.id, record: c.record, left: Math.round(when), ...(words && { words: heard(words, life.world.settings.world.callsYou) }), ...(came(c.id) !== undefined && { came: came(c.id) }) })),
});
