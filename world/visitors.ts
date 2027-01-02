// Small visitors: butterflies by day, fireflies at night, a frog at the water. They come only while somebody looks, stay a
// few minutes and go. Where they fly is decided here, so that every page shows the same butterfly, and so that a creature
// can go after it. What a creature then does with one stands in ideas.ts.
import { TREE, inTree } from '../shared/tree.ts';
import { actOver } from './pace.ts';
import { afterOn } from './after.ts';
import { skyTurns } from './sky.ts';
import { SEATED } from '../shared/verbs.ts';
import type { Act } from '../shared/messages.ts';
import { areaAt, canStand, groundAt } from '../shared/place.ts';
import { seasonNow } from '../shared/season.ts';
import type { Spot } from '../shared/place.ts';
import { visitorAt } from '../shared/visitor.ts';
import type { AirPoint, VisitorKind } from '../shared/visitor.ts';
import { asleep, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, chance, one, weighted } from './luck.ts';
import { MINUTE, SECOND, behindCover } from './state.ts';
import type { Creature, Visitor, World } from './state.ts';
import { apart, around, together } from './walk.ts';

type Ways = {
  night: boolean; // it comes in the dark, or only by day
  often: number; // how likely it is to be the next one
  most: number; // so many at a time
  speed: number; // lengths per second on the clock
  rest: [number, number]; // seconds it stays where it has got to
  high: [number, number]; // above the ground
  far: number; // about how far it goes in one go
};
export const WAYS: Record<VisitorKind, Ways> = {
  butterfly: { night: false, often: 5, most: 3, speed: 0.55, rest: [0.5, 5], high: [0.35, 1], far: 2.4 },
  dragonfly: { night: false, often: 2, most: 1, speed: 1.7, rest: [0.8, 3], high: [0.45, 1], far: 3 },
  ladybird: { night: false, often: 1.5, most: 1, speed: 0.07, rest: [1, 5], high: [0.02, 0.02], far: 0.5 },
  frog: { night: false, often: 1.5, most: 1, speed: 0.8, rest: [4, 11], high: [0, 0], far: 0.7 },
  firefly: { night: true, often: 5, most: 5, speed: 0.28, rest: [0.2, 2.5], high: [0.3, 1.15], far: 1.6 },
  bat: { night: true, often: 5, most: 3, speed: 1.15, rest: [0, 0], high: [0.9, 1.9], far: 3.2 },
  // Not animals, but they come and go like them, and land on heads: a leaf (or petal, or clump of snow) and a soap bubble.
  leaf: { night: false, often: 2, most: 1, speed: 0.55, rest: [0, 0], high: [1.3, 1.6], far: 0.7 },
  bubble: { night: false, often: 1.2, most: 2, speed: 0.32, rest: [0.2, 1.5], high: [0.5, 1.1], far: 1.2 },
};
const WALKS: readonly VisitorKind[] = ['ladybird', 'frog'];
const MOST = 4, MOST_IN_CAVE = 7; // so many at a time
/** Those that may come down on somebody's head, how likely when somebody holds still, and what that one then answers. */
const LANDS: Partial<Record<VisitorKind, { chance: number; hoped: number; reply: string }>> = {
  butterfly: { chance: 0.12, hoped: 0.6, reply: 'something landed' }, leaf: { chance: 0.85, hoped: 0.85, reply: 'leaf on head' }, bubble: { chance: 0.35, hoped: 0.35, reply: 'bubble on nose' },
};
const AGAIN = 10 * MINUTE; // so long after a butterfly has sat on somebody, none lands there by chance: it should stay special

/** The lanterns burn. This is earlier than the hour at which creatures go to bed, so they do meet the fireflies. */
export const isDark = (hour: number) => hour >= 19.5 || hour < 5.5;
/**
 * Does this kind come to the area around x at this moment? The cave has fireflies, bats and a frog at any hour, and in winter the dragonflies too; butterflies do not mind the snow, and are white then (draw/things/visitor.ts).
 */
function comes(life: Life, kind: VisitorKind, x: number): boolean {
  const w = life.world, roof = !!areaAt(w.place, x)?.roof, winter = seasonNow(w.settings.feel.season, w.now) === 'winter';
  if (kind === 'bat') return roof;
  if (kind === 'frog' && roof) return true;
  if (WAYS[kind].night) return roof || isDark(life.hour());
  if (roof) return winter && kind !== 'ladybird' && kind !== 'leaf' && kind !== 'bubble';
  if (kind === 'bubble' && life.world.sky.weather !== 'clear') return false;
  return !isDark(life.hour()) && (!winter || kind === 'butterfly' || kind === 'bubble' || kind === 'leaf');
}
/** Where the next one comes to: near somebody, and if you look, to the part of the place that you look at. */
function goesTo(life: Life): Spot {
  const w = life.world, { luck, place, owner } = w, all = w.creatures.map((c) => whereNow(c, w.now).at);
  // Never into the old tree: nothing flies in there (world/tree.ts).
  const seen = owner.watching && owner.area && owner.area !== TREE.area ? place.areas?.find((a) => a.id === owner.area) : undefined;
  const near = (seen ? all.filter((at) => at.x >= seen.left && at.x <= seen.right) : all).filter((at) => !inTree(at.x));
  return near.length ? one(luck, near) : seen ? place.points.find((p) => p.at.x >= seen.left && p.at.x <= seen.right)!.at : place.points[0].at;
}
/** A creature that does one of these keeps still enough for a butterfly. */
const STILL: readonly Act['do'][] = [...SEATED.filter((v) => !['laugh', 'toss', 'show'].includes(v)), 'nap', 'sulk', 'guard'];

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const point = (x: number, y: number, z: number): AirPoint => ({ x: r3(x), y: r3(y), z: r3(z) });
const heightOf = (w: World, patch: string) => w.place.patches.find((p) => p.id === patch)?.height ?? 0;

// ---- coming --------------------------------------------------------------------------------------------------------------

/** Comes round every now and then. While nobody looks, nobody comes: that keeps days away short. */
export function maybeSomebodyComes(life: Life): void {
  const w = life.world, { luck, visitors } = w;
  if (w.seen) skyTurns(life);
  const spot = goesTo(life), roof = !!areaAt(w.place, spot.x)?.roof, here = visitors.filter((v) => together(w.place, v.path.at(-1)!, spot)).length;
  // The first two come quickly. In the cave there are always some about.
  life.later({ when: w.now + (w.seen ? (here < 2 ? between(luck, 6, 25) : roof ? between(luck, 12, 35) : between(luck, 20, 65)) * SECOND : 30 * MINUTE), kind: 'visitors' });
  if (!w.seen || afterOn(w) || here >= (roof ? MOST_IN_CAVE : MOST)) return; // none into a big moment
  const water = around(w.place, spot.x).points.filter((p) => p.kind === 'water');
  const kind = weighted(luck, (Object.entries(WAYS) as [VisitorKind, Ways][]).map(([k, a]) => {
    const fits = comes(life, k, spot.x) && visitors.filter((v) => v.kind === k).length < a.most && (water.length || (k !== 'frog' && k !== 'dragonfly'));
    return [k, fits ? a.often : 0] as const;
  }));
  if (!kind) return;
  const goal = kind === 'frog' ? onGround(w, one(luck, water).at) : nextSpot(life, kind, null, spot);
  // It flies in from behind or above. What cannot fly far is simply there: a ladybird is not seen until it is.
  const side = chance(luck, 0.5) ? 1 : -1;
  const from = kind === 'frog' ? goal : kind === 'ladybird' ? point(goal.x, goal.y + 1.6, goal.z - 0.5) : kind === 'leaf' ? point(goal.x - between(luck, 0.3, 1), goal.y + between(luck, 1.8, 2.6), goal.z) : point(goal.x + side * between(luck, 2, 4), goal.y + between(luck, 1, 2.4), -2.5);
  const v: Visitor = { id: `${kind}-${++w.count.visitor}`, kind, path: [from], starts: Math.round(w.now), arrives: Math.round(w.now), leaves: w.now + between(luck, 1.5, 4) * MINUTE };
  visitors.push(v);
  fly(life, v, goal, kind === 'ladybird' ? 0.8 : WAYS[kind].speed * 1.4);
}
/** Somebody has just opened the page: do not let them wait. */
export function visitorsSoon(life: Life): void {
  const w = life.world;
  w.later = w.later.filter((l) => l.kind !== 'visitors');
  life.later({ when: w.now + between(w.luck, 4, 12) * SECOND, kind: 'visitors' });
}

// ---- flying about ----------------------------------------------------------------------------------------------------------

const onGround = (w: World, at: Spot): AirPoint => point(at.x, heightOf(w, at.patch), at.z);

/** Somewhere to go next: not far from here, over ground where creatures can get to, and rather near one of them. */
function nextSpot(life: Life, kind: VisitorKind, from: AirPoint | null, start: { x: number; z: number } = life.world.place.points[0].at): AirPoint {
  const w = life.world, { luck } = w, a = WAYS[kind], middle = from ?? start, place = around(w.place, middle.x), roof = !!areaAt(place, middle.x)?.roof;
  // A frog stays on the level where it sits. In the cave whatever flies gets about on all of them, and otherwise over the main ground.
  const dry = place.patches.filter((p) => !p.water), level = kind === 'frog' && from ? dry.filter((p) => Math.abs(p.height - from.y) < 0.2) : [];
  const grounds = level.length ? level : roof && !WALKS.includes(kind) ? dry : [groundAt(place, middle.x)];
  const close = w.creatures.map((c) => whereNow(c, w.now).at).filter((at) => together(w.place, at, middle));
  const near = from && !WALKS.includes(kind) && close.length && chance(luck, 0.35) ? one(luck, close) : middle;
  const water = kind === 'dragonfly' ? weighted(luck, place.points.filter((p) => p.kind === 'water').map((p) => [p.at, 1])) : undefined;
  if (kind === 'bat' && chance(luck, 0.45)) return perch(life, middle);
  for (let i = 0; i < 12; i++) {
    const m = water ?? near, ground = grounds.length > 1 ? one(luck, grounds) : grounds[0];
    const spot = { patch: ground.id, x: m.x + between(luck, -a.far, a.far), z: Math.min(roof ? 2.4 : 1.4, m.z + between(luck, -a.far, a.far) * 0.5) };
    if (water ? Math.abs(spot.z) < 3 : canStand(place, spot) && !behindCover(place, spot)) return point(spot.x, ground.height + between(luck, ...a.high), spot.z);
  }
  return from ?? onGround(w, place.points[0].at);
}
/** Where a bat hangs: under the front edge of a ledge. */
function perch({ world: w }: Life, near: { x: number }): AirPoint {
  const { luck } = w, ledges = around(w.place, near.x).patches.filter((p) => p.height > 1), l = one(luck, ledges.length ? ledges : [groundAt(w.place, near.x)]), xs = l.corners.map((c) => c.x);
  return point(between(luck, Math.min(...xs) + 0.2, Math.max(...xs) - 0.2), l.height - 0.16, Math.max(...l.corners.map((c) => c.z)) + 0.08);
}
/** Off it goes, not in a straight line, and it thinks again when it has been there for a while. */
function fly(life: Life, v: Visitor, to: AirPoint, speed = WAYS[v.kind].speed, rest = between(life.world.luck, ...WAYS[v.kind].rest)): void {
  const w = life.world, { luck } = w, from = where(life, v), path = [from];
  if (!WALKS.includes(v.kind) && v.kind !== 'dragonfly') {
    const bends = 1 + Math.floor(between(luck, 0, 2.99));
    for (let i = 1; i <= bends; i++) {
      const k = i / (bends + 1), off = () => between(luck, -0.3, 0.3);
      path.push(point(from.x + (to.x - from.x) * k + off(), Math.max(0.15, from.y + (to.y - from.y) * k + off() * 0.8), from.z + (to.z - from.z) * k + off() * 0.6));
    }
  }
  path.push(to);
  if (v.kind === 'bat' && isPerch(w, to)) rest = between(luck, 7, 22);
  let long = 0;
  for (let i = 1; i < path.length; i++) long += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z);
  const starts = Math.round(w.now);
  Object.assign(v, { path, starts, arrives: starts + Math.round(Math.max(0.3, long / speed) * SECOND) });
  tellVisitor(life, v);
  w.later = w.later.filter((l) => !(l.kind === 'visitor' && l.who === v.id));
  life.later({ when: v.arrives + rest * SECOND, kind: 'visitor', who: v.id });
}
const isPerch = (w: World, at: AirPoint) => around(w.place, at.x).patches.some((p) => p.height > 1 && Math.abs(p.height - 0.16 - at.y) < 0.002 && Math.abs(Math.max(...p.corners.map((c) => c.z)) + 0.08 - at.z) < 0.002);
/** Where it is now, also while it sits on somebody. */
export function where(life: Life, v: Visitor): AirPoint {
  const c = v.sits ? life.creature(v.on) : undefined;
  if (!c) return visitorAt(v, life.world.now);
  const { at } = whereNow(c, life.world.now);
  return point(at.x, heightOf(life.world, at.patch) + headOf(c), at.z);
}
/** Where its head is, about: the world knows no drawings. The page puts the butterfly on the real one. */
const headOf = (c: Creature) => 0.85 * c.record.body.size * c.record.body.tall * (c.stance === 'stand' ? 1 : 0.75);

function tellVisitor(life: Life, v: Visitor): void {
  life.tell({ kind: 'visitor', visitor: asTold(v) });
}
export const asTold = ({ leaves, sits, going, ...told }: Visitor) => (void leaves, void sits, void going, { ...told, path: told.path.map((p) => ({ ...p })) });

/** Its moment has come: it goes on, lands on somebody, or leaves. */
export function visitorThinks(life: Life, id: string): void {
  const w = life.world, { luck } = w, v = life.visitor(id);
  if (!v) return;
  if (v.going || !w.seen) return gone(life, v);
  if (v.on && !v.sits) {
    const c = life.creature(v.on);
    if (!c || !keepsStill(life, c)) return startle(life, v.id);
    v.sits = true;
    c.lastTime['something landed'] = w.now;
    // A bubble is there for a blink, and then it has popped.
    life.later({ when: w.now + (v.kind === 'bubble' ? 500 : between(luck, 6, 14) * SECOND), kind: 'visitor', who: v.id });
    if (asleep(c)) return; // it never knows
    c.owed = { to: LANDS[v.kind]!.reply, until: w.now + 8 * SECOND };
    c.freeAt = Math.max(actOver(c), Math.min(c.freeAt, w.now + 700)); // it feels something
    return;
  }
  if (v.sits && v.kind === 'bubble') return gone(life, v); // pop
  const from = where(life, v);
  v.sits = false;
  delete v.on;
  // A leaf that has come down to the ground, or has slid off a head, is soon not to be told from the rest.
  if (v.kind === 'leaf' && from.y < 0.2 + groundAt(w.place, from.x).height) return gone(life, v);
  if (w.now > v.leaves || !comes(life, v.kind, from.x)) return leave(life, v, from);
  const lands = LANDS[v.kind];
  if (lands) {
    const hopes = (x: Creature) => x.plan?.idea === 'sit still';
    const able = w.creatures.filter((x) => keepsStill(life, x) && !behindCover(w.place, whereNow(x, w.now).at) && /* there nobody would see it */ apart(whereNow(x, w.now).at, from) < (v.kind === 'leaf' ? 1.6 : 4) && !w.visitors.some((o) => o.on === x.id) && (hopes(x) || w.now - (x.lastTime['something landed'] ?? -Infinity) > (v.kind === 'butterfly' ? AGAIN : 3 * MINUTE)));
    const c = able.find(hopes) ?? (able.length ? one(luck, able) : undefined);
    if (c && chance(luck, hopes(c) ? lands.hoped : lands.chance)) {
      v.on = c.id;
      const { at } = whereNow(c, w.now);
      return fly(life, v, point(at.x, heightOf(w, at.patch) + headOf(c), at.z), 0.5, 0);
    }
  }
  if (v.kind === 'leaf') return fly(life, v, point(from.x + between(luck, -0.4, 0.4), groundAt(w.place, from.x).height + 0.04, from.z), 0.45, between(luck, 2, 5));
  fly(life, v, nextSpot(life, v.kind, from));
}
// While an egg opens or somebody leaves nobody has a head for butterflies.
const keepsStill = (life: Life, c: Creature) => !life.world.opening && !life.world.farewell && c.plan?.idea !== 'somebody left' && !c.carried && !walking(c, life.world.now) && (!c.act || STILL.includes(c.act.do));

/** Somebody jumped at it, or the head it sat on moved away. A ladybird has had enough then; the others only move on. */
export function startle(life: Life, id: string): void {
  const v = life.visitor(id), w = life.world, { luck } = w;
  if (!v || v.going) return;
  const from = where(life, v);
  v.sits = false;
  delete v.on;
  if (v.kind === 'ladybird') return leave(life, v, from);
  if (v.kind === 'bubble') return gone(life, v);
  if (v.kind === 'leaf') return fly(life, v, point(from.x + between(luck, -0.5, 0.5), groundAt(w.place, from.x).height + 0.04, from.z + 0.1), 0.7, 2);
  const { speed } = WAYS[v.kind];
  if (v.kind === 'frog') return fly(life, v, nextSpot(life, 'frog', from), speed * 1.6, 2);
  const side = chance(luck, 0.5) ? 1 : -1, { corners, height } = groundAt(w.place, from.x), xs = corners.map((c) => c.x);
  const x = Math.min(Math.max(...xs) - 0.3, Math.max(Math.min(...xs) + 0.3, from.x + side * between(luck, 0.8, 2)));
  fly(life, v, point(x, height + between(luck, 0.9, 1.5), from.z + between(luck, -0.4, 0.3)), speed * 2.2, between(luck, 0.3, 1.5));
}
/** A creature moves: whoever sits on its head flies up. */
export function shooOff(life: Life, c: Creature, doing?: Act['do'], walks = false): void {
  if (!doing || walks || !STILL.includes(doing)) for (const v of life.world.visitors) if (v.on === c.id) startle(life, v.id);
}
function leave(life: Life, v: Visitor, from: AirPoint): void {
  const { luck } = life.world;
  v.going = true;
  if (v.kind === 'frog') return fly(life, v, point(from.x + between(luck, -0.4, 0.4), from.y - 0.3, from.z - 1.1), 1.2, 0); // plop
  fly(life, v, point(from.x + between(luck, -3, 3), from.y + between(luck, 2.6, 3.6), from.z - 2.5), Math.max(0.8, WAYS[v.kind].speed), 0);
}
function gone(life: Life, v: Visitor): void {
  const w = life.world;
  w.visitors = w.visitors.filter((o) => o !== v);
  w.later = w.later.filter((l) => !(l.kind === 'visitor' && l.who === v.id));
  life.tell({ kind: 'gone', what: 'visitor', id: v.id });
}
