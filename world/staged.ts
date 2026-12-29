// The world's half of the scenes to watch in a test home (shared/staged.ts says what they are for). Each part puts the cast
// where the scene needs them, with the hearts it is about, and gives them what to do; the page shows it, and plays your hand
// where it needs one. ONLY for a test home: the server refuses it unless started with `--test-hearts` (main.ts).
// Nothing here makes anything happen that could not happen by itself: it only sets the stage, through the world's own ways
// (setting hearts, picking up and putting down, the tree's own plans).
import type { StageAnswer, StageAsk } from '../shared/staged.ts';
import { TREE, cushionAt, doorInside, fireAt } from '../shared/tree.ts';
import { setHearts, yourHearts } from './bonds.ts';
import { IDEAS, View } from './ideas.ts';
import { front } from './ideas/steps.ts';
import { whereNow } from './life.ts';
import type { Life } from './life.ts';
import { tryHeart } from './moment.ts';
import { drop, pickUp } from './owner.ts';
import { endScene } from './scenes.ts';
import type { Creature, Step } from './state.ts';
import { BUILT_AT, HOME, byTheFire, roomOf, tendTree, visiting } from './tree.ts';

const no = (why: string): StageAnswer => ({ ok: false, why });

export function stage(life: Life, ask: StageAsk): StageAnswer {
  const w = life.world, c = ask.who ? life.creature(ask.who) : w.creatures[0];
  if (!c) return no('nobody here is called that');
  const other = w.creatures.find((o) => o !== c);
  free(life, c);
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
    // Second half: the third heart and its moment; the room is built and lights up on the next turn.
    case 'room-3':
      setHearts(life, c, 3);
      return moment(life, c, 3);
    // Once the view is in its room: the room is built afresh, so that it lights up and tries its colours while you look.
    case 'room-light':
      setHearts(life, c, 2);
      tendTree(life);
      setHearts(life, c, 3);
      tendTree(life);
      return { ok: true, who: c.id };
    // Any other heart's moment: it has that many hearts now, and the moment plays.
    case 'heart': {
      const n = Math.max(1, Math.min(10, Math.round(ask.hearts ?? 1)));
      setHearts(life, c, n);
      tendTree(life);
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
    // It has a room, and waits by the door in the glade for your hand to carry it in (the page plays the hand).
    case 'carry-in': {
      inTree(life, c);
      const door = w.place.points.find((p) => p.id === 'hollow')?.at;
      if (!door) return no('this place has no door into the tree');
      c.at = { ...door, x: door.x + 1.3, z: door.z + 0.6 };
      life.tellCreature(c);
      return plays(life, c, 'waits for your hand', [{ do: 'look', stay: 25, feel: 'curious' }]);
    }
    // It sits on its cushion in the tree, for your hand to carry it out through the door.
    case 'carry-out': {
      inTree(life, c);
      const n = w.tree!.rooms.length, at = cushionAt(w.tree!.rooms.indexOf(roomOf(w, c.id)!), n);
      putDown(life, c, at.x, at.z);
      return { ok: true, who: c.id };
    }
  }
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
/** At the front of the glade (from wherever it was, the tree too), in the middle of what you see, `back` steps behind the front. */
function inFront(life: Life, c: Creature, back = 0): void {
  const glade = life.world.place.patches[0], mid = (k: 'x' | 'z') => glade.corners.reduce((sum, p) => sum + p[k], 0) / glade.corners.length;
  c.at = { patch: glade.id, x: mid('x'), z: mid('z') };
  const at = front(new View(life, c), false, 0);
  c.at = { ...at, z: at.z - back };
  life.tellCreature(c);
}
/** In the tree it needs a built room: at least three hearts (four, so that it is not on the edge of shy). */
function inTree(life: Life, c: Creature): void {
  if (yourHearts(c) < BUILT_AT) setHearts(life, c, 4);
  tendTree(life);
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
function moment(life: Life, c: Creature, n: number): StageAnswer {
  const a = tryHeart(life, c.id, n);
  return a.ok ? { ok: true, who: c.id } : no(a.why ?? 'it cannot show that now');
}
