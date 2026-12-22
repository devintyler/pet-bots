// A creature starts as a small record (what a language model would write). This file is the gatekeeper:
// it repairs anything out of range, and pulls colours and proportions into the house style.
// The model picks the idea; the code keeps it charming and in one family.
import { clamp, hash, hex, toOklch, inGamut, shift, mix3, towardHue, lerp } from './geom.js';
import { EARS, TOPS, BACKS, TAILS, NECKS, ARMS, LEGS, MAT } from './parts.js';

export const PLANS = ['blob', 'biped', 'quad', 'float'];
export const SKINS = ['smooth', 'fuzz', 'jelly', 'stone', 'cloud', 'gem', 'wood', 'knit', 'glaze', 'leaf'];
export const PATTERNS = [
  'none',
  'spots',
  'freckles',
  'bands',
  'stripes',
  'belly',
  'dip',
  'cap',
  'patches',
  'rings',
  'stars',
  'scales',
  'checks',
  'cracks',
  'swirls',
];
export const EYES = ['button', 'glossy', 'iris', 'glow'];
export const PUPILS = ['round', 'slit', 'bar', 'star', 'heart'];
export const MOUTHS = ['smile', 'cat', 'beak', 'tiny', 'wide', 'wavy', 'fang', 'buck'];
export const NOSES = ['none', 'dot', 'button', 'heart'];
export const CHEEKS = ['none', 'blush', 'dash', 'swirl', 'dots'];
export const HEARTS = ['none', 'orb', 'star', 'heart', 'moon', 'gem', 'leaf', 'keyhole'];
export const GAITS = ['step', 'hop', 'slide', 'float'];

// Half-widths from bottom to top. A record can name one of these or write its own list.
export const SHAPES = {
  pear: [0.8, 1, 0.97, 0.82, 0.68, 0.46],
  egg: [0.66, 0.94, 1, 0.93, 0.76, 0.46],
  round: [0.58, 0.9, 1, 1, 0.9, 0.58],
  gumdrop: [0.94, 1, 0.98, 0.93, 0.82, 0.54],
  drop: [0.7, 1, 0.92, 0.66, 0.36, 0.13],
  loaf: [0.92, 1, 1, 1, 0.98, 0.84],
  bell: [1, 0.93, 0.78, 0.72, 0.66, 0.44],
  onion: [0.62, 1, 0.98, 0.7, 0.3, 0.13],
  pumpkin: [0.68, 1, 1, 0.94, 0.62],
  triangle: [1, 1, 0.86, 0.66, 0.46, 0.26],
  topheavy: [0.5, 0.7, 0.88, 1, 1, 0.72],
  peanut: [0.84, 1, 0.86, 0.74, 0.86, 0.66],
  cheeky: [0.82, 1, 0.97, 0.86, 0.6],
  wide: [0.62, 0.96, 1, 0.94, 0.62],
  square: [0.9, 1, 1, 1, 0.9],
  peach: [0.7, 1, 1, 0.84, 0.5],
};

const pick = (v, list, def, fix, what) => {
  if (v === undefined || v === null) return def;
  const s = String(v).toLowerCase().trim();
  if (list.includes(s)) return s;
  const near = list.find((x) => s.includes(x) || x.includes(s));
  fix.push(`${what}: "${v}" is not known, used "${near || def}"`);
  return near || def;
};
const num = (v, a, b, def) =>
  Number.isFinite(+v) && v !== null && v !== '' && v !== undefined ? clamp(+v, a, b) : def;

// House palette: keep lightness and strength of colour in the range the painted concepts use.
export function house(rgb, { lo = 0.42, hi = 0.93, c = 0.165 } = {}) {
  const [L, C, h] = toOklch(rgb);
  return inGamut(clamp(L, lo, hi), Math.min(C, c), h);
}

export function clean(raw) {
  const fix = [],
    r = raw || {},
    b = r.body || {},
    h = r.head || {},
    c = r.colors || {},
    e = r.eyes || {},
    m = r.moves || {};
  const plan = pick(b.plan, PLANS, 'blob', fix, 'plan');
  const shape = (v, def, what) =>
    Array.isArray(v) && v.length >= 3
      ? norm(v.slice(0, 9).map((x) => clamp(+x || 0.1, 0.08, 1.4)))
      : SHAPES[pick(v, Object.keys(SHAPES), def, fix, what)];
  const norm = (a) => {
    const M = Math.max(...a);
    return a.map((x) => x / M);
  };
  const thing = (v, table, what) => {
    if (!v || v === 'none' || v.kind === 'none') return null;
    const o = typeof v === 'string' ? { kind: v } : v;
    const kind = pick(o.kind, Object.keys(table), null, fix, what);
    return kind && { kind, size: num(o.size, 0.5, 1.5, 1), color: o.color };
  };
  const out = {
    name: String(r.name || 'Nameless').slice(0, 24),
    note: String(r.note || '').slice(0, 200),
    seed: hash(String(r.name) + String(r.note)),
    plan,
    shape: shape(b.shape, plan === 'quad' ? 'round' : 'pear', 'body shape'),
    tall: num(b.tall, 0.6, 1.7, 1),
    size: num(b.size, 0.72, 1.3, 1),
    headShape: shape(h.shape, 'wide', 'head shape'),
    headSize: num(h.size, 0.7, 1.3, 1),
    skin: pick(r.skin, SKINS, 'smooth', fix, 'skin'),
    patterns: (Array.isArray(r.pattern) ? r.pattern : r.pattern ? [r.pattern] : [])
      .slice(0, 2)
      .map((p) => (typeof p === 'string' ? { kind: p } : p))
      .map((p) => ({
        kind: pick(p.kind, PATTERNS, 'none', fix, 'pattern'),
        color: p.color,
        scale: num(p.scale, 0.5, 2.2, 1),
        where: pick(p.where, ['all', 'body', 'head', 'limbs'], 'all', fix, 'pattern place'),
      }))
      .filter((p) => p.kind !== 'none'),
    eyes: {
      kind: pick(e.kind, EYES, 'glossy', fix, 'eyes'),
      size: num(e.size, 0.6, 1.5, 1),
      spread: num(e.spread, 0.6, 1.5, 1),
      height: num(e.height, -1, 1, 0),
      tall: num(e.tall, 0.75, 1.4, 1.05),
      count: [1, 2, 3].includes(e.count) ? e.count : 2,
      pupil: pick(e.pupil, PUPILS, 'round', fix, 'pupil'),
      color: e.color,
      sleepy: num(e.sleepy, 0, 1, 0),
    },
    mouth: pick(r.mouth, MOUTHS, 'smile', fix, 'mouth'),
    nose: pick(r.nose, NOSES, 'none', fix, 'nose'),
    muzzle: !!r.muzzle,
    cheeks: pick(r.cheeks, CHEEKS, 'blush', fix, 'cheeks'),
    ears: thing(r.ears, EARS, 'ears'),
    top: thing(r.top, TOPS, 'top'),
    back: thing(r.back, BACKS, 'back'),
    tail: thing(r.tail, TAILS, 'tail'),
    neck: thing(r.neck, NECKS, 'neck'),
    arms: pick(r.arms, Object.keys(ARMS), 'nub', fix, 'arms'),
    legs: pick(r.legs, Object.keys(LEGS), 'stub', fix, 'legs'),
    legLength: num(r.legLength, 0.6, 1.8, 1),
    armLength: num(r.armLength, 0.7, 1.7, 1),
    heart:
      r.heart && r.heart !== 'none'
        ? {
            kind: pick(r.heart.kind || r.heart, HEARTS, 'orb', fix, 'heart'),
            color: r.heart.color,
            size: num(r.heart.size, 0.5, 1.4, 1),
          }
        : null,
    own: (Array.isArray(r.own) ? r.own : []).slice(0, 4).filter((o) => o && typeof o === 'object'),
    moves: {
      weight: num(m.weight, 0, 1, 0.5),
      bounce: num(m.bounce, 0, 1, 0.5),
      tempo: num(m.tempo, 0, 1, 0.5),
      gait: pick(m.gait, GAITS, plan === 'float' ? 'float' : 'step', fix, 'gait'),
    },
    mind: {
      bold: num(r.mind?.bold, 0, 1, 0.5),
      cheer: num(r.mind?.cheer, 0, 1, 0.6),
      curious: num(r.mind?.curious, 0, 1, 0.5),
    },
    likes: r.likes,
    fix,
  };
  if (plan === 'float') out.moves.gait = 'float';
  else if (out.moves.gait === 'float') out.moves.gait = 'hop';

  // ---- colours ----
  const main = house(hex(c.main || '#9cc9b4'), { lo: 0.36 }),
    second = house(hex(c.second || c.accent || '#e8c98a'), { lo: 0.34 }),
    accent = house(hex(c.accent || c.second || '#e98f7a'), { lo: 0.42, c: 0.19 });
  const [L, , hue] = toOklch(main);
  const green = [second, accent, main].map(toOklch).find(([l, ch, hh]) => hh > 105 && hh < 175 && ch > 0.05);
  const leaf = green
    ? inGamut(clamp(green[0], 0.5, 0.78), Math.max(green[1], 0.09), green[2])
    : inGamut(0.66, 0.12, 138);
  out.pal = {
    skin: main,
    light: towardHue(main, 95, 0.12, 0.055, 0.95),
    deep: c.fade ? house(hex(c.fade), { lo: 0.36 }) : towardHue(main, 275, 0.13, -0.075, 1.12),
    shade: hue > 330 || hue < 115 ? towardHue(main, 12, 0.32, -0.15, 1.18) : towardHue(main, 285, 0.22, -0.16, 1.12),
    paws: c.paws ? house(hex(c.paws), { lo: 0.36 }) : null,
    hands: c.hands ? house(hex(c.hands), { lo: 0.36 }) : null,
    second,
    accent,
    cream: inGamut(0.945, 0.03, toOklch(second)[2]),
    butter: hex('#ffdc80'),
    horn: hex('#f1dfa6'),
    leaf,
    leafTip: shift(leaf, 0.1, 0.95, -14),
    inner: mix3(main, hex('#f7a8a0'), 0.5),
    tuftc: Math.abs(toOklch(second)[0] - L) < 0.05 ? shift(second, -0.1) : second,
    // the outline: never black, always a deep relative of the skin leaning to navy
    ink: towardHue(inGamut(clamp(L - 0.42, 0.18, 0.335), 0.075, hue), 262, 0.55),
    eye: house(hex(e.color || c.eye || '#7a4a24'), { lo: 0.3, hi: 0.8, c: 0.2 }),
    glowEye: house(hex(e.color || '#ffe08a'), { lo: 0.75 }),
    cheek: L > 0.6 ? hex('#f2806a') : mix3(main, hex('#ff9d7c'), 0.6),
    lid: shift(main, -0.075, 1.1),
    heart: out.heart ? house(hex(out.heart.color || c.accent || '#ffd873'), { lo: 0.7, c: 0.19 }) : accent,
  };
  return out;
}
