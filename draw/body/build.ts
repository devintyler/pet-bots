// From a record to a creature that can be moved (bones) and drawn (pieces). Every ribbon in the bones has pieces hanging
// on it, and that is the only connection between the two.
import type { CreatureRecord, SKINS } from '../../shared/creature.ts';
import { DEG, KIND, Ribbon, SURFACE_LOOK, clamp, closedCurve, colourOf, house, inside, leaves, lerp, mix, openCurve, oval, roughen, seedOf, shade, smooth, spiral, star, strip, withPointsEvery } from '../ink/index.ts';
import type { Colour, Edge, Fill, Line, Outline, Piece, Point } from '../ink/index.ts';
import { TORSO_JOINTS } from './bones.ts';
import type { Arm, Bones, FaceLayout, Leg, Trail } from './bones.ts';
import { paletteOf, pick, tinted } from './palette.ts';
import type { Palette } from './palette.ts';
import { BACKS } from './parts/backs.ts';
import { EARS } from './parts/ears.ts';
import { ARMS, LEGS } from './parts/limbs.ts';
import { MANE_ROUND_HEAD, NECKS } from './parts/necks.ts';
import { ownParts } from './parts/own.ts';
import { TAILS } from './parts/tails.ts';
import { TOPS } from './parts/tops.ts';
import type { FillData, LimbData, LineData, PartData, PartOnPart, Shape } from './parts/types.ts';
import { bodyOutline, widthsOf } from './shapes.ts';

export type Built = { bones: Bones; pieces: Piece[]; palette: Palette };

/** How rough the outline of a skin is. */
const EDGES: Partial<Record<(typeof SKINS)[number], [Edge, number]>> = { fuzz: ['tufts', 0.034], cloud: ['billows', 0.036], stone: ['facets', 0.024], gem: ['facets', 0.03] };

export function build(record: CreatureRecord): Built {
  const palette = paletteOf(record),
    seed = seedOf(record.name + record.note),
    skin = SURFACE_LOOK[record.skin],
    { plan } = record.body,
    oneBody = plan === 'blob' || plan === 'float'; // head and body in one
  const pieces: Piece[] = [],
    trails: Trail[] = [];

  // ---- proportions: few numbers, chosen so that everything stays cute ----
  const size = record.body.size,
    root = Math.sqrt(record.body.tall);
  const height = { blob: 0.74, float: 0.74, biped: 0.4, quad: 0.37 }[plan] * size * root,
    half = oneBody ? (0.365 * size) / root : ({ biped: 0.235, quad: 0.39 }[plan as 'biped'] * size) / Math.sqrt(root),
    legLength = (plan === 'quad' ? 0.15 : 0.17) * size * record.legLength;
  const headHeight = (plan === 'quad' ? 0.47 : 0.55) * size * record.head.size,
    headHalf = (plan === 'quad' ? 0.29 : 0.335) * size * record.head.size;

  // ---- body and head ----
  const rough = (o: Outline, amount: number, n: number) => {
    const edge = EDGES[record.skin];
    return edge ? roughen(o, edge[0], edge[1] * amount * size, seed + n) : o;
  };
  const skinAt = (tall: number, lift: number) => (_: number, y: number): Colour => {
    const t = clamp(y / tall + lift, 0, 1);
    return t > 0.5 ? mix(palette.skin, palette.light, (t - 0.5) * 2) : mix(palette.deep, palette.skin, smooth(0, 0.5, t));
  };
  const standsOn = plan === 'float' ? 0.9 : 0.62;
  const bodyShape = rough(bodyOutline(widthsOf(record.body.shape), half, height, standsOn), 1, 1),
    bodyColour = skinAt(height, oneBody ? 0 : -0.12),
    torso = new Ribbon(height, TORSO_JOINTS);
  // body, near legs and whatever grows out of the body share one layer for their outlines, behind all their fills
  pieces.push({ ribbon: torso, layer: 0, inkLayer: -1.2, kind: oneBody ? KIND.bodyWithFace : KIND.body, big: true, fills: [{ outline: bodyShape, color: palette.skin, colorAt: bodyColour, surface: skin }] });

  const head = oneBody ? null : { ribbon: new Ribbon(headHeight, 1), height: headHeight, half: headHalf };
  const headShape = head ? rough(bodyOutline(widthsOf(record.head.shape), headHalf, headHeight, standsOn), 0.9, 7) : bodyShape,
    headColour = head ? skinAt(headHeight, 0.12) : bodyColour;
  if (head) pieces.push({ ribbon: head.ribbon, layer: 5, kind: KIND.headWithFace, big: true, fills: [{ outline: headShape, color: palette.skin, colorAt: headColour, surface: skin }] });

  const face = layFace(record, headShape, head?.half ?? half, head?.height ?? height);
  const headUnit = head ? headHalf : half * 0.92;
  const HOSTS = {
    head: { ribbon: head?.ribbon ?? torso, layer: head ? 5 : 0, outline: headShape, tall: head?.height ?? height, colour: headColour },
    body: { ribbon: torso, layer: 0, outline: bodyShape, tall: height, colour: bodyColour },
  };

  // ---- legs and arms ----
  const legs: Leg[] = [],
    arms: Arm[] = [];
  if (plan !== 'float') {
    const wide = half * { quad: 0.2, blob: 0.27, biped: 0.33 }[plan];
    // across, on the far side?, place in the rhythm
    const spots: [number, boolean, number][] = plan === 'quad' ? [[0.56, false, 0], [0.7, true, 0.5], [-0.6, false, 0.5], [-0.42, true, 0]] : [[-0.44, false, 0], [0.42, true, 0.5]];
    for (const [x, far, phase] of spots) {
      const nearQuad = plan === 'quad' && !far;
      const ribbon = limb(LEGS[record.legs], legLength + 0.2 * height, wide, {
        far, layer: far ? -3 : nearQuad ? 1.2 : -0.5, inkLayer: !far && plan !== 'quad' ? -1.2 : undefined,
        root: bodyColour(0, 0.02 * height), end: palette.paws,
        open: nearQuad ? height * 0.26 : far && plan === 'quad' ? 0 : 0.16 * height + legLength * 0.3,
      });
      legs.push({ ribbon, x: x * half, hip: 0.18 * height, far, front: x > 0, phase, foot: { x: x * half, y: 0, angle: 0 }, forward: false });
    }
  }
  if (plan !== 'quad') {
    const y = (head ? 0.72 : 0.42) * height,
      length = (head ? 0.235 : 0.25) * size * record.armLength,
      wide = (head ? 0.052 : 0.06) * size * Math.sqrt(record.armLength);
    for (const side of [-1, 1] as const) {
      const far = side > 0,
        edge = Math.abs(leaves(bodyShape, 0, y, (side * Math.PI) / 2)[0]);
      const ribbon = limb(ARMS[record.arms], length, wide, { far, layer: far ? -4 : 10, root: bodyColour(0, y), end: palette.hands ?? palette.paws, open: far ? 0 : length * 0.3 });
      arms.push({ ribbon, side, x: side * (edge - wide * 0.55), y, hand: { x: 0, y: 0, vx: 0, vy: 0 }, wants: { x: 0, y: 0, pull: 0 }, forward: !far, tucked: false });
    }
  }

  // ---- everything that is chosen from the lists ----
  const neckY = head ? 0.93 : clamp((face.y - face.unit * 0.62) / height, 0.2, 0.5),
    neckHalf = head ? half * 0.8 : Math.abs(leaves(bodyShape, 0, neckY * height, Math.PI / 2)[0]) * 0.98;
  const { neck, back, tail, ears, top } = record;
  if (neck) add('neck', neck.kind === 'mane' && head ? [MANE_ROUND_HEAD] : NECKS[neck.kind], neck);
  if (back) add('back', BACKS[back.kind], back);
  if (tail) add('tail', TAILS[tail.kind], tail);
  if (ears) add('ear', EARS[ears.kind], ears);
  if (top) add('top', TOPS[top.kind], top, ['horns', 'nubs', 'antlers', 'unicorn'].includes(top.kind));
  record.own.forEach((o, i) => {
    const color = house(colourOf(o.color ?? record.colors.accent), { darkest: 0.36, strongest: 0.19 }),
      tip = o.tipColor ? house(colourOf(o.tipColor), { darkest: 0.36, strongest: 0.19 }) : shade(color, 0.06);
    const unit = o.on === 'body' ? half : headUnit;
    // it speaks of its two colours as `accent` and `second`
    for (const [n, part] of ownParts(o, unit).entries()) attach(`own${i}-${n}`, { ...part, layer: part.layer! + i * 0.1, nearLayer: part.nearLayer! + i * 0.1 + 0.05 }, unit, { ...palette, accent: color, second: tip }, o.on === 'face');
  });
  if (plan === 'float') wisps();

  const bones: Bones = {
    record, seed, height, half, legs: legLength, size, torso, head, face, trails,
    limbs: { legs, arms }, heartY: height * (head ? 0.45 : 0.3),
  };
  return { bones, pieces, palette };

  // ---- helpers ---------------------------------------------------------------------------------------------------------

  function add(name: string, parts: PartData[], chosen: { size: number; color?: string }, isHorn = false): void {
    const colours = tinted(palette, chosen.color, isHorn);
    parts.forEach((part, i) => attach(`${name}${i}`, part, (part.on === 'head' ? headUnit : half) * chosen.size, colours));
  }

  function attach(name: string, part: PartData, unit: number, colours: Palette, onFace = false): void {
    const host = HOSTS[part.on === 'head' ? 'head' : 'body'];
    for (const side of part.both ? ([-1, 1] as const) : ([0] as const)) {
      const s = side || 1;
      const [x, y] = onFace ? [part.at![0] * s * face.unit, face.y - 0.16 * face.unit] : fasten(part, s);
      const trail: Trail = {
        ...springs(name + (side < 0 ? 'L' : side > 0 ? 'R' : ''), part, unit, s),
        on: host.ribbon, onPart: false, onHead: part.on === 'head', x, y, side, depth: (part.depth ?? 0) * (part.on === 'head' ? headUnit : half),
      };
      const layer = host.layer + (side < 0 ? (part.nearLayer ?? (part.layer ?? 0.5) + 0.2) : (part.layer ?? 0.5));
      const planar = !side && !part.flat && part.drive !== 'float' && !(part.around && part.on === 'head');
      trails.push(trail);
      pieces.push({
        ...looks(part, trail.ribbon, unit, colours, side < 0), layer, planar,
        // a tail lies far behind: with its line up here, the two would come apart in the middle of a card flip
        ...(part.grows ? { inkLayer: layer < host.layer - 2 ? layer + 0.05 : host.layer - 1.3, rootColor: host.colour(x, y), sameSkin: skin } : {}),
      });
      for (const [i, child] of (part.then ?? []).entries()) {
        const onTop: Trail = {
          ...springs(`${trail.name}-${i}`, child, unit, s), on: trail.ribbon, onPart: true, onHead: trail.onHead,
          x: child.at![0] * unit * s, y: child.at![1] * unit, side: 0, depth: 0,
        };
        trails.push(onTop);
        pieces.push({ ...looks(child, onTop.ribbon, unit, colours, side < 0), layer: layer + (child.layer ?? 0.5), planar });
      }
    }
  }
  /** Where on the resting outline of its host a part is fastened. */
  function fasten(part: PartData, s: number): Point {
    if (part.on === 'neck') return [part.at![0] * neckHalf * s, (neckY + part.at![1]) * height];
    if (part.on === 'body') {
      if (part.backEdge !== undefined) return [leaves(bodyShape, 0, part.backEdge * height, -Math.PI / 2)[0] * 0.9, part.backEdge * height];
      if (part.around !== undefined) {
        const [x, y] = leaves(bodyShape, 0, height * 0.45, part.around * s * DEG);
        return [x * 0.92, lerp(height * 0.45, y, 0.92)];
      }
      return [part.at![0] * half * s, (part.shoulder && head ? 0.8 : part.at![1]) * height];
    }
    const { tall, outline } = HOSTS.head;
    if (part.middle) return [0, tall * 0.46];
    const [x, y] = leaves(outline, 0, tall * 0.5, (part.around ?? 0) * s * DEG),
      sink = part.sink ?? 0;
    return sink < 0 ? [x * (1 - sink), y - sink * headUnit] : [x * (1 - sink), lerp(tall * 0.5, y, 1 - sink)];
  }
  function springs(name: string, part: PartOnPart, unit: number, s: number) {
    const joints = part.joints ?? 1;
    const share = Array.from({ length: joints }, (_, i) => 1 + (part.tight ?? 0) * (i / joints)),
      all = share.reduce((a, b) => a + b, 0);
    return {
      name, ribbon: new Ribbon(part.length * unit, joints), angle: (part.lean ?? 0) * s * DEG, curl: share.map((k) => ((part.curl ?? 0) * s * DEG * k) / all),
      firm: part.firm ?? 6, droop: part.droop ?? 0, drive: part.drive, rigid: !!part.rigid, soft: !!part.soft, flat: !!part.flat, phase: 0.13 * pieces.length,
    };
  }
  function looks(part: PartOnPart, ribbon: Ribbon, unit: number, colours: Palette, mirror: boolean): Omit<Piece, 'layer'> {
    const across = part.neckWide ? neckHalf : unit;
    return {
      ribbon, kind: KIND.other, open: (part.open ?? 0) * unit, paleLines: part.paleLines, curled: Math.abs((part.curl ?? 0) * DEG) > 4,
      fills: part.fills.map((f) => fillOf(f, part.length, across, unit, colours, mirror)),
      lines: linesOf(part.lines, unit, unit, mirror),
    };
  }
  function fillOf(f: FillData, length: number, across: number, unit: number, colours: Palette, mirror: boolean): Fill {
    let o = draw(f, length, across, unit);
    if (f.rough) o = roughen(o, f.rough[0] === 'tufts' && record.skin === 'cloud' ? 'billows' : f.rough[0], f.rough[1] * unit, f.rough[2]);
    if (mirror) o = o.map(([x, y]): Point => [-x, y]).reverse();
    return {
      outline: o, color: pick(colours, f.color), tip: f.end && pick(colours, f.end), mix: f.mix, inked: f.inked,
      surface: f.surface ? SURFACE_LOOK[f.surface] : f.color === 'skin' ? skin : SURFACE_LOOK.smooth,
    };
  }

  function limb(data: LimbData, length: number, wide: number, o: { far: boolean; layer: number; inkLayer?: number; root: Colour; end: Colour | null; open: number }): Ribbon {
    const long = data.long ?? 1,
      ribbon = new Ribbon(length * long, 1);
    const color = data.color ? palette[data.color] : o.root,
      tip = data.end ? palette[data.end] : (o.end ?? palette.deep);
    const dim = (c: Colour) => (o.far ? shade(c, -0.045) : c); // the far side is a little darker
    const surface = data.surface ? SURFACE_LOOK[data.surface] : data.color ? SURFACE_LOOK.smooth : skin;
    const end = data.sharpEnd;
    pieces.push({
      ribbon, kind: KIND.limb, limb: true, mirrored: true, far: o.far, layer: o.layer, inkLayer: o.inkLayer, open: o.open,
      fills: [
        { outline: draw(data.fills, long, wide, length), color: dim(color), tip: dim(tip), surface, mix: end ? [end - 0.01, end + 0.01] : palette.paws ? [0.35, 0.85] : [0.45, 1] },
        ...(data.claws ?? []).map((x) => ({
          outline: closedCurve([[wide * (x + 0.3), length * 0.9], [wide * x, length * 1.14, 1], [wide * (x - 0.3), length * 0.9]], 0.014),
          color: palette.horn, surface: SURFACE_LOOK.horn, inked: true,
        })),
      ],
      lines: linesOf(data.lines, wide, length, false),
    });
    return ribbon;
  }

  /** Floaters trail soft streamers where others have legs. */
  function wisps(): void {
    const inside = 0.12 * height;
    ([[-0.52, 0.5, 0.2, 34], [0.02, 0.86, 0.26, 58], [0.5, 0.42, 0.19, 30]] as const).forEach(([x, long, w, curl], i) => {
      const part: PartData = {
        on: 'body', at: [x, 0.13], lean: 184, curl, length: long + inside / half, joints: 5, firm: 1.9, layer: -0.6 - i * 0.05, grows: true, flat: true, drive: 'wisp',
        fills: [{ strip: [w, w * 0.95, w * 0.6, w * 0.28, 0], tip: 'point', color: 'skin' }],
      };
      attach(`wisp${i}`, part, half, { ...palette, skin: palette.deep }, false);
    });
  }
}

/** Draws a shape from the lists. `x` and `y` say how large a 1 is across and along. */
function draw(s: Shape, length: number, x: number, y: number): Outline {
  if ('strip' in s) return strip(s.strip.map((w) => w * x), (s.tall ?? length) * y, { tip: s.tip, base: s.base }).map(([a, b]) => [a, b + (s.lift ?? 0) * y]);
  if ('curve' in s) return closedCurve(s.curve.map((c) => (c.length > 2 ? [c[0] * x, c[1] * y, 1] : [c[0] * x, c[1] * y])), 0.022);
  if ('corners' in s) return withPointsEvery(s.corners.map(([a, b]) => [a * x, b * y]), 0.03);
  if ('oval' in s) return oval(s.oval[0] * x, s.oval[1] * y, s.oval[2] * x, s.oval[3] * y, 0.025);
  return star(s.star[0] * x, s.star[1] * y, s.star[2] * x);
}
function linesOf(lines: LineData[] | undefined, x: number, y: number, mirror: boolean): Line[] {
  const m = mirror ? -1 : 1;
  return (lines ?? []).map((l) => ({
    width: l.width,
    points: ('line' in l ? openCurve(l.line.map(([a, b]) => [a * x, b * y])) : spiral(l.spiral[0] * x, l.spiral[1] * y, l.spiral[2] * x, l.spiral[3], l.spiral[4])).map(([a, b]): Point => [a * m, b]),
  }));
}

/** Finds room for the face on the outline, and sizes its features. */
function layFace(r: CreatureRecord, outline: Outline, half: number, height: number): FaceLayout {
  const widthAt = (y: number) => {
    let w = 0;
    for (let x = 0; x < half * 1.3; x += half / 24) if (inside(outline, x, y)) w = x;
    return w;
  };
  const own = r.body.plan === 'biped' || r.body.plan === 'quad';
  let y = own ? height * 0.46 : height * clamp(lerp(0.5, 0.66, (r.body.tall - 0.7) / 0.7), 0.48, 0.67);
  while (widthAt(y + height * 0.1) < half * 0.62 && y > height * 0.36) y -= height * 0.03; // drops and onions are slim at the top
  const rx = Math.max(widthAt(y), half * 0.55),
    ry = Math.min(Math.max(height - y, y) * 1.02, rx * 1.5);

  const e = r.eyes;
  const eyeSize = { button: 0.15, glossy: 0.225, iris: 0.225, glow: 0.17 }[e.kind] * e.size * (e.count === 1 ? 1.45 : 1),
    eyeY = 0.06 + 0.12 * e.height;
  return {
    x: 0, y, rx, ry, unit: Math.min(rx, ry * 1.1), eyeSize, eyeY,
    eyeSpread: clamp(0.44 * e.spread, eyeSize * 1.12, 0.78 - eyeSize * 0.3),
    mouthY: eyeY - eyeSize * e.tall * 0.72 - (!own && r.heart ? 0.045 : 0.15), // a light in the belly pushes the mouth up between the eyes
    mouthWidth: { smile: 0.105, cat: 0.125, beak: 0.13, tiny: 0.05, wide: 0.24, wavy: 0.13, fang: 0.13, buck: 0.11 }[r.mouth],
  };
}
