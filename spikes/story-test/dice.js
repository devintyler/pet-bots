// The other side: scenes rolled by dice. It has to be a fair opponent, so it is not "any verb at any moment".
//
// It plays by the rules a good set of habits would have, and knows the same situation as the model:
//   - it goes after what a creature wants, and picks the way by temperament (bold ones pull, timid ones ask)
//   - whoever something is done to usually answers, in a way that fits (pushed: stamps, shoves back or runs)
//   - feelings follow from what happened; nothing is done twice in a row; the last beats are quiet ones
// What it does not have is an idea: it never looks further than the next beat.
import { VERBS, PLACES } from './play/verbs.js';
import { State, TRAIT } from './play/check.js';
import { Clock } from './play/stage.js';
import { rng } from '../visual-test/src/geom.js';

// what somebody may answer to a verb done to it: [verb, weight(bold, cheer, curious, cares), feeling]
const ANSWERS = {
  take: [['chase', (b) => 2 * b, 'cross'], ['stomp', (b) => 1.5 * b, 'cross'], ['sulk', (b) => 1.6 - b, 'sad'], ['take', (b) => 2 * b, 'cross'], ['laugh', (b, c) => c * 0.6, 'happy'], ['say:no', () => 0.8, 'cross']],
  give: [['hug', (b, c) => 1.5 * c, 'love'], ['dance', (b, c) => c, 'joy'], ['toss', (b, c) => 1 + c, 'happy'], ['say:love', () => 1, 'happy'], ['kick', (b) => b, 'happy']],
  show: [['inspect', (b, c, q) => 1.5 * q, 'curious'], ['say:wow', () => 1, 'surprised'], ['take', (b) => 1.4 * b, 'curious'], ['nod', () => 0.5, 'happy']],
  say: [['nod', (b, c) => 0.6 + c, null], ['refuse', (b, c) => 1.3 - c, null], ['give', (b, c) => 1.6 * c, 'happy'], ['laugh', (b, c) => 0.6 * c, 'happy'], ['say:love', (b, c) => 0.6 * c, null]],
  wave: [['wave', () => 2, 'happy'], ['go', (b, c) => c, 'happy']],
  hug: [['hug', (b, c) => c, 'love'], ['laugh', (b, c) => c, 'happy'], ['dance', (b, c) => c, 'happy'], ['say:love', () => 1, 'love'], ['sit', () => 0.4, 'shy']],
  comfort: [['hug', (b, c) => 1 + c, 'love'], ['nod', () => 1, 'happy'], ['say:love', () => 1, 'happy']],
  bow: [['nod', () => 1.2, 'happy'], ['hug', (b, c) => 1 + c, 'happy'], ['refuse', (b) => b, 'cross'], ['comfort', () => 0.8, 'calm']],
  bump: [['bump', (b) => 2 * b, 'cross'], ['stomp', (b) => b, 'cross'], ['flee', (b) => 1.6 * (1 - b), 'scared'], ['laugh', (b, c) => 1.2 * c, 'happy'], ['chase', (b) => 1.2 * b, 'cross']],
  scare: [['flee', (b) => 1.6 * (1 - b), 'scared'], ['hide', (b) => 1.8 * (1 - b), 'scared'], ['laugh', (b, c) => 1.5 * c * b, 'happy'], ['chase', (b) => 1.5 * b, 'cross']],
  chase: [['laugh', (b, c) => 1.5 * c, 'happy'], ['chase', (b) => 1.2 * b, 'happy'], ['hide', (b) => 1.2 - b, 'scared'], ['bump', (b) => 0.8 * b, 'happy']],
  flee: [['chase', (b) => 1.2 * b, null], ['wave', () => 0.5, null], ['laugh', (b, c) => c, 'happy'], ['say:ask', (b, c, q) => q, 'curious']],
  inspect: [['look', () => 1, 'curious'], ['wave', (b, c) => c, 'happy'], ['laugh', (b, c) => c, 'happy'], ['flee', (b) => 1 - b, 'shy']],
  go: [['wave', (b, c) => 1.2 * c, 'happy'], ['look', () => 1, null], ['hug', (b, c) => 0.6 * c, 'happy'], ['say:ask', (b, c, q) => q, 'curious']],
  dance: [['laugh', (b, c) => c, 'joy'], ['dance', (b, c) => c, 'joy']],
};

export class Dice {
  constructor(situation, records, seed) {
    this.s = situation;
    this.records = records;
    this.r = rng(seed);
    this.state = new State(situation, records);
    this.about = Object.fromEntries(situation.cast.map((c) => [c.who, c]));
    this.beats = [];
    this.near = {}; // who was last near what, so nobody walks to where it already is
  }
  pick(list) {
    // [item, weight]
    const all = list.filter(([, w]) => w > 0);
    let k = this.r() * all.reduce((n, [, w]) => n + w, 0);
    for (const [x, w] of all) if ((k -= w) <= 0) return x;
    return all.at(-1)?.[0];
  }
  used(who, verb) {
    const mine = this.beats.filter((b) => b.who === who);
    if (mine.at(-1)?.do === verb) return 0;
    const n = mine.filter((b) => b.do === verb).length;
    return ['go', 'look', 'say', 'take', 'think'].includes(verb) ? 1 / (1 + 0.7 * n) : n ? 0.15 / n : 1;
  }
  feel(who, name) {
    const last = this.beats.findLast((b) => b.who === who && b.feel)?.feel ?? this.about[who].feel ?? 'calm';
    return name && name !== last ? { feel: name } : {};
  }
  // "say:no" -> a full beat about something that matters here
  beat(who, idea, to, feel) {
    const [verb, mark] = idea.split(':'),
      v = VERBS[verb],
      b = { who, do: verb };
    if (v.about) {
      const last = this.beats.at(-1);
      b.about =
        mark === 'love' && to ? to : (this.state.kind(last?.to) === 'thing' && last.to) || this.about[who].wants || this.state.things[0] || (verb === 'say' ? 'egg' : to);
      if (b.about === who) b.about = 'egg';
      if (mark) b.mark = mark;
    }
    if (verb === 'take') {
      const t = this.state.holds[to] ?? this.about[who].wants;
      if (!t || t === 'egg') return null;
      b.to = t;
    } else if (v.to && to && v.to.includes(this.state.kind(to))) b.to = to;
    if (verb === 'bump' && this.r() < 0.8) b.how = feel === 'cross' ? 'rough' : 'playful';
    Object.assign(b, this.feel(who, feel));
    return this.state.problem(b) ? null : b;
  }
  answer(last) {
    const who = this.state.kind(last.to) === 'creature' ? last.to : last.robbed;
    if (!who || !ANSWERS[last.do] || this.state.asleep.has(who)) return null;
    const m = ['bold', 'cheer', 'curious'].map((k) => TRAIT(this.records[who], k));
    return this.pick(
      ANSWERS[last.do].map(([idea, w, feel]) => {
        const b = this.beat(who, idea, last.who, feel);
        return [b, b ? w(...m) * this.used(who, b.do) : 0];
      }),
    );
  }
  // something of its own accord
  start(who, closing) {
    const me = this.about[who],
      [bold, cheer, curious] = ['bold', 'cheer', 'curious'].map((k) => TRAIT(this.records[who], k)),
      has = this.state.holds[who],
      others = this.state.cast.filter((c) => c !== who),
      friend = this.pick(others.map((o) => [o, o === me.likes || o === me.sore ? 3 : 1])),
      asleep = this.state.asleep.has(friend),
      sore = me.sore === friend,
      list = [],
      add = (w, b) => b && !this.state.problem({ who, ...b }) && list.push([{ who, ...b }, w * this.used(who, b.do)]);
    if (closing) {
      add(1.2, { do: 'sit' });
      add(asleep ? 0 : cheer, { do: 'dance', to: friend });
      add(asleep ? 0 : 0.8 * cheer, { do: 'hug', to: friend, ...this.feel(who, 'happy') });
      add(0.7, { do: 'nap', ...this.feel(who, 'sleepy') });
      add(0.8, { do: 'wave', to: friend });
      add(has && !asleep ? 1 + cheer : 0, { do: 'give', to: friend });
      return this.pick(list);
    }
    const want = me.wants && has !== me.wants ? me.wants : null,
      holder = want && this.state.holder(want),
      first = !this.beats.some((b) => b.who === who);
    if (want && want !== 'egg') {
      add(first ? 3 : 0.5, { do: 'think', about: want });
      add(1, { do: 'look', to: want, how: bold < 0.5 ? 'secretly' : 'hard' });
      if (!holder) {
        add(1.6, { do: 'inspect', to: want, ...this.feel(who, 'curious') });
        add(3, { do: 'take', to: want, ...(this.r() < 0.5 && { how: bold < 0.5 ? 'sneaky' : 'hurried' }), ...this.feel(who, 'happy') });
        add(bold, { do: 'guard', to: want });
      } else {
        const can = this.state.asleep.has(holder) || bold >= this.state.bold(holder);
        add(1.6, { do: 'say', to: holder, about: want, mark: 'ask' });
        add(can ? 3 * bold : 0.7 * bold, { do: 'take', to: want, ...(this.r() < 0.5 && { how: 'sneaky' }) });
      }
    }
    if (me.wants === 'egg') {
      add(first ? 3 : 0.4, { do: 'think', about: 'egg', mark: 'wow' });
      add(2 * curious, { do: 'inspect', to: 'egg', ...this.feel(who, 'curious') });
      add(1.5 * bold, { do: 'guard', to: 'egg', ...this.feel(who, 'proud') });
      add(1.2, { do: 'say', to: friend, about: 'egg', mark: 'wow' });
    }
    if (has) {
      add(1 + cheer, { do: 'toss', ...this.feel(who, 'happy') });
      add(0.6 + bold, { do: 'kick' });
      add(0.8 + cheer, { do: 'show', to: friend, ...this.feel(who, 'proud') });
      add((sore ? 0 : 0.6 + cheer) + (me.likes === friend ? 2 : 0), { do: 'give', to: friend, ...this.feel(who, 'happy') });
      add(0.4, { do: 'put', to: this.pick(Object.keys(PLACES).map((p) => [p, 1])) });
      add(has === me.wants ? 0.8 : 0, { do: 'guard', to: has });
    }
    const sad = this.beats.findLast((b) => b.who === friend && b.feel)?.feel ?? this.about[friend].feel,
      rowdy = ['sad', 'scared'].includes(sad) ? 0.1 : 1; // nobody plays tricks on a friend who is sad
    add(sore ? 0 : ['sad', 'scared'].includes(sad) ? 3 : 0.2, { do: 'comfort', to: friend });
    add((sore ? 1.5 : 0.5) * bold * rowdy, { do: 'bump', to: friend, how: sore ? 'rough' : 'playful' });
    add(sore ? 1.2 : 0, { do: 'sulk', to: friend });
    add(this.about[friend].sore === who ? 2.5 : 0, { do: 'bow', to: friend, ...this.feel(who, 'shy') });
    add((0.7 * bold * cheer + 0.2) * rowdy, { do: 'scare', to: friend });
    add(sore ? 0 : 0.8 * cheer * rowdy, { do: 'dance', to: friend, ...this.feel(who, 'happy') });
    add(sore ? 0 : 0.8 * bold * rowdy, { do: 'chase', to: friend, ...this.feel(who, 'happy') });
    add(0.5 * cheer, { do: 'wave', to: friend });
    add(0.8 + curious * 0.5, { do: 'go', to: friend, how: this.gait(who, sore) });
    add(0.4 * curious, { do: 'inspect', to: 'egg', ...this.feel(who, 'curious') });
    add(0.35, { do: 'go', to: this.pick(Object.keys(PLACES).map((p) => [p, 1])), how: this.gait(who, false) });
    add(0.4 * (1 - bold), { do: 'hide' });
    add(0.3, { do: 'think', about: friend, mark: sore ? 'no' : 'love' });
    return this.pick(list);
  }
  gait(who, sore) {
    const { bold, cheer } = this.records[who].mind;
    return this.pick([[undefined, 1], ['bouncy', cheer], ['proud', bold * 0.8], ['sneaky', 1 - bold], ['heavy', sore ? 1 : 0.1], ['hurried', 0.5]]);
  }
  // one more beat
  next(closing = false) {
    const last = this.beats.at(-1);
    let b = last && !closing && this.r() < 0.72 ? this.answer(last) : null;
    if (!b) {
      const awake = this.state.cast.filter((c) => !this.state.asleep.has(c) || (last && this.r() < 0.1));
      const who = this.pick(awake.map((c) => [c, (c === last?.who ? 0.5 : 1) * (last || this.about[c].wants || this.about[c].likes ? 1 : 0.2)]));
      b = this.start(who, closing);
    }
    if (!b) return false;
    for (const k in b) if (b[k] === undefined) delete b[k];
    const robbed = b.do === 'take' ? this.state.holder(b.to) : null;
    this.state.apply(b);
    this.beats.push(b);
    if (robbed && this.state.holds[b.who] === b.to) Object.defineProperty(b, 'robbed', { value: robbed }); // for answer(), not part of the beat
    return true;
  }
}

// A scene of about `seconds` long: as many beats as fit, by the same clock as the page.
export function rollScene(situation, records, seed, seconds) {
  const d = new Dice(situation, records, seed),
    clock = new Clock(situation, records);
  for (let now = 0, i = 0; now < seconds - 3 && i < 60; i++)
    if (d.next(now > seconds - 11 && d.beats.length > 5)) now = clock.add(d.beats.at(-1));
  clock.stage.dispose();
  // now and then two things happen at once, if they have nothing to do with each other
  const parts = (b) => [b.who, b.to, b.robbed],
    out = d.beats.map((b) => ({ ...b }));
  for (let i = 1; i < out.length; i++) {
    const before = out[i - 1].with ? [...parts(d.beats[i - 1]), ...parts(d.beats[i - 2])] : parts(d.beats[i - 1]);
    if (!parts(d.beats[i]).some((p) => p && before.includes(p)) && d.r() < 0.5) out[i].with = true;
  }
  return out;
}
