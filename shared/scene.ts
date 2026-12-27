// A scene: a short story in beats, written by a model or by dice, played by the world. With it comes the situation it
// starts from, because without that nobody can say whether a beat is possible.
//
// The model proposes, code decides: `readScene` takes out what cannot happen. What is left can always be started. How it
// turns out (does the plum come loose?) is decided while it is played, by the world.
import { id, list, maybe, mend, number, object, oneOf, text, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { Spot } from './place.ts';
import { FEELS, HOWS, MARK_NAMES, VERB_NAMES, rulesOf } from './verbs.ts';

// ---- where a scene starts --------------------------------------------------------------------------------------------

/** Made by `world/`, read by whoever writes the scene. It holds all they may know, so `mind/` needs nothing else. */
export const Situation = object({
  text: text(600), // the moment, in a few sentences: what just happened, and who is after what
  hour: number(0, 24),
  cast: list(
    object({
      who: id(),
      name: text(24),
      note: text(200),
      mind: object({ bold: number(0, 1), cheer: number(0, 1), curious: number(0, 1) }),
      at: Spot,
      feel: oneOf(FEELS, 'calm'),
      asleep: yesNo(false),
      wants: maybe(id()), // a thing or a point
      likes: maybe(id()),
      sore: maybe(id()), // cross with this one
      project: maybe(text(120)), // what it has been busy with for days
      opinions: list(text(120), { most: 10 }),
    }),
    { least: 1, most: 6 },
  ),
  // `fixed` things can be looked at and guarded, but not taken: the egg in the nest.
  things: list(object({ id: id(), name: text(24), at: maybe(Spot), heldBy: maybe(id()), fixed: yesNo(false) }), { most: 12 }),
  points: list(object({ id: id(), text: text(100), hide: yesNo(false) }), { most: 40 }),
  lately: list(text(160), { most: 12 }), // what happened before this, oldest first
  names: maybe(list(object({ id: id(), name: text(20) }), { most: 40 })), // that the one who watches has given, to what is here
  // What the one who watches has just said. Without `to` it is to all, and `heard` is who of the cast heard it. `heard` is
  // for the made-up scene: no prompt holds it.
  said: maybe(object({ to: maybe(id()), words: text(80), heard: maybe(list(id(), { most: 12 })) })),
});
export type Situation = Typed<typeof Situation>;

// ---- the scene -------------------------------------------------------------------------------------------------------

export const Beat = object({
  who: id(),
  do: oneOf(VERB_NAMES),
  to: maybe(id()), // somebody, something or a point
  how: maybe(oneOf(HOWS)),
  about: maybe(id()), // the picture in the bubble
  mark: maybe(oneOf(MARK_NAMES)),
  words: maybe(text(60)), // with `say`: a few words, babbled by its voice and written beside it. With `make`: the name of the thing
  feel: maybe(oneOf(FEELS)), // from this beat on
  with: yesNo(false), // at the same moment as the beat before
});
export type Beat = Typed<typeof Beat>;

export const Scene = object({
  why: text(200), // what it is about, for the log and for "What happened?"
  upto: maybe(text(90)), // one line for whoever watches while it plays: what somebody is up to, never how it ends
  beats: list(Beat, { least: 1, most: 24 }),
  leaves: list(object({ who: id(), about: id(), opinion: text(120) }), { most: 3 }), // what somebody thinks from now on
});
export type Scene = Typed<typeof Scene>;

export type ReadScene =
  | { ok: true; scene: Scene; seconds: number; leftOut: string[]; repairs: string[] }
  | { ok: false; problems: string[] };

/**
 * Reads what a model (or the dice) wrote for this situation. A beat that cannot happen is left out, and a word that means
 * nothing is taken off. An answer that loses more than a quarter of its beats made no sense and is refused: this is what
 * counts as a bad answer when the settings speak of a model that performs badly (see settings.ts).
 */
export function readScene(data: unknown, situation: Situation): ReadScene {
  const written = mend(Scene, data);
  if (!written.ok) return written;
  const { why, upto, beats, leaves } = written.value;
  const now = new Moment(situation);
  const asked = (data as { beats: unknown }).beats;
  const count = Array.isArray(asked) ? Math.min(asked.length, 24) : 1; // beats that could not even be read count as lost
  const played: Beat[] = [];
  const leftOut: string[] = [];
  const repairs = written.repairs;
  let busy = new Set<string>(); // who and what is taken up by the beats of this same moment

  beats.forEach((asWritten, i) => {
    const beat = withoutEmptyWords(asWritten, (field) => repairs.push(`beats.${i}.${field} means nothing with ${asWritten.do}`));
    const impossible = now.problem(beat);
    if (impossible) return void leftOut.push(`beats.${i}: ${impossible}`);
    // Nobody can do or undergo two things at once, and nobody can take a plum that is being tossed.
    const involved = now.involved(beat);
    if (beat.with && (!played.length || involved.some((x) => busy.has(x)))) {
      beat.with = false;
      repairs.push(`beats.${i} cannot happen at the same moment as the one before`);
    }
    if (!beat.with) busy = new Set();
    for (const x of involved) busy.add(x);
    now.apply(beat);
    played.push(beat);
  });

  const lost = count - played.length;
  if (!played.length || lost > count / 4) return { ok: false, problems: [`${lost} of ${count} beats cannot be played`, ...leftOut] };
  const known = leaves.filter((l) => now.kind(l.who) === 'creature' && now.kind(l.about) && l.about !== l.who);
  const seconds = played.reduce((sum, b) => sum + (b.with ? 0 : rulesOf(b.do).seconds), 0);
  return { ok: true, scene: { why, ...(upto && { upto }), beats: played, leaves: known }, seconds, leftOut, repairs };
}

function withoutEmptyWords(beat: Beat, removed: (field: string) => void): Beat {
  const rules = rulesOf(beat.do);
  const means = {
    to: !!rules.to,
    about: !!rules.about,
    mark: !!rules.about && !!beat.about,
    how: !!beat.how && !!rules.how?.includes(beat.how),
    words: beat.do === 'say' || beat.do === 'make',
  };
  const out = { ...beat };
  for (const [field, ok] of Object.entries(means) as [keyof typeof means, boolean][])
    if (out[field] !== undefined && !ok) {
      delete out[field];
      removed(field);
    }
  return out;
}

// ---- what is possible ------------------------------------------------------------------------------------------------

/** Pulling something out of somebody's hands works for the bolder of the two, or if the other is asleep. */
export const canPull = (bold: number, otherBold: number, otherAsleep: boolean) => otherAsleep || bold >= otherBold;

/** Verbs that can be done to somebody who sleeps. The second group wakes them. */
const LETS_SLEEP = ['go', 'look', 'say', 'inspect', 'comfort', 'put', 'flee', 'sulk'];
const WAKES = ['scare', 'hug', 'bump'];

/** What is true at one moment of a scene, as far as the rules care: who holds what, and who sleeps. */
export class Moment {
  holds = new Map<string, string>(); // creature -> thing
  asleep: Set<string>;
  situation: Situation;

  constructor(situation: Situation) {
    this.situation = situation;
    this.asleep = new Set(situation.cast.filter((c) => c.asleep).map((c) => c.who));
    for (const t of situation.things) if (t.heldBy) this.holds.set(t.heldBy, t.id);
  }
  kind(name: string | undefined): 'creature' | 'thing' | 'place' | null {
    const s = this.situation;
    if (s.cast.some((c) => c.who === name)) return 'creature';
    if (s.things.some((t) => t.id === name)) return 'thing';
    return s.points.some((p) => p.id === name) ? 'place' : null;
  }
  holder(thing: string | undefined): string | undefined {
    return [...this.holds].find(([, held]) => held === thing)?.[0];
  }
  bold(who: string): number {
    return this.situation.cast.find((c) => c.who === who)?.mind.bold ?? 0.5;
  }
  /** Null if the beat can happen, and otherwise the reason why not. */
  problem({ who, do: verb, to, about, words }: Beat): string | null {
    if (this.kind(who) !== 'creature') return `nobody here is called ${who}`;
    const rules = rulesOf(verb);
    if (rules.own) return `nobody can be told to ${verb}`;
    const kind = this.kind(to);
    if (rules.to) {
      if (!to && !rules.to.optional) return `${verb} needs somebody or something`;
      if (to && (!kind || !rules.to.kinds.includes(kind))) return `cannot ${verb} ${to}`;
      if (to === who) return `cannot ${verb} itself`;
    }
    const picture = this.kind(about);
    if (rules.about === 'needed' && !about) return `${verb} needs a picture`;
    if (about && picture !== 'creature' && picture !== 'thing') return `nothing here is called ${about}`;
    if (verb === 'say' && !about && !words) return 'says nothing';

    const mine = this.holds.get(who);
    if (rules.needs === 'hold' && !mine) return `${who} holds nothing`;
    if (rules.needs === 'free' && mine) return `${who} has its hands full`;
    if (verb === 'take' && this.situation.things.find((t) => t.id === to)?.fixed) return `${to} stays where it is`;
    if (verb === 'give' && this.holds.has(to!)) return `${to} has its hands full`;
    if (verb === 'guard' && (this.holder(to) ?? who) !== who) return `${to} is in somebody else's hands`;
    if (verb === 'hide') {
      const places = this.situation.points.filter((p) => p.hide);
      if (to ? !places.some((p) => p.id === to) : !places.length) return `nobody can hide ${to ? `at ${to}` : 'here'}`;
    }
    if (to && this.asleep.has(to) && ![...LETS_SLEEP, ...WAKES].includes(verb)) return `${to} is asleep`;
    return null;
  }
  /** Everybody and everything that a beat keeps busy. Places and fixed things have room for more than one. */
  involved({ who, to }: Beat): string[] {
    const fixed = this.situation.things.find((t) => t.id === to)?.fixed;
    const target = this.kind(to) === 'place' || fixed ? undefined : to;
    return [who, target, this.holder(to), this.holds.get(who)].filter((x) => x !== undefined);
  }
  /** Changes what is true after the beat. */
  apply({ who, do: verb, to }: Beat): void {
    this.asleep.delete(who); // whoever acts is awake
    if (to && WAKES.includes(verb)) this.asleep.delete(to);
    if (verb === 'nap') this.asleep.add(who);
    if (verb === 'put') this.holds.delete(who);
    if (verb === 'make') this.holds.set(who, `made-by-${who}`); // it has no name before the world makes it
    if (verb === 'give') {
      this.holds.set(to!, this.holds.get(who)!);
      this.holds.delete(who);
    }
    if (verb === 'take') {
      const from = this.holder(to);
      if (from && !canPull(this.bold(who), this.bold(from), this.asleep.has(from))) return;
      if (from) {
        this.holds.delete(from);
        this.asleep.delete(from); // being robbed wakes anybody
      }
      this.holds.set(who, to!);
    }
  }
}
