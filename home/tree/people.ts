// Made-up creatures for the page, drawn the way the game draws them: the four example records of shared/examples, each
// given other colours and a name, run through the game's own stage and read off as small pictures with a clear background.
// Pictures only: the page does not keep a stage or a graphics card once they are made.
import { WebGLRenderer } from 'three';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import { CreatureNow } from '../../shared/messages.ts';
import { FeelSettings } from '../../shared/settings.ts';
import { drawPortrait } from '../../draw/paint/portrait.ts';
import { createStage } from '../../draw/stage.ts';

export const NAMES = ['Pim', 'Mopsy', 'Tuft', 'Bramble', 'Wisp', 'Nubbin', 'Clover', 'Dot', 'Pebble', 'Fen', 'Mallow', 'Sprout'];
const BASES = ['beware', 'selvedge', 'steepwell', 'thunderpuff'];

/** A colour turned round the colour wheel, in degrees, and a little lighter or darker. */
function turned(hex: string, degrees: number, lighter: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const high = Math.max(r, g, b), low = Math.min(r, g, b), l = (high + low) / 2, d = high - low;
  let h = 0;
  if (d) h = high === r ? ((g - b) / d + (g < b ? 6 : 0)) : high === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + degrees + 360) % 360;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, L = Math.min(0.92, Math.max(0.15, l + lighter));
  const c = (1 - Math.abs(2 * L - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = L - c / 2;
  const [R, G, B] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h / 60) % 6];
  return `#${[R, G, B].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Twelve records: the four examples, three times, each in colours of its own, a little different in size. */
export async function madeUp(): Promise<CreatureRecord[]> {
  const bases = await Promise.all(BASES.map(async (id) => must(CreatureFile, await (await fetch(`/shared/examples/creatures/${id}.json`)).json(), id).record));
  return NAMES.map((name, i) => {
    const base = bases[i % 4], turn = i < 4 ? 0 : 37 + 53 * i, lighter = i < 4 ? 0 : ((i * 7) % 5 - 2) * 0.04;
    const colors = Object.fromEntries(Object.entries(base.colors).map(([k, v]) => [k, typeof v === 'string' ? turned(v, turn, lighter) : v])) as typeof base.colors;
    return { ...base, name, colors, body: { ...base.body, size: Math.min(1.3, Math.max(0.8, base.body.size * (0.92 + ((i * 3) % 5) * 0.04))) }, ...(base.tail && 'color' in base.tail ? { tail: { ...base.tail, color: turned(base.tail.color as string, turn, lighter) } } : {}) } as CreatureRecord;
  });
}

/**
 * Bitmaps, not images: the text of the picture (a data URL) is let go as soon as it is read, and only the pixels are kept.
 * `size` is how tall each is as a creature of this size stands in the game's own units (about 1 for the biggest).
 */
export type Picture = { bitmap: ImageBitmap; size: number };
export type Pictures = { stand: Picture; sleep: Picture };

/** Two pictures of each record, standing and asleep (with closed eyes, as the game draws it). `pixels` is the side of each. */
export async function pictures(records: CreatureRecord[], pixels: number, onEach: (done: number) => void = () => {}): Promise<Pictures[]> {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setSize(16, 16, false);
  const T = 1_800_000_000_000, out: Pictures[] = [];
  const stage = createStage({ renderer });
  stage.feel(must(FeelSettings, { turn: 'card' }, 'feel'));
  stage.light(14, []);
  for (const [i, record] of records.entries()) {
    const both = {} as Record<'stand' | 'sleep', Picture>;
    for (const stance of ['stand', 'sleep'] as const) {
      stage.afresh();
      stage.creature(must(CreatureNow, { id: 'one', record, at: { patch: 'path', x: 0, z: 0 }, facing: 'right', feel: 'calm', stance }, 'one'));
      for (let t = T; t < T + 3200; t += 40) stage.update(t);
      stage.update(T + 3200);
      const where = stage.where('one')!, half = Math.max(where.height, (where.half ?? 0.4) * 2) * 1.15; // roomy: ears and wings reach out
      both[stance] = await trimmed(drawPortrait(renderer, stage.group, { x: where.middle.x, y: where.middle.y, half }, pixels), pixels, (2 * half) / pixels);
    }
    out.push({ stand: both.stand, sleep: both.sleep });
    onEach(i + 1);
    await new Promise((ok) => setTimeout(ok)); // a breath, so that the page can show how far it is
  }
  stage.dispose();
  renderer.dispose();
  renderer.forceContextLoss(); // nothing here needs the graphics card again: a phone keeps its memory for the page
  return out;
}
/** The picture without its empty edges, as a square standing on its feet, and how big that is in the game's units. */
async function trimmed(src: string, pixels: number, unitsPerPixel: number): Promise<Picture> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const flat = document.createElement('canvas');
  flat.width = flat.height = pixels;
  const pen = flat.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0);
  image.src = '';
  const { data } = pen.getImageData(0, 0, pixels, pixels);
  let [left, right, top, bottom] = [pixels, 0, pixels, 0];
  for (let y = 0; y < pixels; y++) for (let x = 0; x < pixels; x++) if (data[(y * pixels + x) * 4 + 3] > 12) (left = Math.min(left, x), (right = Math.max(right, x)), (top = Math.min(top, y)), (bottom = Math.max(bottom, y)));
  const side = Math.max(right - left, bottom - top) + 2, from = Math.max(0, Math.min(pixels - side, Math.round((left + right) / 2 - side / 2)));
  const bitmap = await createImageBitmap(flat, from, Math.max(0, bottom + 1 - side), Math.min(side, pixels - from), Math.min(side, bottom + 1));
  return { bitmap, size: side * unitsPerPixel };
}
