// Arms that cross the body (B55). Turned to the side, a creature that is head and body in one has no room between its far
// shoulder and its mouth: an arm drawn there folds up into a lump that seems to grow out of the face.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import { CreatureRecord, PLANS, SHAPES } from '../../shared/creature.ts';
import { FeelSettings } from '../../shared/settings.ts';
import { build } from '../body/build.ts';
import type { Hands } from './feelings.ts';
import { shoulderOf } from './limbs.ts';
import { Mover } from './mover.ts';
import { Signs } from './signs.ts';

const CROSSING: Hands[] = ['mouth', 'heart', 'eyes', 'belly', 'cross'];
const bodies = PLANS.filter((p) => p !== 'quad').flatMap((plan) => SHAPES.map((shape) => ({ plan, shape })));

function creature(body: object, facing: -1 | 1 = 1): Mover {
  const record = must(CreatureRecord, { name: 'Test', body, colors: { main: '#8fb8d6', second: '#f4ead6', accent: '#d98a4e' } }, 'a record');
  const around = { signs: new Signs(), settings: must(FeelSettings, {}, 'settings'), sound: () => {} };
  return new Mover(build(record).bones, around, { x: 0, z: 0, ground: 0 }, facing);
}
/** Plays it for so long, with its hands like this, looking so far to the side (1 ahead of it, 0 out of the picture, -1 back). */
function play(m: Mover, seconds: number, hands: Hands, aside: number, each = () => {}): void {
  m.layers.reflex.ask = { hands, look: () => ({ x: m.root.x + 3 * aside * m.facing, y: 0.5, z: aside ? 1 : 5 }) };
  for (let i = 0; i < seconds * 120; i++) m.tick(1 / 120, 0), each();
}
/** How much of an arm's length lies between its shoulder and its hand. */
const reach = (m: Mover, side: -1 | 1): number => {
  const arm = m.bones.limbs.arms.find((a) => a.side === side)!, at = shoulderOf(m.bones, arm, m.pose.yawBody, { x: 0, y: 0, angle: 0 });
  return Math.hypot(arm.hand.x - at.x, arm.hand.y - at.y) / arm.ribbon.length;
};
const armOf = (m: Mover, side: -1 | 1) => m.bones.limbs.arms.find((a) => a.side === side)!;

test('turned to the side, no arm is folded up in front of the face, whatever the body', () => {
  for (const body of bodies.filter((b) => b.plan !== 'biped')) for (const facing of [-1, 1] as const) for (const hands of CROSSING) for (const aside of [1, -1] as const) {
    const m = creature(body, facing);
    play(m, 1.5, hands, aside);
    const arm = armOf(m, aside), why = `${body.plan} ${body.shape} ${hands} ${aside > 0 ? 'ahead' : 'back'}`;
    assert.ok(!arm.forward || reach(m, aside) > 0.4, `${why}: ${reach(m, aside).toFixed(2)} of its length in front`);
    assert.ok(armOf(m, aside > 0 ? -1 : 1).forward, `${why}: the other arm is in front`);
  }
});

test('clapping at a slant, the far arm stays on its side from the first clap to the last', () => {
  for (const body of bodies.filter((b) => b.plan !== 'biped')) {
    const m = creature(body), far = armOf(m, 1), sides = new Set<boolean>();
    play(m, 1, 'down', 0.4);
    for (let i = 0; i < 6; i++) play(m, 0.13, 'up', 0.4), play(m, 0.13, 'mouth', 0.4), sides.add(far.forward);
    assert.equal(sides.size, 1, `${body.plan} ${body.shape}`);
  }
});

test('facing the watcher, both arms work in front as they always did', () => {
  for (const body of bodies) for (const hands of CROSSING) {
    const m = creature(body);
    play(m, 1.5, hands, 0);
    for (const arm of m.bones.limbs.arms) assert.ok(arm.forward && !arm.tucked, `${body.plan} ${body.shape} ${hands}`);
  }
});

test('an arm changes sides only while its hand is beside the body, also when it claps', () => {
  for (const body of bodies) for (const aside of [1, 0]) {
    const m = creature(body);
    play(m, 1, 'down', aside);
    const before = m.bones.limbs.arms.map((a) => a.forward);
    const watch = () =>
      m.bones.limbs.arms.forEach((arm, i) => {
        if (arm.forward === before[i]) return;
        before[i] = arm.forward;
        const at = shoulderOf(m.bones, arm, m.pose.yawBody, { x: 0, y: 0, angle: 0 });
        assert.ok((arm.hand.x - at.x) * arm.side > -0.06, `${body.plan} ${body.shape}: it flips while its hand is before the body`);
      });
    for (let i = 0; i < 5; i++) play(m, 0.13, 'up', aside, watch), play(m, 0.13, 'mouth', aside, watch);
    play(m, 1, 'cross', aside, watch);
    play(m, 1, 'down', aside, watch);
    assert.equal(armOf(m, 1).forward, false, 'and in the end the far one hangs behind again');
  }
});
