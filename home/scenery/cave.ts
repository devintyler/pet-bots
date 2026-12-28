// The crystal cave: which drawing stands where. The places that creatures use are in home/places/glade-deep.json (the area
// `cave`); if one of them moves, what belongs to it has to move here too. All x are counted from the middle of the cave.
//
//   far left     left                 middle                          right                  far right
//   stone ring   burrow, balcony      hall with the great crystal     bridge, terraces       burrow
//   down in front: mushroom grove, springy mushroom | pool under the waterfall | ferns, the puddle where it drips
import * as THREE from 'three';
import { DrawnOnce, LIGHT, Still, hourLook, mixLooks, randomFrom, smooth } from '../../draw/ink/index.ts';
import type { Drawing, HourLook, Put } from '../../draw/ink/index.ts';
import type { Place } from '../../shared/place.ts';
import { many } from './air.ts';
import type { Airs } from './air.ts';
import { Garden } from './garden.ts';
import { plantsFor } from './glade.ts';
import type { Built } from './glade.ts';
import { fall, floorOf, water } from './grounds.ts';
import * as big from './landmarks.ts';
import { shimmer } from './portal.ts';
import * as rock from './rocks.ts';
import { letGo } from './thrift.ts';

const FLOOR = 0.5; // the height of the main path
const BLUE = '#6fc8f0', VIOLET = '#b49af0', AMBER = '#ffb765', ROSE = '#f0a8d0', MINT = '#8fe6cf';

// The cave has a light of its own. It comes from the great crystal at the back, so everybody has a bright rim. By day the
// crystal is wide awake; at night it sleeps, and the lanterns and small crystals do the rest.
const AWAKE: HourLook = {
  sun: [0.12, 0.72, -0.3], sunColor: [0.78, 0.62, 0.62], sky: [0.42, 0.4, 0.58], ground: [0.3, 0.25, 0.32], fill: 0.27, rim: 1.25, mist: [0.19, 0.14, 0.27],
  skyTop: [0.07, 0.05, 0.15], skyLow: [0.2, 0.14, 0.26], skyGlow: [0.86, 0.56, 0.4], stars: 0, lamps: 1.15, warmth: 0.08, exposure: 1.05,
};
const ASLEEP: HourLook = {
  ...AWAKE, sunColor: [0.3, 0.27, 0.42], sky: [0.23, 0.23, 0.4], ground: [0.14, 0.13, 0.21], fill: 0.15, mist: [0.13, 0.11, 0.24],
  skyTop: [0.03, 0.03, 0.09], skyLow: [0.16, 0.13, 0.26], skyGlow: [0.42, 0.32, 0.46], lamps: 1.6, warmth: -0.02, exposure: 1.14,
};
const caveLook = (hour: number): HourLook => mixLooks(AWAKE, ASLEEP, smooth(0.6, 1.7, hourLook(hour).lamps));

/** In steps, like the glade. */
export function* buildCave(place: Place): Generator<void, Built> {
  const patch = (id: string) => place.patches.find((p) => p.id === id);
  const area = place.areas!.find((a) => a.id === 'cave')!, X = (area.left + area.right) / 2;
  const g = new Garden({ ...place, points: [], joins: [], blocks: [] }, 41);
  const { luck, between, pick } = g, flip = () => luck() < 0.5;
  const kit = plantsFor(randomFrom(17));
  const put = (d: Drawing, x: number, z: number, more: Partial<Put> = {}) => void g.put(d, X + x, z, more);
  const up = (d: Drawing, x: number, z: number, more: Partial<Put> = {}) => put(d, x, z, { y: FLOOR - 0.012, ...more }); // on the main path

  const pillars: Drawing[] = [];
  for (const s of [1, 2, 3, 4]) { pillars.push(rock.pillar(7.2 / 2, (1.9 + (s % 3) * 0.35) / 2, s * 7)); yield; } // drawn at half their size, which is much quicker
  const cones = [0.7, 1.1, 1.6].map((l, i) => rock.stalactites(l, i * 5 + 2));
  const lids = [4, 9, 15].map((s) => rock.ceiling(3.4, s));
  yield;
  const boulders = [0.4, 0.55, 0.75].map((s, i) => rock.boulder(s, i * 3 + 5));
  const bare = [0.3, 0.45].map((s, i) => rock.boulder(s, i * 3 + 20, false));
  const spikes = [0.35, 0.6, 0.95].map((h, i) => rock.stalagmite(h, i + 3));
  const crystals = { blue: rock.bunch(BLUE, 1), violet: rock.bunch(VIOLET, 2), amber: rock.bunch(AMBER, 3), rose: rock.bunch(ROSE, 4), mint: rock.bunch(MINT, 5) };
  yield;
  const caps = [rock.glowcap('#59b8e8', 0.62, 1), rock.glowcap('#7fd6e8', 0.42, 2), rock.glowcap('#f2a765', 0.5, 3), rock.glowcap('#c79af0', 0.46, 4), rock.glowcap('#ffd9a0', 0.26, 5)];
  const shelves = [rock.wallCaps('#f2b173', 1), rock.wallCaps('#8fd0ea', 2)];
  const stairs = [0.44, 0.3, 0.16].map((high, i) => rock.slab(1.02 + i * 0.1, high, i + 1)); // the highest at the back

  yield;
  // ---- the walls: pillars side by side, with dark gaps between them ----
  const wall = [[-12.4, -1.9, 0, 0.8], [-10.9, -2.7, 1, 0.72], [-8.9, -3.1, 2, 0.75], [-5.5, -3.25, 0, 0.8], [-3.4, -3.3, 3, 0.85], [-2.55, -4.3, 1, 0.75], [1.9, -4.6, 2, 0.75], [4.0, -3.4, 0, 0.85], [6.3, -3.0, 3, 0.8], [7.4, -3.3, 1, 0.72], [10.9, -2.8, 2, 0.75], [12.5, -1.9, 1, 0.8]] as const;
  for (const [x, z, k, dim] of wall) put(pillars[k], x, z, { y: -0.1, size: 2, large: true, tint: big.tinted(dim), flip: flip() });
  for (let x = -13; x < 14; x += 2.7) {
    put(pick(lids), x + between(-0.3, 0.3), -2.6, { y: 5.9 + 0.5 * Math.cos(x * 0.3), tint: big.tinted(0.72), flip: flip() });
    put(pick(lids), x + 1.2, -1.2, { y: 6.9 + 0.3 * Math.cos(x * 0.4), tint: big.tinted(0.55), flip: flip() });
  }
  // Everything that hangs grows out of a piece of rock that comes down from the ceiling and hides its roots.
  const bosses = [rock.boss(1.0, 2.4, 3), rock.boss(1.45, 2.5, 8), rock.boss(0.75, 2.2, 13)];
  const hang = (d: Drawing, x: number, y: number, z: number, k: number, more: Partial<Put>) => {
    put(d, x, z, { y, ...more });
    put(bosses[k], x, z + 0.03, { y: y - 0.02, flip: flip(), tint: big.tinted(0.8) });
  };
  for (const [x, y, z, k] of [[-9.8, 5.9, -2.4, 2], [-7.2, 6.1, -2.2, 1], [-4.4, 6, -2.3, 0], [-1.9, 6.1, -2.6, 2], [-0.6, 6.2, -3.4, 1], [1.2, 6.2, -3.4, 2], [2.6, 6, -2.4, 1], [5.2, 6, -2.4, 2], [7.6, 6, -2.3, 0], [9.6, 5.9, -2.3, 2], [11.5, 6, -2, 1], [-11.6, 6, -2, 1]] as const) hang(cones[k], x, y, z, k === 2 ? 1 : k === 1 ? 0 : 2, { flip: flip(), tint: big.tinted(0.85) });
  for (const [x, y, z, c, size] of [[-8.5, 5.75, -2.1, 'blue', 1.9], [-5.8, 5.7, -2.2, 'violet', 1.2], [-3.1, 5.6, -2.4, 'blue', 1.5], [3.9, 5.6, -2.2, 'violet', 1.5], [6.5, 5.8, -2.1, 'blue', 1.3], [8.6, 5.7, -2.1, 'rose', 1.4], [10.6, 5.8, -2, 'blue', 2]] as const) hang(crystals[c], x, y, z, size > 1.4 ? 1 : 0, { size: -size, flip: flip() });
  // On the pillars, right against them: crystals in nests of rock, and mushrooms like shelves on the bark of a tree.
  const nests = [rock.outcrop(0.95, 4), rock.outcrop(0.8, 9)];
  for (const [p, y, c, size, dx] of [[1, 3.0, 'violet', 0.9, 0.1], [2, 3.7, 'amber', 0.75, 0], [4, 3.9, 'violet', 0.85, -0.05], [7, 3.9, 'rose', 0.8, 0], [8, 3.6, 'amber', 0.85, 0], [10, 3.3, 'blue', 0.95, -0.05], [3, 4.3, 'mint', 0.7, 0.05]] as const) {
    const [x, z] = wall[p];
    put(crystals[c], x + dx, z + 0.07, { y, size, flip: flip() });
    put(nests[size > 0.8 ? 0 : 1], x + dx, z + 0.1, { y, flip: flip() });
  }
  for (const [p, y, k, size, dx] of [[0, 2.6, 1, 0.9, 0.05], [1, 1.75, 0, 0.95, 0], [2, 2.55, 1, 0.85, 0], [4, 2.7, 0, 0.85, 0], [7, 2.6, 1, 0.85, 0], [9, 2.2, 0, 0.95, 0], [8, 4.6, 1, 0.75, 0], [10, 1.95, 0, 1, 0], [11, 3, 0, 0.9, -0.05]] as const) put(shelves[k], wall[p][0] + dx, wall[p][1] + 0.08, { y, size, flip: flip() });
  for (const [x, y, long, seed] of [[-11.3, 4.6, 1.8, 1], [-10.9, 4.7, 1.1, 2], [-6.6, 5.4, 1.3, 3], [-2.4, 5.3, 1.6, 4], [-2.1, 5.4, 0.9, 5], [3.3, 5.3, 1.4, 6], [7.8, 5.4, 1.7, 7], [8.1, 5.4, 1, 8], [11.2, 4.6, 1.7, 9]] as const) put(big.vine(long, seed), x, -1.9, { y, loose: 0.12, hangs: true, size: 1.25 });

  yield;
  // ---- the hall and the great crystal ----
  up(rock.greatCrystal(), -0.2, -4.25, { size: 1.12 });
  for (const [x, z, k] of [[-1.45, -3.35, 1], [1.2, -3.4, 0], [-0.75, -3.85, 0], [0.5, -3.8, 1]] as const) up(bare[k], x, z, { flip: flip() });
  for (const [x, z, c, size] of [[-1.62, -3.0, 'rose', 0.7], [1.38, -3.05, 'violet', 0.75], [-1.05, -3.6, 'amber', 0.55], [0.95, -3.6, 'blue', 0.6]] as const) up(crystals[c], x, z, { size, flip: flip() });

  yield;
  // ---- the ring ----
  up(big.stoneRing(), -9.3, -1.1, { size: 0.95 });
  for (const [x, z, c, size] of [[-10.45, -1.2, 'blue', 1.2], [-8.2, -1.35, 'violet', 0.8]] as const) up(crystals[c], x, z, { size });

  yield;
  // ---- the burrows ----
  const room = rock.burrowRoom();
  for (const [x, seed] of [[-6.9, 3], [8.9, 8]] as const) {
    up(rock.burrow(seed), x, -1.4, { flip: x > 0 });
    room.forEach((piece, i) => up(piece, x, [-1.62, -1.9, -2.2, -2.5][i], { flip: x > 0 }));
    up(kit.mossBed, x, -2.1, { size: 0.85 });
    up(big.lanternPost(), x + (x > 0 ? -1.42 : 1.42), -1.05, { size: 0.86, flip: x < 0 });
  }
  yield;
  // ---- ledges and terraces ----
  for (const [id, deep, seed] of [['shelf-low', 0.72, 1], ['shelf-mid', 0.7, 2], ['balcony', 0.85, 3], ['terrace-low', 0.62, 4], ['terrace-mid', 0.7, 5], ['terrace-high', 0.8, 6]] as const) {
    const p = patch(id);
    if (!p) continue;
    const xs = p.corners.map((c) => c.x - X), [l, r] = [Math.min(...xs), Math.max(...xs)], z = Math.max(...p.corners.map((c) => c.z)), back = Math.min(...p.corners.map((c) => c.z));
    put(rock.shelf(r - l, deep, seed), (l + r) / 2, z + 0.02, { y: p.height });
    for (let x = l + 0.1; x < r; x += 0.33) if (luck() < 0.75) put(pick(kit.tuft), x, back - 0.03, { y: p.height, size: between(0.5, 0.8), loose: 0.1 });
  }
  put(boulders[1], -5.0, -1.5, { y: FLOOR - 0.05, size: 0.9 });
  put(boulders[2], 5.0, -1.52, { y: FLOOR - 0.08, size: 0.72 });
  for (const [x, z, id, k] of [[-5.5, -1.95, 'shelf-low', 2], [-2.98, -2.45, 'shelf-mid', 1], [-6.3, -2.72, 'balcony', 3], [-4.42, -2.74, 'balcony', 4], [4.4, -1.93, 'terrace-low', 0], [7, -2.22, 'terrace-mid', 2], [4.5, -2.74, 'terrace-high', 2], [5.82, -2.73, 'terrace-high', 3]] as const) put(caps[k], x, z, { y: patch(id)?.height ?? 0, size: 0.85, flip: flip() });

  yield;
  // ---- the bridge and the stream ----
  up(rock.railing(2.25, 0.5), 2.6, -0.56);
  put(rock.railing(2.25, 0.2), 2.6, 0.67, { y: FLOOR - 0.03 });
  put(big.plankEdge(2.15, 0.12), 2.6, 0.665, { y: FLOOR + 0.015 });
  for (const [x, z, size, k] of [[1.75, -1.6, 0.9, 1], [3.55, -1.7, 1, 0], [1.65, -2.7, 1, 0], [3.6, -2.8, 1.1, 1], [2.1, -3.9, 1.2, 1], [3.1, -4, 1.1, 0]] as const) up(bare[k], x, z, { size, y: 0.36, flip: flip() });
  up(kit.fern[1], 3.75, -1.35, { size: 0.9, loose: 0.08 });

  yield;
  // ---- the boulder to hide behind ----
  up(boulders[2], 4.1, -0.5, { size: 0.72 });
  up(crystals.blue, 4.38, -0.44, { size: 0.55 });
  up(crystals.violet, 3.78, -0.42, { size: 0.42 });

  yield;
  // ---- the crystals that ring, and the stone that answers ----
  up(rock.chimes(), 6.3, -1.12);
  up(rock.echoStone(), -3.05, -1.42, { size: 1.08 });
  up(boulders[2], 11.1, -1.5, { size: 1.15 });
  up(crystals.violet, 10.45, -1.35, { size: 1.05 });

  yield;
  // ---- the edge of the path, and the way down ----
  const pieces = [3, 14, 27].map((s) => rock.drop(1.5, FLOOR, s));
  for (let x = -13.6; x < 14.2; x += 1.48) if (x < 1.3 || x > 3.9) put(pick(pieces), x, 0.67, { flip: flip() });
  for (const x of [1.25, 3.95]) put(boulders[0], x, 0.72, { size: 1.05, y: -0.05 });
  for (const x of [1.9, 3.3]) put(pieces[0], x, 0.64, { tint: big.tinted(0.55) }); // behind the waterfall
  for (const x of [-7.4, -2.6, 6, 8.9]) stairs.forEach((slab, i) => put(slab, x + (i % 2 ? 0.03 : -0.02), 0.74 + 0.13 * i, { flip: i === 1 }));
  // a fence along the edge between the two stairs on the left
  for (let x = -6.3; x < -3.6; x += 0.85) put(big.post(0.34), x, 0.64, { y: FLOOR - 0.03, size: 0.95 }); // low, so that it hides no faces
  for (const y of [0.1, 0.22]) put(big.plankEdge(2.75, 0.05), -4.95, 0.655, { y: FLOOR + y });

  yield;
  // ---- down in front ----
  put(big.toadstool(FLOOR, 1.12, '#4f9fd8'), -4.6, 2.02);
  for (const [x, z, k, size] of [[-8.2, 1.25, 0, 1.25], [-7.7, 1.1, 1, 1.1], [-6.3, 1.12, 0, 1], [-5.95, 1.08, 4, 1.1], [-8.35, 2.35, 1, 1.1], [-5.75, 2.5, 3, 0.8], [-3.4, 1.1, 2, 1.1], [-1.4, 1.1, 0, 1.15], [-1.05, 1.06, 4, 1.2], [0.2, 1.05, 3, 0.9], [4.75, 1.08, 2, 1.25], [5.1, 1.04, 4, 1.2], [7.2, 1.08, 2, 1], [9.6, 1.2, 0, 1.1], [9.9, 1.5, 3, 1]] as const) put(caps[k], x, z, { size, flip: flip() });
  for (const [x, z, c, size] of [[-9.1, 1.5, 'blue', 1.6], [-9.5, 2.3, 'violet', 1.1], [-3.0, 2.85, 'amber', 0.6], [0.95, 2.75, 'mint', 0.65], [4.4, 2.75, 'blue', 0.8], [10.2, 2.1, 'blue', 1.6], [10.7, 1.4, 'rose', 1.2], [6.9, 2.95, 'violet', 0.6]] as const) put(crystals[c], x, z, { size, flip: flip() });
  for (const [x, z, k, size] of [[-10.3, 1.7, 2, 1.3], [-11.6, 2.4, 2, 1.7], [-8.9, 2.9, 0, 1.1], [1.0, 1.25, 0, 0.8], [1.25, 2.65, 0, 0.9], [4.2, 2.6, 0, 0.9], [4.35, 1.3, 0, 0.75], [11.2, 2.2, 2, 1.6], [9.9, 2.85, 1, 1], [12.4, 1.6, 2, 1.8], [-12.6, 1.3, 2, 1.6]] as const) put(boulders[k], x, z, { size, flip: flip() });
  for (const [x, z, k] of [[-10.7, -1.35, 1], [11.75, -1.3, 1], [-11.4, 0.2, 2], [11.3, 0.1, 2]] as const) up(spikes[k], x, z, { flip: flip() });
  for (const [x, z, size] of [[5.2, 1.45, 1.1], [6.45, 1.35, 1], [4.9, 2.4, 0.9], [6.6, 2.7, 0.9], [-0.6, 2.75, 0.9], [-2.2, 2.8, 1], [8.9, 2.75, 0.9], [-6.6, 2.85, 1]] as const) put(pick([...kit.fern, ...kit.broad]), x, z, { size, loose: 0.08, flip: flip() });
  for (const [dx, dz, size] of [[-0.85, 0.12, 0.7], [0.82, 0.15, 0.75], [-0.4, 0.3, 0.6], [0.45, 0.32, 0.55]]) put(kit.stone[2], 8 + dx, 1.75 + dz, { size, flip: flip() });
  put(kit.lily[0], 3.5, 2.35, { y: 0.012, size: 0.7 });
  put(kit.lily[1], 1.95, 2.45, { y: 0.012, size: 0.6 });

  yield;
  // ---- moss, grass and pebbles, in clumps; low where they walk ----
  const ways = [-7.4, -2.6, 6, 8.9], wet = (x: number, z: number) => Math.hypot((x - 2.7) / 1.75, (z - 1.85) / 1.1) < 1 || Math.hypot((x - 8) / 0.9, (z - 1.75) / 0.42) < 1 || Math.hypot((x + 1.2) / 1.15, (z - 3.95) / 0.6) < 1;
  const clumps = Array.from({ length: 46 }, () => ({ x: between(-12, 12), z: luck() < 0.45 ? between(-1.3, -0.95) : luck() < 0.35 ? between(0.45, 0.6) : between(1.05, 3.3) }));
  for (let i = 0; i < 900; i++) {
    const c = pick(clumps), angle = luck() * 7, r = Math.sqrt(luck()) * 0.75, x = c.x + Math.cos(angle) * r, z = c.z + Math.sin(angle) * r * 0.45, high = z < 0.63;
    if ((z > 0.63 && z < 0.9) || wet(x, z) || (x > 1.4 && x < 3.8 && z < 0.9) || (high && z < -1.28 && Math.abs(x) > 1.8) || ways.some((s) => Math.abs(s - x) < 0.5 && z > 0.3 && z < 1.4)) continue;
    const walked = high ? z > -1.15 && z < 0.5 : z < 2.5;
    const d = luck() < 0.86 ? pick(kit.tuft) : luck() < 0.5 ? pick(kit.clover) : pick([caps[4], kit.mushroom[2]]);
    put(d, x, z, { y: high ? FLOOR - 0.012 : -0.012, size: between(0.6, 1) * (walked ? 0.62 : 1), loose: 0.12, flip: flip(), tint: big.tinted(between(0.8, 1.02)) });
  }

  yield;
  // ---- the front, before the feet of everybody ----
  // Low enough that it never hides a face: beds of mushrooms and crystals, ferns between mossy stones, a pool, a cart.
  const beds: [x: number, z: number, wide: number, what: Drawing[]][] = [
    [-11.2, 3.4, 1.2, [caps[1], caps[4], crystals.blue]], [-8.4, 3.55, 1.3, [caps[3], caps[4], crystals.violet]], [-6.1, 3.35, 1.0, [caps[1], caps[4]]], [-3.7, 3.7, 1.2, [caps[2], caps[4], crystals.amber]], [2.6, 3.65, 1.3, [caps[3], caps[1], crystals.mint]],
    [5.3, 3.45, 1.1, [caps[2], caps[4], crystals.rose]], [9.0, 3.6, 1.3, [caps[1], caps[3], crystals.blue]], [11.6, 3.3, 1.1, [caps[4], caps[2]]],
  ];
  for (const [x, z, wide, what] of beds) {
    for (let i = 0; i < 9; i++) {
      const angle = luck() * 7, r = Math.sqrt(luck());
      put(pick(what), x + Math.cos(angle) * r * wide, z + Math.sin(angle) * r * 0.5, { size: between(0.4, 0.68), flip: flip() });
    }
    for (let i = 0; i < 16; i++) put(luck() < 0.7 ? pick(kit.tuft) : pick(kit.clover), x + between(-1.2, 1.2) * wide, z + between(-0.6, 0.7), { size: between(0.6, 0.95), loose: 0.12, flip: flip(), tint: big.tinted(between(0.8, 1)) });
    for (const side of [-1, 1]) put(pick([...kit.fern, ...kit.broad]), x + side * wide * between(0.95, 1.2), z + between(-0.1, 0.5), { size: between(0.55, 0.8), loose: 0.08, flip: flip() });
    put(boulders[luck() < 0.5 ? 0 : 1], x + between(-0.5, 0.5) * wide, z + 0.75, { size: between(0.6, 0.85), flip: flip() });
  }
  put(rock.cart(), 7.15, 3.35, { size: 1.05 });
  for (const [x, z, k, size] of [[-2.45, 3.45, 0, 0.7], [-0.05, 3.5, 0, 0.75], [-2.1, 4.35, 0, 0.8], [-0.3, 4.4, 1, 0.7]] as const) put(boulders[k], x, z, { size, flip: flip() });
  for (const [x, z] of [[-2.3, 3.75], [-0.15, 3.85]]) put(pick(kit.reeds), x, z, { size: 0.45, loose: 0.08 });
  put(kit.lily[0], -1.55, 3.95, { y: 0.012, size: 0.65 });
  put(kit.lily[1], -0.8, 4.15, { y: 0.012, size: 0.55 });

  yield;
  // ---- right in front of the lens: only to be seen blurred ----
  const front = new Garden({ ...place, points: [], joins: [], blocks: [] }, 5);
  for (const [x, d, size] of [[-12.2, boulders[2], 1.7], [-10.9, crystals.blue, 1.3], [-6.9, kit.fern[1], 1.3], [-6.4, caps[0], 1.1], [-0.6, kit.fern[0], 1.2], [5.9, kit.broad[1], 1.3], [6.4, caps[2], 1.1], [10.6, crystals.violet, 1.3], [11.9, boulders[2], 1.7]] as const) front.put(d, X + x, 3.9 + front.luck() * 0.3, { y: -0.15, size, tint: big.tinted(0.6), flip: front.luck() < 0.5 });

  yield;
  // ---- floors ----
  const box = (l: number, r: number, back: number, near: number) => [{ x: X + l, z: back }, { x: X + r, z: back }, { x: X + r, z: near }, { x: X + l, z: near }];
  const floor = (id: string, kind: 'planks' | 'moss' | 'cave') => place.patches.filter((p) => p.id === id).map((p) => floorOf(p.corners, p.height + 0.004, kind));
  const lamp = (x: number, y: number, z: number, color: string, strength: number) => ({ x: X + x, y, z, color, strength });
  const lantern = (x: number, y: number, z: number, size: number) => ({ x: X + x, y, z, size });
  return {
    still: g.meshes(),
    loose: [
      floorOf(box(-15, 1.62, -5, 0.66), FLOOR, 'cave'), floorOf(box(3.58, 15, -5, 0.66), FLOOR, 'cave'), floorOf(box(-17, 17, 0.6, 10), 0, 'cave'),
      floorOf(box(1.55, 3.65, -0.52, 0.66), FLOOR + 0.012, 'planks'),
      water({ x: X + 2.6, y: 0.4, z: -2.4, wide: 1.25, deep: 2.9 }), water({ x: X + 2.7, z: 1.85, wide: 1.72, deep: 1.05 }), water({ x: X + 8, z: 1.75, wide: 0.8, deep: 0.34 }), water({ x: X - 1.2, z: 3.95, wide: 1.1, deep: 0.55 }),
      fall({ x: X + 2.6, z: 0.72, wide: 1.9, high: 0.47 }),
      ...['shelf-low', 'shelf-mid', 'balcony', 'terrace-low', 'terrace-mid', 'terrace-high', 'burrow-left', 'burrow-right'].flatMap((id) => floor(id, 'moss')),
      shimmer(X - 9.3, FLOOR, -1.3, 0.95, ['#5fae6a', '#ffe08a']),
    ],
    cards: farWall(X, pillars, cones, crystals),
    front: front.meshes(),
    air: new CaveAir(X),
    lanterns: [lantern(-5.84, 1.86, -1.02, 0.66), lantern(7.84, 1.86, -1.02, 0.66), lantern(-6.9, 1.72, -1.95, 0.5), lantern(8.9, 1.72, -1.95, 0.5)],
    lamps: [
      lamp(-0.2, 2.2, -3.3, '#ffd9d0', 1), lamp(-0.2, 1, -2.9, '#ffcfe0', 0.8), // the great crystal
      lamp(-9.3, 1.1, -0.9, '#9fe0a0', 0.3), lamp(-10.4, 0.9, -0.9, BLUE, 0.45), lamp(-9, 0.6, 1.8, BLUE, 0.6), lamp(10.2, 0.6, 2.2, BLUE, 0.6), lamp(-7.6, 0.6, 1.4, '#59b8e8', 0.45), lamp(-1.2, 0.5, 1.4, '#59b8e8', 0.35),
      lamp(4.9, 0.5, 1.4, AMBER, 0.4), lamp(7.3, 0.5, 1.4, AMBER, 0.35), lamp(-4.6, 0.7, 2.3, '#59b8e8', 0.3), lamp(4.4, 1.0, -0.2, BLUE, 0.25),
      lamp(-9.5, 2.2, -1.9, AMBER, 0.4), lamp(7.5, 2.8, -1.9, AMBER, 0.45), lamp(10.3, 2.2, -1.9, AMBER, 0.4), lamp(-8.3, 5, -1.7, BLUE, 0.6), lamp(10.4, 5, -1.7, BLUE, 0.6), lamp(-3, 5, -2, VIOLET, 0.45), lamp(3.9, 5, -1.9, VIOLET, 0.45),
      lamp(6.3, 1.3, -0.9, VIOLET, 0.45), lamp(-8.4, 0.5, 3.6, VIOLET, 0.35), lamp(-3.7, 0.5, 3.7, AMBER, 0.35), lamp(2.6, 0.5, 3.7, MINT, 0.35), lamp(5.3, 0.5, 3.5, ROSE, 0.35), lamp(7.15, 0.8, 3.4, AMBER, 0.4), lamp(9, 0.5, 3.6, BLUE, 0.35), lamp(-11.2, 0.5, 3.5, BLUE, 0.35),
      lamp(5.2, 3, -2.2, AMBER, 0.35), lamp(-5.5, 3.2, -2.2, VIOLET, 0.35),
    ],
    look: caveLook,
    ownGround: true,
  };
}

/** Deeper caves behind the pillars, drawn once. */
function farWall(X: number, pillars: Drawing[], cones: Drawing[], crystals: Record<string, Drawing>): DrawnOnce[] {
  const luck = randomFrom(77), between = (a: number, b: number) => a + luck() * (b - a), any = Object.values(crystals);
  const layer = (z: number, half: number, dim: number, gap: number, sharp: number) => {
    const still = new Still();
    for (let x = -half; x < half; x += gap) {
      const at = x + between(-0.5, 0.5);
      if (Math.abs(at) < 2.6 + -z * 0.12) continue; // the middle stays open: the light comes from there
      still.add(pillars[Math.floor(luck() * 4)], { x: X + at, y: -0.3, z: -luck() * 2, size: between(2.1, 2.8), flip: luck() < 0.5, tint: big.tinted(dim) });
    }
    for (let x = -half; x < half; x += 0.9) still.add(cones[Math.floor(luck() * 3)], { x: X + x, y: between(6.6, 7.6), z: -luck(), size: between(1.1, 1.9), tint: big.tinted(dim) });
    // crystals only on the ground: up there one could not see what they hold on to
    for (let x = -half; x < half; x += 1.8) if (luck() < 0.6 && Math.abs(x) > 4.5) still.add(any[Math.floor(luck() * any.length)], { x: X + x, y: -0.3, z: 0.5, size: between(0.9, 1.7), flip: luck() < 0.5, tint: big.tinted(0.75) });
    return new DrawnOnce([letGo(still.mesh({ far: true }))], { left: X - half, right: X + half, low: -0.6, high: 9, z, sharp });
  };
  return [layer(-12, 24, 0.55, 2.4, 40), layer(-7.5, 19, 0.7, 2.7, 60)];
}

/** What shines behind it all, dust that glows, and drops that fall. */
class CaveAir implements Airs {
  readonly group = new THREE.Group();
  #back: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(X: number) {
    this.#back = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 40),
      new THREE.ShaderMaterial({
        depthWrite: false, uniforms: { uTime: LIGHT.uTime, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() } },
        vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 q; uniform vec3 uTop,uLow,uGlow; uniform float uTime;
          void main(){ vec3 c=mix(uLow,uTop,smoothstep(-2.,11.,q.y)*.9); vec2 s=(q-vec2(-.3,1.))*vec2(.13,.15); float r=length(s), rays=.86+.14*sin(atan(s.y,s.x)*11.+uTime*.12)*smoothstep(.1,.6,r);
            gl_FragColor=vec4(c+uGlow*exp(-r*r*2.4)*rays*(.95+.05*sin(uTime*.7)),1.); }`,
      }),
    );
    this.#back.position.set(X, 1.5, -20);
    this.#back.renderOrder = -1;
    const luck = randomFrom(31);
    this.group.add(this.#back, many(
      260, () => [X - 13 + luck() * 26, 0.2 + luck() * 5, -4 + luck() * 6.5, luck()],
      `float t=uTime*(.10+.15*k)+k*40.; vec3 p=aOne.xyz+vec3(sin(t*1.3)*.5, sin(t)*.35, cos(t*.9)*.4); seen=.25+.75*pow(.5+.5*sin(t*3.+k*9.),2.);
       vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*(.014+.022*k); gl_Position=projectionMatrix*m;`,
      'vec3 c=k<.45? vec3(.45,1.1,1.5) : k<.75? vec3(1.5,.95,.5) : vec3(1.1,.75,1.5); gl_FragColor=vec4(c*exp(-dot(q,q)*4.)*seen,1.);',
    ), many(
      7, (i) => [X + [8, 7.9, 8.15, -3.2, 3.1, -9.9, 10.9][i], 5.4, [1.75, 1.7, 1.8, 0.1, 2, 1.5, -0.4][i], luck()],
      `float life=fract(uTime*(.13+.1*k)+aOne.w), fall=max(0.,life-.55)/.45; vec3 p=aOne.xyz; p.y=aOne.y*(1.-fall*fall)+.03; seen=smoothstep(0.,.5,life);
       vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*vec2(.014,.014+.07*fall); gl_Position=projectionMatrix*m;`,
      'gl_FragColor=vec4(vec3(.6,.85,1.)*smoothstep(1.,.2,length(q))*seen,1.);',
    ));
  }
  update(look: HourLook): void {
    const u = this.#back.material.uniforms;
    u.uTop.value.fromArray(look.skyTop);
    u.uLow.value.fromArray(look.skyLow);
    u.uGlow.value.fromArray(look.skyGlow);
  }
}
