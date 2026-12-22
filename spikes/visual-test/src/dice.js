// The dice: endless invented records, so "hatch more" never runs dry without a model.
// This is NOT a language model. It only shows how far the drawing side reaches when every part is
// picked at random; a model's records have an idea behind them, and look better for it.
import { rng, clamp } from './geom.js';
import { SKINS, PATTERNS, EYES, PUPILS, MOUTHS, NOSES, CHEEKS, HEARTS, SHAPES } from './record.js';
import { EARS, TOPS, BACKS, TAILS, NECKS, ARMS, LEGS } from './parts.js';

const hsl = (h, s, l) => {
  const f = (n) => {
    const k = (n + h / 30) % 12,
      a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, '0');
  };
  return '#' + f(0) + f(8) + f(4);
};
const FIRST =
  'Bim Tolla Marrow Pip Wex Oona Fennel Dob Quill Sorrel Mott Tansy Brindle Hob Lumen Pudge Nettle Zuzu Corin Thimble'.split(
    ' ',
  );
const LAST =
  'of the Teapot|Underfoot|the Second|Halfmoon|from Upstairs|Butterbeak|Nightjar|the Unhurried|Dustwhistle|Mossworth|of No Fixed Pond|Lampwick|the Damp|Crumblecoat'.split(
    '|',
  );
const NOTES = [
  'Rolled, not dreamt up: no model wrote this one.',
  'The dice were in a good mood.',
  'Nobody planned this.',
  'Luck, mostly.',
  'Three sixes and a feather.',
  'It could have been anything.',
];

export function roll(seed) {
  const r = rng(seed * 7919 + 13),
    pick = (a) => a[Math.floor(r() * a.length)],
    num = (a, b) => +(a + (b - a) * r()).toFixed(2),
    chance = (p) => r() < p;
  const shapes = Array.isArray(SHAPES) ? SHAPES : Object.keys(SHAPES),
    k = (o) => Object.keys(o);
  // colour: one main hue, a neighbour or an opposite for the second, a warm or far accent
  const h = r() * 360,
    near = h + (chance(0.6) ? 1 : -1) * (25 + r() * 35),
    far = h + 150 + r() * 60,
    soft = chance(0.35);
  const plan = pick(['blob', 'blob', 'biped', 'biped', 'quad', 'quad', 'float']);
  const rec = {
    name: `${pick(FIRST)} ${pick(LAST)}`,
    note: pick(NOTES),
    body: { plan, shape: pick(shapes), tall: num(0.8, 1.25), size: num(0.82, 1.12) },
    head: { shape: pick(shapes), size: num(0.88, 1.15) },
    skin: pick(SKINS),
    colors: {
      main: hsl(h % 360, soft ? 0.28 : 0.42, soft ? 0.78 : 0.64),
      second: hsl((near + 360) % 360, 0.38, chance(0.5) ? 0.82 : 0.46),
      accent: hsl(far % 360, 0.58, 0.64),
    },
    eyes: {
      kind: pick([...EYES, 'glossy', 'iris']),
      size: num(0.85, 1.2),
      spread: num(0.9, 1.2),
      height: num(-0.3, 0.6),
      pupil: chance(0.7) ? 'round' : pick(PUPILS),
      color: hsl(r() * 360, 0.55, 0.4),
      sleepy: chance(0.15) ? 0.3 : 0,
    },
    mouth: pick(MOUTHS),
    nose: chance(0.5) ? 'none' : pick(NOSES),
    cheeks: chance(0.5) ? 'blush' : pick(CHEEKS),
    muzzle: chance(0.2),
    arms: pick(k(ARMS)),
    legs: pick(k(LEGS)),
    legLength: num(0.8, 1.3),
    moves: {
      weight: num(0.1, 0.95),
      bounce: num(0.1, 1),
      tempo: num(0.15, 0.95),
      gait: chance(0.6) ? 'step' : pick(['hop', 'slide']),
    },
    mind: { bold: num(0.1, 0.95), cheer: num(0.2, 0.95), curious: num(0.2, 0.95) },
  };
  const pat = () => ({
    kind: pick(PATTERNS.filter((p) => p !== 'none')),
    color: chance(0.5) ? rec.colors.second : rec.colors.accent,
    scale: num(0.7, 1.5),
  });
  if (chance(0.65)) rec.pattern = [pat()];
  if (chance(0.8) || plan === 'quad')
    rec.ears = { kind: pick(k(EARS).filter((e) => e !== 'blanket')), size: num(0.8, 1.2) };
  if (chance(rec.ears ? 0.3 : 0.75)) rec.top = { kind: pick(k(TOPS)), size: num(0.75, 1.05) };
  if (chance(0.22)) rec.back = { kind: pick(k(BACKS)), size: num(0.8, 1.05) };
  if (chance(plan === 'quad' ? 0.95 : 0.5)) rec.tail = { kind: pick(k(TAILS)), size: num(0.8, 1.15) };
  if (chance(0.18)) rec.neck = { kind: pick(k(NECKS)) };
  if (chance(0.2)) rec.heart = { kind: pick(HEARTS.filter((x) => x !== 'none')), color: rec.colors.accent };
  return rec;
}
