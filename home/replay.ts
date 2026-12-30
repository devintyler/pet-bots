// Plays a `Recording` as if a server were sending it, and starts again at the end. It also pretends to answer touches, just
// enough to try them out: the real answers come from `world/`.
import type { Act, Answer, CreatureNow, News, Recording, ThingNow } from '../shared/messages.ts';
import type { Spot } from '../shared/place.ts';
import { ORIGINAL } from '../shared/forms.ts';
import type { Wardrobe } from '../shared/forms.ts';
import type { Link, Listener, Say } from './link.ts';

type Timer = { set(run: () => void, ms: number): unknown; stop(timer: any): void };
const real: Timer = { set: (run, ms) => setTimeout(run, ms), stop: (timer) => clearTimeout(timer) }; // called as they are, a browser refuses them

export function replay(recording: Recording, listener: Listener, { may, timer = real, pause = 3000, hold = 0, rate = 1 }: { may?: 'act' | 'look'; timer?: Timer; pause?: number; hold?: number; rate?: number } = {}): Link & { speed(rate: number): void } {
  const { news } = recording;
  const start = news[0].when;
  const last = news[news.length - 1];
  const end = Math.max(last.when, last.kind === 'act' ? last.act.ends : 0) + pause;
  const creatures = new Map<string, CreatureNow>();
  const things = new Map<string, ThingNow>();
  const wardrobes = new Map<string, Wardrobe>();
  const moved = new Map<string, Spot>(); // whom the owner put somewhere else: their next path begins there
  const held = new Set<string>();
  let began = performance.now(); // when, on the stopwatch, the recording stood at its start, at the rate of now
  let waits: { at: number; run: () => void } | null = null; // what comes next, and when by the recording's time
  let number = 0; // ours, because made-up news come in between
  let next: unknown;
  let owner = true;
  // Your finger and your word: enough to see and hear them.
  let lines = { left: 5, perDay: 5 };
  const dark = new Map<string, number>();
  const busy = new Map<string, number>(); // who is walking, and until when

  const now = () => Math.round(start + (performance.now() - began) * rate);
  const plan = () => {
    timer.stop(next);
    if (waits) next = timer.set(waits.run, (waits.at - now()) / rate);
  };
  const send = (one: News) => listener.news({ ...one, number: ++number } as News);
  const play = (i: number) => {
    if (i === news.length) {
      waits = { at: end, run: () => play(0) };
      return plan();
    }
    if (i === 0) {
      began = performance.now();
      for (const store of [moved, held, creatures, things, wardrobes, busy, dark]) store.clear();
    }
    const one = news[i];
    waits = { at: one.when, run: () => {
      pass(one);
      if (i === 0) began += hold / rate; // the first picture is looked at before anything happens
      play(i + 1);
    } };
    plan();
  };
  const pass = (one: News) => {
    if (one.kind === 'welcome') {
      listener.away(false);
      for (const c of one.creatures) creatures.set(c.id, c);
      for (const t of one.things) things.set(t.id, t);
      for (const w of one.wardrobes ?? []) wardrobes.set(w.who, w);
      for (const d of one.dark ?? []) dark.set(d.point, d.until);
      if (one.saying) lines = { ...one.saying };
      owner = (may ?? one.may) === 'act';
      return send({ ...one, may: owner ? 'act' : 'look' });
    }
    if (one.kind === 'creature') creatures.set(one.creature.id, one.creature);
    if (one.kind === 'thing') things.set(one.thing.id, one.thing);
    if (one.kind === 'hatch') creatures.set(one.creature.id, one.creature);
    if (one.kind === 'wrap') creatures.delete(one.who);
    if (one.kind === 'wardrobe') wardrobes.set(one.wardrobe.who, one.wardrobe);
    if (one.kind === 'saying') lines = { left: one.left, perDay: one.perDay };
    if (one.kind !== 'act') return send(one);
    const { act } = one;
    if (held.has(act.who)) return; // it is dangling from a hand
    if (!act.path.length) return send(one);
    const from = moved.get(act.who);
    moved.delete(act.who);
    busy.set(act.who, act.arrives);
    const known = creatures.get(act.who);
    if (known) creatures.set(act.who, { ...known, at: act.path[act.path.length - 1] });
    send(!from ? one : { ...one, act: { ...act, path: [from, ...act.path.slice(1)] } });
  };
  play(0);

  const act = (who: string, what: Partial<Act> & Pick<Act, 'do'>, ms: number) => {
    const at = now();
    send({ kind: 'act', number: 0, when: at, act: { act: 1_000_000 + number, who, path: [], starts: at, arrives: at, ends: at + ms, works: true, ...what } });
  };
  const answer = (say: Say): Answer => {
    const yes: Answer = { ok: true, lines: [] };
    if (say.kind === 'watching' || say.kind === 'held-over' || say.kind === 'seen') return yes;
    if (!owner) return { ok: false, why: 'only the owner may do that', lines: [] };
    const known = 'who' in say && say.who ? creatures.get(say.who) : undefined;
    // The recording knows nothing of us: somebody who is walking walks on, or their next path would begin with a jump.
    if ((say.kind === 'pet' || say.kind === 'poke') && known && (busy.get(known.id) ?? 0) > now()) return yes;
    if (say.kind === 'pick-up' && known) {
      held.add(known.id);
      send({ kind: 'creature', number: 0, when: now(), creature: { ...known, carried: true } });
    } else if (say.kind === 'drop' && known) {
      held.delete(known.id);
      moved.set(known.id, say.at);
      const put: CreatureNow = { ...known, at: say.at, carried: false };
      creatures.set(known.id, put);
      send({ kind: 'creature', number: 0, when: now(), creature: put });
      act(known.id, { do: 'land', feel: 'surprised' }, 900);
    } else if (say.kind === 'pet' && known) act(known.id, { do: 'patted', feel: 'happy' }, 1500);
    else if (say.kind === 'poke' && known) act(known.id, { do: 'startled', feel: 'surprised' }, 900);
    else if (say.kind === 'move-thing' || say.kind === 'give-thing') {
      const thing = things.get(say.thing);
      if (!thing) return { ok: false, why: 'it is not here', lines: [] };
      const put: ThingNow = { id: thing.id, record: thing.record, ...(say.kind === 'move-thing' ? { at: say.at } : { heldBy: say.to }) };
      things.set(thing.id, put);
      send({ kind: 'thing', number: 0, when: now(), thing: put });
    } else if ((say.kind === 'wear' || say.kind === 'answer-form') && known && wardrobes.has(known.id)) {
      const w = wardrobes.get(known.id)!, wears = say.kind === 'wear' ? (say.form ?? ORIGINAL) : say.keep ? w.wears : (w.before ?? ORIGINAL);
      const { asks, until, before, ...rest } = w, next: Wardrobe = { ...rest, wears, by: say.kind === 'wear' && say.form ? 'owner' : 'itself', forms: w.forms.map((f) => (f.id === asks && f.id !== wears ? { ...f, declined: true } : f)) };
      void until, before;
      const dressed: CreatureNow = { ...known, record: w.forms.find((f) => f.id === wears)?.record ?? known.record };
      wardrobes.set(known.id, next);
      creatures.set(known.id, dressed);
      send({ kind: 'creature', number: 0, when: now(), creature: dressed });
      send({ kind: 'wardrobe', number: 0, when: now(), wardrobe: next });
    } else if (say.kind === 'touch') {
      const welcome = news[0], point = welcome.kind === 'welcome' ? welcome.place.points.find((p) => p.id === say.point) : undefined;
      if (!point?.touch) return { ok: false, why: 'there is nothing to touch there', lines: [] };
      const until = point.touch === 'light' && !((dark.get(point.id) ?? 0) > now()) ? now() + 120_000 : undefined;
      if (until) dark.set(point.id, until);
      else dark.delete(point.id);
      send({ kind: 'touched', number: 0, when: now(), point: point.id, how: point.touch, by: 'owner', ...(until && { until }) });
    } else if (say.kind === 'gust') send({ kind: 'gusted', number: 0, when: now(), from: say.from, to: say.to, up: say.up, slope: say.slope, by: 'owner' });
    else if (say.kind === 'name') {
      send({ kind: 'named', number: 0, when: now(), what: say.what, name: say.name });
      send({ kind: 'name-wanted', number: 0, when: now(), what: say.what }); // nobody asks any more
    } else if (say.kind === 'say') {
      if (!lines.left) return { ok: false, why: 'no more lines today', lines: [] };
      lines = { ...lines, left: lines.left - 1 };
      send({ kind: 'saying', number: 0, when: now(), ...lines });
      // as the world will: whoever it was meant for looks up, and wonders
      const all = say.to ? [say.to] : (say.seen ?? [...creatures.keys()]);
      send({ kind: 'heard', number: 0, when: now(), who: all, ...(say.to && { to: say.to }) });
      const hears = all[0];
      if (hears) act(hears, { do: 'say', feel: 'curious', words: 'mm?' }, 2600);
    } else if (say.kind === 'what-happened') return { ok: true, lines: [recording.about] };
    else return { ok: false, why: 'a recording cannot do that', lines: [] };
    return yes;
  };
  const afresh = () => {
    timer.stop(next);
    play(0); // a recording cannot say how things are now, so it begins again
  };
  const speed = (to: number) => {
    const s = performance.now();
    began = s - ((s - began) * rate) / to; // it stands where it stood
    rate = to;
    plan();
  };
  return { tell: async (say) => answer(say), shows: () => {}, there: () => {}, covered: () => {}, afresh, speed, close: () => { waits = null; timer.stop(next); } };
}
