// Moments: short scripts that use only what every creature can do, so any creature can play any part.
import { clamp, lerp } from './geom.js';
import { hop, walkTo, turnTo, sit, stretchUp } from './creature.js';
const over = (c, o) => Object.assign(c.over, o),
  clear = (c, ...k) => k.forEach((x) => delete c.over[x]);
const itemPoint = (it) => () => it.worldPos();
const LOW = ['sad', 'scared', 'cross', 'sleepy', 'shy'];
export const reach = (a, b) =>
  a.rig.bw + b.rig.bw + (a.quad ? a.rig.hw * 0.5 : 0) + (b.quad ? b.rig.hw * 0.5 : 0) + 0.2;

export function* pickUp(c, it) {
  // go to a thing on the ground and take it
  const side = Math.sign(it.x - c.x) || c.facing,
    d = c.rig.bw * 0.75 + it.r;
  yield* walkTo(c, it.x - side * d, it.z - 0.03, 1.1);
  yield* turnTo(c, side);
  over(c, { look: itemPoint(it) });
  yield 0.15;
  over(c, { stretch: 0.8, lean: 0.24, leg: 0.6, hands: 'reach' });
  yield 0.28;
  it.hold(c);
  it.kick(-3);
  clear(c, 'stretch', 'lean', 'leg', 'hands');
  c.squashKick += 0.5;
  yield 0.45;
  clear(c, 'look');
}
export function* admire(c) {
  const it = c.item;
  if (!it) return;
  over(c, { look: itemPoint(it), lift: 0.1, headA: 0.12 });
  Object.assign(c.faceOver, { pupil: 1.18, shine: 1.3, open: 0.12 });
  yield 1.0;
  over(c, { headA: -0.1 });
  yield 0.6;
  clear(c, 'lift', 'headA');
  c.faceOver = {};
  yield 0.2;
  clear(c, 'look');
}
export function* toss(c, scene, n = 3) {
  // throw it up, follow it with the eyes, catch it with the whole body
  const it = c.item;
  if (!it) return;
  over(c, { look: itemPoint(it) });
  for (let i = 0; i < n; i++) {
    over(c, { stretch: 0.8, leg: 0.6, lift: -0.06 });
    yield 0.2;
    const v = 2.5 + 0.35 * i + (i === n - 1 ? 0.5 : 0);
    it.release(scene);
    it.vy = v;
    it.vx = 0;
    it.vz = 0;
    it.spin = (6 + 2 * i) * -c.facing;
    it.kick(4);
    over(c, { stretch: 1.12, leg: 1.1, hands: 'reach' });
    clear(c, 'lift');
    c.squashKick -= 0.4;
    yield 0.16;
    clear(c, 'stretch', 'leg');
    const h = () => {
      c.item = it;
      const p = c.holdPoint();
      c.item = null;
      return { x: c.x + p.x * c.facing, y: c.y + c.hoverY + p.y };
    };
    while (it.vy > 0 || it.y > h().y + 0.03) {
      const p = h();
      it.x += (p.x - it.x) * 0.02;
      yield;
    }
    it.hold(c);
    c.squashKick += lerp(1.1, 0.5, c.rec.moves.weight);
    it.kick(-4);
    it.rot = 0;
    Object.assign(c.faceOver, { up: 0, low: 0, arc: 1, open: 0.35 });
    yield 0.26;
    c.faceOver = {};
  }
  clear(c, 'look', 'hands');
  c.puffs('star', 3, { spread: 0.7 });
  Object.assign(c.faceOver, { low: 0.3, arc: 1, open: 0.5, wide: 1.3 });
  yield 0.7;
  c.faceOver = {};
}
export function* chase(c, scene, bounds = 1.3) {
  // kick it, run after it, pounce
  const it = c.item;
  if (!it) return;
  it.release(scene);
  it.vx = c.facing * 1.0;
  it.vy = 1.9;
  it.kick(3);
  over(c, { look: itemPoint(it), hands: null });
  c.squashKick += 0.5;
  yield 0.4;
  for (let i = 0; i < 2; i++) {
    let g = 0;
    while (g++ < 60 && Math.abs(it.x - c.x) > 0.5) yield;
    if (it.x > bounds || it.x < -bounds) it.vx = -Math.sign(it.x) * 0.9;
    const d = Math.sign(it.x - c.x) || 1;
    yield* walkTo(c, it.x - d * (c.rig.bw * 0.9 + 0.12), it.z - 0.03, 1.7);
    yield* turnTo(c, Math.sign(it.x - c.x) || d);
    if (i < 1) {
      over(c, { stretch: 0.8 });
      yield 0.12;
      clear(c, 'stretch');
      it.vx = (Math.abs(it.x) > bounds * 0.6 ? -Math.sign(it.x) : c.facing) * 1.1;
      it.vy = 1.7;
      it.kick(4);
      c.squashKick += 0.7;
      yield 0.35;
    }
  }
  const d = Math.sign(it.x - c.x) || c.facing;
  yield* hop(c, 1, 0.5, it.x - d * (c.rig.bw * 0.75 + it.r) - c.x);
  it.hold(c);
  it.kick(-5);
  clear(c, 'look', 'hands');
  c.puffs('star', 2);
  yield 0.5;
}
// Giving. How it goes depends on both of them: shy ones hesitate, bold ones thrust it out, and the thanks differ too.
export function* give(a, b, scene) {
  const it = a.item;
  if (!it) return;
  const A = a.rec.mind,
    B = b.rec.mind,
    side = Math.sign(b.x - a.x) || 1;
  if (LOW.includes(a.mood)) a.mood = 'calm';
  if (b.script) b.stopScript();
  b.item && b.item.release(scene);
  b.run(waitFor(b, a));
  yield* walkTo(a, b.x - side * reach(a, b), b.z + 0.02, A.bold > 0.6 ? 1.25 : 0.85);
  yield* turnTo(a, side);
  over(a, { look: () => b.headPoint() });
  if (A.bold < 0.4) {
    Object.assign(a.faceOver, { blush: 2, low: 0.7 });
    over(a, { bend: 0.1, headA: 0.1 });
    yield 0.7;
    over(a, { look: itemPoint(it) });
    yield 0.5;
    over(a, { look: () => b.headPoint() });
    clear(a, 'bend', 'headA');
    yield 0.25;
  }
  over(a, { offer: 1, lean: 0.12, stretch: 1.04, lift: 0.03 });
  Object.assign(a.faceOver, { low: 0.45, arc: 1, open: 0.3 });
  yield 0.35;
  b.run(receive(b, a, it, scene));
  let g = 0;
  while (it.held === a && g++ < 600) yield;
  clear(a, 'offer', 'lift', 'lean', 'stretch');
  yield 0.55;
  a.faceOver = {};
  if (A.bold > 0.6) {
    over(a, { stretch: 1.08, lean: -0.08, hands: 'hips' });
    Object.assign(a.faceOver, { up: 0, low: 0, arc: -1, wide: 1.3, mouth: 1.3 });
    yield 1.1;
  } else {
    Object.assign(a.faceOver, { up: 0, low: 0, arc: 1, blush: 1.9, open: 0.15 });
    yield* sway(a, 4);
  }
  a.over = {};
  a.faceOver = {};
}
function* sway(c, n) {
  for (let i = 0; i < n; i++) {
    over(c, { lean: i % 2 ? 0.07 : -0.07, headA: i % 2 ? -0.1 : 0.1, stretch: 0.97 });
    yield 0.17;
    over(c, { stretch: 1.03 });
    yield 0.13;
  }
  clear(c, 'lean', 'headA', 'stretch');
}
function* waitFor(b, a) {
  if (b.stance !== 'stand') {
    b.stance = 'stand';
    yield 0.3;
  }
  over(b, { look: () => a.headPoint() });
  yield 0.3;
  const d = Math.sign(a.x - b.x) || 1;
  if (b.facing !== d) yield* turnTo(b, d);
  let g = 0;
  while (g++ < 1500) yield;
}
function* receive(b, a, it, scene) {
  if (LOW.includes(b.mood)) b.mood = 'calm'; // a present helps
  over(b, { look: itemPoint(it) });
  Object.assign(b.faceOver, { pupil: 0.75, open: 0.5, wide: 0.7, brow: 1, browUp: 0.28 });
  b.puffs('bang', 1, { spread: 0.05, size: 0.11, vx: 0 });
  b.squashKick += 0.6;
  yield 0.55;
  over(b, { hands: 'reach', lean: 0.12 });
  yield 0.3;
  it.hold(b);
  it.kick(3);
  clear(b, 'hands', 'lean');
  b.faceOver = {};
  b.squashKick += 0.5;
  yield 0.35;
  yield* admire(b);
  if (b.rec.mind.cheer > 0.55) {
    over(b, { look: () => a.headPoint() });
    Object.assign(b.faceOver, { squeeze: 1, open: 0.9, wide: 1.3, blush: 1.6 });
    yield* hop(b, 2, 0.5);
    b.puffs('heart', 3);
    yield 0.5;
  } else {
    over(b, { look: () => a.headPoint(), headA: 0.12, bend: 0.12 });
    Object.assign(b.faceOver, { up: 0, low: 0, arc: 1, blush: 1.8 });
    b.puffs('heart', 1, { size: 0.12 });
    yield 1.2;
  }
  b.over = {};
  b.faceOver = {};
  yield 0.2;
}
// Hatching: quiet, a wobble, a longer wobble, cracks with light in them, a held breath, then everything at once.
export function* hatch(egg, c, { fx, light, onOpen, speed = 1 } = {}) {
  const w = (s) => s / speed;
  c.group.visible = false;
  c.auto = false;
  egg.nudge(1.2);
  yield w(0.8);
  egg.nudge(-1.6);
  yield w(0.7);
  egg.nudge(2.2);
  yield w(0.18);
  egg.nudge(-2.4);
  egg.crack = 0.28;
  yield w(0.7);
  for (let i = 0; i < 3; i++) {
    egg.nudge(i % 2 ? -2.6 : 2.6);
    egg.crack = 0.42 + i * 0.2;
    egg.glow = 0.12 + i * 0.12;
    if (light) light.v = 0.25 + i * 0.25;
    if (fx)
      for (let k = 0; k < 2; k++)
        fx.emit(
          'crumb',
          { x: egg.x + (k - 0.5) * 0.25, y: egg.H * 0.55, z: egg.z + 0.05 },
          { vx: (k - 0.5) * 1.4, vy: 1, g: 6, size: 0.02, life: 0.6, color: c.rec.pal.light },
        );
    yield w(0.36);
  }
  for (let t = 0; t < 14; t++) {
    egg.nudge(t % 2 ? -1.5 : 1.5);
    egg.crack = Math.min(1, egg.crack + 0.03);
    egg.glow += 0.05;
    if (light) light.v += 0.05;
    yield w(0.05);
  }
  yield w(0.42); // the held breath
  egg.crack = 1;
  egg.burst();
  egg.glow = 0.35;
  if (light) light.v = 2.4;
  if (fx) {
    for (let i = 0; i < 10; i++)
      fx.emit(
        'star',
        { x: egg.x, y: egg.H * 0.6, z: egg.z },
        { vx: Math.cos(i * 0.63) * 1.7, vy: Math.sin(i * 0.63) * 1.2 + 0.6, size: 0.05 + 0.03 * (i % 3), life: 0.9 },
      );
    for (let i = 0; i < 9; i++)
      fx.emit(
        'crumb',
        { x: egg.x, y: egg.H * 0.55, z: egg.z + 0.08 },
        { vx: (i - 4) * 0.42, vy: 1.8 + (i % 3) * 0.5, g: 7, size: 0.028, life: 0.9, color: c.rec.pal.light },
      );
  }
  onOpen?.();
  const k = (c.grow = Math.min(0.5, (egg.S * 1.5) / (2 * Math.max(c.rig.bw, c.rig.hw || 0)))),
    rim = egg.H * 0.56,
    face = c.facePoint(0, c.rig.faceBase.ey - c.rig.faceBase.size * 1.3).y;
  c.x = egg.x;
  c.z = egg.z;
  c.raise = rim - c.height * k - 0.05;
  c.raiseTo = c.raise;
  const clip = c.rig.u.uClip,
    floor = (egg.y || 0) + (egg.group.parent?.position.y || 0);
  clip.value = floor + egg.H * 0.42;
  c.onStop = () => {
    clip.value = -99;
    c.raise = undefined;
    c.grow = 1;
    c.growTo = undefined;
    egg.gone = true;
  };
  c.group.visible = true;
  c.stance = 'stand';
  Object.assign(c.faceOver, { up: 0, low: 0, arc: -1 });
  yield w(0.5);
  c.raiseTo = rim + egg.S * 0.2 - face * k;
  clip.value = floor + egg.H * 0.5;
  Object.assign(c.faceOver, { up: 0.5 });
  yield w(0.35);
  c.blinkT = 0;
  c.faceOver = { pupil: 1.2, shine: 1.35, open: 0.12 };
  c.wander = { x: -0.5, y: 0.2, t: 2 };
  yield w(0.6);
  c.wander = { x: 1, y: 0.2, t: 2 };
  yield w(0.6);
  c.wander = { x: 0, y: 0.1, t: 2 };
  yield w(0.5);
  over(c, { stretch: 0.7 });
  yield w(0.25);
  c.y = Math.max(0.01, c.raise);
  c.raise = undefined;
  clip.value = -99;
  clear(c, 'stretch');
  c.faceOver = { squeeze: 1, open: 0.8, wide: 1.3 };
  c.growTo = 1;
  const v = Math.sqrt(2 * c.g * (c.floaty ? 0.55 : 1) * 0.5);
  c.vy = v;
  c.air = true;
  c.vz = 0.5;
  while (c.air) yield;
  c.vz = 0;
  c.faceOver = {};
  yield w(0.35);
  if (light) light.v = 0;
  egg.glow = 0;
  yield* shake(c);
  c.faceOver = { low: 0.4, arc: 1, open: 0.5, wide: 1.3 };
  c.puffs('heart', 2);
  yield w(0.6);
  for (let i = 0; i < 20; i++) {
    egg.fade = i / 20;
    yield 0.03;
  }
  egg.gone = true;
  c.onStop = null;
  c.faceOver = {};
  c.auto = true;
}
function* shake(c) {
  const t0 = c.t;
  while (c.t - t0 < 0.6) {
    const a = Math.sin((c.t - t0) * 46) * (1 - (c.t - t0) / 0.65);
    over(c, { lean: a * 0.18, headA: -a * 0.22, armOut: 0.5 });
    c.faceOver.squeeze = 1;
    yield;
  }
  c.over = {};
  c.faceOver = {};
}
