// A plain meadow for any place without scenery of its own, such as the small corner of the first recording. It reads the
// points of the place: a nest gets a nest, a hiding place gets a bush.
import type { Place } from '../../shared/place.ts';
import { reach } from '../ground.ts';
import { Air } from './air.ts';
import { Garden } from './garden.ts';
import { farAway, plantsFor } from './glade.ts';
import type { Built } from './glade.ts';
import { floorOf } from './grounds.ts';
import * as big from './landmarks.ts';

export function buildMeadow(place: Place): Built {
  const g = new Garden(place, 7);
  const { luck, between, pick } = g;
  const kit = plantsFor(luck);
  const { left, right } = reach(place);
  const area = { left: left - 4, right: right + 4 };
  const back = Math.min(...place.patches.flatMap((p) => p.corners.map((c) => c.z)));
  for (const { kind, at } of place.points) {
    const y = place.patches.find((p) => p.id === at.patch)!.height;
    if (kind === 'nest') g.put(big.nest(), at.x, at.z + 0.12, { y, size: 1.15 });
    if (kind === 'hide') g.put(kit.bush[1], at.x, at.z + 0.35, { y, size: 0.78, loose: 0.03 });
    if (kind === 'sleep') g.put(kit.mossBed, at.x, at.z - 0.08, { y, size: 1.1 });
  }
  for (const b of place.blocks) if (!place.points.some((p) => p.kind === 'hide' && Math.hypot(p.at.x - b.x, p.at.z - b.z) < 0.6)) g.put(kit.stone[0], b.x, b.z, { size: b.r * 2.4 });
  for (const p of place.patches) if (p.height > 0) g.put(big.plankEdge(Math.max(...p.corners.map((c) => c.x)) - Math.min(...p.corners.map((c) => c.x))), (Math.max(...p.corners.map((c) => c.x)) + Math.min(...p.corners.map((c) => c.x))) / 2, Math.max(...p.corners.map((c) => c.z)) + 0.02, { y: p.height });
  g.put(big.oldTree(), left - 0.2, back - 1.9);
  for (const [x, y, size, k] of [[-1.7, 3.1, 1.5, 0], [-0.8, 3.6, 1.5, 1], [0.1, 3.8, 1.6, 0], [1, 3.6, 1.4, 2], [2, 3.35, 1.3, 0]]) g.put(kit.leaves[k], left - 0.2 + x, back - 1.7, { y, size, loose: 0.02, hangs: true });
  g.sow(Math.round((area.right - area.left) * 48), { ...area, back: back - 2.5, front: 2.6 }, (x, z) => [pick(kit.tuft), { size: between(0.6, 1.2) * (z > back && z < 1.1 ? 0.7 : 1), loose: 0.4, tint: big.tinted(between(0.86, 1.06)) }]);
  g.sow(60, { ...area, back: 1, front: 2.7 }, () => [pick([...kit.clover, ...kit.daisy, ...kit.poppy]), { size: between(0.6, 1), loose: 0.2 }]);
  g.sow(60, { ...area, back: back - 2.4, front: back }, () => [pick([...kit.daisy, ...kit.bell, ...kit.poppy, ...kit.mushroom, ...kit.fern]), { size: between(0.8, 1.3), loose: 0.2 }]);
  return {
    still: g.meshes(),
    loose: place.patches.filter((p) => p.height > 0).map((p) => floorOf(p.corners, p.height, 'planks')),
    cards: farAway(kit),
    front: [],
    air: new Air({ left: area.left, right: area.right }),
    lanterns: [{ x: left + 2.3, y: 2.85, z: back - 1.75, size: 1 }],
    lamps: [{ x: left - 0.2, y: 0.7, z: back - 1.3, color: '#ff9a45', strength: 0.9 }],
  };
}
