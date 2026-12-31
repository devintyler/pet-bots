// The keeper of the shop. It lies on the roof of its stall in its apron, awake, and minds its business: it breathes, blinks now and
// then, and its eyes follow your hand (or whoever comes near). It is glad when something is bought, and sorry when it costs more
// than you have.
import * as THREE from 'three';
import { closedCurve, colourOf, openCurve, oval, shade, sketch, strip } from '../../draw/ink/index.ts';
import type { Point, Shape } from '../../draw/ink/index.ts';
import { WARM_INK } from './plants.ts';

export type Snail = { group: THREE.Group; move: (time: number) => void };

const SKIN = colourOf('#e6cfa2'), SHELL = colourOf('#b887b8'), CLOTH = colourOf('#fbf5e6'), RED = colourOf('#d9604f'), STAR = colourOf('#f6b93a'), INK = colourOf('#3a2a2c'), CHEEK = colourOf('#eea08c');
const piece = (shapes: Shape[], line = 1) => sketch(shapes, { ink: WARM_INK, line }).mesh;
const stroke = (width: number, ...points: Point[]) => ({ points: openCurve(points), width });

type Mood = 'glad' | 'sorry';
let news: Mood | null = null; // not shown yet
/** Something was bought. */
export const peek = (): void => void (news = 'glad');
/** You have not enough sparks for it. */
export const sorry = (): void => void (news = 'sorry');
let watches: { x: number; y: number } | null = null;
/** Where its eyes go, in the measure of the home; null: straight ahead. */
export const keeperWatches = (at: { x: number; y: number } | null): void => void (watches = at);
const LASTS: Record<Mood, number> = { glad: 1.8, sorry: 1.3 }; // seconds, in the creatures' time

/** The foot, and in front of it the apron with a pocket. */
const body = () => piece([
  { big: true, outline: closedCurve([[-0.5, 0.02], [-0.34, 0.075], [-0.05, 0.1], [0.12, 0.2], [0.2, 0.34], [0.36, 0.34], [0.42, 0.2], [0.4, 0.06], [0.28, -0.015], [-0.2, -0.02]], 0.04), length: 0.35, color: shade(SKIN, -0.07), tip: SKIN },
  { outline: closedCurve([[0.17, 0.28, 1], [0.41, 0.28, 1], [0.45, 0.13], [0.43, -0.005, 1], [0.13, -0.005, 1], [0.13, 0.14]], 0.03), length: 0.3, color: shade(CLOTH, -0.05), tip: CLOTH, surface: 'petal', lines: [stroke(0.7, [0.2, 0.1], [0.21, 0.035], [0.36, 0.035], [0.37, 0.1], [0.2, 0.1])] },
  { outline: closedCurve([[0.165, 0.245, 1], [0.415, 0.245, 1], [0.415, 0.285, 1], [0.165, 0.285, 1]], 0.03), color: RED, layer: 2 },
  { outline: closedCurve(Array.from({ length: 10 }, (_, i): [number, number, 1] => { const a = (i * Math.PI) / 5, r = i % 2 ? 0.02 : 0.044; return [0.285 + Math.sin(a) * r, 0.165 + Math.cos(a) * r, 1]; }), 0.01), color: STAR, layer: 3 },
]);
const shell = () => {
  const spiral = Array.from({ length: 26 }, (_, i): Point => { const a = i * 0.5 + 0.4, r = 0.014 + i * 0.0083; return [Math.cos(a) * r, 0.25 + Math.sin(a) * r]; });
  return piece([{ big: true, outline: closedCurve([[-0.24, 0.12], [-0.26, 0.28], [-0.16, 0.45], [0.02, 0.5], [0.19, 0.42], [0.26, 0.25], [0.2, 0.08], [0, 0.01], [-0.16, 0.03]], 0.03), length: 0.5, color: shade(SHELL, -0.08), tip: shade(SHELL, 0.06), surface: 'glaze', lines: [stroke(1.2, ...spiral)] }]);
};
/** The head by itself, with its chin at 0. The two feelers stand at the back, and a paper hat between them, so that the face is free. */
const head = () => piece([
  ...[[-0.09, -20], [0.1, 20]].map(([x, lean]): Shape => ({ x, y: 0.27, lean, outline: strip([0.02, 0.015, 0.014], 0.17), length: 0.17, color: shade(SKIN, -0.06), tip: SKIN, layer: -2 })),
  ...[-0.15, 0.16].map((x): Shape => ({ outline: oval(x, 0.445, 0.036, 0.036, 0.012), color: shade(SKIN, 0.02), layer: -1 })),
  { big: true, outline: closedCurve([[-0.19, 0.14], [-0.16, 0.27], [0, 0.335], [0.16, 0.27], [0.19, 0.14], [0.13, 0.03], [0, 0], [-0.13, 0.03]], 0.025), length: 0.34, color: shade(SKIN, -0.03), tip: shade(SKIN, 0.03) },
  // a folded paper hat, well above the eyes
  { outline: closedCurve([[-0.105, 0.285, 1], [-0.085, 0.4, 1], [0.005, 0.43], [0.095, 0.4, 1], [0.115, 0.285, 1], [0.005, 0.315]], 0.02), length: 0.42, color: shade(CLOTH, -0.05), tip: CLOTH, layer: 7 },
  { outline: closedCurve([[-0.112, 0.27, 1], [-0.105, 0.315, 1], [0.005, 0.348], [0.115, 0.315, 1], [0.122, 0.27, 1], [0.005, 0.302]], 0.02), color: RED, layer: 8 },
  ...[-0.125, 0.125].map((x): Shape => ({ outline: oval(x, 0.105, 0.032, 0.02, 0.01), color: CHEEK, layer: 6 })),
]);
const bow = (x: number, y: number, wide: number, deep: number, thick = 0.011): Shape => ({ outline: closedCurve([[x - wide, y, 1], [x - wide / 2, y - deep * 0.8], [x, y - deep], [x + wide / 2, y - deep * 0.8], [x + wide, y, 1], [x + wide / 2, y - deep * 0.8 + thick], [x, y - deep + thick], [x - wide / 2, y - deep * 0.8 + thick]], 0.008), color: INK, layer: 6.5 });
/** Shut for a moment, and shut for joy: a bow that hangs down, and one that stands up. */
const lid = (x: number) => piece([bow(x, 0.178, 0.048, 0.03)], 0.7);
const joy = (x: number) => piece([bow(x, 0.15, 0.046, -0.042)], 0.7);
const white = (x: number) => piece([{ outline: oval(x, 0.172, 0.05, 0.055, 0.012), color: colourOf('#fffdf5') }], 0.8);
const pupil = (x: number) => piece([
  { outline: oval(x, 0.17, 0.029, 0.035, 0.008), color: INK },
  { outline: oval(x + 0.01, 0.184, 0.009, 0.01, 0.004), color: colourOf('#ffffff'), layer: 1 },
], 0.6);
const smile = () => piece([bow(0, 0.088, 0.036, 0.024)], 0.7);
const laugh = () => piece([{ outline: closedCurve([[-0.036, 0.092, 1], [0, 0.086], [0.036, 0.092, 1], [0.02, 0.055], [0, 0.046], [-0.02, 0.055]], 0.008), color: colourOf('#8c3f45'), layer: 6.5 }], 0.8);
const frown = () => piece([bow(0, 0.066, 0.036, -0.022)], 0.7);

/** `y`: where it lies. */
export function snail(x: number, y: number, z: number): Snail {
  const group = new THREE.Group(), back = body(), house = shell(), face = new THREE.Group(), SIDES = [-0.079, 0.081];
  const whites = SIDES.map(white), pupils = SIDES.map(pupil), lids = SIDES.map(lid), glad = SIDES.map(joy), mouth = { smile: smile(), laugh: laugh(), frown: frown() };
  house.position.set(-0.13, 0.05, 0.02);
  for (const m of [...whites, ...lids, ...glad, ...Object.values(mouth)]) m.position.z = 0.03;
  for (const m of pupils) m.position.z = 0.036;
  face.add(head(), ...whites, ...pupils, ...lids, ...glad, ...Object.values(mouth));
  face.name = 'face';
  group.add(back, house, face);
  group.position.set(x, y, z);
  let since = -99, mood: Mood = 'glad', before = 0;
  const eyes = { x: 0, y: 0 };
  const soft = (from: number, to: number, t: number) => { const k = Math.min(1, Math.max(0, (t - from) / (to - from))); return k * k * (3 - 2 * k); };
  function move(time: number): void {
    if (news) [mood, news, since] = [news, null, time];
    const t = time - since, much = t >= 0 && t < LASTS[mood] ? soft(0, 0.15, t) * (1 - soft(LASTS[mood] - 0.35, LASTS[mood], t)) : 0;
    const happy = mood === 'glad' ? much : 0, sad = mood === 'sorry' ? much : 0, breath = Math.sin(time * 1.15);
    house.scale.set(1 + 0.012 * breath, 1 + 0.03 * breath, 1);
    back.scale.y = 1 + 0.018 * breath;
    // The eyes glide to what they follow; the head turns a little after them. `far`: beyond two metres it only looks that way.
    const dx = watches ? watches.x - x - 0.3 : 0, dy = watches ? watches.y - y - 0.4 : 0, far = Math.max(1, Math.hypot(dx, dy) / 0.9), glides = 1 - Math.exp(-Math.min(0.1, Math.max(0, time - before)) * 7);
    before = time;
    eyes.x += (Math.max(-1, Math.min(1, dx / far)) - eyes.x) * glides;
    eyes.y += (Math.max(-1, Math.min(1, dy / far)) - eyes.y) * glides;
    const hop = Math.abs(Math.sin(t * 8.5)) * 0.07 * happy, no = Math.sin(t * 17) * sad;
    face.position.set(0.3 + 0.022 * eyes.x + 0.03 * no, 0.255 + 0.012 * breath + hop - 0.015 * sad, 0.07);
    face.rotation.z = -0.05 - 0.07 * eyes.x + Math.sin(t * 8.5) * 0.08 * happy;
    group.scale.y = 1 + hop * 0.4;
    for (const m of pupils) [m.position.x, m.position.y] = [0.018 * eyes.x, 0.018 * eyes.y];
    // It blinks at uneven times, now and then twice.
    const beat = time % 5.3, blinks = beat < 0.14 || (time % 15.9 < 5.3 && beat > 0.3 && beat < 0.42);
    const laughs = happy > 0.3, shut = !laughs && blinks;
    for (const m of [...whites, ...pupils]) m.visible = !laughs && !shut;
    for (const m of lids) m.visible = shut;
    for (const m of glad) m.visible = laughs;
    mouth.laugh.visible = laughs;
    mouth.frown.visible = !laughs && sad > 0.3;
    mouth.smile.visible = !mouth.laugh.visible && !mouth.frown.visible;
  }
  move(0);
  return { group, move };
}
