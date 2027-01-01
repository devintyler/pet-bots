// The small things that hang from the twig at the top of a wide screen (top-row.ts), one for each button: a jar with your sparks, two
// hearts on one stalk, a basket, a book with a pressed flower, a hammock, and a chest of drawers. Each is painted once and then copied.
// All of them hang from (0, 0) and are about 40 wide and 36 high.
import { TAU, glow, leaf, lerp, mix, plant, see, sheet } from './paint.ts';
import type { Brush, Sheet } from './paint.ts';
import type { Theme } from './themes.ts';

export const HANGINGS = ['shop-open', 'friends', 'basket-open', 'album-open', 'sit-back', 'look'] as const;
export type Hanging = (typeof HANGINGS)[number];

type Wood = { dark: string; mid: string; light: string; line: string };
const WOODS: Record<'day' | 'night', Wood> = {
  day: { dark: '#7d4b27', mid: '#b67a43', light: '#eec38a', line: '#4b2a14' },
  night: { dark: '#4a2e22', mid: '#8a5c3c', light: '#d6a672', line: '#22140e' },
};
const down = (g: Brush, top: number, foot: number, ...colours: string[]): CanvasGradient => {
  const fill = g.createLinearGradient(0, top, 0, foot);
  colours.forEach((c, i) => fill.addColorStop(i / (colours.length - 1), c));
  return fill;
};
function strings(g: Brush, colour: string, ...to: readonly (readonly [number, number])[]): void {
  g.strokeStyle = colour;
  g.lineWidth = 1.1;
  for (const [x, y] of to) {
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(x * 0.35, y * 0.7, x, y);
    g.stroke();
  }
}
const edge = (g: Brush, colour: string, wide = 1): void => {
  g.strokeStyle = colour;
  g.lineWidth = wide;
  g.stroke();
};
function star(g: Brush, x: number, y: number, r: number, turn: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn + (i * TAU) / 10, far = i % 2 ? r * 0.5 : r;
    g.lineTo(x + Math.sin(a) * far, y - Math.cos(a) * far);
  }
  g.closePath();
  g.lineJoin = 'round';
  g.fillStyle = down(g, y - r, y + r, '#fff3b0', '#ffce55', '#f0a02e');
  g.fill();
  edge(g, '#a8651a', 0.9);
}

/** A jar of light: your sparks are in it. */
function jar(g: Brush, w: Wood): void {
  strings(g, w.line, [-8, 9], [8, 9]);
  glow(g, 0, 25, 21, '#ffc95c', 0.75);
  g.beginPath();
  g.moveTo(-8, 11);
  g.bezierCurveTo(-8, 15, -14, 15, -14, 22);
  g.lineTo(-14, 32);
  g.quadraticCurveTo(-14, 38, -7, 38);
  g.lineTo(7, 38);
  g.quadraticCurveTo(14, 38, 14, 32);
  g.lineTo(14, 22);
  g.bezierCurveTo(14, 15, 8, 15, 8, 11);
  g.closePath();
  g.fillStyle = down(g, 11, 38, 'rgba(232,250,246,.62)', 'rgba(255,226,140,.5)', 'rgba(255,196,86,.72)');
  g.fill();
  for (const [x, y, r, turn] of [[-5.5, 32, 5, 0.3], [6, 31.500, 5.4, -0.25], [0.2, 23.500, 5.6, 0.1]] as const) star(g, x, y, r, turn);
  edge(g, 'rgba(255,255,255,.9)', 1.3);
  g.beginPath();
  g.moveTo(-10.500, 21);
  g.quadraticCurveTo(-11.500, 27, -10.500, 32);
  edge(g, 'rgba(255,255,255,.85)', 1.8);
  g.beginPath();
  g.roundRect(-9, 7, 18, 6, 2.4);
  g.fillStyle = down(g, 7, 13, w.light, w.mid);
  g.fill();
  edge(g, w.line, 0.9);
}
/** Two hearts on one stalk, like cherries. */
function cherries(g: Brush, w: Wood, th: Theme): void {
  strings(g, th.stem[0], [-9, 19], [9, 15]);
  plant(g, leaf(11, 19, '#3f7040', '#7fb25a', '#dcefa6', 'heart'), 0, 2, 1.95, 0.95);
  for (const [x, y, size, turn] of [[9, 23, 0.9, 0.16], [-8.500, 28, 1.04, -0.14]] as const) {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(size, size);
    g.beginPath();
    g.moveTo(0, -5);
    g.bezierCurveTo(3.500, -12.500, 14, -10, 12.300, -1);
    g.bezierCurveTo(10.500, 6, 3.500, 8.500, 0, 13);
    g.bezierCurveTo(-3.500, 8.500, -10.500, 6, -12.300, -1);
    g.bezierCurveTo(-14, -10, -3.500, -12.500, 0, -5);
    const body = g.createRadialGradient(-4, -5, 0.5, 0, 0, 16);
    ['#ffd3d6', '#ee7389', '#b93557'].forEach((c, i) => body.addColorStop([0, 0.45, 1][i], c));
    g.fillStyle = body;
    g.fill();
    edge(g, '#7c1f3c', 0.9);
    g.beginPath();
    g.moveTo(-8.500, -3);
    g.quadraticCurveTo(-8, -6.800, -5, -7.400);
    g.lineCap = 'round';
    edge(g, 'rgba(255,255,255,.85)', 1.7);
    g.restore();
  }
}
/** A basket of wicker, with something in it. */
function basket(g: Brush, w: Wood): void {
  g.beginPath();
  g.moveTo(-15, 22);
  g.bezierCurveTo(-15, -6, 15, -6, 15, 22);
  edge(g, w.line, 4);
  edge(g, w.light, 2.2);
  plant(g, leaf(9, 16, '#3f7040', '#7fb25a', '#dcefa6', 'heart'), 6, 23, 0.5, 1);
  for (const [x, y, r, a, b] of [[-5, 18, 6, '#ffb1a0', '#d4505c'], [3.500, 20, 4.600, '#ffe59a', '#e5a135']] as const) {
    const ball = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 0.4, x, y, r);
    ball.addColorStop(0, a);
    ball.addColorStop(1, b);
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = ball;
    g.fill();
    edge(g, w.line, 0.8);
  }
  const shape = () => {
    g.beginPath();
    g.moveTo(-17, 22);
    g.lineTo(17, 22);
    g.quadraticCurveTo(16, 38, 9, 39);
    g.lineTo(-9, 39);
    g.quadraticCurveTo(-16, 38, -17, 22);
    g.closePath();
  };
  shape();
  g.fillStyle = down(g, 21, 39, w.light, w.mid, w.dark);
  g.fill();
  g.save();
  g.clip();
  g.lineWidth = 1.1;
  for (let row = 0; row < 4; row++)
    for (let i = -5; i < 6; i++) {
      const x = i * 7 + (row % 2) * 3.500, y = 25 + row * 4.200;
      g.beginPath();
      g.moveTo(x - 3.200, y);
      g.quadraticCurveTo(x, y - 2.400, x + 3.200, y);
      g.strokeStyle = see(w.light, 0.9);
      g.stroke();
      g.beginPath();
      g.moveTo(x - 3.200, y + 1.400);
      g.quadraticCurveTo(x, y - 1, x + 3.200, y + 1.400);
      g.strokeStyle = see(w.line, 0.5);
      g.stroke();
    }
  g.restore();
  shape();
  edge(g, w.line, 1);
  g.beginPath();
  g.roundRect(-18.500, 20, 37, 4.600, 2.300);
  g.fillStyle = down(g, 20, 24.600, mix(w.light, '#ffffff', 0.25), w.mid);
  g.fill();
  edge(g, w.line, 0.9);
}
/** A book with a pressed flower on it, and a ribbon between its pages. */
function book(g: Brush, w: Wood, th: Theme): void {
  strings(g, w.line, [-9, 10], [9, 10]);
  g.save();
  g.translate(0, 24);
  g.rotate(-0.07);
  g.fillStyle = '#b8444f';
  g.beginPath(); // the ribbon
  g.moveTo(6, 12);
  g.lineTo(6, 20);
  g.lineTo(8.200, 17.500);
  g.lineTo(10.400, 20);
  g.lineTo(10.400, 12);
  g.fill();
  g.beginPath();
  g.roundRect(-12.500, -14, 29, 29.500, 2.500); // its pages
  g.fillStyle = down(g, -14, 15, '#fff8e2', '#e8d6a8');
  g.fill();
  edge(g, w.line, 0.9);
  g.beginPath();
  g.roundRect(-15.500, -15.500, 29, 30, [3, 4, 4, 3]);
  g.fillStyle = down(g, -15, 15, '#6fa39a', '#3f7770', '#2a5552');
  g.fill();
  edge(g, '#143230', 1);
  g.fillStyle = 'rgba(16,46,44,.45)';
  g.fillRect(-15.500, -14.500, 5, 28);
  g.beginPath();
  g.roundRect(-7.500, -11, 17.500, 21, 8);
  g.fillStyle = '#fbf2d8';
  g.fill();
  edge(g, '#d9b968', 1.2);
  g.drawImage(th.flower, -8, -9.500, 19, 19 * (th.flower.h / th.flower.w));
  g.restore();
}
/** A hammock out of one large leaf, with a pillow. */
function hammock(g: Brush, w: Wood): void {
  strings(g, w.line, [-18, 21], [18, 21], [-16, 23], [16, 23]);
  g.beginPath(); // the far side of it
  g.moveTo(-19, 21);
  g.quadraticCurveTo(0, 32, 19, 21);
  g.quadraticCurveTo(0, 27, -19, 21);
  g.fillStyle = '#48713c';
  g.fill();
  g.save();
  g.translate(-7.500, 23);
  g.rotate(0.3);
  g.beginPath();
  g.roundRect(-7, -5.500, 14, 9.500, 4.400);
  g.fillStyle = down(g, -5.500, 4, '#fffaf0', '#f0cfc4');
  g.fill();
  edge(g, '#8a5a50', 0.9);
  g.restore();
  g.beginPath();
  g.moveTo(-20, 20);
  g.bezierCurveTo(-13, 41, 13, 41, 20, 20);
  g.quadraticCurveTo(0, 33.500, -20, 20);
  g.fillStyle = down(g, 22, 38, '#c9e08c', '#83ad52', '#4f7c3c');
  g.fill();
  edge(g, '#2c4a26', 1);
  for (let i = -3; i <= 3; i++) {
    g.beginPath();
    g.moveTo(i * 4.600, 29.300 - Math.abs(i) * 1.150);
    g.quadraticCurveTo(i * 4.300, 33, i * 3.600, 35.200 - Math.abs(i) * 0.750);
    edge(g, 'rgba(240,252,200,.75)', 0.9);
  }
}
/** A little chest of drawers. */
function chest(g: Brush, w: Wood): void {
  strings(g, w.line, [-11, 9], [11, 9]);
  g.beginPath();
  g.roundRect(-14, 10, 28, 28, 3);
  g.fillStyle = down(g, 10, 38, w.mid, w.dark);
  g.fill();
  edge(g, w.line, 1);
  g.beginPath();
  g.roundRect(-17, 7.500, 34, 5, 2.400);
  g.fillStyle = down(g, 7.500, 12.500, mix(w.light, '#ffffff', 0.2), w.mid);
  g.fill();
  edge(g, w.line, 0.9);
  for (const [i, out] of [[0, 0], [1, 1.600], [2, 0]] as const) {
    const y = 14.500 + i * 7.700;
    g.save();
    g.shadowColor = 'rgba(20,8,2,.55)';
    g.shadowBlur = 2 + out * 2;
    g.shadowOffsetY = 1 + out;
    g.beginPath();
    g.roundRect(-11.500 - out, y, 23 + 2 * out, 6.400, 1.800);
    g.fillStyle = down(g, y, y + 6.400, w.light, mix(w.light, w.mid, 0.75));
    g.fill();
    g.restore();
    edge(g, see(w.line, 0.7), 0.7);
    g.beginPath();
    g.arc(0, y + 3.300, 1.700, 0, TAU);
    g.fillStyle = '#ffe08a';
    g.fill();
    edge(g, '#7c4b12', 0.7);
  }
}

const DRAWS: Record<Hanging, (g: Brush, w: Wood, th: Theme) => void> = { 'shop-open': jar, friends: cherries, 'basket-open': basket, 'album-open': book, 'sit-back': hammock, look: chest };
/** Room for what hangs: 56 wide, 46 high, its string at (28, 2). */
export const HANGS_AT = [28, 2] as const;
const painted = new Map<string, Sheet>();
export function hanging(which: Hanging, th: Theme): Sheet {
  const light = th.name === 'day' || th.name === 'nook-day' ? 'day' : 'night', key = `${which} ${th.name}`;
  let s = painted.get(key);
  if (!s) painted.set(key, (s = sheet(56, 48, (g) => (g.translate(...HANGS_AT), DRAWS[which](g, WOODS[light], th)), 3)));
  return s;
}

/** A flower like a trumpet, turned to the right: whoever calls through it is heard by all. In the cave it is cut from crystal. `loud`: 0 to 1. */
export function trumpet(g: Brush, th: Theme, x: number, y: number, size: number, loud: number): void {
  const [throat, mid, rim] = th.water ? ['#7c6bd0', '#b9a4f4', '#e9fbff'] : th.day || th.name.startsWith('nook') ? ['#c2603c', '#f2a65a', '#fff0c4'] : ['#6f78c8', '#b4bff2', '#f6f8ff'];
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.lineCap = g.lineJoin = 'round';
  g.beginPath(); // the stem it stands on
  g.moveTo(-8, 27);
  g.bezierCurveTo(-15, 20, -19, 13, -15, 7);
  edge(g, th.stem[0], 3.200);
  edge(g, th.stem[1], 1.300);
  plant(g, th.leaves[0], -13, 20, -1.1, 0.5);
  plant(g, th.leaves[2], -10, 25, 0.9, 0.5);
  g.rotate(-0.34);
  const wide = lerp(13, 15.500, loud);
  g.beginPath(); // its long throat, and the bell
  g.moveTo(-17, 1);
  g.bezierCurveTo(-8, -2, 3, -4, 13, -wide);
  g.lineTo(13, wide);
  g.bezierCurveTo(3, 6, -8, 6, -17, 5);
  g.closePath();
  const body = g.createLinearGradient(-17, 0, 15, 0);
  [mix(throat, '#3a5a3a', 0.35), mid, rim].forEach((c, i) => body.addColorStop([0, 0.5, 1][i], c));
  g.fillStyle = body;
  g.fill();
  const line = th.water ? 'rgba(255,255,255,.85)' : mix(throat, '#2a1420', 0.5);
  edge(g, line, 1.100);
  g.beginPath(); // its open mouth, with a waved rim
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU, r = 1 + Math.cos(a * 5) * (th.water ? 0 : 0.085);
    g.lineTo(13 + Math.cos(a) * 5.600 * r, Math.sin(a) * wide * r);
  }
  g.closePath();
  const mouth = g.createRadialGradient(12, 0, 0.5, 13, 0, wide);
  [mix(throat, '#1c0c1c', 0.35), throat, mid, rim].forEach((c, i) => mouth.addColorStop([0, 0.3, 0.7, 1][i], c));
  g.fillStyle = mouth;
  g.fill();
  edge(g, line, 1.100);
  for (const [k, far] of [[0, 7], [1, 13], [2, 19]] as const) { // what it calls
    const much = Math.min(1, Math.max(0, 0.45 + loud * 1.6 - k * 0.3));
    if (much <= 0) continue;
    g.globalAlpha = much;
    g.beginPath();
    g.ellipse(17, 0, far * 0.62, far * 1.05 + 3, 0, -0.75, 0.75);
    edge(g, th.day ? '#b5703a' : th.water ? '#d8fbff' : '#fff0b8', 2);
  }
  g.restore();
}
