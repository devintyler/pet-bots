// The painted pieces of the interface: a button, a heart, and the bud that opens when somebody asks for something. Each is drawn
// from a few numbers between 0 and 1 (how near the hand is, how far it is open), so that it can glide from one state to another.
import { TAU, clamp, glow, lay, lerp, lit, mix, plant, see, smooth } from './paint.ts';
import type { Brush } from './paint.ts';
import { stamens } from './themes.ts';
import type { Theme } from './themes.ts';

export type Box = { x: number; y: number; w: number; h: number };
/**
 * The kinds of buttons, as `data-b` says it in the page: `main` is the one large button, `round` one with a sign, `tab` and `plain`
 * words, `yes` and `bad` coloured ones (`round-bad`: such a one with a sign), `item` a thing, `pal` somebody, `tiny` a small sign.
 * `bare`: nothing is painted for it (a thing on a shelf).
 */
export type Kind = 'main' | 'round' | 'tab' | 'plain' | 'yes' | 'bad' | 'round-bad' | 'item' | 'pal' | 'tiny' | 'bare';
/** How a button feels just now, each from 0 to 1: a hand is near, it was just pressed, it is on. `sway`: its leaves. */
export type Feel = { near: number; pressed: number; on: number; sway: number };

/** Glass with a lit rim, a light inside that wakes under the hand, and something that grows on it. `size` is how far it has grown. */
export function paintButton(g: Brush, th: Theme, { x, y, w, h }: Box, kind: Kind, s: Feel, seed: number, size: number): void {
  if (kind === 'bare') return;
  const c = th.button, main = kind === 'main', yes = kind === 'yes', bad = kind === 'bad' || kind === 'round-bad', on = main ? s.on : 0;
  const r = Math.min(h / 2, kind === 'item' || kind === 'pal' ? 22 : h / 2), X = x + w / 2, Y = y + h / 2, wakes = Math.max(s.near, s.on);
  g.save();
  g.translate(X, Y);
  g.scale(size * (1 + s.near * 0.022 - s.pressed * 0.05), size * (1 + s.near * 0.022 - s.pressed * 0.07));
  g.translate(-X, -Y);
  // The light round it.
  lit(g, !th.day, () => {
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, much] of [[0, 0.62], [0.55, 0.24], [1, 0]]) halo.addColorStop(at, see(c.halo, much));
    g.globalAlpha = main ? 0.12 + s.near * 0.45 + on * 0.6 : 0.1 + wakes * 0.8;
    g.translate(X, Y);
    g.scale(w * 0.62 + 12, h * 0.8 + 14);
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, 1, 0, TAU);
    g.fill();
  });
  // Its body. Only by day, or when it has a colour of its own, does it cast a shadow: glass at night does not.
  const colours = yes ? c.yes : bad ? c.bad : null;
  const body = (three: readonly string[]) => {
    const fill = g.createLinearGradient(0, y, 0, y + h);
    three.forEach((colour, i) => fill.addColorStop(three.length === 3 ? [0, 0.42, 1][i] : i, colour));
    g.fillStyle = fill;
    g.fill();
  };
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (th.day || colours) {
    g.shadowColor = th.day ? 'rgba(70,90,40,.3)' : 'rgba(4,16,28,.42)';
    g.shadowBlur = main ? 14 : 8;
    g.shadowOffsetY = 3;
  }
  body(colours ?? c.plain);
  if (on > 0.004) {
    g.shadowColor = 'transparent';
    g.globalAlpha *= on;
    body(c.main);
  }
  g.restore();
  // The light inside, which comes up from below.
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.clip();
  g.globalAlpha = yes ? 0.55 : main ? 0.2 + s.near * 0.4 + on * 0.3 : 0.2 + wakes * 0.6;
  g.translate(X, y + h * 1.02);
  g.scale(w * 0.55, h * 0.62);
  const inside = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  inside.addColorStop(0, see(yes || on > 0.5 ? '#ffffff' : bad ? '#ff9d92' : c.inner, bad ? 0.4 : 0.85));
  inside.addColorStop(1, see(c.inner, 0));
  g.fillStyle = inside;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
  // Its rim, and a line of light along the top.
  const rim = g.createLinearGradient(0, y, 0, y + h);
  rim.addColorStop(0, c.rim[0]);
  rim.addColorStop(1, c.rim[1]);
  g.strokeStyle = rim;
  g.lineWidth = 1.2 + wakes * 0.7;
  g.beginPath();
  g.roundRect(x + 0.6, y + 0.6, w - 1.2, h - 1.2, r - 0.6);
  g.stroke();
  g.strokeStyle = `rgba(255,255,255,${(yes ? 0.75 : 0.26 + on * 0.5) + wakes * 0.2})`;
  g.lineWidth = 1.1;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + r * 0.95, y + 4);
  g.quadraticCurveTo(X, y + 2.6, x + w - r * 1.3, y + 4.4);
  g.stroke();
  // What grows on it, more of it while a hand is near.
  const lush = 0.7 + wakes * 0.45, [first, second, third] = th.leaves;
  if (main) {
    if (th.water) {
      lay(g, th.flower, x + 34, Y - 3, 0, 0.62 + s.near * 0.1 + on * 0.2);
      plant(g, second, x + w - 17, y + 6, 0.55, 0.5 * lush);
      plant(g, first, x + w - 26, y + 5, 0.12, 0.62 * lush);
    } else {
      const open = Math.max(on, s.near * 0.35); // its bud becomes a flower
      if (open < 0.98) lay(g, th.bud, x + 34, Y, -0.1 - open * 0.5, (1 - open) * 0.95);
      if (open > 0.02) lay(g, th.flower, x + 34, Y, open * TAU * 0.4, open * 1.18);
      plant(g, first, x + w - 16, y + 5, 0.75 + s.sway, 0.62 * lush + 0.12);
      plant(g, third, x + w - 26, y + 3, 0.05 + s.sway, 0.6 * lush + 0.1);
      plant(g, second, x + 15, y + h - 5, -2.3 - s.sway, 0.55 * lush);
    }
  } else if (kind !== 'item' && kind !== 'tiny' && kind !== 'pal') {
    const right = seed % 2 === 1, tall = h > 60, side = right ? 1 : -1;
    plant(g, th.leaves[seed % 3], right ? x + w - r * 0.55 : x + r * 0.55, y + (tall ? 9 : 4), side * 0.8 + s.sway, (th.water ? 0.34 : 0.42) * lush + wakes * 0.1);
    if (!right || tall) plant(g, third, right ? x + w - r * 1.05 : x + r * 1.05, y + (tall ? 4 : 2), side * 0.25 + s.sway, (th.water ? 0.26 : 0.34) * lush);
  }
  g.restore();
}

function heartShape(g: Brush): void {
  g.beginPath();
  g.moveTo(0, -4.5);
  g.bezierCurveTo(3.5, -11.5, 13, -9.5, 11.5, -1);
  g.bezierCurveTo(10, 5, 3.5, 8, 0, 12.5);
  g.bezierCurveTo(-3.5, 8, -10, 5, -11.5, -1);
  g.bezierCurveTo(-13, -9.5, -3.5, -11.5, 0, -4.5);
}
const GOLD = { full: ['#fffbe0', '#ffd76a', '#d9951f', '#fff0b4'], day: ['#ffe9a0', '#e9b23e', '#b0761a', '#8f5c10'], empty: '#e0b544', emptyDay: '#a87a1c' } as const;
/**
 * One heart: two petals, lit from inside. `full` from 0 to 1 fills it from below; one still to come is only its outline.
 * `golden`: the tenth, that is given and not earned. `beat`: it was just touched, from 1 down to 0.
 */
export function paintHeart(g: Brush, th: Theme, x: number, y: number, { full, golden = false, size = 1, beat = 0, seed = 0 }: { full: number; golden?: boolean; size?: number; beat?: number; seed?: number }): void {
  if (size <= 0) return;
  const c = golden ? (th.day ? GOLD.day : GOLD.full) : th.heart.full, k = size * (1 + beat * 0.22);
  if (full >= 1 || beat > 0) lit(g, !th.day, () => glow(g, x, y, (th.day ? 20 : 25) * size + beat * 18, golden ? '#ffd76a' : th.heart.halo, ((th.day ? 0.5 : 0.62) + beat * 0.38) * Math.max(full, 0.4)));
  g.save();
  g.translate(x, y - beat * 4);
  g.rotate((seed % 2 ? -0.07 : 0.07) + beat * 0.12);
  g.scale(k, k);
  if (full < 1) {
    heartShape(g);
    g.strokeStyle = golden ? (th.day ? GOLD.emptyDay : GOLD.empty) : th.heart.empty;
    g.lineWidth = 1.3;
    if (golden) g.setLineDash([3.2, 2.6]); // nobody earns this one
    g.stroke();
    g.setLineDash([]);
  }
  if (full > 0) {
    if (full < 1) {
      const top = lerp(12.5, -10, full);
      g.beginPath();
      g.rect(-14, top, 28, 30);
      g.clip();
    }
    heartShape(g);
    const body = g.createRadialGradient(-4, -5, 0.5, 0, 0, 15);
    [0, 0.42, 1].forEach((at, i) => body.addColorStop(at, c[i]));
    g.fillStyle = body;
    g.fill();
    g.strokeStyle = c[3];
    g.lineWidth = 0.9;
    g.stroke();
    g.strokeStyle = golden ? 'rgba(130,80,10,.35)' : th.day ? 'rgba(110,18,46,.35)' : 'rgba(205,90,120,.4)'; // where the petals meet
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(0, -4);
    g.quadraticCurveTo(1.2, 4, 0, 11);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = 1.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-8, -3.5);
    g.quadraticCurveTo(-7.5, -6.5, -5, -7);
    g.stroke();
  }
  g.restore();
}

/**
 * The bud of whoever asks for something: one flower of real petals, from shut (0) to open (1). The petals stand round an axis that
 * points up while it is shut; as they fold out, the axis turns to whoever looks. So nothing is laid over anything: the bud itself
 * becomes the flower. In the cave the petals are slivers of crystal, shut into a drop, with a pearl of light inside.
 */
export function paintBloom(g: Brush, th: Theme, x: number, y: number, open: number, size: number): void {
  const B = th.bloom, cave = th.water, o = smooth(0, 1, open);
  const tilt = o * (cave ? 0.95 : 1.3), out = lerp(cave ? 0.015 : 0.07, cave ? 1.18 : 1.42, o), ct = Math.cos(tilt), st = Math.sin(tilt);
  const colours = B.shut.map((s, i) => mix(s, B.open[i], smooth(0.12, 0.85, open)));
  g.save();
  g.translate(x, y + lerp(15, cave ? 7 : 0, o) * size);
  g.scale(size, size);
  g.lineJoin = 'round';
  // Rings that run out over the water while it opens.
  if (cave && open > 0.02 && open < 1)
    for (let i = 0; i < 3; i++) {
      const u = clamp(open * 1.35 - i * 0.17);
      if (u <= 0 || u >= 1) continue;
      g.strokeStyle = `rgba(205,248,255,${(0.75 * (1 - u)).toFixed(3)})`;
      g.lineWidth = 1.5 * (1 - u) + 0.4;
      g.beginPath();
      g.ellipse(0, 3, 8 + u * 42, (8 + u * 42) * 0.36, 0, 0, TAU);
      g.stroke();
    }
  if (!cave)
    for (const s of [-1, 1]) {
      const long = lerp(19, 15, o);
      g.save();
      g.rotate(s * lerp(0.46, 1.9, o));
      const green = g.createLinearGradient(0, 0, 0, -long);
      green.addColorStop(0, B.leaf[0]);
      green.addColorStop(1, B.leaf[1]);
      g.fillStyle = green;
      g.beginPath();
      g.moveTo(0, 3);
      g.quadraticCurveTo(-5.5, -long * 0.4, 0, -long);
      g.quadraticCurveTo(5.5, -long * 0.4, 0, 3);
      g.fill();
      g.restore();
    }
  /** So many petals in a ring round the axis, each as its tip in space: across, up, and towards you. */
  const ring = (n: number, turn: number, k: number, opens: number) => Array.from({ length: n }, (_, i) => {
    const f = turn + (i * TAU) / n, a = out * opens, s = Math.sin(a);
    return { across: s * Math.cos(f), up: Math.cos(a) * ct - s * Math.sin(f) * st, near: Math.cos(a) * st + s * Math.sin(f) * ct, k, front: Math.sin(f) };
  });
  // The farthest first; the inner ring of the crystal flower after the outer one.
  const petals = [...ring(B.petals, Math.PI / 2 + (cave ? 0.2 : 0), 1, 1), ...(cave ? ring(5, 0.5, 0.72, 0.62) : [])];
  petals.sort((a, b) => (a.k !== b.k ? b.k - a.k : lerp(a.front - b.front, a.near - b.near, o)));
  const widens = smooth(0, 0.6, open);
  for (const p of petals) {
    const long = B.long * p.k * (cave ? 1.08 : lerp(1.18, 1, o)) * Math.max(0.42, Math.hypot(p.across, p.up));
    const wide = B.wide * p.k * lerp(cave ? 2.25 : 0.86, 1, cave ? smooth(0, 0.55, open) : o) * lerp(1, 0.8 + 0.2 * Math.abs(p.near), o);
    g.save();
    g.rotate(Math.atan2(p.across, p.up));
    if (cave) g.scale(lerp(0.25 + 0.75 * Math.abs(p.front), 1, smooth(0, 0.5, open)), 1);
    const c = colours.map((q) => mix(q, B.shut[2], lerp(p.front > 0 ? 0 : 0.16, 0, o))); // those behind are a little darker
    const body = g.createLinearGradient(0, 0, 0, -long), shoulder = -long * lerp(0.3, 0.42, o);
    g.beginPath();
    g.moveTo(0, 0);
    if (cave) {
      g.lineTo(-wide * 0.62, shoulder);
      g.lineTo(0, -long);
      g.lineTo(wide * 0.62, shoulder);
      body.addColorStop(0, see(c[2], 0.8));
      body.addColorStop(0.5, see(c[1], 0.8));
      body.addColorStop(1, see(c[0], 0.97));
    } else {
      const belly = wide * lerp(1.25, 1.05, o), chest = wide * lerp(0.5, 0.92, widens), high = -long * lerp(0.72, 0.98, widens);
      g.bezierCurveTo(-belly, -long * 0.3, -chest, high, lerp(0, -1.3, o), -long);
      g.quadraticCurveTo(0, -long + lerp(0, 2.6, o), lerp(0, 1.3, o), -long);
      g.bezierCurveTo(chest, high, belly, -long * 0.3, 0, 0);
      body.addColorStop(0, mix(c[2], c[0], o));
      body.addColorStop(lerp(0.5, 0.3, o), c[1]);
      body.addColorStop(1, mix(c[0], c[2], o));
    }
    g.closePath();
    g.fillStyle = body;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.72)';
    g.lineWidth = 0.7;
    g.stroke();
    if (cave) {
      g.fillStyle = 'rgba(255,255,255,.26)'; // its lit face
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-wide * 0.62, shoulder);
      g.lineTo(0, -long);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = B.line;
    g.lineWidth = 0.6;
    for (const s of cave ? [0] : [-1, 0, 1]) {
      g.beginPath();
      g.moveTo(0, cave ? -1 : -3);
      g.quadraticCurveTo(s * wide * 0.3, -long * 0.45, s * wide * 0.34, cave ? -long : -long * 0.8);
      g.stroke();
    }
    g.restore();
  }
  // Its heart shows only once the petals have made room for it.
  const middle = smooth(0.35, 0.85, open);
  if (cave) {
    const up = -lerp(9, 13, o);
    lit(g, true, () => {
      glow(g, 0, up, lerp(11, 26, middle), '#ffc4dc', 0.55 + middle * 0.45);
      glow(g, 0, up, 30 * middle + 1, '#aef4ff', 0.5 * middle);
    });
    const pearl = g.createRadialGradient(-1.5, up - 1.5, 0.3, 0, up, 5);
    [[0, '#ffffff'], [0.6, '#ffe3ee'], [1, '#f0a5c8']].forEach(([at, colour]) => pearl.addColorStop(at as number, colour as string));
    g.fillStyle = pearl;
    g.globalAlpha *= middle;
    g.beginPath();
    g.arc(0, up, 1 + 3.4 * middle, 0, TAU);
    g.fill();
  } else if (middle > 0) {
    g.globalAlpha *= middle;
    glow(g, 0, 0, 11 * middle, th.day ? '#ffe28a' : '#fff2b4', 0.95);
    stamens(g, 4 * middle, 1.6 * middle, 1.15, th.day ? 'rgba(190,150,50,.7)' : 'rgba(238,214,130,.65)', th.day ? '#e9b23e' : '#fff0b0');
  }
  g.restore();
}

/** How far the bud is open, one frame later: slowly open, a little quicker shut. */
export const opens = (now: number, to: number, seconds: number): number => now + Math.max(-seconds / 1.2, Math.min(seconds / 1.7, to - now));
