// The world's half of the scenes to watch in a test home (shared/staged.ts says what they are for). Each part puts the cast
// where the scene needs them, with the hearts it is about, and gives them what to do; the page shows it, and plays your hand
// where it needs one. ONLY for a test home: the server refuses it unless started with `--test-hearts` (main.ts).
// Nothing here makes anything happen that could not happen by itself: it only sets the stage, through the world's own ways
// (setting hearts, picking up and putting down, the tree's own plans).
import type { StageAnswer, StageAsk } from '../shared/staged.ts';
import { OWNER } from '../shared/together.ts';
import { TREE, cushionAt, doorInside, fireAt, roomAt } from '../shared/tree.ts';
import { setHearts, yourHearts } from './bonds.ts';
import { IDEAS, View } from './ideas.ts';
import { front, juggle } from './ideas/steps.ts';
import { asleep, whereNow } from './life.ts';
import { startWish } from './baskets.ts';
import { THOUGHTS_FROM } from '../shared/mind.ts';
import { TALK_FROM } from '../shared/talk.ts';
import { TALK_PER_DAY, rememberTalk, tireOut } from './talk.ts';
import type { Life } from './life.ts';
import { tryHeart } from './moment.ts';
import { orderSixth, sixthIsDrawn, sixthIsReady } from './forms.ts';
import { deliver, shopNow } from './shop.ts';
import { beginWant } from './wants.ts';
import { drop, giveThing, moveThing, ownerWatches, pickUp } from './owner.ts';
import { roomThings } from './baskets.ts';
import { makeSmall, modelOf } from './making.ts';
import { seasonNow } from '../shared/season.ts';
import { firstQuestion, tryingSteps, usesSteps } from './questions.ts';
import type { Kept } from './questions.ts';
import { firstGame, toThrow } from './you.ts';
import { RHYTHM, teaches } from './rhythm.ts';
import { HOUR, SECOND, behindCover, nearThings } from './state.ts';
import { canStand } from '../shared/place.ts';
import { sitsWithIt } from './console.ts';
import { endScene } from './scenes.ts';
import type { Creature, Step, Thing } from './state.ts';
import { apart, dry, freeSpot, together } from './walk.ts';
import { SETTLES, callOff, openRoom } from './ceremony.ts';
import { stageToast } from './toasting.ts';
import { BUILT_AT, HOME, bedAtHome, byTheFire, carriesHome, openAtOnce, roomOf, tendTree, unbuild, visiting } from './tree.ts';

const no = (why: string): StageAnswer => ({ ok: false, why });
/** How long after a scene is set the world's own big moments wait: the longest scenes are over by then. */
export const STAGE_HOLDS = 3 * 60 * 1000;

/** `draws`: this home has a tailor (in a test home only the pretend one, `--practice-forms`). */
export function stage(life: Life, ask: StageAsk, draws = false): StageAnswer {
  const w = life.world, c = ask.who ? life.creature(ask.who) : w.creatures[0];
  if (!c) return no('nobody here is called that');
  const other = w.creatures.find((o) => o !== c);
  // The world's own big moments wait while it plays (I45); the scene of the sixth heart is about one of them, so it lets go.
  life.staged = ask.name === 'sixth' ? null : { until: w.now + STAGE_HOLDS };
  if (ask.name !== 'throw' && !ask.name.startsWith('ceremony')) free(life, c); // your throw is for one that is waiting for it; sleepers wake by themselves when a room opens
  switch (ask.name) {
    // Hearts 0: it hides behind something and watches you, and the others, from there.
    case 'shy-0':
      setHearts(life, c, 0);
      inFront(life, c);
      return plays(life, c, 'watches from behind', IDEAS['watches from behind'].steps(new View(life, c)) ?? []);
    // Hearts 1: it comes part of the way when you look, keeps a few steps back, and peeks.
    case 'shy-1':
      setHearts(life, c, 1);
      inFront(life, c, 1.6);
      return plays(life, c, 'look at you', IDEAS['look at you'].steps(new View(life, c)) ?? []);
    // Hearts 2 (stroked by the page's hand), 1 (picked up by it) and 0 (stroked a long while): it stands at the front and waits.
    case 'shy-2':
    case 'grab':
    case 'pet-run':
      setHearts(life, c, ask.name === 'shy-2' ? 2 : ask.name === 'grab' ? 1 : 0);
      inFront(life, c);
      return plays(life, c, 'waits for your hand', [{ do: 'look', stay: 8, feel: 'curious' }]);
    // The moment at three, first half: two hearts, so its room in the tree goes back to being built.
    case 'room-before':
      setHearts(life, c, 2);
      tendTree(life);
      inFront(life, c);
      return plays(life, c, 'waits for its heart', [{ do: 'look', stay: 3 }]);
    // Second half: the third heart and its moment; a while after it, its room is ready and the notice waits for your tap (ceremony.ts).
    case 'room-3':
      setHearts(life, c, 3);
      if (waits(life, c)) {
        delete w.tree!.next; // not before the moment has passed, and then before any other that waits
        w.tree!.rests = w.now + SETTLES;
        roomOf(w, c.id)!.earned = 0;
      }
      life.staged = null; // the notice may come
      return moment(life, c, 3);
    // Any other heart's moment: it has that many hearts now, and the moment plays.
    case 'heart': {
      const n = Math.max(1, Math.min(10, Math.round(ask.hearts ?? 1)));
      setHearts(life, c, n);
      if (n === BUILT_AT) tendTree(life);
      else openAtOnce(life, c.id);
      inFront(life, c);
      return moment(life, c, n);
    }
    // Put down in the fire by your hand: scorched, out it jumps, and on it goes.
    case 'scorch': {
      inTree(life, c);
      const f = fireAt(w.tree!.rooms.length);
      putDown(life, c, f.x, f.z);
      return { ok: true, who: c.id };
    }
    // One sits on its cushion at home; the other comes to visit it.
    case 'visit': {
      if (!other) return no('a visit needs two');
      free(life, other);
      inTree(life, c);
      inTree(life, other);
      const n = w.tree!.rooms.length, at = cushionAt(w.tree!.rooms.indexOf(roomOf(w, c.id)!), n);
      putDown(life, c, at.x, at.z); // on its own cushion it stays and sits (tree.ts, landsInTree)
      putDown(life, other, (doorInside.x + at.x) / 2 + 0.3, (doorInside.z + at.z) / 2); // half way, so that the walk is short
      other.lastTime[HOME] = w.now;
      const plan = visiting(w, other, c.id);
      if (!plan) return no('the one to visit is not in');
      Object.assign(other, { plan, owed: null, freeAt: w.now + 300 });
      return { ok: true, who: c.id, other: other.id };
    }
    // It comes in and sits by the fire, at a comfortable distance.
    case 'fire': {
      inTree(life, c);
      putDown(life, c, doorInside.x - 0.5, doorInside.z - 0.2);
      c.lastTime[HOME] = w.now;
      Object.assign(c, { plan: byTheFire(w, c), owed: null, freeAt: w.now + 300 });
      return { ok: true, who: c.id };
    }
    // A marshmallow by the fire, with a friend beside it or alone, ending as asked (golden if not said).
    case 'toast':
    case 'toast-alone': {
      inTree(life, c);
      putDown(life, c, doorInside.x - 0.6, doorInside.z - 0.3);
      c.lastTime[HOME] = w.now;
      const friend = ask.name === 'toast' ? other : undefined;
      if (ask.name === 'toast' && !friend) return no('a friend is needed: this home has only one creature');
      if (friend) {
        free(life, friend);
        inTree(life, friend);
        putDown(life, friend, doorInside.x + 0.6, doorInside.z - 0.3);
        friend.lastTime[HOME] = w.now;
      }
      stageToast(life, c, friend, ask.ending ?? 'golden');
      return { ok: true, who: c.id, ...(friend && { other: friend.id }) };
    }
    // It has a room, and waits by the door in the glade for your hand to carry it in (the page plays the hand).
    case 'carry-in': {
      inTree(life, c);
      const door = w.place.points.find((p) => p.id === 'hollow')?.at;
      if (!door) return no('this place has no door into the tree');
      c.at = { ...door, x: door.x + 1.3, z: door.z + 0.6 };
      life.tellCreature(c);
      return plays(life, c, 'waits for your hand', [{ do: 'look', stay: 25, feel: 'curious' }]);
    }
    // Heart 4: it brings a thing to the front, drops it and asks you to throw it.
    case 'throw-ask': {
      setHearts(life, c, 4);
      inFront(life, c, 1);
      // Nothing lies about here to play with (all in your basket, or in the other part of the place): the stage sets one down beside it.
      const fit = (t: Thing) => !t.record.food && !t.wrapped && t.record.size < 0.3;
      const yours = w.things.find((t) => t.in === OWNER && fit(t)) ?? w.things.find((t) => t.at && fit(t));
      if (!toThrow(new View(life, c)) && yours) moveThing(life, yours.id, { ...whereNow(c, w.now).at, x: whereNow(c, w.now).at.x + 1.2 });
      const steps = firstGame(life, c);
      return steps.length ? plays(life, c, 'throw it for me', steps) : no('there is nothing to throw in this home');
    }
    // Is it asking you to throw it now (not fetching or bringing it)? The page's fingertip then throws it, as your hand would.
    case 'throw': {
      const t = life.thing(c.invites?.thing);
      if (!t) return no('it has not asked you to throw anything');
      if (!t.at || !c.invites?.asking) return no('not yet: it has not asked yet');
      return { ok: true, who: c.id, thing: t.id };
    }
    // Heart 5: a question, now (not counted in its week).
    case 'ask': {
      setHearts(life, c, 5);
      inFront(life, c, 1);
      const steps = firstQuestion(life, c);
      return steps.length ? plays(life, c, 'asks you', steps) : no('nothing in this home to ask about');
    }
    // Heart 5: you told it an hour ago which thing you like; it tries to remember, and gets it wrong with confidence.
    case 'forgets': {
      setHearts(life, c, 5);
      inFront(life, c, 1);
      clearAround(life, [c]);
      const kept = toldAnHourAgo(life, c);
      let steps = tryingSteps(new View(life, c), kept);
      for (let i = 0; i < 40 && steps.find((s) => s.asks)?.asks?.guess === 0; i++) steps = tryingSteps(new View(life, c), kept);
      return plays(life, c, 'tries to remember', steps);
    }
    // Heart 7: it got an answer wrong twice; at its seventh heart it gets it right, by itself.
    case 'right-at-last': {
      setHearts(life, c, 6);
      inFront(life, c);
      clearAround(life, [c]); // nobody in front of it, or running into it while it remembers
      const kept = toldAnHourAgo(life, c);
      kept.wrong = 2;
      setHearts(life, c, 7);
      return moment(life, c, 7);
    }
    // Heart 7: it knows which thing you like, fetches it and shows you; or tells a friend about you.
    case 'remembers':
    case 'tells': {
      setHearts(life, c, 7);
      inFront(life, c, 1.2);
      if (ask.name === 'remembers') clearAround(life, [c]);
      const kept = toldAnHourAgo(life, c);
      if (ask.name === 'remembers') return plays(life, c, 'remembers you', usesSteps(new View(life, c), kept));
      if (!other) return no('telling needs two');
      free(life, other);
      inFront(life, other, 0.4);
      other.at = { ...other.at, x: c.at.x + 1.4 };
      life.tellCreature(other);
      clearAround(life, [c, other]);
      const steps = IDEAS['tells about you'].steps(new View(life, c));
      if (!steps) return no('it has nobody to tell');
      plays(life, c, 'tells about you', steps);
      return { ok: true, who: c.id, other: other.id };
    }
    // Heart 8: the rhythm game, started by itself: it comes to the front, hops a rhythm and waits for your taps on the drum.
    case 'rhythm': {
      setHearts(life, c, 8);
      inFront(life, c, 1.2);
      return plays(life, c, RHYTHM, teaches(new View(life, c)));
    }
    // Heart 8: you were away for hours and come back; it runs to you first with something it brought, the others a moment later.
    // `first-before` sets the stage, so that the view can be there before you come back with `first`.
    case 'first-before':
    case 'first': {
      if (ask.name === 'first-before' || Math.floor(yourHearts(c)) !== 8) {
        setHearts(life, c, 8);
        for (const o of w.creatures) if (o !== c) (free(life, o), setHearts(life, o, Math.min(5, Math.floor(yourHearts(o)) || 3)));
        inFront(life, c, 2.5);
        const back = whereNow(c, w.now).at;
        c.at = { ...back, x: back.x + 2.2 }; // a little off to the side: it has a way to run to you
        life.tellCreature(c);
      }
      if (ask.name === 'first-before') return plays(life, c, 'waits for you', [{ do: 'busy', how: 'build', takes: 30 }]);
      ownerWatches(life, false);
      w.owner.since = w.now - 5 * HOUR;
      ownerWatches(life, true);
      return { ok: true, who: c.id };
    }
    // Heart 6: its first transformation. Its look has to be drawn first (by the pretend model, some minutes); then the sixth heart
    // fills while you look, it dances, goes to the nest and wraps itself up while the others gather; tap the egg when it glows.
    case 'sixth': {
      if (w.forms?.turning || w.forms?.wrapped || w.opening) return no('another transformation is under way: let it finish first');
      if (sixthIsReady(w, c.id)) {
        setHearts(life, c, 5.9);
        inFront(life, c);
        setHearts(life, c, 6);
        return moment(life, c, 6);
      }
      if (!draws) return no('this test home draws no looks: start it with --practice-forms as well (the pretend model, free)');
      if (sixthIsDrawn(w, c.id)) return no(`its new look is being drawn by the pretend model: play this again in a few minutes`);
      setHearts(life, c, 5.6);
      return orderSixth(life) ? no('its new look is now being drawn by the pretend model (free): play this again in a few minutes') : no('it cannot be drawn just now');
    }
    // Two hearts: your hand (the page's fingertip) strokes the other one, which has three; this one is jealous, shyly: it stays
    // where it is, sulks and peeks. The others have just been jealous, so that only this one is.
    case 'jealous-shy': {
      if (!other) return no('jealousy needs two');
      free(life, other);
      setHearts(life, c, 2);
      setHearts(life, other, 3);
      inFront(life, other, 0.3);
      // Beside it, near enough that both are seen on a phone, on open ground (not behind a bush).
      const beside = [1.15, -1.15, 1.6, -1.6].map((dx) => ({ ...other.at, x: other.at.x + dx })).find((at) => canStand(w.place, at) && !behindCover(w.place, at));
      c.at = beside ?? { ...other.at, x: other.at.x + 1.15 };
      life.tellCreature(c);
      for (const o of w.creatures) o.lastJealous = o === c ? undefined : w.now;
      clearAround(life, [c, other]);
      // Nothing in particular on their minds for a while, so that it notices soon (upset.ts, NOTICES).
      for (const x of [c, other]) Object.assign(x, { plan: null, owed: null, freeAt: w.now + 40_000 });
      return { ok: true, who: other.id, other: c.id };
    }
    // It turns sad at the front (a thing of its own blew away, say), and the other, a few steps off, comes over to console it.
    case 'console': {
      if (!other) return no('consoling needs two');
      free(life, other);
      for (const x of [c, other]) if (yourHearts(x) < 1) setHearts(life, x, 2); // at no hearts it would only watch
      inFront(life, c, 0.4);
      other.at = { ...c.at, x: c.at.x - 2.4 };
      if (!canStand(w.place, other.at) || behindCover(w.place, other.at)) other.at = { ...c.at, x: c.at.x + 2.4 };
      life.tellCreature(other);
      clearAround(life, [c, other]);
      Object.assign(other, { plan: null, owed: null, freeAt: w.now + 20_000 });
      life.feels(c, 'sad', 'world');
      w.later = w.later.filter((l) => !(l.kind === 'low' && l.who === c.id)); // the stage says who comes, not the dice
      delete c.low;
      plays(life, c, 'feels low', [{ do: 'look', stay: 1.5, feel: 'sad' }, { do: 'say', words: 'oh no', feel: 'sad' }]);
      sitsWithIt(life, c, other);
      return { ok: true, who: c.id, other: other.id };
    }
    // It waits at the front (a room of its own, and a little thing in your basket) ...
    case 'gift-home':
      inTree(life, c);
      inFront(life, c, 1);
      return plays(life, c, 'waits for a present', [{ do: 'look', stay: 20, feel: 'curious' }]);
    // ... you hand it the thing; it carries it home through the door and puts it on its shelf.
    case 'gift-give': {
      const t = aLittleThing(life, c, OWNER);
      const given = giveThing(life, t.id, c.id);
      if (!given.ok) return no(given.why ?? 'it would not take it');
      const home = carriesHome(life, c, t, true);
      if (!home) return no('it cannot carry it home now');
      Object.assign(c, { plan: { idea: 'carries it home', steps: [{ do: 'look', to: t.id, stay: 1, feel: 'love' }, { do: 'hop', feel: 'joy' }, ...home] }, owed: null });
      return { ok: true, who: c.id, thing: t.id };
    }
    // It wants something from the shop, which you can afford, and waits: across the glade, by the fire in the tree, or in the cave.
    case 'wants':
    case 'wants-tree':
    case 'wants-cave': {
      if (!w.shop.goods.some((g) => g.kind !== 'egg')) deliver(life); // played so often that all is sold
      const good = w.shop.goods.find((g) => g.kind === 'odd') ?? w.shop.goods.find((g) => g.kind === 'food');
      if (!good) return no('there is nothing in the shop it could want');
      for (const o of w.creatures) delete o.want;
      if (ask.name === 'wants-tree') {
        inTree(life, c);
        const fire = fireAt(w.tree!.rooms.length);
        putDown(life, c, fire.x + 2, fire.z + 0.6);
      } else {
        inFront(life, c);
        const cave = w.place.patches.find((p) => p.id === 'cave');
        if (ask.name === 'wants-cave' && !cave) return no('there is no cave here');
        c.at = freeSpot(w.place, dry(w.place, ask.name === 'wants' ? { ...c.at, x: c.at.x - 8 } : { patch: cave!.id, x: 104, z: 0.2 }), []);
        life.tellCreature(c);
      }
      delete c.got;
      beginWant(life, c, good.thing);
      w.shop.has = Math.max(w.shop.has, good.price);
      const shop = shopNow(w);
      if (shop) life.tell({ kind: 'shop', shop });
      return { ...plays(life, c, 'waits for what it wants', [{ do: 'look', stay: 60, feel: 'curious' }]), ok: true, who: c.id, thing: good.thing };
    }
    // Ten things you gave it (two more than its shelf holds: the chest says +2), and it sits at home on its cushion.
    case 'gifts-shelf': {
      inTree(life, c);
      giftsInRoom(life, c, 10);
      const n = w.tree!.rooms.length, at = cushionAt(w.tree!.rooms.indexOf(roomOf(w, c.id)!), n);
      putDown(life, c, at.x, at.z);
      // It stays on its cushion while you look (B28: it had walked out before the room was open).
      return plays(life, c, 'at home with its things', [{ do: 'look', stay: 1.5, feel: 'happy' }, { do: 'sit', stay: 90, feel: 'calm' }, { do: 'look', stay: 3, feel: 'happy' }]);
    }
    // Out at the front it takes one of your presents out of its room (from wherever it is) and plays with it, and puts it back.
    case 'gift-out': {
      inTree(life, c);
      giftsInRoom(life, c, 3);
      inFront(life, c, 1);
      const t = roomThings(w, c.id)[0], v = new View(life, c);
      plays(life, c, 'plays with a present', [{ do: 'take', to: t.id }, { do: 'look', to: t.id, stay: 1.5, feel: 'love' }, ...juggle(v, t, 2), { do: 'dance', feel: 'happy' }, { do: 'look', to: t.id, stay: 2, feel: 'love' }, { do: 'put', keep: true }]);
      return { ok: true, who: c.id, thing: t.id };
    }
    // Bedtime (whatever the hour): from the front of the glade it walks home, sleepy, and lies down on its cushion. By day it
    // naps there a few minutes; at night it sleeps till morning, as on any night it chose to sleep at home.
    case 'bed-home': {
      inTree(life, c);
      inFront(life, c, 1);
      const steps = bedAtHome(life, c, true);
      if (!steps) return no('it has no room to sleep in');
      return plays(life, c, life.night ? 'bed' : 'bedtime, by day', [{ do: 'look', stay: 1.2, feel: 'sleepy' }, ...steps, ...(life.night ? [] : [{ do: 'nap', stay: 240 } as Step])]);
    }
    // Everybody asleep on its cushion (each given a room, four hearts, if it had none): a few minutes by day, then it is morning for them; at night
    // till they stir.
    case 'asleep-home': {
      for (const o of w.creatures) {
        free(life, o);
        inTree(life, o);
        const n = w.tree!.rooms.length, at = cushionAt(w.tree!.rooms.indexOf(roomOf(w, o.id)!), n);
        putDown(life, o, at.x, at.z);
        // Lying down as it does at bedtime (a nap that the night turns into sleep: habits.ts), so the page shows its Zs.
        plays(life, o, 'asleep at home', [{ do: 'nap', stay: life.night ? 2 * 3600 : 240 }]);
        o.freeAt = w.now;
      }
      return { ok: true, who: c.id };
    }
    // It sits on its cushion in the tree, for your hand to carry it out through the door.
    // Heart 9: its thoughts. It has nine hearts and goes about its day at the front; the page follows it, so they show.
    // With nothing else on its mind it thinks of you, and now and then of something you told it (I44): two answers to think of.
    case 'thoughts':
      setHearts(life, c, THOUGHTS_FROM);
      inFront(life, c);
      if (!c.answers?.length) {
        toldAnHourAgo(life, c);
        c.answers = [...(c.answers ?? []), { q: 'do', pick: { sign: 'dance' }, of: [{ sign: 'dance' }, { sign: 'bath' }], at: w.now - HOUR, wrong: 0 }];
      }
      return { ok: true, who: c.id };
    // It sets off for the water at the far side: on the way its thought is where it goes (after the small sign of setting off).
    case 'thought-going': {
      setHearts(life, c, THOUGHTS_FROM);
      inFront(life, c);
      const here = c.at, water = w.place.points.filter((p) => p.kind === 'water' && together(w.place, p.at, here)).sort((a, b) => apart(b.at, here) - apart(a.at, here))[0];
      if (!water) return no('there is no water here to go to');
      return plays(life, c, 'goes to the water', [{ do: 'go', to: water.id, how: 'bouncy' }, { do: 'look', stay: 4, feel: 'happy' }]);
    }
    // A wish of its own, and a quarrel with the other that it has not forgotten: the card says both ("On its mind").
    case 'thought-wish': {
      if (!other) return no('a quarrel needs two');
      setHearts(life, c, THOUGHTS_FROM);
      inFront(life, c);
      startWish(life, c);
      c.sore = { who: other.id, until: w.now + HOUR / 4 };
      return plays(life, c, 'thinks of its wish', [{ do: 'sit', stay: 25, feel: 'curious' }]);
    }
    // Nine hearts, and your hand (the page's fingertip) strokes the other one: it is jealous, in full, and thinks of your hand on it.
    case 'thought-jealous': {
      if (!other) return no('jealousy needs two');
      free(life, other);
      setHearts(life, c, THOUGHTS_FROM);
      setHearts(life, other, 4);
      inFront(life, other, 0.3);
      const beside = [1.3, -1.3, 1.8, -1.8].map((dx) => ({ ...other.at, x: other.at.x + dx })).find((at) => canStand(w.place, at) && !behindCover(w.place, at));
      c.at = beside ?? { ...other.at, x: other.at.x + 1.3 };
      life.tellCreature(c);
      for (const o of w.creatures) o.lastJealous = o === c ? undefined : w.now;
      clearAround(life, [c, other]);
      for (const x of [c, other]) Object.assign(x, { plan: null, owed: null, freeAt: w.now + 40_000 });
      return { ok: true, who: other.id, other: c.id };
    }
    // Heart 9: talking. It has nine hearts and stands at the front; the page opens its card and types to it (a test home's pretend
    // model answers, unless it was started with --paid talk). `talk-told`: it has talked with you a while and kept a few things.
    case 'talk':
    case 'talk-told':
    case 'talk-tired': {
      setHearts(life, c, TALK_FROM);
      inFront(life, c);
      if (ask.name === 'talk') delete c.talk;
      if (ask.name === 'talk-told') rememberTalk(life, c, ['likes the rain', 'was at the sea today', 'favourite colour is orange'], [{ you: true, words: 'what did you dream?' }, { you: false, words: 'i tink I dweam of a moon made of plum.', unsure: true }]);
      if (ask.name === 'talk-tired') tireOut(life);
      else if (w.talked?.lines === TALK_PER_DAY) delete w.talked; // the day's lines back, after the tired scene
      return plays(life, c, 'waits for your words', [{ do: 'look', stay: 6, feel: 'curious' }]);
    }
    // A room is opened, whoever has it and however often: first it is one that is being built again and waits (the page takes the
    // view into the tree meanwhile), then everybody comes in and watches. `room-ready`: it only waits, and the notice is yours to tap.
    case 'ceremony-before':
    case 'room-ready':
    case 'ceremony': {
      if (w.farewell || w.opening || w.forms?.turning || w.forms?.wrapped) return no('a goodbye, an egg or a transformation is under way: let it finish first');
      if (ask.name === 'ceremony') {
        const begun = openRoom(life, c.id, ask.from);
        return begun.ok ? { ok: true, who: c.id } : no(begun.why ?? 'it cannot be opened now');
      }
      // Whose: if nobody is asked for, the one whose room is farthest back, where it is seen best (always the same one).
      if (!ask.who && w.tree?.rooms.length) {
        const n = w.tree.rooms.length, back = w.tree.rooms.map((r, k) => ({ who: r.who, z: roomAt(k, n).z })).filter((r) => life.creature(r.who)).sort((a, b) => a.z - b.z)[0];
        if (back && back.who !== c.id) return stage(life, { ...ask, who: back.who }, draws);
      }
      if (!waits(life, c)) return no('it has no room in the tree');
      if (ask.name === 'room-ready') life.staged = null; // the notice may come
      return { ok: true, who: c.id };
    }
    case 'carry-out': {
      inTree(life, c);
      const n = w.tree!.rooms.length, at = cushionAt(w.tree!.rooms.indexOf(roomOf(w, c.id)!), n);
      putDown(life, c, at.x, at.z);
      return { ok: true, who: c.id };
    }
  }
}

/** A new little thing of the kind they make, in `whose` basket (yours: OWNER), not food. */
function aLittleThing(life: Life, c: Creature, whose: string): Thing {
  const w = life.world, t: Thing = { id: `made-${++w.count.thing}`, record: makeSmall(w.luck, modelOf(c.record), w.madeLately, seasonNow(w.settings.feel.season, w.now)), in: whose };
  w.things.push(t);
  life.tellThing(t);
  return t;
}
/** So many presents from you kept in its room, at least (new ones, given as you would). */
function giftsInRoom(life: Life, c: Creature, least: number): void {
  for (let i = roomThings(life.world, c.id).length; i < least; i++) Object.assign(aLittleThing(life, c, c.id), { from: OWNER, for: c.id, room: true });
  tendTree(life);
  for (const t of roomThings(life.world, c.id)) life.tellThing(t);
}
/** Out of whatever it was in: your hand, a story, its sleep, its plans. */
function free(life: Life, c: Creature): void {
  const w = life.world;
  if (c.carried) drop(life, c.id, c.at);
  if (w.playing?.cast.includes(c.id)) endScene(life, false);
  Object.assign(c, whereNow(c, w.now), { act: null, plan: null, owed: null, stance: 'stand', freeAt: w.now + 300 });
  delete c.enjoys;
  delete c.strokedSince;
  life.tellCreature(c);
}
/** Whoever else stands near the cast is sent a few steps off, so that a phone shows the scene and not somebody in front of it. */
function clearAround(life: Life, cast: Creature[]): void {
  const w = life.world, mid = cast.reduce((sum, c) => sum + c.at.x, 0) / cast.length;
  for (const o of w.creatures) {
    if (cast.includes(o) || asleep(o) || o.carried) continue;
    const at = whereNow(o, w.now).at;
    if (!cast.some((c) => together(w.place, c.at, at) && apart(c.at, at) < 3)) continue;
    const away = [4.5, -4.5, 6, -6].map((dx) => ({ ...at, x: mid + dx })).find((s) => canStand(w.place, s) && !behindCover(w.place, s));
    if (!away) continue;
    free(life, o);
    o.at = away;
    life.tellCreature(o);
  }
}
/** At the front of the glade (from wherever it was, the tree too), in the middle of what you see, `back` steps behind the front. */
function inFront(life: Life, c: Creature, back = 0): void {
  const glade = life.world.place.patches[0], mid = (k: 'x' | 'z') => glade.corners.reduce((sum, p) => sum + p[k], 0) / glade.corners.length;
  c.at = { patch: glade.id, x: mid('x'), z: mid('z') };
  const at = front(new View(life, c), false, 0);
  c.at = { ...at, z: at.z - back };
  life.tellCreature(c);
}
/** Its room is one that has just been earned, built from the start and chosen anew, and it is the one that waits for you. */
function waits(life: Life, c: Creature): boolean {
  const w = life.world;
  callOff(life);
  if (yourHearts(c) < BUILT_AT) setHearts(life, c, BUILT_AT);
  tendTree(life);
  const room = roomOf(w, c.id);
  if (!room) return false;
  unbuild(room);
  for (const key of ['opened', 'was', 'choice', 'asked'] as const) delete room[key];
  room.earned = w.now;
  w.tree!.next = { who: c.id, since: Math.round(w.now) };
  delete w.tree!.rests;
  return true;
}
/** In the tree it needs a built room: at least three hearts (four, so that it is not on the edge of shy). */
function inTree(life: Life, c: Creature): void {
  if (yourHearts(c) < BUILT_AT) setHearts(life, c, 4);
  openAtOnce(life, c.id);
}
/** As your hand does it: picked up and put down there. */
function putDown(life: Life, c: Creature, x: number, z: number): void {
  pickUp(life, c.id);
  drop(life, c.id, { patch: TREE.area, x, z });
}
function plays(life: Life, c: Creature, idea: string, steps: Step[]): StageAnswer {
  Object.assign(c, { plan: { idea, steps }, owed: null, freeAt: life.world.now + 300 });
  return { ok: true, who: c.id };
}
/**
 * You told it an hour ago which of two or three things lying about you like (the first). A home that has been played in for a
 * while may have nothing left lying about (eaten, kept in rooms, carried off, B29): then two little things are laid down beside
 * it first, as if they had been lying there, so that the scene always has something to be about.
 */
function toldAnHourAgo(life: Life, c: Creature): Kept {
  const here = whereNow(c, life.world.now).at, far = (t: Thing) => (t.at && together(life.world.place, t.at, here) ? apart(t.at, here) : Infinity);
  const near = () => life.world.things.filter((t) => t.at && !t.wrapped && !t.record.food && far(t) < 6).sort((a, b) => far(a) - far(b)).slice(0, 3);
  for (let i = near().length; i < 2; i++) layDown(life, c, i ? -1.3 : 1.3);
  const of = near().map((t) => ({ id: t.id })), kept: Kept = { q: 'like', pick: of[0], of, at: life.world.now - HOUR, wrong: 0 };
  c.answers = [...(c.answers ?? []).filter((a) => a.q !== 'like'), kept];
  return kept;
}
/** A little thing of the kind it makes, on the ground `dx` beside it: nobody is told, it was simply there. */
function layDown(life: Life, c: Creature, dx: number): void {
  const w = life.world, at = whereNow(c, w.now).at, t = aLittleThing(life, c, OWNER);
  delete t.in;
  t.at = freeSpot(w.place, dry(w.place, { ...at, x: at.x + dx, z: at.z + 0.3 }), nearThings(w, t.id));
  life.tellThing(t);
}
function moment(life: Life, c: Creature, n: number): StageAnswer {
  const a = tryHeart(life, c.id, n);
  return a.ok ? { ok: true, who: c.id } : no(a.why ?? 'it cannot show that now');
}
