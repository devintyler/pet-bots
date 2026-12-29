// The glade: which drawing stands where. The places that creatures use are in home/places/glade-deep.json; if one of them moves,
// what belongs to it has to move here too.
//
//   left meadow     pond            left            middle          right               ledge     right meadow
//   willow, puddle  jetty, island   old tree, loft  bush, toadstool blossom tree, nest  crystals  maple, leaves, log, gate
import { DrawnOnce, Still, colourOf, hourLook, sketch } from '../../draw/ink/index.ts';
import type { Drawing, HourLook } from '../../draw/ink/index.ts';
import * as THREE from 'three';
import type { Place } from '../../shared/place.ts';
import { Air } from './air.ts';
import type { Airs } from './air.ts';
import { bankOf, makeRoom, raiseBank } from './bank.ts';
import { POOL, hasPool, plantFront } from './front.ts';
import { Garden } from './garden.ts';
import { fall, floorOf, water } from './grounds.ts';
import * as big from './landmarks.ts';
import * as small from './plants.ts';
import { GREEN } from './plants.ts';
import { shimmer } from './portal.ts';
import { keeperOf, putStallAndTub } from './stall.ts';
import { inSeason, now } from './season.ts';
import { letGo } from './thrift.ts';

export type Hanging = { x: number; y: number; z: number; size: number; paper?: string }; // a lantern on its hook
export type Lamp = { x: number; y: number; z: number; color: string; strength: number };
export type Built = {
  still: THREE.Mesh[]; // throws shadows
  loose: THREE.Object3D[]; // water, floors, and whatever else is in the scene
  cards: DrawnOnce[]; // far away, drawn once
  front: THREE.Mesh[]; // right in front of the lens
  air: Airs;
  lanterns: Hanging[];
  lamps: Lamp[]; // light without a lantern of its own
  look?: (hour: number) => HourLook; // its own light, whatever the sky does
  snowman?: (stage: number) => void; // shows it as far as they have built it
  moves?: ((time: number) => void)[]; // what is alive in it: called for every picture, with the seconds of the creatures' time
  ownGround?: boolean; // it has floors everywhere, and needs no meadow under them
};

const POND = { x: -7, z: -2.95, wide: 2.35, deep: 2.2 };
const PUDDLE = { x: -11, z: 0.95, wide: 0.8, deep: 0.34 };
const inPond = (x: number, z: number) => [POND, PUDDLE, POOL].some((w) => Math.hypot((x - w.x) / (w.wide + 0.1), (z - w.z) / (w.deep + 0.05)) < 1);

/** In steps: after each `yield` the page may draw a picture before it goes on (scenery.ts). */
export function* buildGlade(place: Place): Generator<void, Built> {
  const g = new Garden(place, 11, inPond);
  const { luck, between, pick } = g;
  const kit = plantsFor(luck);
  /** The floor of a patch. A page may for a moment be newer than its server, and then a patch can be missing. */
  const floor = (id: string, kind: 'planks' | 'moss') => place.patches.filter((p) => p.id === id).map((p) => floorOf(p.corners, p.height || 0.006, kind)); // never in the very same plane as the ground
  const area = { left: -15.5, right: 15.5 };
  const { season } = now, snow = season === 'winter';
  const deep = !!bankOf(place), room = makeRoom(place); // the older glade has no bank and less room behind

  yield;
  // ---- the left meadow: a willow and a puddle ----
  g.put(big.willow(), -12.4, -1.05, { size: 1.05, large: true });
  // Every hanging branch grows out of a bunch of leaves, just behind it, so none can hang from nothing. They are long at the
  // sides and short in the middle, so that one can look in.
  for (const [x, y, z, size, k] of [[-13.3, 2.75, -1.5, 1.35, 2], [-12.5, 3.1, -1.3, 1.5, 0], [-11.7, 2.85, -1.5, 1.3, 2], [-12.9, 3.2, -1.7, 1.3, 2], [-13.6, 2.6, -0.86, 1, 0], [-12.9, 2.88, -0.8, 0.95, 2], [-12, 2.86, -0.8, 0.95, 0], [-11.25, 2.62, -0.86, 1, 2]]) {
    g.put(kit.leaves[k], x, z, { y, size, loose: 0.02, hangs: true, large: true, flip: luck() < 0.5 });
    if (y > 3) continue;
    for (const dx of [-0.36, -0.12, 0.13, 0.35]) {
      const at = x + dx * size + between(-0.05, 0.05), out = Math.min(1, Math.abs(at + 12.4) / 1.6);
      g.put(big.vine(0.7 + out * 0.95 + between(-0.2, 0.2), Math.round(at * 40) + 700), at, z - 0.02 - luck() * 0.02, { y: y + 0.05, loose: 0.3, hangs: true, large: true, size: 1.05 });
    }
  }
  g.put(kit.stone[1], -13.05, -0.78, { size: 0.9 }).put(kit.stone[2], -11.95, -0.8, { size: 1 });
  for (const [x, z, size] of [[-11.85, 0.86, 0.6], [-10.2, 1.05, 0.55], [-10.35, 0.75, 0.45]]) g.put(kit.stone[2], x, z, { size, flip: luck() < 0.5 });
  g.put(kit.reeds[0], -10.12, 0.8, { size: 0.42, loose: 0.1 });
  if (season === 'winter') winterThings(g, place, kit);

  yield;
  // ---- the right meadow: a maple, a heap of its leaves (or petals, or snow), a log and the gate ----
  g.put(big.blossomTree(), 10.55, -1.95, { size: 1.08, large: true, flip: true });
  for (const [x, y, z, size, k] of [[9.35, 2.85, -2.1, 1.25, 0], [10, 3.2, -1.8, 1.45, 1], [10.6, 3.5, -2.1, 1.5, 0], [11.25, 3.2, -1.8, 1.4, 1], [11.85, 2.95, -2.1, 1.15, 0], [9.8, 2.65, -1.6, 0.85, 1], [11.05, 2.8, -1.6, 0.9, 0]]) g.put(kit.autumn[k], x, z, { y, size, loose: 0.02, hangs: true, large: true, flip: luck() < 0.5 });
  if (snow) g.put(small.drift(0.78, 0.44, 3), 10.4, -0.02).put(small.drift(0.85, 0.22, 8), 10.4, 0.42);
  else g.put(big.leafPile(1.35, 0.42, 3), 10.4, -0.02).put(big.leafPile(1.5, 0.2, 8), 10.4, 0.42, { loose: 0.01 });
  if (!snow) for (let i = 0; i < 46; i++) g.put(pick(kit.fallen), 10.4 + between(-1.6, 1.6), between(-1, 1.5), { size: between(0.7, 1.1), flip: luck() < 0.5 });
  g.put(big.log(1.62, 0.32), 12.25, -0.7);
  for (const [x, z] of [[11.35, -0.62], [13.1, -0.6]]) g.put(pick(kit.tuft), x, z, { size: 0.95, loose: 0.4 });
  g.put(kit.mushroom[0], 13.18, -0.78, { size: 1 }).put(kit.mushroom[2], 11.28, -0.72, { size: 0.9 });
  g.put(big.gate(), 13.25, -0.4);

  yield;
  // ---- the pond ----
  g.put(big.spring(), -7.9, -4.95, { size: 1.15 });
  for (const [x, z, size] of [[-9.4, -1.3, 1], [-9.1, -0.95, 0.85], [-8.85, -0.8, 0.7], [-4.75, -2, 1], [-4.9, -1.45, 0.75], [-5.4, -4.5, 1.1], [-9.6, -3.4, 1.1]]) g.put(pick(kit.reeds), x, z, { size, loose: 0.1 });
  for (const [x, z, k] of [[-8.2, -2.2, 0], [-5.7, -2.6, 1], [-7.5, -3.5, 1], [-6, -1.6, 0]]) g.put(kit.lily[k], x, z, { y: 0.01, flip: luck() < 0.5 });
  for (const [x, z, size] of [[-8.5, -0.82, 0.8], [-5.75, -0.86, 0.7], [-7.45, -0.7, 0.5], [-9.5, -2.4, 1.3], [-4.6, -3.1, 1.2]]) g.put(pick(kit.stone), x, z, { size, flip: luck() < 0.5 });
  // the jetty stands on legs in the water: three frames, one behind the other, and a step up to it
  const deck = place.patches.find((p) => p.id === 'jetty')?.height ?? 0.4;
  g.put(big.plankEdge(0.78, 0.11), -6.75, -0.6, { y: deck }).put(big.step(0.5, deck * 0.45), -6.75, -0.5);
  for (const [z, above, dim] of [[-0.62, 0.16, 1], [-1.2, 0, 0.75], [-1.8, 0.34, 0.85]]) g.put(big.trestle(0.74, deck, above), -6.75, z, { tint: big.tinted(dim) });
  g.put(big.lanternPost(), -6.4, -1.86, { size: 0.95 });
  for (const [x, z, wide, size] of [[-8, -0.97, 1.1, 0.52], [-8.5, -1.57, 1.1, 0.52], [-8.05, -2.13, 1.5, 0.72]]) g.put(big.flatStone(wide), x, z, { size, flip: luck() < 0.5 });
  for (const [x, z, k] of [[-8.45, -2.62, 0], [-7.68, -2.6, 1]]) g.put(kit.daisy[k], x, z, { y: 0.13, size: 0.8, loose: 0.35 });
  for (const x of [-8.3, -8, -7.75]) g.put(pick(kit.tuft), x, -2.8, { y: 0.13, size: 0.7, loose: 0.4 });

  yield;
  // ---- the old tree and its loft ----
  const shelf = place.shelf ?? { x: -5.2, z: -0.85 }; // the older glade has an empty one
  g.put(big.shelf(), shelf.x, shelf.z);
  g.put(kit.stone[0], -4.1, -0.48, { size: 1.25 }).put(kit.stone[1], -4.4, -0.38, { size: 0.65, flip: true });
  const basket = place.basket;
  if (basket) {
    g.put(big.basketBack(), basket.x, basket.z - 0.09).put(big.basketFront(), basket.x, basket.z + 0.13);
    for (const dx of [-0.34, 0.36]) g.put(pick(kit.tuft), basket.x + dx, basket.z + 0.15, { size: 0.55, loose: 0.4 });
  }
  g.put(big.oldTree(), -2.8, -2.05, { size: 1.02, large: true });
  // The hollow at its foot: a nook to rest in, whose far wall is the door to the homes (the door itself: home/tree/door.ts).
  big.hollow().slice(0, 2).forEach((piece, i) => g.put(piece, -2.8, [-2.35, -2.68][i], { size: 1.02, large: true }));
  big.doorWall().forEach((piece, i) => g.put(piece, -2.8, [-3.05, -3.25][i], { size: 1.02, large: true }));
  // The crown: behind the branches, or beyond their ends, so that whoever sits up there can be seen.
  for (const [x, y, z, size, k] of [[-2.8, 7.15, -2.7, 2.2, 0], [-4.1, 6.85, -2.6, 2, 1], [-1.5, 6.85, -2.6, 2, 2], [-5.3, 6.1, -2.5, 1.7, 0], [-0.3, 6.15, -2.55, 1.8, 1], [0.8, 5.5, -2.45, 1.6, 0], [-1.4, 5.7, -2.75, 1.7, 0], [-4.4, 5.95, -2.7, 1.6, 2],
    [1.65, 4.6, -2.35, 1.4, 2], [1.75, 3.75, -1.9, 1.15, 0], [-5.55, 5.2, -2.15, 1.25, 2], [-5.8, 2.75, -2.2, 1.2, 1], [-5.75, 2.2, -1.9, 0.9, 2]])
    g.put(kit.leaves[k], x, z, { y, size, loose: 0.02, hangs: true, large: true, flip: luck() < 0.5 });
  for (const [x, y, long] of [[-5.5, 2.1, 0.7], [-5.15, 2.12, 0.35], [1.3, 3.5, 0.8], [0.85, 3.5, 0.4], [-4.9, 4.9, 0.6], [-4.45, 4.85, 0.3]]) g.put(big.vine(long, Math.round(long * 90)), x, -1.7, { y, loose: 0.25, hangs: true, large: true });
  // Its levels: branches with moss on them, mushrooms as steps, and a lookout at the very top.
  const level = (id: string) => place.patches.find((p) => p.id === id);
  for (const id of ['branch-low', 'branch-long', 'branch-high', 'step-1', 'step-2', 'step-3', 'tree-top']) {
    const p = level(id);
    if (!p) continue;
    const xs = p.corners.map((c) => c.x), wide = Math.max(...xs) - Math.min(...xs), middle = Math.min(...xs) + wide / 2;
    g.put(id.startsWith('branch') ? big.limb(wide, id.length) : id === 'tree-top' ? big.lookout(wide) : big.bracket(wide + 0.12), middle, -1.665, { y: p.height, large: id.startsWith('branch') || id === 'tree-top' }); // the mushroom steps are small
    if (id.startsWith('branch')) for (let x = Math.min(...xs) + 0.1; x < Math.max(...xs); x += 0.42) g.put(pick(kit.tuft), x + between(-0.1, 0.1), -1.99, { y: p.height, size: between(0.45, 0.7), loose: 0.4 });
  }

  // the tree house: room for two, and the ladder at one side, so that whoever sits up there does not block it
  g.put(big.plankEdge(2.36), -0.8, -0.43, { y: 1.15, large: true });
  g.put(big.loftHut(2.2, 1.1), -0.8, -1.18, { y: 1.13, large: true });
  for (const [x, long, seed] of [[-1.9, 0.5, 1], [-1.72, 0.28, 2], [-1.25, 0.2, 6], [0.14, 0.34, 3], [0.32, 0.6, 4], [-0.02, 0.2, 5]]) g.put(big.vine(long, seed), x, -0.405, { y: 1.12, loose: 0.25, hangs: true, large: true });
  for (const x of [-1.8, 0.2]) g.put(kit.post, x, -0.46, { large: true }).put(kit.post, x + 0.04, -1.12, { large: true, tint: big.tinted(0.7) });
  g.put(big.ladder(1.15), -0.35, -0.39, { large: true });

  yield;
  // ---- the middle ----
  g.put(kit.bush[1], 0.95, -0.5, { size: 0.64, loose: 0.03 });
  g.put(big.flatStone(), 1.75, -1.3);
  g.put(big.toadstool(0.5, 1.12), 2.5, -0.28);

  yield;
  // ---- under the blossom ----
  g.put(big.blossomTree(), 4.75, -1.75, { size: 1.05, large: true });
  for (const [x, y, z, size, k] of [[3.4, 2.75, -1.9, 1.25, 0], [4.15, 3.1, -1.6, 1.45, 1], [4.75, 3.4, -1.9, 1.5, 0], [5.4, 3.15, -1.6, 1.4, 1], [5.95, 2.9, -1.95, 1.15, 0], [3.75, 2.5, -1.4, 0.85, 1], [5.05, 2.75, -1.4, 0.95, 0]])
    g.put(kit.blossom[k], x, z, { y, size, loose: 0.02, hangs: true, large: true, flip: luck() < 0.5 });
  g.put(kit.mossBed, 3.45, -0.98, { size: 1.1 });
  g.put(kit.mossBed, -11.6, -1.13, { size: 1 }); // a second bed, among the bushes on the left, for the one the hollow was
  g.put(big.nest(), 4.45, -0.68, { size: 1.15, y: 0 });
  for (const dx of [-0.52, 0.55, -0.38, 0.42]) g.put(pick(kit.tuft), 4.45 + dx, -0.6, { size: 0.9, loose: 0.3 });
  g.put(big.stoneRing(), 5.7, -1.4, { size: 0.95 });

  yield;
  // ---- the ledge ----
  g.put(big.ledge(1.5, 0.55), 7.35, -0.43);
  g.put(big.crystals(), 8.25, -0.75, { size: 1.25 }).put(big.crystals('#c9a6ee'), 6.38, -0.95, { size: 0.9, flip: true }).put(big.crystals('#9fe0c8'), 8.02, -1.35, { y: 0.55, size: 0.95 });
  for (let x = 6.55; x < 8; x += 0.16) g.put(pick(kit.tuft), x, -1.32, { y: 0.54, size: between(0.6, 0.95), loose: 0.4 });
  for (const [x, z] of [[6.72, -0.42], [6.5, -0.38], [8.12, -0.36], [7.9, -0.4]]) g.put(pick(kit.tuft), x, z, { size: 0.8, loose: 0.4 });
  g.put(big.lanternPost(), 8.0, -0.32);
  putStallAndTub(g, place, kit);

  yield;
  // ---- the bank behind: bushes, stones, mushrooms, ferns ----
  for (const [x, z, size, k] of [[-14.4, -1.9, 1.6, 1], [-13.4, -2.9, 1.5, 2], [-11.2, -2.7, 1.4, 0], [-10.2, -2.3, 1.5, 1], [-4.9, -2.6, 1.25, 2], [-0.4, -3.3, 1.2, 2], [0.8, -2.9, 1.3, 0], [2.1, -2.7, 1.45, 1], [3.2, -3.4, 1.4, 2], [6.7, -2.8, 1.5, 0], [7.9, -2.4, 1.4, 2], [9.4, -2, 1.5, 1], [12, -2.6, 1.4, 0], [13.2, -2, 1.5, 2], [14.4, -1.5, 1.6, 1], [14.9, -0.4, 1.3, 0], [-14.9, -0.5, 1.4, 0]])
    { const at = room(x, z, 'bush'); g.put(kit.bush[k], at.x, at.z, { size, loose: 0.02, y: at.y - 0.05, flip: luck() < 0.5 }); }
  for (const [x, z, size, k] of [[-1.25, -1.5, 1.2, 0], [-1.0, -1.42, 0.9, 2], [1.35, -1.75, 1.5, 1], [1.6, -1.68, 1.1, 0], [3.0, -1.4, 1.2, 2], [5.05, -1.25, 0.9, 1], [6.4, -1.6, 1.3, 0], [-4.45, -1.35, 1.3, 1], [0.35, -1.45, 1.1, 2], [9.15, -1.5, 1.2, 0], [-11.4, -1.6, 1.4, 1], [-10.4, -1.5, 1, 2], [12.6, -1.5, 1.2, 1]])
    g.put(kit.mushroom[k], x, room(x, z, 'plant').z, { size, flip: luck() < 0.5 });
  for (const [x, z, size] of [[-1.4, -1.9, 1], [-4.3, -1.7, 1.1], [0.2, -2.2, 1.1], [2.75, -1.9, 1.1], [3.9, -2.1, 1.2], [6.3, -2.1, 1.1], [9.0, -1.45, 1], [7.1, -1.75, 1.2], [-13.9, -1.5, 1.2], [-10.9, -1.7, 1.1], [11.5, -1.6, 1.1], [13.6, -1.5, 1.1]])
    g.put(pick([...kit.fern, ...kit.fern, ...kit.broad]), x, room(x, z, 'plant').z, { size, loose: 0.12, y: -0.03, flip: luck() < 0.5 });

  yield;
  // ---- grass and flowers ----
  // Where creatures walk the grass stays low: it hides their feet and not their faces.
  const walked = (z: number) => z > (deep ? -2.6 : -1.25) && z < 1.6;
  // In winter only a few blades look out of the snow, and here and there a snowdrop.
  const some = (n: number, inSnow: number) => Math.round(n * (snow ? inSnow : 1));
  g.sow(some(1750, 0.22), { ...area, back: -3.4, front: 3.7 }, (x, z) => [pick(kit.tuft), { size: between(0.7, 1.3) * (walked(z) ? 0.68 : z > 1 ? 0.8 : 1), loose: 0.4, tint: big.tinted(between(0.86, 1.06)) }]);
  g.sow(some(380, 0), { ...area, back: 1.0, front: 3.9 }, () => [pick(kit.clover), { size: between(0.8, 1.3), loose: 0.1 }]);
  g.sow(some(100, 0.35), { ...area, back: 1.3, front: 2.7 }, () => [pick([...kit.daisy, ...kit.poppy]), { size: between(0.5, 0.8), loose: 0.35 }]);
  g.sow(some(235, 0.3), { ...area, back: -3, front: -0.3 }, (x, z) => (walked(z) && luck() < 0.75 ? null : [pick([...kit.daisy, ...kit.daisy, ...kit.bell, ...kit.poppy]), { size: between(0.8, 1.25), loose: 0.35 }]));

  if (season === 'summer') {
    // Ripe fruit in every tree: at the lower edge of a bunch of leaves, where it can be seen.
    const ripe = [small.fruit('#d8443c', 0.085), small.fruit('#f0a23c', 0.08), small.fruit('#8f5fb8', 0.07), small.fruit('#e9c84a', 0.085, true)];
    const hang = (bunches: readonly (readonly [number, number, number, number])[], kinds: number[], each: number) => {
      for (const [x, y, z, size] of bunches)
        for (let i = 0; i < each; i++) g.put(ripe[pick(kinds)], x + (i - (each - 1) / 2) * size * 0.3 + between(-0.08, 0.08), z + 0.06 + i * 0.01, { y: y - size * between(0.02, 0.24), size: between(0.95, 1.3), loose: 0.05, hangs: true, large: true, flip: luck() < 0.5 });
    };
    hang([[3.4, 2.75, -1.9, 1.25], [4.15, 3.1, -1.6, 1.45], [4.75, 3.4, -1.9, 1.5], [5.4, 3.15, -1.6, 1.4], [5.95, 2.9, -1.95, 1.15], [3.75, 2.5, -1.4, 0.85], [5.05, 2.75, -1.4, 0.95]], [0], 2);
    hang([[9.35, 2.85, -2.1, 1.25], [10, 3.2, -1.8, 1.45], [10.6, 3.5, -2.1, 1.5], [11.25, 3.2, -1.8, 1.4], [11.85, 2.95, -2.1, 1.15], [9.8, 2.65, -1.6, 0.85], [11.05, 2.8, -1.6, 0.9]], [3, 3, 1], 2);
    hang([[-5.3, 6.1, -2.5, 1.7], [-0.3, 6.15, -2.55, 1.8], [0.8, 5.5, -2.45, 1.6], [1.65, 4.6, -2.35, 1.4], [1.75, 3.75, -1.9, 1.15], [-5.55, 5.2, -2.15, 1.25], [-5.8, 2.75, -2.2, 1.2], [-5.75, 2.2, -1.9, 0.9]], [1, 1, 2], 2);
    // some of it has fallen down, and sunflowers look over the bank
    for (const [x, z, k] of [[4.0, -1.35, 0], [5.45, -1.05, 0], [0.7, 1.75, 0], [9.6, -1.4, 3], [11.6, -1.3, 1], [-1.2, 1.7, 1]] as const) g.put(ripe[k], x, z, { y: 0.17, size: 0.95, flip: luck() < 0.5 });
    const sun = [small.flower(luck, { color: '#f6b92e', middle: '#6b4326', petals: 15, high: 0.95, long: 0.13, wide: 0.034 }), small.flower(luck, { color: '#ffcf4a', middle: '#5a3a24', petals: 14, high: 0.75, long: 0.12, wide: 0.034 })];
    const back = bankOf(place);
    for (const x of [-10.9, -10.4, 1.4, 1.9, 2.3, 6.1, 6.6, 12.9, 13.4]) g.put(pick(sun), x + between(-0.1, 0.1), x > -1 && back ? -4.95 : -2.2, { y: x > -1 && back ? back.height : 0, size: between(1, 1.35), loose: 0.12, flip: luck() < 0.5 });
  }
  if (season === 'autumn') for (let i = 0; i < 420; i++) g.put(pick(kit.fallen), between(area.left, area.right), between(-2.6, 3.4), { size: between(0.7, 1.2), flip: luck() < 0.5 });
  if (season === 'spring') for (let i = 0; i < 420; i++) g.put(pick(kit.fallen), i % 3 ? (i % 2 ? 4.6 : 10.6) + between(-2.8, 2.8) : between(area.left, area.right), between(-2.6, 2.6), { size: between(0.4, 0.7), flip: luck() < 0.5 });

  plantFront(g, place, kit);
  const bank = raiseBank(g, place, kit);

  yield;
  // ---- right in front of the lens: only to be seen blurred ----
  const front = new Garden(place, 5);
  for (const [x, what, size] of [[-13.2, 'broad', 1.2], [-12.8, 'daisy', 1.5], [-10.9, 'fern', 1.2], [10.6, 'bell', 1.3], [10.95, 'fern', 1.2], [13, 'poppy', 1.4], [13.4, 'broad', 1.15], [-8.7, 'fern', 1.3], [-8.2, 'bell', 1.2], [-5.6, 'daisy', 1.5], [-5.3, 'fern', 1.15], [-2.2, 'poppy', 1.2], [-1.9, 'broad', 1.1], [1.4, 'fern', 1.2], [1.75, 'daisy', 1.5], [4.2, 'bell', 1.3], [4.5, 'broad', 1.1], [7.6, 'poppy', 1.3], [8.1, 'fern', 1.3]] as const)
    if (!hasPool(place) || Math.abs(x - POOL.x) > 2.6) front.put(kit[what][0], x, 3.7 + front.luck() * 0.4, { y: -0.12, size, loose: 0.12, tint: big.tinted(0.62), flip: front.luck() < 0.5 });

  const keeper = keeperOf(place), man = snow && place.snowman ? growingSnowman(place.snowman) : null;
  return {
    still: g.meshes(),
    moves: keeper.map((k) => k.move),
    ...(man && { snowman: man.show }),
    loose: [
      ...(man ? [man.group] : []),
      ...keeper.map((k) => k.group),
      water(POND),
      fall({ x: -7.92, z: -4.85, wide: 0.75, high: 1.5 }),
      water(PUDDLE),
      ...(hasPool(place) ? [water(POOL)] : []),
      ...['jetty', 'loft', 'hollow', 'tree-top'].flatMap((id) => floor(id, 'planks')),
      ...['ledge', 'log', 'island', 'stone-1', 'stone-2', 'stone-3', 'stone-4', 'branch-low', 'branch-long', 'branch-high'].flatMap((id) => floor(id, 'moss')),
      ...bank.floors,
      ...(place.points.some((p) => p.kind === 'portal' && p.id === 'stone-ring') ? [shimmer(5.7, 0, -1.6, 0.95, ['#8f7fe0', '#7fd0f0'])] : []),
    ],
    cards: farAway(kit),
    front: front.meshes(),
    air: new Air({ left: -13.5, right: 13.5 }, { blossomAt: 4.6, autumnAt: 10.6, season }),
    lanterns: [
      ...bank.lanterns,
      { x: 0.72, y: 3.5, z: -1.95, size: 0.95 }, // on the branch of the old tree
      { x: 8.38, y: 1.66, z: -0.3, size: 0.72 }, // on the post
      { x: -6, y: 1.63, z: -1.85, size: 0.62 }, // on its post at the end of the jetty
      { x: 3.85, y: 2.4, z: -1.65, size: 0.78, paper: '#ffb0a0' }, // in the blossom
      { x: -5, y: 2.12, z: -1.95, size: 0.7 }, // under its low branch
      { x: -4.75, y: 4.88, z: -1.95, size: 0.8 }, // and under the high one
      { x: -11.55, y: 2.3, z: -0.95, size: 0.8, paper: '#cfe8a0' }, // in the willow
      { x: 11.35, y: 2.5, z: -1.75, size: 0.85 }, // in the maple
    ],
    look: (hour) => inSeason(hourLook(hour), season),
    lamps: [
      { x: -2.8, y: 0.8, z: -2.1, color: '#ff9a45', strength: 0.95 }, // in the hollow
      { x: 8.2, y: 0.6, z: -0.4, color: '#7fd0e8', strength: 0.4 }, // the crystals
    ],
  };
}

/** What there is only in the snow: drifts, icicles, firs on the bank, and somebody made of snow. */
function winterThings(g: Garden, place: Place, kit: Kit): void {
  const { luck, between, pick } = g, flip = () => luck() < 0.5, bank = bankOf(place)?.height ?? 0;
  const mounds = [small.drift(0.6, 0.2, 1), small.drift(0.95, 0.26, 2), small.drift(0.42, 0.15, 3)];
  // where the wind leaves it: at the feet of trees and stones, along the foot of the bank, and in front
  for (const [x, z, k] of [[-13.6, -0.95, 1], [-11.4, -1.35, 0], [-4.75, -0.95, 0], [-1.75, -1.5, 1], [1.4, -0.42, 2], [3.6, -1.7, 1], [5.3, -1.95, 2], [6.45, -0.42, 2], [9.75, -1.85, 0], [11.4, -1.9, 1], [13.6, -0.7, 0], [-9.6, 2.0, 1], [-7.2, 2.7, 0], [-1.0, 2.6, 1], [0.6, 3.1, 0], [5.3, 2.85, 1], [7.5, 2.5, 0], [10.7, 2.7, 1], [13.1, 2.9, 1], [-12.2, 2.9, 1]] as const) g.put(mounds[k], x, z, { flip: flip(), size: between(0.85, 1.2) });
  if (bank) for (let x = -0.6; x < 13.6; x += 1.7) if (x < 6.2 || x > 8.4) g.put(pick(mounds), x + between(-0.4, 0.4), -2.7, { size: between(0.7, 1), flip: flip() });
  // Evergreens where in summer there are only bushes.
  const firs = [small.fir(luck, 3.1), small.fir(luck, 2.3), small.fir(luck, 3.7)];
  for (const [x, z, k] of [[-14.6, -2.5, 2], [-10.6, -3.6, 1], [1.8, -5.3, 1], [3, -5.7, 0], [7, -5.4, 0], [8.2, -5.8, 1], [12.4, -5.5, 2], [13.8, -5.2, 1], [15, -2, 0]] as const) g.put(firs[k], x, z, { y: z < -5 ? bank - 0.05 : -0.05, large: true, flip: flip() });
  // Icicles under the tree house, the branches, the ledge and the shelf.
  const ice = [small.icicles(1.1, 0.3, 1), small.icicles(0.7, 0.52, 12), small.icicles(1.5, 0.24, 23), small.icicles(0.45, 0.66, 34), small.icicles(0.9, 0.38, 45)];
  for (const [x, y, z, k] of [[-1.45, 1.06, -0.41, 0], [0.05, 1.06, -0.41, 4], [-5.0, 2.14, -1.66, 3], [-4.35, 2.14, -1.66, 4], [-1.2, 3.58, -1.66, 1], [-0.1, 3.58, -1.66, 2], [0.8, 3.58, -1.66, 3], [-4.6, 4.93, -1.66, 1], [-3.85, 4.93, -1.66, 0]] as const) if (place.patches.some((p) => p.id === 'branch-low') || y < 2) g.put(ice[k], x, z, { y, hangs: true });
  if (!place.snowman) g.put(small.snowman(), -3.1, 2.15, { size: 1.05 }); // the older glade has one that simply stands there
  g.put(pick(kit.tuft), -3.4, 2.2, { size: 0.7, loose: 0.3 });
}

/** The one that they build themselves: a drawing for each stage, made when it is first needed. It throws no shadow. */
function growingSnowman(at: { x: number; z: number }): { group: THREE.Group; show: (stage: number) => void } {
  const group = new THREE.Group(), made = new Map<number, THREE.Mesh>();
  return {
    group,
    show(stage) {
      if (stage && !made.has(stage)) {
        const mesh = letGo(new Still().add(small.snowman(stage), { x: at.x, y: -0.012, z: at.z, size: 1.05 }).mesh());
        made.set(stage, mesh);
        group.add(mesh);
      }
      for (const [k, mesh] of made) mesh.visible = k === stage;
    },
  };
}

/** One drawing of every kind, or a few that differ: the copies are what makes a place full. */
export function plantsFor(luck: () => number) {
  const { look, season } = now, snow = season === 'winter';
  return whenAsked({
    tuft: () => Array.from({ length: 7 }, (_, i) => small.tuft(luck, 0.17 + i * 0.02, 4 + (i % 3))),
    fern: () => [small.fern(luck), small.fern(luck, 0.72)],
    broad: () => [small.broad(luck), small.broad(luck, 0.55)],
    clover: () => [small.clover(luck), small.clover(luck), small.clover(luck)],
    daisy: () => [small.daisy(luck, look.daisy[0]), small.daisy(luck, look.daisy[1], 0.24), small.daisy(luck, look.daisy[2], 0.27)],
    bell: () => [small.bell(luck, look.bell[0]), small.bell(luck, look.bell[1], 0.42)],
    poppy: () => [small.poppy(luck, look.poppy[0]), small.poppy(luck, look.poppy[1], 0.27)],
    mushroom: () => [small.mushroom(luck), small.mushroom(luck, '#d9694f', 0.27), small.mushroom(luck, '#e2a24e', 0.16)],
    stone: () => [small.stone(luck, 0.34), small.stone(luck, 0.22), small.stone(luck, 0.15, false)],
    bush: () => [small.bush(luck, 0.75), small.bush(luck, 0.9, GREEN.deep, '#d8506a'), small.bush(luck, 0.7, GREEN.teal)],
    leaves: () => look.crown.map((c, i) => small.leaves(luck, [0.75, 0.8, 0.7][i], colourOf(c), snow)),
    blossom: () => look.blossom.map((c) => small.leaves(luck, 0.75, colourOf(c))),
    autumn: () => look.maple.map((c) => small.leaves(luck, 0.75, colourOf(c), snow)),
    fallen: () => look.fallen.map((c) => small.fallenLeaf(colourOf(c))),
    reeds: () => [small.reeds(luck), small.reeds(luck, 0.95)],
    lily: () => [small.lily(luck), small.lily(luck, false)],
    fir: () => (snow ? [small.fir(luck, 3.2), small.fir(luck, 2.6), small.fir(luck, 1.5)] : null), // the wood behind is of these in winter
    post: () => big.post(1.14),
    trunk: () => big.farTrunk(),
    mossBed: () => sketch([small.moss([[-0.62, 0.02], [-0.5, 0.12], [0, 0.17], [0.5, 0.12], [0.62, 0.02], [0.4, -0.05], [-0.4, -0.05]], 0.2, 9)]),
  });
}
/** Each is drawn only when somebody asks for it, and only once: no place needs them all, and drawing takes time. */
function whenAsked<T extends Record<string, () => unknown>>(make: T): { [K in keyof T]: ReturnType<T[K]> } {
  const kept: Record<string, unknown> = {};
  return Object.defineProperties({}, Object.fromEntries(Object.entries(make).map(([key, draw]) => [key, { enumerable: true, get: () => (kept[key] ??= draw()) }]))) as { [K in keyof T]: ReturnType<T[K]> };
}
export type Kit = ReturnType<typeof plantsFor>;

/** Hills, a wood and a hedge, each drawn once on a card. The blur hides that they are flat. */
export function farAway(kit: Kit): DrawnOnce[] {
  const g = new Garden({ id: 'far', name: 'far', patches: [], joins: [], blocks: [], points: [] }, 23);
  const { between, luck, pick } = g;
  const layer = (z: number, half: number, high: number, sharp: number, fill: (add: (d: Drawing, x: number, y: number, size: number, dim?: number, deep?: number) => void) => void) => {
    const still = new Still();
    fill((d, x, y, size, dim = 0.8, deep = luck() * 3) => still.add(d, { x, y, z: -deep, size, flip: luck() < 0.5, tint: big.tinted(dim) }));
    return new DrawnOnce([letGo(still.mesh({ far: true }))], { left: -half, right: half, low: -0.6, high, z, sharp });
  };
  return [
    layer(-17, 27, 6, 34, (add) => {
      if (kit.fir) for (let x = -27; x < 27; x += 1.5) add(pick(kit.fir), x + between(-0.6, 0.6), -0.3, between(1.5, 2.3), 0.9);
      else for (let x = -27; x < 27; x += 1.1) add(pick(kit.bush), x + between(-0.5, 0.5), between(-0.3, 1.4), between(2.4, 4.2));
    }),
    layer(-10, 21.5, 7.5, 56, (add) => {
      if (kit.fir) {
        for (let x = -21; x < 21; x += 1.25) add(pick(kit.fir), x + between(-0.5, 0.5), -0.15, between(1.25, 1.95), 0.9, luck() * 2);
        return;
      }
      for (let x = -21; x < 21; x += 1.9) {
        const at = x + between(-0.6, 0.6), size = between(0.95, 1.25);
        add(kit.trunk, at, -0.05, size, 0.85, 2);
        for (const [dx, dy] of [[0, 0.1], [-0.6, -0.45], [0.6, -0.4]]) add(pick(kit.leaves), at + dx, 5 * size + dy, between(1.8, 2.3), 0.86, 1.5); // from far away one sees the tops
      }
      const tops = now.season === 'spring' ? [...kit.leaves, ...kit.blossom] : kit.leaves; // in spring the wood blossoms here and there
      for (let i = 0; i < 82; i++) add(pick(tops), between(-21.5, 21.5), between(3.6, 5.4), between(1.7, 2.6), 0.86, 1);
      for (let x = -21; x < 21; x += 1.5) if (luck() < 0.8) add(pick(kit.bush), x + between(-0.5, 0.5), -0.2, between(1.3, 2.1), 0.8, 0);
    }),
    layer(-6, 18.5, 3, 90, (add) => {
      for (let x = -18; x < 18; x += 1.35) if (luck() < 0.72) add(pick(kit.bush), x + between(-0.4, 0.4), -0.08, between(1, 1.6), 0.9, 1);
      for (let i = 0; i < 64; i++) add(pick(kit.fir ? [...kit.fir.slice(1), ...kit.fern] : [...kit.fern, ...kit.broad, ...kit.poppy, ...kit.bell]), between(-18, 18), -0.05, between(1.1, 1.7), 0.9, 0);
    }),
  ];
}
