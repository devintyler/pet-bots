// The echo stone in the cave says again whatever is said close to it (the page draws that, home/page.ts). Acted out in
// front of it, a whole scene would come back twice. So the first one of its cast who says something there gets a fright:
// those near the stone jump, run off and carry on where they are. And somebody who is in no scene has heard it too, is
// intrigued, and goes to try it for a little while (`echo` in ideas/alone.ts).
import type { Place, Spot } from '../shared/place.ts';
import { begin, others, wayTo } from './acts.ts';
import { IDEAS, View } from './ideas.ts';
import { asleep, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature, Playing } from './state.ts';
import { free } from './touched.ts';
import { apart, freeSpot, pathLength, together } from './walk.ts';
import { walkSeconds } from '../shared/verbs.ts';

export const STONE = 'echo-stone';
/** So near to it the page lets a line come back (home/page.ts). */
export const ECHOES = 1.5;
/** So far off one runs, and so long until it can be intrigued again. */
const AWAY = 2.3, REST = 10 * MINUTE;

const stoneOf = (place: Place): Spot | undefined => place.points.find((p) => p.id === STONE)?.at;
const hears = (life: Life, c: Creature, stone: Spot): boolean => {
  const { at } = whereNow(c, life.world.now);
  return together(life.world.place, at, stone) && apart(at, stone) <= ECHOES;
};

/** After a beat: has somebody said something where the stone answers? Once in a scene. */
export function heardByTheStone(life: Life, p: Playing, speakers: string[]): void {
  const stone = stoneOf(life.world.place);
  if (!stone || p.fled || p.fright) return;
  const near = p.cast.map((id) => life.creature(id)!).filter((c) => !c.carried && !asleep(c) && hears(life, c, stone));
  if (!near.some((c) => speakers.includes(c.id))) return;
  p.fright = { who: near.map((c) => c.id) };
  intrigue(life, p, stone);
}

/** The next part of the fright: first they jump, then they run. True while there is something to wait for. */
export function fright(life: Life, p: Playing): number | null {
  const w = life.world, stone = stoneOf(w.place);
  if (!p.fright || !stone) return null;
  const scared = p.fright.who.map((id) => life.creature(id)).filter((c) => c !== undefined && !c.carried && !asleep(c)) as Creature[];
  // The echo comes a moment after the line, so they finish saying it first.
  const busy = Math.max(w.now, ...scared.map((c) => c.act?.ends ?? 0));
  if (busy > w.now) return busy + 50;
  if (!p.fright.jumped) {
    p.fright.jumped = true;
    for (const c of scared) begin(life, c, { do: 'startled', takes: 1, feel: 'scared' });
    return w.now + SECOND;
  }
  let last = w.now;
  for (const c of scared) {
    const { at } = whereNow(c, w.now), side = at.x >= stone.x ? 1 : -1;
    // Away on its own side; where the cave ends there, past the stone to the other side.
    for (const x of [stone.x + side * AWAY, stone.x - side * AWAY]) {
      const goal = freeSpot(w.place, { ...at, x }, others(life, c));
      const path = apart(goal, stone) > ECHOES ? wayTo(life, c, at, goal) : null;
      if (!path) continue;
      const act = begin(life, c, { do: 'go', how: 'hurried', feel: 'scared', path, walk: walkSeconds(pathLength(path), c.record, w.settings.feel.speed, 'hurried'), takes: 0.6 });
      last = Math.max(last, act.ends);
      break;
    }
  }
  delete p.fright;
  p.fled = true;
  return last + 200;
}

/** Somebody who has no part in it, can walk over and has not just been at it. */
function intrigue(life: Life, p: Playing, stone: Spot): void {
  const w = life.world;
  const c = w.creatures.find((o) => !p.cast.includes(o.id) && !o.upset && !o.missed && !hatching(o, w.now) && free(life, o) && together(w.place, whereNow(o, w.now).at, stone) && w.now - (o.lastTime.echo ?? -Infinity) >= REST);
  const steps = c && IDEAS.echo.steps(new View(life, c));
  if (!c || !steps) return;
  c.lastTime.echo = w.now;
  c.plan = { idea: 'echo', steps };
  c.owed = null;
  c.freeAt = Math.min(c.freeAt, w.now + 3 * SECOND); // after the others have run
}
