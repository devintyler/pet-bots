// The pretend model: writes scenes with dice, so that playing scenes can be tried for free. It gets a situation and gives
// back a scene, exactly as `mind/` will. It is rolled after the dice of the story test (spikes/story-test/dice.js):
//   - it goes after what a creature wants, and picks the way by temperament: bold ones pull, timid ones ask
//   - whoever something is done to usually answers in a way that fits
//   - nothing is done twice in a row, and the last beats are quiet ones
// What it does not have is an idea: it never looks further than the next beat.
import { Moment } from '../../shared/scene.ts';
import type { Beat, Scene, Situation } from '../../shared/scene.ts';
import { rulesOf } from '../../shared/verbs.ts';
import type { Feel, Verb } from '../../shared/verbs.ts';
import { chance, roll, weighted } from '../luck.ts';
import { saidScene } from './said.ts';
import type { Luck } from '../luck.ts';

type Mind = Situation['cast'][number]['mind'];
type Choice = [Verb, (m: Mind) => number, Feel?, Partial<Beat>?];

/** What somebody may answer to a verb that was done to it. */
const ANSWER: Partial<Record<Verb, Choice[]>> = {
  take: [['chase', (m) => 2 * m.bold, 'cross'], ['stomp', (m) => 1.5 * m.bold, 'cross'], ['sulk', (m) => 1.6 - m.bold, 'sad'], ['laugh', (m) => 0.6 * m.cheer, 'happy']],
  give: [['hug', (m) => 1.5 * m.cheer, 'love'], ['dance', (m) => m.cheer, 'joy'], ['toss', (m) => 1 + m.cheer, 'happy'], ['kick', (m) => m.bold, 'happy']],
  show: [['inspect', (m) => 1.5 * m.curious, 'curious'], ['nod', () => 0.5, 'happy'], ['say', () => 0.8, 'surprised', { mark: 'wow' }]],
  say: [['nod', (m) => 0.6 + m.cheer], ['refuse', (m) => 1.3 - m.cheer], ['give', (m) => 1.6 * m.cheer, 'happy'], ['laugh', (m) => 0.6 * m.cheer, 'happy']],
  wave: [['wave', () => 2, 'happy'], ['go', (m) => m.cheer, 'happy']],
  hug: [['hug', (m) => m.cheer, 'love'], ['laugh', (m) => m.cheer, 'happy'], ['sit', () => 0.4, 'shy']],
  comfort: [['hug', (m) => 1 + m.cheer, 'love'], ['nod', () => 1, 'happy']],
  bow: [['nod', () => 1.2, 'happy'], ['hug', (m) => 1 + m.cheer, 'happy'], ['refuse', (m) => m.bold, 'cross']],
  bump: [['bump', (m) => 2 * m.bold, 'cross', { how: 'rough' }], ['stomp', (m) => m.bold, 'cross'], ['flee', (m) => 1.6 * (1 - m.bold), 'scared'], ['laugh', (m) => 1.2 * m.cheer, 'happy']],
  scare: [['flee', (m) => 1.6 * (1 - m.bold), 'scared'], ['hide', (m) => 1.8 * (1 - m.bold), 'scared'], ['laugh', (m) => 1.5 * m.cheer * m.bold, 'happy'], ['chase', (m) => 1.5 * m.bold, 'cross']],
  chase: [['laugh', (m) => 1.5 * m.cheer, 'happy'], ['chase', (m) => 1.2 * m.bold, 'happy'], ['hide', (m) => 1.2 - m.bold, 'scared']],
  flee: [['chase', (m) => 1.2 * m.bold], ['wave', () => 0.5], ['laugh', (m) => m.cheer, 'happy']],
  inspect: [['look', () => 1, 'curious'], ['wave', (m) => m.cheer, 'happy'], ['flee', (m) => 1 - m.bold, 'shy']],
  go: [['wave', (m) => 1.2 * m.cheer, 'happy'], ['look', () => 1], ['hug', (m) => 0.6 * m.cheer, 'happy']],
  dance: [['laugh', (m) => m.cheer, 'joy']],
};

export function rollScene(situation: Situation, seed: number, seconds = 45): Scene {
  if (situation.said && situation.cast.some((c) => !c.asleep)) return saidScene(situation, seed);
  const luck: Luck = { at: seed >>> 0 }, moment = new Moment(situation), beats: Beat[] = [];
  let long = 0;
  for (let i = 0; i < 40 && long < seconds && beats.length < 20; i++) {
    const last = beats.at(-1), closing = long > seconds - 9;
    const beat = (last && !closing && chance(luck, 0.7) && answer(situation, moment, luck, last, beats)) || start(situation, moment, luck, beats, closing);
    if (!beat || moment.problem(beat)) continue;
    moment.apply(beat);
    beats.push(beat);
    long += rulesOf(beat.do).seconds;
  }
  if (!beats.length) beats.push({ who: situation.cast[0].who, do: 'wait', with: false });
  // The line of what is going on: dice have no idea, so only what somebody is after, or that something is up.
  const first = situation.cast.find((c) => c.who === beats[0].who)!, after = situation.things.find((t) => t.id === first.wants);
  const upto = after ? `${first.name} has an eye on the ${after.name.replace(/^./, (x) => x.toLowerCase())}.` : `${first.name} has something in mind.`;
  return { upto, why: 'Rolled with dice.', beats, leaves: [] };
}

/** Doing the same again soon is unlikely, and twice in a row does not happen. */
function fresh(beats: Beat[], who: string, verb: Verb): number {
  const mine = beats.filter((b) => b.who === who);
  if (mine.at(-1)?.do === verb) return 0;
  const often = mine.filter((b) => b.do === verb).length;
  return ['go', 'look', 'say', 'take', 'think'].includes(verb) ? 1 / (1 + 0.7 * often) : often ? 0.15 / often : 1;
}
function answer(s: Situation, moment: Moment, luck: Luck, last: Beat, beats: Beat[]): Beat | undefined {
  const me = s.cast.find((c) => c.who === (moment.kind(last.to) === 'creature' ? last.to : undefined));
  if (!me || me.who === last.who || moment.asleep.has(me.who)) return undefined;
  return weighted(luck, (ANSWER[last.do] ?? []).map(([verb, weight, feel, extra]) => {
    const beat: Beat = { who: me.who, do: verb, with: false, ...extra, ...(feel && { feel }) };
    if (rulesOf(verb).to?.kinds.includes('creature')) beat.to = last.who;
    if (rulesOf(verb).about) beat.about = last.about ?? last.who;
    return [beat, moment.problem(beat) ? 0 : weight(me.mind) * fresh(beats, me.who, verb)] as const;
  }));
}
function start(s: Situation, moment: Moment, luck: Luck, beats: Beat[], closing: boolean): Beat | undefined {
  const awake = s.cast.filter((c) => !moment.asleep.has(c.who));
  const me = weighted(luck, awake.map((c) => [c, (c.who === beats.at(-1)?.who ? 0.5 : 1) * (c.wants || c.likes ? 1 : 0.6)] as const));
  if (!me) return undefined;
  const { bold, cheer, curious } = me.mind, holds = moment.holds.get(me.who);
  const o = weighted(luck, awake.filter((c) => c !== me).map((c) => [c.who, c.who === me.likes || c.who === me.sore ? 3 : 1] as const));
  const wants = me.wants && me.wants !== holds && moment.kind(me.wants) === 'thing' ? me.wants : undefined;
  const holder = moment.holder(wants), sore = !!me.sore && me.sore === o;
  const point = s.points[Math.floor(roll(luck) * s.points.length)].id;
  const options: [Beat, number][] = [];
  const add = (weight: number, verb: Verb, more: Partial<Beat> = {}) => {
    const beat: Beat = { who: me.who, do: verb, with: false, ...more };
    if (!moment.problem(beat)) options.push([beat, weight * fresh(beats, me.who, verb)]);
  };
  if (closing) {
    add(1.2, 'sit');
    add(0.6, 'nap', { feel: 'sleepy' });
    if (o) add(cheer, 'dance', { to: o }), add(0.8 * cheer, 'hug', { to: o, feel: 'happy' }), add(0.8, 'wave', { to: o }), add(1 + cheer, 'give', { to: o });
    return weighted(luck, options);
  }
  if (wants) {
    add(beats.some((b) => b.who === me.who) ? 0.5 : 3, 'think', { about: wants });
    add(1, 'look', { to: wants, how: bold < 0.5 ? 'secretly' : 'hard' });
    if (holder) add(1.6, 'say', { to: holder, about: wants, mark: 'ask' }), add(2 * bold, 'take', { to: wants, how: 'sneaky' });
    else add(1.6, 'inspect', { to: wants, feel: 'curious' }), add(3, 'take', { to: wants, feel: 'happy' }), add(bold, 'guard', { to: wants });
  }
  if (holds) add(1 + cheer, 'toss', { feel: 'happy' }), add(0.6 + bold, 'kick'), add(0.4, 'put', { to: point });
  if (o) {
    if (holds) add(0.8 + cheer, 'show', { to: o, feel: 'proud' }), add(sore ? 0 : 0.6 + cheer, 'give', { to: o, feel: 'happy' });
    add((sore ? 1.5 : 0.5) * bold, 'bump', { to: o, how: sore ? 'rough' : 'playful' });
    add(sore ? 1.2 : 0, 'sulk', { to: o });
    add(0.7 * bold * cheer + 0.2, 'scare', { to: o });
    add(sore ? 0 : 0.8 * cheer, 'dance', { to: o, feel: 'happy' });
    add(sore ? 0 : 0.8 * bold, 'chase', { to: o, feel: 'happy' });
    add(0.5 * cheer, 'wave', { to: o });
    add(0.8 + 0.5 * curious, 'go', { to: o });
    add(0.3, 'think', { about: o, mark: sore ? 'no' : 'love' });
  }
  const thing = s.things[Math.floor(roll(luck) * s.things.length)]?.id;
  if (thing) add(0.5 * curious, 'inspect', { to: thing, feel: 'curious' });
  add(0.35, 'go', { to: point });
  add(0.4 * (1 - bold), 'hide');
  return weighted(luck, options);
}
