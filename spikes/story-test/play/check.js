// The same checks for the model and for the dice. A beat that cannot happen is taken out; a word that means nothing
// is taken off. What is left can always be played.
import { FEELS, MARKS, PLACES, VERBS, canPull } from './verbs.js';

export const TRAIT = (record, k) => record.mind?.[k] ?? 0.5;

// What is true at one moment of a scene, as far as the rules care.
export class State {
  constructor(situation, records) {
    this.records = records;
    this.cast = situation.cast.map((c) => c.who);
    this.things = situation.things.map((t) => t.id);
    this.holds = {}; // creature -> thing
    this.asleep = new Set(situation.cast.filter((c) => c.asleep).map((c) => c.who));
    for (const t of situation.things) if (t.heldBy) this.holds[t.heldBy] = t.id;
  }
  kind(id) {
    if (typeof id !== 'string') return null;
    if (this.cast.includes(id)) return 'creature';
    if (this.things.includes(id) || id === 'egg') return 'thing';
    return Object.hasOwn(PLACES, id) ? 'place' : null;
  }
  holder(thing) {
    return thing && this.cast.find((c) => this.holds[c] === thing);
  }
  bold(id) {
    return TRAIT(this.records[id], 'bold');
  }
  // null if it can happen, otherwise the reason why not
  problem(b) {
    if (!this.cast.includes(b.who)) return `nobody here is called ${b.who}`;
    const v = Object.hasOwn(VERBS, b.do) ? VERBS[b.do] : null;
    if (!v) return `there is no verb ${b.do}`;
    if (v.to) {
      const free = v.to.endsWith('?'),
        kinds = v.to.replace('?', '').split('|');
      if (!b.to && !free) return `${b.do} needs somebody or something`;
      if (b.to && !kinds.includes(this.kind(b.to))) return `cannot ${b.do} ${b.to}`;
      if (b.to === b.who) return `cannot ${b.do} itself`;
    }
    if (v.about && !['creature', 'thing'].includes(this.kind(b.about))) return `nothing here is called ${b.about}`;
    const mine = this.holds[b.who];
    if (v.needs === 'hold' && !mine) return `${b.who} holds nothing`;
    if (v.needs === 'free' && mine) return `${b.who} has its hands full`;
    if (b.do === 'take' && b.to === 'egg') return 'the egg stays in the nest';
    if (b.do === 'give' && this.holds[b.to]) return `${b.to} has its hands full`;
    if (b.do === 'guard' && this.holder(b.to) && this.holder(b.to) !== b.who) return `${b.to} is in somebody else's hands`;
    const passive = ['go', 'look', 'say', 'inspect', 'comfort', 'scare', 'put', 'flee', 'sulk', 'hug', 'bump'];
    if (this.asleep.has(b.to) && !passive.includes(b.do)) return `${b.to} is asleep`;
    return null;
  }
  // what the beat changes
  apply(b) {
    this.asleep.delete(b.who); // whoever acts is awake
    if (['scare', 'hug', 'bump'].includes(b.do)) this.asleep.delete(b.to);
    const mine = this.holds[b.who];
    if (b.do === 'nap') this.asleep.add(b.who);
    if (b.do === 'put') delete this.holds[b.who];
    if (b.do === 'give') {
      this.holds[b.to] = mine;
      delete this.holds[b.who];
    }
    if (b.do === 'take') {
      const from = this.holder(b.to);
      if (from && !canPull(this.bold(b.who), this.bold(from), this.asleep.has(from))) return;
      if (from) delete this.holds[from];
      this.holds[b.who] = b.to;
      if (from) this.asleep.delete(from); // that wakes anybody
    }
  }
}

const FIELDS = ['who', 'do', 'to', 'about', 'mark', 'how', 'feel', 'with'];
const word = (x) => (typeof x === 'string' ? x.trim().toLowerCase() : undefined);

// Any list in, a playable list out, always written the same way so that its form does not tell who wrote it.
export function check(beats, situation, records) {
  const state = new State(situation, records),
    out = [],
    dropped = [];
  let repaired = 0,
    busy = new Set();
  for (const raw of Array.isArray(beats) ? beats : []) {
    const b = {};
    for (const k of FIELDS) {
      if (raw?.[k] === undefined || raw[k] === null || raw[k] === '') continue;
      b[k] = k === 'with' ? raw[k] === true : word(raw[k]);
    }
    const why = state.problem(b);
    if (why) {
      dropped.push(why);
      continue;
    }
    const v = VERBS[b.do],
      strip = (k, ok) => {
        if (b[k] === undefined || ok) return;
        delete b[k];
        repaired++;
      };
    strip('to', !!v.to);
    strip('about', !!v.about);
    strip('mark', !!v.about && Object.hasOwn(MARKS, b.mark));
    strip('how', !!v.how?.includes(b.how));
    strip('feel', FEELS.includes(b.feel));
    // "with" = at the same moment as the beat before. Nobody can do, or undergo, two things at once.
    // The same goes for things: nobody can take a plum that is being tossed.
    const parts = [b.who, b.to, state.holder(b.to), state.holds[b.who]].filter((x) => x && x !== 'egg' && state.kind(x) !== 'place');
    if (b.with && (!out.length || parts.some((p) => busy.has(p)))) {
      b.with = false;
      repaired++;
    }
    if (!b.with) {
      delete b.with;
      busy = new Set();
    }
    parts.forEach((p) => busy.add(p));
    state.apply(b);
    out.push(Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]])));
  }
  return { beats: out, dropped, repaired };
}
