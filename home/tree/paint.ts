// Everything of the tree home that is drawn with a pen: the trunk, its floor, the rooms, the pillars between them, the door.
// Nothing is a picture from a file. A room is drawn from its state and look (`Room`) and from where the camera is (`Cam`).
import type { Look, Pattern, Rgb } from './look.ts';
import { css, mix, shade } from './look.ts';
import { TILT, wallHeight } from './ring.ts';

export type Cam = { ox: number; oy: number; S: number };
export type Hour = 'day' | 'dusk' | 'night';
export type Pictures = { stand: { bitmap: CanvasImageSource; size: number }; sleep: { bitmap: CanvasImageSource; size: number } };
/** What a room is at the moment: it has a creature, who is awake, asleep or out; or it is still being built. */
export type State = 'awake' | 'asleep' | 'out' | 'building';
export type Room = {
  name: string;
  state: State;
  gold: boolean;
  pics: Pictures;
  seed: number;
  /** Where it stands now, animated: the angle and radius round the fire, and how far it has grown, 0 to 1. */
  angle: number;
  radius: number;
  grow: number;
  /** The look it has now, part way between two looks while it changes. */
  wall: Rgb;
  lamp: Rgb;
  rug: Rgb;
  pillow?: Rgb; // in Deep: the pillow it sleeps on
  pattern: Pattern;
  was: Pattern | null; // the pattern it is changing from, fading out
  mixing: number; // 0 to 1: how far the new pattern has come in
  look: Look;
  /** How much of a dark room has been lit, 0 (dark, being built) to 1: the moment of the third heart. */
  lit: number;
};
export type Env = { hour: Hour; time: number; focus: number; zoom: number; fireLevel: number };

export const sx = (c: Cam, x: number) => c.ox + x * c.S;
export const sy = (c: Cam, y: number, z = 0) => c.oy + y * c.S * TILT - z * c.S;
export const roomWorld = (r: Pick<Room, 'angle' | 'radius'>) => ({ x: Math.cos(r.angle) * r.radius, y: Math.sin(r.angle) * r.radius });

const WOOD = { dark: '#24150c', deep: '#3a2314', mid: '#5b3a21', light: '#8b6139', glow: '#d39a58' } as const;
const smooth = (v: number) => v * v * (3 - 2 * v);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const TAU = Math.PI * 2;

/** Seeded small numbers for things that are scattered (bark lines, knots, items on a shelf): the same every frame. */
function rolls(seed: number): () => number {
  let s = (seed * 9301 + 49297) % 233280;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

// ------------------------------------------------------------------------------------------------ the trunk

/** How tall the trunk's own wall stands at an angle round the floor, in room radii: far beyond the screen at the back. */
export function trunkHeight(angle: number): number {
  const back = clamp01((-Math.sin(angle) + 0.15) / 1.15);
  return 0.3 + 40 * back ** 1.6;
}

/** Bark: long ridges, and a few knots, on a rectangle. Drawn into a cached picture, not every frame. */
export function drawBark(g: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const roll = rolls(seed);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#120a06');
  sky.addColorStop(0.55, '#3b2415');
  sky.addColorStop(1, '#5a3a22');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // ridges of bark: broken lines of uneven length, some dark crevices and some lighter ridges beside them
  for (let i = 0; i < w / 2.2; i++) {
    const x = roll() * w, wide = 1 + roll() * roll() * 7, sway = (roll() - 0.5) * 22, start = roll() * h, long = 50 + roll() * 260, dark = roll() < 0.62;
    g.strokeStyle = dark ? `rgba(10,5,2,${0.2 + roll() * 0.4})` : `rgba(215,150,90,${0.05 + roll() * 0.1})`;
    g.lineWidth = wide;
    g.lineCap = 'round';
    g.beginPath();
    for (let y = start; y <= Math.min(h + 20, start + long); y += 18) g.lineTo(x + Math.sin(y * 0.021 + x) * sway * 0.4 + ((y - start) / long) * sway, y);
    g.stroke();
  }
  g.lineCap = 'butt';
  for (let i = 0; i < 26; i++) {
    // cracks across the grain, and a little moss in them
    const x = roll() * w, y = roll() * h, long = 14 + roll() * 40;
    g.strokeStyle = 'rgba(8,4,2,.35)';
    g.lineWidth = 1 + roll() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + long, y + (roll() - 0.5) * 8);
    g.stroke();
    if (roll() < 0.3) (g.fillStyle = 'rgba(70,100,50,.22)', g.fillRect(x, y - 2, long * 0.6, 3));
  }
  for (let i = 0; i < 5; i++) {
    const x = roll() * w, y = roll() * h * 0.6, r = 14 + roll() * 26;
    for (let k = 4; k >= 0; k--) {
      g.fillStyle = k % 2 ? 'rgba(16,8,4,.5)' : 'rgba(110,70,38,.45)';
      g.beginPath();
      g.ellipse(x, y, r * (0.3 + k * 0.2), r * 0.6 * (0.3 + k * 0.2) * 1.5, 0, 0, TAU);
      g.fill();
    }
  }
}

/**
 * The trunk's inside: its floor (a slice of the tree, with the rings of its years), and its wall, which is one wall all the
 * way round and cut away low at the front, where the door is. Everything else stands in it.
 */
export function drawTrunk(g: CanvasRenderingContext2D, c: Cam, radius: number, bark: CanvasImageSource, barkSize: [number, number], env: Env): void {
  const { S } = c, cx = sx(c, 0), cy = sy(c, 0), rx = radius * S, ry = rx * TILT;
  const STEPS = 48;
  const at = (a: number, r: number, z: number): [number, number] => [cx + Math.cos(a) * r * S, cy + Math.sin(a) * r * S * TILT - z * S];

  // beyond the trunk's own width the same dark wood goes on, so that the screen is never empty
  const wide = g.canvas.width / g.getTransform().a, high = g.canvas.height / g.getTransform().d;
  g.drawImage(bark, 0, 0, wide, high);
  g.fillStyle = 'rgba(6,3,1,.8)';
  g.fillRect(0, 0, wide, high);
  g.save();
  g.beginPath();
  for (let i = 0; i <= STEPS; i++) {
    const a = Math.PI + (i / STEPS) * Math.PI, [x, y] = at(a, radius, 0);
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  for (let i = STEPS; i >= 0; i--) {
    const a = Math.PI + (i / STEPS) * Math.PI, [x, y] = at(a, radius, Math.min(trunkHeight(a), (cy + ry) / S + 5));
    g.lineTo(x, y);
  }
  g.closePath();
  g.clip();
  const scale = Math.max(1, (2 * rx) / barkSize[0]);
  g.drawImage(bark, cx - rx, Math.min(0, cy - ry - barkSize[1] * scale), barkSize[0] * scale, barkSize[1] * scale);
  // lit from the fire below: warm at the bottom of the wall, dark far above
  const lit = g.createRadialGradient(cx, cy, 0, cx, cy, rx * 1.15);
  lit.addColorStop(0, css([255, 150, 70], 0.28 * env.fireLevel));
  lit.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = lit;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  const round = g.createLinearGradient(cx - rx, 0, cx + rx, 0); // a hollow is darker where it turns away from you
  round.addColorStop(0, 'rgba(0,0,0,.97)');
  round.addColorStop(0.12, 'rgba(0,0,0,.6)');
  round.addColorStop(0.32, 'rgba(0,0,0,.1)');
  round.addColorStop(0.68, 'rgba(0,0,0,.1)');
  round.addColorStop(0.88, 'rgba(0,0,0,.6)');
  round.addColorStop(1, 'rgba(0,0,0,.97)');
  g.fillStyle = round;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.restore();

  // the floor: wood with the rings of the tree
  const wood = g.createRadialGradient(cx, cy, 0, cx, cy, rx);
  wood.addColorStop(0, '#9a6e40');
  wood.addColorStop(0.7, '#7d5530');
  wood.addColorStop(1, '#4e321c');
  g.fillStyle = wood;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  g.fill();
  g.save();
  g.clip();
  const roll = rolls(7);
  for (let k = 1; k < radius * 2.2; k++) {
    g.strokeStyle = k % 3 ? 'rgba(40,22,10,.16)' : 'rgba(40,22,10,.3)';
    g.lineWidth = Math.max(1, S * 0.03);
    g.beginPath();
    g.ellipse(cx + (roll() - 0.5) * S * 0.12, cy + (roll() - 0.5) * S * 0.06, (k / 2.2) * S * (1 + roll() * 0.03), (k / 2.2) * S * TILT, 0, 0, TAU);
    g.stroke();
  }
  for (let k = 0; k < 9; k++) {
    const a = roll() * TAU;
    g.strokeStyle = 'rgba(30,16,8,.3)';
    g.lineWidth = Math.max(1, S * 0.025);
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * rx * 0.25, cy + Math.sin(a) * ry * 0.25);
    g.lineTo(cx + Math.cos(a + 0.05) * rx, cy + Math.sin(a + 0.05) * ry);
    g.stroke();
  }
  g.restore();

  // the front of the wall, cut low: you look in over it. Its top is a band of fresh wood, its outside is bark.
  const thick = 0.55;
  const front = (from: number, to: number, fn: (a: number) => void) => {
    for (let i = 0; i <= STEPS; i++) fn(from + ((to - from) * i) / STEPS);
  };
  // two stretches of low wall, one each side of the doorway, which is a gap of 0.4 radians at the front
  for (const part of [[0, Math.PI / 2 - 0.2], [Math.PI / 2 + 0.2, Math.PI]] as const) {
    const top: [number, number][] = [], inner: [number, number][] = [], base: [number, number][] = [];
    front(part[0], part[1], (a) => {
      const h = Math.min(0.9, 0.3 + (1 - Math.sin(a)) * 0.9);
      top.push(at(a, radius + thick, h));
      inner.push(at(a, radius - 0.05, h));
      base.push(at(a, radius + thick, 0));
    });
    const bark2 = g.createLinearGradient(0, cy + ry, 0, cy + ry + S);
    bark2.addColorStop(0, '#4a2f1b');
    bark2.addColorStop(1, '#1d1009');
    g.fillStyle = bark2; // the outside
    g.beginPath();
    top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    [...base].reverse().forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(10,5,2,.4)';
    g.lineWidth = Math.max(1, S * 0.035);
    for (let k = 0; k < top.length; k += 3) {
      g.beginPath();
      g.moveTo(top[k][0], top[k][1]);
      g.lineTo(base[k][0], base[k][1]);
      g.stroke();
    }
    g.fillStyle = '#a2723f'; // the top of the wall
    g.beginPath();
    top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    [...inner].reverse().forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,220,160,.35)';
    g.lineWidth = Math.max(1, S * 0.03);
    g.beginPath();
    inner.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
}

// ---------------------------------------------------------------------------------------------------- pillars

/** A post of wood where two neighbouring rooms meet, from the floor to the top of their walls: it joins them into one. */
export function drawPillar(g: CanvasRenderingContext2D, c: Cam, x: number, y: number, h: number, wide = 0.34): void {
  const px = sx(c, x), py = sy(c, y), top = py - h * c.S, w = wide * c.S;
  const body = g.createLinearGradient(px - w / 2, 0, px + w / 2, 0);
  body.addColorStop(0, '#34200f');
  body.addColorStop(0.35, '#8a5e36');
  body.addColorStop(0.6, '#6e4828');
  body.addColorStop(1, '#2a190c');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(px - w * 0.62, py + w * 0.1);
  g.quadraticCurveTo(px - w * 0.5, (py + top) / 2, px - w * 0.46, top);
  g.lineTo(px + w * 0.46, top);
  g.quadraticCurveTo(px + w * 0.5, (py + top) / 2, px + w * 0.62, py + w * 0.1);
  g.ellipse(px, py + w * 0.1, w * 0.62, w * 0.62 * TILT, 0, 0, Math.PI);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(20,10,4,.4)';
  g.lineWidth = Math.max(1, w * 0.07);
  for (const k of [-0.18, 0.08, 0.26]) {
    g.beginPath();
    g.moveTo(px + w * k, py);
    g.quadraticCurveTo(px + w * (k + 0.05), (py + top) / 2, px + w * k, top);
    g.stroke();
  }
  g.fillStyle = '#b4854f'; // the cut top, a little oval of lighter wood with a ring in it
  g.beginPath();
  g.ellipse(px, top, w * 0.46, w * 0.46 * TILT, 0, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(80,46,22,.6)';
  g.lineWidth = Math.max(1, w * 0.05);
  g.beginPath();
  g.ellipse(px, top, w * 0.25, w * 0.25 * TILT, 0, 0, TAU);
  g.stroke();
}

// ------------------------------------------------------------------------------------------------- the door

/** The door, seen from inside: a gap in the wall with two posts, a step, and daylight on the floor. `radius`: the wall. */
export function drawDoorway(g: CanvasRenderingContext2D, c: Cam, radius: number, env: Env, lampSwing: number): void {
  const x0 = sx(c, -0.88), x1 = sx(c, 0.88), y = sy(c, radius + 0.3);
  const light: Record<Hour, string> = { day: '255,236,190', dusk: '255,170,110', night: '90,110,190' };
  const strength = { day: 0.5, dusk: 0.38, night: 0.16 }[env.hour];
  const patch = g.createLinearGradient(0, y, 0, sy(c, 0));
  patch.addColorStop(0, `rgba(${light[env.hour]},${strength})`);
  patch.addColorStop(1, `rgba(${light[env.hour]},0)`);
  g.fillStyle = patch;
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.lineTo(sx(c, 0.35), sy(c, 0));
  g.lineTo(sx(c, -0.35), sy(c, 0));
  g.closePath();
  g.fill();
  g.fillStyle = '#9a6b3d'; // the step
  g.beginPath();
  g.ellipse(sx(c, 0), y + c.S * 0.1, (x1 - x0) / 2 + c.S * 0.1, c.S * 0.2, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#c28b52';
  g.beginPath();
  g.ellipse(sx(c, 0), y + c.S * 0.04, (x1 - x0) / 2 + c.S * 0.1, c.S * 0.18, 0, 0, TAU);
  g.fill();
  // the leaf stands open against the inside of the wall, on the left: planks, an iron strap, a round knob
  const yb = radius + 0.3, leaf = (along: number, z: number): [number, number] => [sx(c, -0.95 + along * 0.62), sy(c, yb - along * 0.95, z)];
  const wood = g.createLinearGradient(leaf(0, 0)[0], 0, leaf(1, 0)[0] + c.S * 0.3, 0);
  wood.addColorStop(0, '#4a2f19');
  wood.addColorStop(1, '#8a5e36');
  g.fillStyle = wood;
  g.beginPath();
  g.moveTo(...leaf(0, 0));
  g.lineTo(...leaf(1, 0));
  g.lineTo(...leaf(1, 1.15));
  g.lineTo(...leaf(0, 1.15));
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(20,10,4,.5)';
  g.lineWidth = Math.max(1, c.S * 0.02);
  for (const k of [0.25, 0.5, 0.75]) (g.beginPath(), g.moveTo(...leaf(k, 0)), g.lineTo(...leaf(k, 1.15)), g.stroke());
  g.strokeStyle = '#1b1b20';
  g.lineWidth = Math.max(2, c.S * 0.05);
  for (const z of [0.3, 0.85]) (g.beginPath(), g.moveTo(...leaf(0, z)), g.lineTo(...leaf(1, z)), g.stroke());
  drawPillar(g, c, -0.92, yb, 0.7, 0.3);
  drawPillar(g, c, 0.92, yb, 0.7, 0.3);
  // the lamp over the door
  const lx = sx(c, 0) + lampSwing * c.S * 0.04, ly = sy(c, radius + 0.3, 0.95);
  g.strokeStyle = '#2a1a0c';
  g.lineWidth = Math.max(1, c.S * 0.02);
  g.beginPath();
  g.moveTo(sx(c, 0), sy(c, radius + 0.3, 1.3));
  g.lineTo(lx, ly);
  g.stroke();
  const glow = g.createRadialGradient(lx, ly + c.S * 0.07, 0, lx, ly + c.S * 0.07, c.S * 0.6);
  glow.addColorStop(0, 'rgba(255,210,120,.55)');
  glow.addColorStop(1, 'rgba(255,210,120,0)');
  g.fillStyle = glow;
  g.fillRect(lx - c.S * 0.6, ly - c.S * 0.5, c.S * 1.2, c.S * 1.2);
  g.fillStyle = '#ffd88a';
  g.strokeStyle = '#2a1a0c';
  g.lineWidth = Math.max(1.5, c.S * 0.03);
  g.beginPath();
  g.roundRect(lx - c.S * 0.08, ly - c.S * 0.02, c.S * 0.16, c.S * 0.22, c.S * 0.05);
  g.fill();
  g.stroke();
}

// ------------------------------------------------------------------------------------------------- one room

function pattern(g: CanvasRenderingContext2D, kind: Pattern, x0: number, y0: number, x1: number, y1: number, u: number, colour: Rgb, alpha: number): void {
  if (alpha <= 0.01 || kind === 'plain') return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = g.fillStyle = css(colour);
  const step = u * (kind === 'stripes' ? 0.2 : kind === 'dots' ? 0.2 : 0.26);
  g.lineWidth = Math.max(1, u * 0.045);
  if (kind === 'stripes') for (let x = x0; x < x1; x += step) g.fillRect(x, y0, step * 0.45, y1 - y0);
  else if (kind === 'dots') {
    for (let y = y0, row = 0; y < y1; y += step, row++) for (let x = x0 + (row % 2) * step * 0.5; x < x1; x += step) (g.beginPath(), g.arc(x, y, u * 0.04, 0, TAU), g.fill());
  } else if (kind === 'diamonds') {
    g.beginPath();
    for (let x = x0 - (y1 - y0); x < x1; x += step) (g.moveTo(x, y1), g.lineTo(x + (y1 - y0), y0), g.moveTo(x + (y1 - y0), y1), g.lineTo(x, y0));
    g.stroke();
  } else if (kind === 'waves') {
    for (let y = y0 + step * 0.5; y < y1; y += step * 0.8) {
      g.beginPath();
      for (let x = x0; x <= x1; x += u * 0.06) (x === x0 ? g.moveTo : g.lineTo).call(g, x, y + Math.sin(x / (u * 0.12)) * u * 0.035);
      g.stroke();
    }
  } else {
    for (let y = y0, row = 0; y < y1; y += step * 0.9, row++) {
      for (let x = x0 + (row % 2) * step * 0.5; x < x1; x += step) {
        g.beginPath();
        g.ellipse(x, y, u * 0.07, u * 0.03, -0.6 + (row % 3) * 0.5, 0, TAU);
        g.fill();
      }
    }
  }
  g.restore();
}

/** The arc of a room's far side, as points in the room's own space (-1 to 1 across), and how tall the wall is there. */
function wallPoints(room: Room, raise: number): { t: number; h: number }[] {
  const out: { t: number; h: number }[] = [];
  const mine = roomWorld(room);
  for (let i = 0; i <= 16; i++) {
    const t = Math.PI + (i / 16) * Math.PI;
    const a = Math.atan2(mine.y + Math.sin(t) * room.grow, mine.x + Math.cos(t) * room.grow);
    out.push({ t, h: Math.max(wallHeight(a), raise * 1.12) * room.grow });
  }
  return out;
}

const skyOf = (g: CanvasRenderingContext2D, hour: Hour, x: number, y0: number, y1: number): CanvasGradient => {
  const s = g.createLinearGradient(x, y0, x, y1);
  const [a, b] = { day: ['#9fd4f5', '#d8f0ff'], dusk: ['#6c5aa8', '#ffb089'], night: ['#0b1236', '#223468'] }[hour];
  s.addColorStop(0, a);
  s.addColorStop(1, b);
  return s;
};

/** Draws room `room` with its floor centre at (px, py) on the screen and `u` pixels to a radius. */
export function drawRoom(g: CanvasRenderingContext2D, c: Cam, room: Room, env: Env, raise: number, detail: number, dim = 0): void {
  const w = roomWorld(room), cx = sx(c, w.x), cy = sy(c, w.y), u = c.S * room.grow, ry = u * TILT;
  if (u < 3) return;
  const built = room.state !== 'building', dark = 1 - room.lit * 0.9; // dark while it is being built
  const roll = rolls(room.seed);
  const wallColour = built || room.lit > 0 ? mix([150, 112, 70], room.wall, room.lit) : [150, 112, 70] as Rgb; // bare planks until it is lit
  const floorTint = mix([190, 150, 100], mix([170, 122, 78], room.wall, 0.3), room.lit);
  const pts = wallPoints(room, raise);
  const at = (t: number, z: number): [number, number] => [cx + Math.cos(t) * u, cy + Math.sin(t) * ry - z * u];

  // 1. the rim: the hollow is cut into the floor of the tree, with a lip of wood round it that its neighbours share
  g.fillStyle = WOOD.deep;
  g.beginPath();
  g.ellipse(cx, cy + u * 0.03, u * 1.14, ry * 1.14, 0, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(230,170,100,.35)';
  g.lineWidth = Math.max(1, u * 0.035);
  g.beginPath();
  g.ellipse(cx, cy + u * 0.03, u * 1.1, ry * 1.1, 0, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  // 2. the floor
  const fl = g.createLinearGradient(0, cy - ry, 0, cy + ry);
  fl.addColorStop(0, css(shade(floorTint, -0.3)));
  fl.addColorStop(1, css(shade(floorTint, 0.08)));
  g.fillStyle = fl;
  g.beginPath();
  g.ellipse(cx, cy, u, ry, 0, 0, TAU);
  g.fill();
  if (detail > 0) {
    g.strokeStyle = 'rgba(60,34,16,.14)';
    g.lineWidth = Math.max(1, u * 0.02);
    for (const k of [0.86, 0.72]) (g.beginPath(), g.ellipse(cx, cy, u * k, ry * k, 0, 0, TAU), g.stroke());
  }

  // 3. the wall at the back, standing, in its paint (or bare planks); one curve of height for the whole ring
  g.save();
  g.beginPath();
  pts.forEach(({ t }, i) => (i ? g.lineTo(...at(t, 0)) : g.moveTo(...at(t, 0))));
  [...pts].reverse().forEach(({ t, h }) => g.lineTo(...at(t, h / room.grow)));
  g.closePath();
  g.clip();
  const topY = Math.min(...pts.map(({ t, h }) => at(t, h / room.grow)[1])), botY = cy;
  const wg = g.createLinearGradient(0, topY, 0, botY);
  wg.addColorStop(0, css(shade(wallColour, -0.32)));
  wg.addColorStop(1, css(shade(wallColour, 0.06)));
  g.fillStyle = wg;
  g.fillRect(cx - u * 1.1, topY - 2, u * 2.2, botY - topY + 4);
  const patternColour = shade(wallColour, room.lit > 0.5 ? -0.22 : -0.35);
  if (room.lit > 0.05) {
    if (room.was) pattern(g, room.was, cx - u, topY, cx + u, botY, u, patternColour, (1 - room.mixing) * room.lit);
    pattern(g, room.pattern, cx - u, topY, cx + u, botY, u, patternColour, (room.was ? room.mixing : 1) * room.lit);
  } else {
    g.fillStyle = 'rgba(30,16,8,.35)'; // planks
    for (let x = cx - u; x < cx + u; x += u * 0.3) g.fillRect(x, topY, Math.max(1, u * 0.018), botY - topY);
  }
  const cyl = g.createLinearGradient(cx - u, 0, cx + u, 0); // a round wall is darker where it turns away
  cyl.addColorStop(0, 'rgba(10,4,0,.42)');
  cyl.addColorStop(0.3, 'rgba(10,4,0,0)');
  cyl.addColorStop(0.7, 'rgba(10,4,0,0)');
  cyl.addColorStop(1, 'rgba(10,4,0,.42)');
  g.fillStyle = cyl;
  g.fillRect(cx - u * 1.1, topY - 2, u * 2.2, botY - topY + 4);
  g.restore();
  // where wall and floor meet
  g.strokeStyle = 'rgba(20,10,4,.35)';
  g.lineWidth = Math.max(1, u * 0.05);
  g.beginPath();
  pts.forEach(({ t }, i) => (i ? g.lineTo(...at(t, 0)) : g.moveTo(...at(t, 0))));
  g.stroke();
  // the top of the wall: a beam that runs on into the next room's, so that it is one wall
  g.lineCap = 'round';
  g.strokeStyle = '#5a3920';
  g.lineWidth = Math.max(2, u * 0.12);
  g.beginPath();
  pts.forEach(({ t, h }, i) => (i ? g.lineTo(...at(t, h / room.grow)) : g.moveTo(...at(t, h / room.grow))));
  g.stroke();
  g.strokeStyle = 'rgba(235,180,110,.55)';
  g.lineWidth = Math.max(1, u * 0.035);
  g.translate(0, -u * 0.03);
  g.beginPath();
  pts.forEach(({ t, h }, i) => (i ? g.lineTo(...at(t, h / room.grow)) : g.moveTo(...at(t, h / room.grow))));
  g.stroke();
  g.translate(0, u * 0.03);
  g.lineCap = 'butt';

  const heightAt = (t: number) => pts.reduce((best, p) => (Math.abs(p.t - t) < Math.abs(best.t - t) ? p : best)).h;

  // 4. the window, where the wall is tall enough: it shows the weather outside, small and far
  const tw = 1.62 * Math.PI, hw = heightAt(tw);
  if (hw > 0.85 * room.grow && detail > 0) {
    const [wx, wy] = at(tw, hw * 0.56), r = u * 0.24;
    g.fillStyle = skyOf(g, env.hour, wx, wy - r, wy + r);
    g.beginPath();
    g.arc(wx, wy, r, 0, TAU);
    g.fill();
    if (env.hour === 'night') (g.fillStyle = '#fff', g.fillRect(wx - r * 0.3, wy - r * 0.3, 2, 2), g.fillRect(wx + r * 0.35, wy + r * 0.1, 2, 2));
    else (g.fillStyle = 'rgba(255,255,255,.7)', g.beginPath(), g.ellipse(wx + r * 0.2, wy - r * 0.2, r * 0.4, r * 0.16, 0, 0, TAU), g.fill());
    g.strokeStyle = '#5a3920';
    g.lineWidth = Math.max(2, u * 0.06);
    g.beginPath();
    g.arc(wx, wy, r, 0, TAU);
    g.moveTo(wx - r, wy);
    g.lineTo(wx + r, wy);
    g.moveTo(wx, wy - r);
    g.lineTo(wx, wy + r);
    g.stroke();
    if (room.lit < 1) (g.fillStyle = `rgba(14,8,4,${(1 - room.lit) * 0.8})`, g.beginPath(), g.arc(wx, wy, r, 0, TAU), g.fill());
  }
  // 5. the shelf, with what has been given to it
  const ts = 1.2 * Math.PI, hs = heightAt(ts);
  if (hs > 0.85 * room.grow && detail > 0 && built) {
    const [bx, by] = at(ts, hs * 0.5), len = u * 0.55;
    g.fillStyle = '#6b4526';
    g.fillRect(bx - len / 2, by, len, u * 0.05);
    g.fillStyle = '#3d2614';
    g.fillRect(bx - len * 0.4, by + u * 0.05, u * 0.04, u * 0.1);
    g.fillRect(bx + len * 0.36, by + u * 0.05, u * 0.04, u * 0.1);
    const items = ['#a45ec8', '#ffd25a', '#4cc0a8', '#ff7b6b', '#7aa6ff'];
    for (let i = 0; i < 4; i++) {
      const ix = bx - len * 0.38 + i * len * 0.25, shape = Math.floor(roll() * 3);
      g.fillStyle = items[Math.floor(roll() * items.length)];
      g.beginPath();
      if (shape === 0) g.arc(ix, by - u * 0.06, u * 0.06, 0, TAU);
      else if (shape === 1) g.rect(ix - u * 0.05, by - u * 0.1, u * 0.1, u * 0.1);
      else (g.moveTo(ix - u * 0.06, by), g.lineTo(ix, by - u * 0.14), g.lineTo(ix + u * 0.06, by));
      g.fill();
    }
  }

  // 6. what is on the floor: a rug, a bed, a stand, a lamp
  if (built) {
    const rug = mix([90, 60, 40], room.rug, room.lit);
    g.fillStyle = css(shade(rug, -0.15));
    g.beginPath();
    g.ellipse(cx + u * 0.04, cy + ry * 0.2, u * 0.66, ry * 0.66, 0, 0, TAU);
    g.fill();
    g.fillStyle = css(rug);
    g.beginPath();
    g.ellipse(cx + u * 0.04, cy + ry * 0.2, u * 0.58, ry * 0.58, 0, 0, TAU);
    g.fill();
    g.strokeStyle = css(shade(rug, 0.4), 0.8);
    g.lineWidth = Math.max(1, u * 0.03);
    g.setLineDash([u * 0.1, u * 0.07]);
    g.beginPath();
    g.ellipse(cx + u * 0.04, cy + ry * 0.2, u * 0.42, ry * 0.42, 0, 0, TAU);
    g.stroke();
    g.setLineDash([]);
  }
  const bedX = cx - u * 0.44, bedY = cy - ry * 0.34;
  if (built) {
    g.fillStyle = '#6a4526';
    g.beginPath();
    g.ellipse(bedX, bedY, u * 0.36, ry * 0.4, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#f2e1c0';
    g.beginPath();
    g.ellipse(bedX, bedY - u * 0.01, u * 0.3, ry * 0.32, 0, 0, TAU);
    g.fill();
    g.fillStyle = css(shade(room.rug, 0.35));
    g.beginPath();
    g.ellipse(bedX - u * 0.15, bedY - ry * 0.05, u * 0.1, ry * 0.12, 0, 0, TAU);
    g.fill();
  }
  // the stand: empty, until the golden thing stands on it
  const standX = cx + u * 0.52, standY = cy + ry * 0.38;
  if (built && detail > 0) {
    g.fillStyle = '#5a3920';
    g.fillRect(standX - u * 0.07, standY - u * 0.2, u * 0.14, u * 0.2);
    g.fillStyle = '#8b6139';
    g.beginPath();
    g.ellipse(standX, standY - u * 0.2, u * 0.12, u * 0.12 * TILT, 0, 0, TAU);
    g.fill();
    if (room.gold) {
      const glow = g.createRadialGradient(standX, standY - u * 0.34, 0, standX, standY - u * 0.34, u * 0.34);
      glow.addColorStop(0, 'rgba(255,220,90,.85)');
      glow.addColorStop(1, 'rgba(255,200,60,0)');
      g.fillStyle = glow;
      g.fillRect(standX - u * 0.4, standY - u * 0.7, u * 0.8, u * 0.7);
      star(g, standX, standY - u * 0.34 + Math.sin(env.time * 2 + room.seed) * u * 0.015, u * 0.1, '#ffd24a');
    }
  }
  const lampX = cx + u * 0.68, lampY = cy - ry * 0.3;
  const lamp = built ? mix([50, 36, 24], room.lamp, room.state === 'out' ? 0.55 * room.lit : room.lit) : ([60, 44, 30] as Rgb);
  if (built) {
    g.strokeStyle = '#3a2412';
    g.lineWidth = Math.max(1.5, u * 0.035);
    g.beginPath();
    g.moveTo(lampX, lampY);
    g.lineTo(lampX, lampY - u * 0.42);
    g.stroke();
    g.fillStyle = css(lamp);
    g.beginPath();
    g.moveTo(lampX - u * 0.12, lampY - u * 0.32);
    g.lineTo(lampX + u * 0.12, lampY - u * 0.32);
    g.lineTo(lampX + u * 0.07, lampY - u * 0.5);
    g.lineTo(lampX - u * 0.07, lampY - u * 0.5);
    g.closePath();
    g.fill();
  }

  // 7. the creature, or its shadow, or the carpenter's work
  const beat = Math.sin(env.time * 2.2 + room.seed * 3);
  if (room.state === 'awake' || room.state === 'asleep') {
    const flip = w.x > 0.3 ? -1 : 1, asleep = room.state === 'asleep';
    const pic = asleep ? room.pics.sleep : room.pics.stand;
    const size = u * Math.min(1.2, Math.max(0.5, pic.size * 1.1)), bx = asleep ? bedX : cx + u * 0.02;
    const by = asleep ? bedY + ry * 0.2 : cy + ry * 0.48;
    const squash = 1 + beat * (asleep ? 0.025 : 0.02);
    g.fillStyle = 'rgba(20,10,4,.25)';
    g.beginPath();
    g.ellipse(bx, by, size * 0.3, size * 0.3 * TILT, 0, 0, TAU);
    g.fill();
    g.save();
    g.translate(bx, by);
    g.scale(flip, 1);
    g.drawImage(pic.bitmap, -size / 2, -size * squash + size * 0.04, size, size * squash);
    g.restore();
    if (asleep) {
      g.fillStyle = css(shade(room.rug, 0.1), 0.95); // the blanket, over its lower half
      g.beginPath();
      g.ellipse(bedX + u * 0.02, bedY + ry * 0.12, u * 0.3, ry * 0.26, 0, 0, Math.PI);
      g.fill();
    }
  } else if (room.state === 'out') {
    g.fillStyle = 'rgba(20,10,4,.2)';
    g.beginPath();
    g.ellipse(cx + u * 0.02, cy + ry * 0.4, u * 0.38, ry * 0.38, 0, 0, TAU);
    g.fill();
  } else {
    carpenter(g, cx, cy, u, ry, env.time, room.seed);
  }

  // 8. light: the lamp's glow, a gold rim, and the dark of a room that is not yet lit
  if (built && room.lit > 0.2 && room.state !== 'out') {
    const g2 = g.createRadialGradient(lampX, lampY - u * 0.4, 0, lampX, lampY - u * 0.4, u * 0.7);
    g2.addColorStop(0, css(room.lamp, 0.42 * room.lit));
    g2.addColorStop(1, css(room.lamp, 0));
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = g2;
    g.fillRect(lampX - u * 0.8, lampY - u * 1.2, u * 1.6, u * 1.5);
    g.restore();
  }
  const veil = Math.min(0.88, 0.62 * dark + dim);
  if (veil > 0.02) {
    g.save();
    g.fillStyle = `rgba(10,6,14,${veil})`;
    g.beginPath();
    g.ellipse(cx, cy, u * 1.1, ry * 1.1, 0, 0, TAU);
    pts.forEach(({ t }, i) => (i ? g.lineTo(...at(t, 0)) : g.moveTo(...at(t, 0))));
    [...pts].reverse().forEach(({ t, h }) => g.lineTo(...at(t, h / room.grow)));
    g.fill();
    g.restore();
  }
  if (room.gold) {
    g.strokeStyle = 'rgba(255,210,80,.95)';
    g.lineWidth = Math.max(2, u * 0.07);
    g.beginPath();
    g.ellipse(cx, cy, u * 1.1, ry * 1.1, 0, 0, TAU);
    g.stroke();
    star(g, cx, cy + ry * 1.1 + u * 0.02, u * 0.14, '#ffd24a');
  }
}

/** A room's name, on the rim at the front. Drawn last, over the light, so that it can always be read. */
export function drawName(g: CanvasRenderingContext2D, c: Cam, room: Room): void {
  const w = roomWorld(room), u = c.S * room.grow;
  if (room.grow < 0.5) return;
  const size = Math.min(17, Math.max(10, u * 0.21)), text = room.state === 'building' ? `${room.name} (soon)` : room.name;
  g.font = `700 ${size}px "Zen Maru Gothic", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(25,12,6,.85)';
  g.globalAlpha = room.state === 'out' ? 0.6 : 1; // somebody who is out has a dimmer name
  g.fillStyle = room.gold ? '#ffe28a' : '#fff1d6';
  const x = sx(c, w.x), y = sy(c, w.y) + u * TILT * 0.74;
  g.strokeText(text, x, y);
  g.fillText(text, x, y);
  g.globalAlpha = 1;
}

export function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  g.fillStyle = colour;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

/** A pile of planks, a saw, and a small hammer that knocks: the room is being built. */
function carpenter(g: CanvasRenderingContext2D, cx: number, cy: number, u: number, ry: number, time: number, seed: number): void {
  g.fillStyle = '#b98b55';
  for (let i = 0; i < 3; i++) g.fillRect(cx - u * 0.5 + i * u * 0.03, cy + ry * 0.25 - i * u * 0.05, u * 0.5, u * 0.045);
  g.fillStyle = 'rgba(240,215,170,.6)'; // sawdust
  for (let i = 0; i < 9; i++) g.fillRect(cx - u * 0.1 + ((i * 37 + seed) % 11) * u * 0.05, cy + ry * 0.45 + ((i * 17) % 5) * ry * 0.06, Math.max(1, u * 0.02), Math.max(1, u * 0.02));
  // the saw, lying on the floor: a blade with teeth and a handle
  g.save();
  g.translate(cx + u * 0.1, cy + ry * 0.55);
  g.rotate(-0.25);
  g.fillStyle = '#b9c0c6';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(u * 0.42, 0);
  g.lineTo(u * 0.42, u * 0.08);
  for (let i = 8; i >= 0; i--) g.lineTo((u * 0.42 * i) / 8, u * 0.08 + (i % 2 ? u * 0.025 : 0));
  g.closePath();
  g.fill();
  g.fillStyle = '#7a4a24';
  g.fillRect(-u * 0.12, -u * 0.02, u * 0.13, u * 0.12);
  g.restore();
  // the hammer: it knocks about twice a second, and a little spark jumps
  const phase = (time * 1.8 + seed) % 1, swing = phase < 0.25 ? Math.sin((phase / 0.25) * Math.PI) : 0;
  const hx = cx - u * 0.1, hy = cy + ry * 0.05;
  g.save();
  g.translate(hx, hy);
  g.rotate(-0.9 + swing * 1.0);
  g.fillStyle = '#7a4a24';
  g.fillRect(-u * 0.025, -u * 0.34, u * 0.05, u * 0.34);
  g.fillStyle = '#6b7279';
  g.fillRect(-u * 0.11, -u * 0.4, u * 0.22, u * 0.1);
  g.restore();
  if (phase > 0.2 && phase < 0.4) {
    g.fillStyle = 'rgba(255,230,150,.9)';
    for (let i = 0; i < 3; i++) g.fillRect(hx + u * (0.08 + i * 0.04), hy - u * (0.02 + (phase - 0.2) * (0.5 + i * 0.3)), Math.max(1.5, u * 0.025), Math.max(1.5, u * 0.025));
  }
}

/** A shaft of daylight (or moonlight) from a knothole high in the trunk, with dust turning in it: this is a tree, not a stage. */
export function drawShaft(g: CanvasRenderingContext2D, c: Cam, env: Env, width: number, floorY: number): void {
  const strength = { day: 0.13, dusk: 0.08, night: 0.05 }[env.hour], colour = env.hour === 'night' ? '150,170,255' : env.hour === 'dusk' ? '255,170,110' : '255,236,190';
  const x = width * 0.7, top = Math.max(0, floorY - c.S * 9);
  const beam = g.createLinearGradient(0, top, 0, floorY);
  beam.addColorStop(0, `rgba(${colour},${strength})`);
  beam.addColorStop(1, `rgba(${colour},0)`);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(x - c.S * 0.25, top);
  g.lineTo(x + c.S * 0.25, top);
  g.lineTo(x - c.S * 1.2, floorY);
  g.lineTo(x - c.S * 2.8, floorY);
  g.closePath();
  g.fill();
  for (let i = 0; i < 14; i++) {
    const phase = (env.time * (0.02 + (i % 5) * 0.006) + i * 0.137) % 1, y = top + phase * (floorY - top), spread = (phase * 1.8 + 0.1) * c.S;
    g.fillStyle = `rgba(${colour},${0.5 * strength * 4 * Math.sin(phase * Math.PI)})`;
    g.fillRect(x - spread * (0.6 + ((i * 37) % 10) / 10) - c.S * 0.1 + Math.sin(env.time * 0.7 + i) * 4, y, 1.6, 1.6);
  }
  g.restore();
}
