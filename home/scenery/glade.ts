// The lantern glade: which drawing stands where. The places that creatures use are in home/places/glade.json; if one of them
// moves, what belongs to it has to move here too.
//
//   far left        left            middle          right               far right
//   pond, jetty     old tree, loft  bush, toadstool blossom tree, nest  ledge, crystals, gate
import { DrawnOnce, Still, colourOf, sketch } from '../../draw/ink/index.ts';
import type { Drawing } from '../../draw/ink/index.ts';
import * as THREE from 'three';
import type { Place } from '../../shared/place.ts';
import { Air } from './air.ts';
import { Garden } from './garden.ts';
import { fall, floorOf, water } from './grounds.ts';
import * as big from './landmarks.ts';
import * as small from './plants.ts';
import { GREEN } from './plants.ts';

export type Hanging = { x: number; y: number; z: number; size: number; paper?: string }; // a lantern on its hook
export type Lamp = { x: number; y: number; z: number; color: string; strength: number };
export type Built = {
  still: THREE.Mesh[]; // throws shadows
  loose: THREE.Object3D[]; // water, floors, and whatever else is in the scene
  cards: DrawnOnce[]; // far away, drawn once
  front: THREE.Mesh[]; // right in front of the lens
  air: Air;
  lanterns: Hanging[];
  lamps: Lamp[]; // light without a lantern of its own
};

const POND = { x: -7, z: -2.95, wide: 2.35, deep: 2.2 };
const inPond = (x: number, z: number) => Math.hypot((x - POND.x) / (POND.wide + 0.1), (z - POND.z) / (POND.deep + 0.05)) < 1;

export function buildGlade(place: Place): Built {
  const g = new Garden(place, 11, inPond);
  const { luck, between, pick } = g;
  const kit = plantsFor(luck);
  const patch = (id: string) => place.patches.find((p) => p.id === id)!;
  const area = { left: -10.5, right: 10.5 };

  // ---- the pond ----
  g.put(big.spring(), -7.9, -4.95, { size: 1.15 });
  for (const [x, z, size] of [[-9.4, -1.3, 1], [-9.1, -0.95, 0.85], [-8.85, -0.8, 0.7], [-4.75, -2, 1], [-4.9, -1.45, 0.75], [-5.4, -4.5, 1.1], [-9.6, -3.4, 1.1]]) g.put(pick(kit.reeds), x, z, { size, loose: 0.1 });
  for (const [x, z, k] of [[-8.2, -2.2, 0], [-5.7, -2.6, 1], [-7.5, -3.5, 1], [-6, -1.6, 0]]) g.put(kit.lily[k], x, z, { y: 0.01, flip: luck() < 0.5 });
  for (const [x, z, size] of [[-8.5, -0.82, 0.8], [-5.75, -0.86, 0.7], [-7.45, -0.7, 0.5], [-9.5, -2.4, 1.3], [-4.6, -3.1, 1.2]]) g.put(pick(kit.stone), x, z, { size, flip: luck() < 0.5 });
  g.put(big.plankEdge(0.72), -6.75, -0.6, { y: 0.14 });
  for (const x of [-7.08, -6.42]) for (const z of [-0.62, -1.78]) g.put(kit.pile, x, z, { y: -0.12 });

  // ---- the old tree and its loft ----
  g.put(big.shelf(), -5.2, -0.85, { size: 0.95 });
  g.put(kit.stone[0], -4.1, -0.48, { size: 1.25 }).put(kit.stone[1], -4.52, -0.42, { size: 0.9, flip: true });
  g.put(big.oldTree(), -2.8, -2.05, { size: 1.02 });
  for (const [x, y, z, size, k] of [[-4.55, 3.1, -2.3, 1.5, 0], [-3.65, 3.55, -1.9, 1.5, 1], [-2.75, 3.8, -2.3, 1.6, 0], [-1.85, 3.6, -1.8, 1.4, 2], [-0.85, 3.4, -2, 1.3, 0], [-0.1, 3.05, -2.1, 1.1, 1], [-4.15, 2.75, -1.5, 1.1, 2], [0.25, 3.5, -2.4, 1.3, 2], [-3.25, 3.25, -1.3, 1.15, 0]])
    g.put(kit.leaves[k], x, z, { y, size, loose: 0.02, hangs: true, flip: luck() < 0.5 });
  g.put(big.plankEdge(1.36), -0.9, -0.48, { y: 1.15 });
  g.put(big.loftHut(1.3, 0.98), -0.9, -1.13, { y: 1.13 });
  for (const [x, long, seed] of [[-1.5, 0.5, 1], [-1.34, 0.28, 2], [-0.42, 0.34, 3], [-0.26, 0.6, 4], [-0.6, 0.2, 5]]) g.put(big.vine(long, seed), x, -0.455, { y: 1.12, loose: 0.25, hangs: true });
  for (const x of [-1.5, -0.3]) g.put(kit.post, x, -0.5).put(kit.post, x + 0.04, -1.08, { tint: big.tinted(0.7) });
  g.put(big.ladder(1.15), -0.9, -0.44);

  // ---- the middle ----
  g.put(kit.bush[1], 0.95, -0.5, { size: 0.64, loose: 0.03 });
  g.put(big.flatStone(), 1.75, -1.3);
  g.put(big.toadstool(0.5, 1.12), 2.5, -0.28);

  // ---- under the blossom ----
  g.put(big.blossomTree(), 4.75, -1.75, { size: 1.05 });
  for (const [x, y, z, size, k] of [[3.4, 2.75, -1.9, 1.25, 0], [4.15, 3.1, -1.6, 1.45, 1], [4.75, 3.4, -1.9, 1.5, 0], [5.4, 3.15, -1.6, 1.4, 1], [5.95, 2.9, -1.95, 1.15, 0], [3.75, 2.5, -1.4, 0.85, 1], [5.05, 2.75, -1.4, 0.95, 0]])
    g.put(kit.blossom[k], x, z, { y, size, loose: 0.02, hangs: true, flip: luck() < 0.5 });
  g.put(kit.mossBed, 3.45, -0.98, { size: 1.1 });
  g.put(big.nest(), 4.45, -0.68, { size: 1.15, y: 0 });
  for (const dx of [-0.52, 0.55, -0.38, 0.42]) g.put(pick(kit.tuft), 4.45 + dx, -0.6, { size: 0.9, loose: 0.3 });
  g.put(big.stoneRing(), 5.7, -1.4, { size: 0.95 });

  // ---- the ledge ----
  g.put(big.ledge(1.5, 0.55), 7.35, -0.43);
  g.put(big.crystals(), 8.25, -0.75, { size: 1.25 }).put(big.crystals('#c9a6ee'), 6.38, -0.95, { size: 0.9, flip: true }).put(big.crystals('#9fe0c8'), 8.02, -1.35, { y: 0.55, size: 0.95 });
  for (let x = 6.55; x < 8; x += 0.16) g.put(pick(kit.tuft), x, -1.32, { y: 0.54, size: between(0.6, 0.95), loose: 0.4 });
  for (const [x, z] of [[6.72, -0.42], [6.5, -0.38], [8.12, -0.36], [7.9, -0.4]]) g.put(pick(kit.tuft), x, z, { size: 0.8, loose: 0.4 });
  g.put(big.lanternPost(), 8.0, -0.32);
  g.put(big.gate(), 8.8, -0.36);

  // ---- the bank behind: bushes, stones, mushrooms, ferns ----
  for (const [x, z, size, k] of [[-10.2, -2.1, 1.5, 1], [-4.9, -2.6, 1.25, 2], [-0.4, -3.3, 1.2, 2], [0.8, -2.9, 1.3, 0], [2.1, -2.7, 1.45, 1], [3.2, -3.4, 1.4, 2], [6.7, -2.8, 1.5, 0], [7.9, -2.4, 1.4, 2], [9.4, -1.7, 1.5, 1], [10.3, -0.9, 1.4, 0], [-10.6, -0.9, 1.3, 0]])
    g.put(kit.bush[k], x, z, { size, loose: 0.02, y: -0.05, flip: luck() < 0.5 });
  for (const [x, z, size, k] of [[-1.25, -1.5, 1.2, 0], [-1.0, -1.42, 0.9, 2], [1.35, -1.75, 1.5, 1], [1.6, -1.68, 1.1, 0], [3.0, -1.4, 1.2, 2], [5.05, -1.25, 0.9, 1], [6.4, -1.6, 1.3, 0], [-4.45, -1.35, 1.3, 1], [0.35, -1.45, 1.1, 2], [9.2, -0.7, 1.2, 0]])
    g.put(kit.mushroom[k], x, z, { size, flip: luck() < 0.5 });
  for (const [x, z, size] of [[-1.4, -1.9, 1], [-4.3, -1.7, 1.1], [0.2, -2.2, 1.1], [2.75, -1.9, 1.1], [3.9, -2.1, 1.2], [6.3, -2.1, 1.1], [9.0, -1.05, 1], [7.1, -1.75, 1.2]])
    g.put(pick([...kit.fern, ...kit.fern, ...kit.broad]), x, z, { size, loose: 0.12, y: -0.03, flip: luck() < 0.5 });

  // ---- grass and flowers ----
  // Where creatures walk the grass stays low: it hides their feet and not their faces.
  const walked = (z: number) => z > -1.2 && z < 1.1;
  g.sow(1000, { ...area, back: -3.4, front: 2.6 }, (x, z) => [pick(kit.tuft), { size: between(0.7, 1.3) * (walked(z) ? 0.72 : z > 1 ? 0.8 : 1), loose: 0.4, tint: big.tinted(between(0.86, 1.06)) }]);
  g.sow(190, { ...area, back: 1.0, front: 2.9 }, () => [pick(kit.clover), { size: between(0.8, 1.3), loose: 0.1 }]);
  g.sow(60, { ...area, back: 1.15, front: 2.6 }, () => [pick([...kit.daisy, ...kit.poppy]), { size: between(0.5, 0.8), loose: 0.35 }]);
  g.sow(150, { ...area, back: -3, front: -0.3 }, (x, z) => (walked(z) && luck() < 0.75 ? null : [pick([...kit.daisy, ...kit.daisy, ...kit.bell, ...kit.poppy]), { size: between(0.8, 1.25), loose: 0.35 }]));

  // ---- right in front of the lens: only to be seen blurred ----
  const front = new Garden(place, 5);
  for (const [x, what, size] of [[-8.7, 'fern', 1.3], [-8.2, 'bell', 1.2], [-5.6, 'daisy', 1.5], [-5.3, 'fern', 1.15], [-2.2, 'poppy', 1.2], [-1.9, 'broad', 1.1], [1.4, 'fern', 1.2], [1.75, 'daisy', 1.5], [4.2, 'bell', 1.3], [4.5, 'broad', 1.1], [7.6, 'poppy', 1.3], [8.1, 'fern', 1.3]] as const)
    front.put(kit[what][0], x, 3.7 + front.luck() * 0.4, { y: -0.12, size, loose: 0.12, tint: big.tinted(0.62), flip: front.luck() < 0.5 });

  return {
    still: g.meshes(),
    loose: [
      water(POND),
      fall({ x: -7.92, z: -4.85, wide: 0.75, high: 1.5 }),
      floorOf(patch('jetty').corners, 0.14, 'planks'),
      floorOf(patch('loft').corners, 1.15, 'planks'),
      floorOf(patch('ledge').corners, 0.55, 'moss'),
    ],
    cards: farAway(kit),
    front: front.meshes(),
    air: new Air({ left: -9, right: 9 }, { blossomAt: 4.6 }),
    lanterns: [
      { x: -0.25, y: 2.72, z: -1.9, size: 1 }, // on the branch of the old tree
      { x: 8.38, y: 1.66, z: -0.3, size: 0.72 }, // on the post
      { x: -6.36, y: 1.42, z: -1.8, size: 0.6 }, // at the end of the jetty
      { x: 3.85, y: 2.4, z: -1.65, size: 0.78, paper: '#ffb0a0' }, // in the blossom
      { x: 1.15, y: 2.95, z: -3.1, size: 0.9 }, // farther back
    ],
    lamps: [
      { x: -2.8, y: 0.7, z: -1.4, color: '#ff9a45', strength: 0.9 }, // out of the hollow
      { x: 8.2, y: 0.6, z: -0.4, color: '#7fd0e8', strength: 0.4 }, // the crystals
    ],
  };
}

/** One drawing of every kind, or a few that differ: the copies are what makes a place full. */
export function plantsFor(luck: () => number) {
  const blossom = [colourOf('#f0a9c0'), colourOf('#f7cbd8')];
  return {
    tuft: Array.from({ length: 7 }, (_, i) => small.tuft(luck, 0.17 + i * 0.02, 4 + (i % 3))),
    fern: [small.fern(luck), small.fern(luck, 0.72)],
    broad: [small.broad(luck), small.broad(luck, 0.55)],
    clover: [small.clover(luck), small.clover(luck), small.clover(luck)],
    daisy: [small.daisy(luck), small.daisy(luck, '#f7e6f2', 0.24), small.daisy(luck, '#ffdf8a', 0.27)],
    bell: [small.bell(luck), small.bell(luck, '#a78be0', 0.42)],
    poppy: [small.poppy(luck), small.poppy(luck, '#e98fae', 0.27)],
    mushroom: [small.mushroom(luck), small.mushroom(luck, '#d9694f', 0.27), small.mushroom(luck, '#e2a24e', 0.16)],
    stone: [small.stone(luck, 0.34), small.stone(luck, 0.22), small.stone(luck, 0.15, false)],
    bush: [small.bush(luck, 0.75), small.bush(luck, 0.9, GREEN.deep, '#d8506a'), small.bush(luck, 0.7, GREEN.teal)],
    leaves: [small.leaves(luck, 0.75), small.leaves(luck, 0.8, GREEN.deep), small.leaves(luck, 0.7, GREEN.light)],
    blossom: blossom.map((c) => small.leaves(luck, 0.75, c)),
    reeds: [small.reeds(luck), small.reeds(luck, 0.95)],
    lily: [small.lily(luck), small.lily(luck, false)],
    post: big.post(1.14),
    pile: big.post(0.42),
    trunk: big.farTrunk(),
    mossBed: sketch([small.moss([[-0.62, 0.02], [-0.5, 0.12], [0, 0.17], [0.5, 0.12], [0.62, 0.02], [0.4, -0.05], [-0.4, -0.05]], 0.2, 9)]),
  };
}
export type Kit = ReturnType<typeof plantsFor>;

/** Hills, a wood and a hedge, each drawn once on a card. The blur hides that they are flat. */
export function farAway(kit: Kit): DrawnOnce[] {
  const g = new Garden({ id: 'far', name: 'far', patches: [], joins: [], blocks: [], points: [] }, 23);
  const { between, luck, pick } = g;
  const layer = (z: number, half: number, high: number, sharp: number, fill: (add: (d: Drawing, x: number, y: number, size: number, dim?: number, deep?: number) => void) => void) => {
    const still = new Still();
    fill((d, x, y, size, dim = 0.8, deep = luck() * 3) => still.add(d, { x, y, z: -deep, size, flip: luck() < 0.5, tint: big.tinted(dim) }));
    return new DrawnOnce([still.mesh({ far: true })], { left: -half, right: half, low: -0.6, high, z, sharp });
  };
  return [
    layer(-17, 21, 6, 34, (add) => {
      for (let x = -21; x < 21; x += 1.1) add(pick(kit.bush), x + between(-0.5, 0.5), between(-0.3, 1.4), between(2.4, 4.2));
    }),
    layer(-10, 16.5, 7.5, 56, (add) => {
      for (let x = -16; x < 16; x += 1.9) add(kit.trunk, x + between(-0.6, 0.6), -0.05, between(0.95, 1.25), 0.85, 2);
      for (let i = 0; i < 62; i++) add(pick(kit.leaves), between(-16.5, 16.5), between(3.6, 5.4), between(1.7, 2.6), 0.86, 1);
      for (let x = -16; x < 16; x += 1.5) if (luck() < 0.8) add(pick(kit.bush), x + between(-0.5, 0.5), -0.2, between(1.3, 2.1), 0.8, 0);
    }),
    layer(-6, 13.5, 3, 90, (add) => {
      for (let x = -13; x < 13; x += 1.35) if (luck() < 0.72) add(pick(kit.bush), x + between(-0.4, 0.4), -0.08, between(1, 1.6), 0.9, 1);
      for (let i = 0; i < 46; i++) add(pick([...kit.fern, ...kit.broad, ...kit.poppy, ...kit.bell]), between(-13, 13), -0.05, between(1.1, 1.7), 0.9, 0);
    }),
  ];
}
