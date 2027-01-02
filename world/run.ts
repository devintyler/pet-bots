// Lets time pass. Whoever runs the world says until when; everything that is due before that happens in its order. So it
// makes no difference whether a week goes by in one go or in a million small steps.
import { dreamNext } from './dreams.ts';
import { consoled, fellOut, overIt, sees } from './upset.ts';
import { feelsLow } from './console.ts';
import { nameItself } from './names.ts';
import { hearSaid } from './saying.ts';
import { relight } from './touched.ts';
import { isBlown } from './wind.ts';
import { built, gust } from './sky.ts';
import { isWater } from '../shared/place.ts';
import { visitorKind } from '../shared/visitor.ts';
import { SHELF } from '../shared/furniture.ts';
import { giveAnswer } from './acts.ts';
import { tendKept } from './answers.ts';
import { freeOnShelf, hasMade, keep, throwAway, toShelf, unwrap, wrap } from './baskets.ts';
import { FROM, bathes, hasEaten, soil } from './care.ts';
import { eggGoesOn } from './eggs.ts';
import { deliver, hasShop } from './shop.ts';
import { formsGoOn, formsGoOnBy } from './forms.ts';
import { takeTurn } from './habits.ts';
import { answering } from './talk.ts';
import { ceremonyOn } from './ceremony.ts';
import { endOf } from '../shared/ceremony.ts';
import { SECOND } from './state.ts';
import { tendTree } from './tree.ts';
import { tendToasts } from './toasting.ts';
import { growAtNight, nextGrowing } from './growth.ts';
import type { Life } from './life.ts';
import { staging } from './life.ts';
import { farewellGoesOn } from './farewell.ts';
import { makeRoom } from './room.ts';
import { drop, letGoOf } from './owner.ts';
import { heartFilled } from './moment.ts';
import { arrived, askForScene, playBeat } from './scenes.ts';
import type { Creature, Later } from './state.ts';
import { maybeSomebodyComes, startle, visitorThinks } from './visitors.ts';

export function advance(life: Life, until: number): void {
  const w = life.world;
  tendTree(life);
  tendToasts(life);
  if (!w.later.some((l) => l.kind === 'ask-scene')) life.later({ when: w.now + w.settings.pace.sceneMinutes * 30_000, kind: 'ask-scene' });
  if (!w.later.some((l) => l.kind === 'visitors')) life.later({ when: w.now + 10_000, kind: 'visitors' });
  if (w.settings.world.growing && !w.later.some((l) => l.kind === 'grow')) life.later({ when: nextGrowing(life), kind: 'grow' });
  if (hasShop(w) && !w.later.some((l) => l.kind === 'shop')) life.later({ when: Math.max(w.now, w.shop.next), kind: 'shop' });
  if (w.farewell && !w.later.some((l) => l.kind === 'farewell')) life.later({ when: w.now, kind: 'farewell' });
  if (w.opening && !w.later.some((l) => l.kind === 'egg')) life.later({ when: w.now, kind: 'egg' });
  if (formsGoOnBy(w) && !w.later.some((l) => l.kind === 'forms')) life.later({ when: w.now, kind: 'forms' });
  for (const [point, until] of Object.entries(w.dark ?? {})) if (!w.later.some((l) => l.kind === 'relight' && l.point === point)) life.later({ when: Math.max(w.now, until), kind: 'relight', point });
  if (w.wanted && !w.later.some((l) => l.kind === 'name-itself')) life.later({ when: life.nextTime(w.settings.world.nightFrom), kind: 'name-itself' });
  if (!w.later.some((l) => l.kind === 'dream')) life.later({ when: w.now + 15_000, kind: 'dream' });
  for (;;) {
    let next: Later | Creature | null = null, when = Infinity;
    for (const l of w.later) if (l.when < when) [next, when] = [l, l.when];
    // In your hand or in a scene one does nothing of its own, but for saying its answer to what you typed (talk.ts).
    for (const c of w.creatures) if ((!c.carried || answering(c)) && c.id !== w.farewell?.who && (!(!w.playing?.begins && w.playing?.cast.includes(c.id)) || answering(c)) && c.freeAt < when) [next, when] = [c, c.freeAt];
    if (!next || when > until) break;
    w.now = Math.max(w.now, when);
    if ('kind' in next) {
      w.later.splice(w.later.indexOf(next), 1);
      happen(life, next);
    } else {
      const before = next.freeAt;
      takeTurn(life, next);
      if (next.freeAt <= before) next.freeAt = w.now + 1000; // a safety net: nobody may stop time
    }
  }
  w.now = Math.max(w.now, until);
  tendToasts(life); // what came to its end meanwhile
}

function happen(life: Life, l: Later): void {
  const w = life.world;
  // The act that planned this was broken off, for instance because you picked the creature up.
  if (l.by && life.creature(l.by.who)?.act?.act !== l.by.act) return;
  switch (l.kind) {
    case 'hold': {
      const t = life.thing(l.thing), c = life.creature(l.who);
      if (!t || !c || c.carried || t.heldBy !== l.from || (t.in && t.in !== c.id && t.in !== SHELF) || t.wrapped || life.held(c)) return;
      const at = t.at;
      if (t.in === SHELF) t.theirs = true; // also what stood there before this was noted
      delete t.at;
      delete t.in;
      delete t.slot;
      t.heldBy = c.id;
      if (l.gift) Object.assign(t, { from: l.from, for: c.id });
      const from = w.playing ? 'scene' : 'habit';
      if (l.gift) life.note({ kind: 'thing-given', from, who: l.from!, whom: c.id, thing: t.id });
      else life.note({ kind: 'thing-taken', from, who: c.id, whom: l.from, thing: t.id, at });
      consoled(life, c);
      return life.tellThing(t);
    }
    case 'put': {
      const t = life.thing(l.thing);
      if (!t || t.heldBy !== l.who) return;
      const hand = !l.fumble && t.hand?.who === l.who ? t.hand : undefined;
      if (hand) delete t.hand;
      // A present goes into its basket wherever it would set it down; what it has only borrowed never does.
      if (hand ? !hand.lent : l.keep) return keep(life, life.creature(l.who)!, t);
      // A swap: it takes the other's place, and that one comes into its hands.
      const old = l.swap && !hand ? life.thing(l.swap) : undefined, swaps = old?.in === SHELF;
      const slot = swaps ? old.slot! : l.shelve && !hand ? freeOnShelf(w) : null; // a full shelf: it lies in front of it
      if (slot !== null) {
        if (swaps) {
          delete old.in;
          delete old.slot;
          old.theirs = true;
          old.heldBy = l.who;
          life.tellThing(old);
        }
        life.note({ kind: 'thing-put', from: w.playing ? 'scene' : 'habit', who: l.who, thing: t.id, at: l.at });
        return toShelf(life, t, slot);
      }
      delete t.heldBy;
      t.at = l.at;
      if (w.playing?.cast.includes(l.who)) w.playing.away?.moved.push(t.id);
      life.note({ kind: 'thing-put', from: w.playing ? 'scene' : 'habit', who: l.who, thing: t.id, at: l.at });
      if (l.present && !hand) wrap(life, life.creature(l.who)!, t);
      return life.tellThing(t);
    }
    case 'made': return hasMade(life, life.creature(l.who)!, l.about, l.meant, l.words);
    case 'unwrapped': {
      const t = life.thing(l.thing);
      return t && unwrap(life, life.creature(l.who)!, t);
    }
    case 'eaten': {
      const t = life.thing(l.thing);
      return t && hasEaten(life, life.creature(l.who)!, t);
    }
    case 'thrown-away': {
      const t = life.thing(l.thing);
      return t && throwAway(life, life.creature(l.who)!, t);
    }
    case 'did': {
      const { to, do: verb, how } = l.step, c = life.creature(l.who)!;
      const target = life.creature(to) ? { whom: to } : life.thing(to) || w.eggs.some((e) => e.id === to) || visitorKind(to) ? { thing: to } : { point: to ?? (l.step.at && isWater(w.place, l.step.at.patch) ? l.step.at.patch : undefined) };
      life.note({ kind: 'did', from: l.from, who: l.who, ...target, verb, how, works: l.works, scene: l.from === 'scene' ? w.playing?.number : undefined, because: l.because });
      if (verb === 'toss') c.skill = Math.min(0.95, c.skill + (l.works ? 0.005 : 0.01)); // practice helps, failing most of all
      const joy = { toss: l.works ? 0.03 : -0.02, dance: 0.05, make: 0.08, hop: 0.05, laugh: 0.04, kick: 0.04, hug: 0.06, stomp: -0.01 }[verb as string] ?? 0.01;
      c.mood.joy = Math.min(1, Math.max(0, c.mood.joy + joy));
      // What it does with water, foam, leaves and glue is to be seen on it afterwards.
      const gives = verb === 'hop' ? w.place.points.find((p) => p.id === to)?.gives : undefined;
      if (gives === 'foam') bathes(life, c, 'tub', !l.step.own);
      if (gives === 'splash' || gives === 'leaves') soil(life, c, FROM[gives]);
      if (verb === 'make') soil(life, c, FROM.make);
      if (verb === 'go' && l.step.at && isWater(w.place, l.step.at.patch)) bathes(life, c, 'pond', false);
      if (verb === 'inspect') c.mood.curiosity = Math.max(0, c.mood.curiosity - 0.08);
      return;
    }
    case 'answer': return giveAnswer(life, l);
    case 'let-be': return void letGoOf(life, l.who); // as if your hand were gone: a shy one runs off (owner.ts)
    case 'let-down': {
      const c = life.creature(l.who);
      if (c?.carried) drop(life, c.id, c.at);
      return;
    }
    case 'beat': return playBeat(life);
    case 'ask-scene': return askForScene(life);
    case 'arrived':
      tendKept(life); // what was kept comes first; if it does not fit any more, a new one is asked for
      return arrived(life, l.came);
    case 'farewell': return farewellGoesOn(life);
    case 'grow': return growAtNight(life);
    case 'shop': return deliver(life);
    case 'gust': return gust(life);
    case 'built': return built(life, life.creature(l.who)!);
    case 'forms': return formsGoOnBy(w) ? formsGoOn(life) : undefined;
    case 'visitors': return maybeSomebodyComes(life);
    case 'visitor': return visitorThinks(life, l.who);
    case 'egg': return eggGoesOn(life);
    case 'dream': return dreamNext(life);
    case 'relight': return relight(life, l.point);
    case 'blown': return isBlown(life, l.who, l.how, l.from, l.to, l.then);
    case 'over-it': return overIt(life, l.who);
    case 'low': return feelsLow(life, l.who);
    case 'envy': {
      const c = life.creature(l.who);
      return c?.enjoys ? sees(life, c) : undefined;
    }
    case 'room': return makeRoom(life);
    case 'heart': return staging(life) ? life.later({ ...l, when: life.staged!.until }) : ceremonyOn(w) ? life.later({ ...l, when: endOf(w.tree!.opening!.now) + SECOND }) : heartFilled(life, l.who, l.hearts); // after the scene (I45)
    case 'hurt': return fellOut(life, l.who, l.until);
    case 'hear-said': return hearSaid(life);
    case 'name-itself': return nameItself(life);
    case 'startle': return startle(life, l.who);
  }
}
