// What they make with their own hands, and what they may wish for. All of it is put together from the same few forms as any
// other thing (shared/item.ts), so it can be carried, given, thrown and kept. Dice and the colours of whoever made it see to
// it that no two are quite the same.
import { must } from '../shared/check.ts';
import type { CreatureRecord } from '../shared/creature.ts';
import { ItemRecord } from '../shared/item.ts';
import { visitorKind } from '../shared/visitor.ts';
import { between, one } from './luck.ts';
import type { Luck } from './luck.ts';

type Layer = Partial<ItemRecord['layers'][number]> & { color: string };
const item = (record: { name: string; note?: string; size?: number; layers: Layer[]; bounce?: number; rolls?: boolean; floats?: boolean; light?: string; sound?: string }): ItemRecord => must(ItemRecord, record, record.name);
const INK = '#3d4a55', PAPER = ['#fbf5e4', '#f4efdf', '#fdf1e2'];

/** Whoever or whatever is on a drawing. */
export type Model = { name: string; colors: { main: string; accent: string } };
export const modelOf = (r: CreatureRecord): Model => ({ name: r.name, colors: { main: r.colors.main, accent: r.colors.accent } });
export const modelOfThing = (r: ItemRecord): Model => ({ name: r.name, colors: { main: r.layers[0].color, accent: r.layers.at(-1)!.color } });

const FACE = (at: number): Layer[] => [{ form: 'round', w: 0.07, x: -0.17, y: at, color: INK }, { form: 'round', w: 0.07, x: 0.17, y: at, color: INK }];
const drawingOf = (name: string) => (`Drawing of ${name}`.length <= 24 ? `Drawing of ${name}` : 'Drawing of a friend');
const drawing = (luck: Luck, name: string, note: string, picture: Layer[]): ItemRecord =>
  item({ name, note, size: 0.17, bounce: 0.05, floats: true, layers: [{ form: 'box', w: 0.98, h: 0.84, rot: between(luck, -7, 7), color: one(luck, PAPER) }, ...picture] });

/** Of somebody: two ears, a head and two eyes, in their colours. One can see who is meant. */
export function drawSomebody(luck: Luck, m: Model): ItemRecord {
  const { main, accent } = m.colors, ears = one(luck, ['round', 'leaf', 'drop'] as const);
  return drawing(luck, drawingOf(m.name), one(luck, ['One can see who it is.', 'The nose came last.', 'It had to sit still for this. It did not.', 'Drawn from memory.']), [
    { form: ears, w: 0.2, h: 0.32, x: -0.3, y: 0.36, rot: -18, color: accent }, { form: ears, w: 0.2, h: 0.32, x: 0.3, y: 0.36, rot: 18, color: accent },
    { form: 'round', w: between(luck, 0.44, 0.54), h: between(luck, 0.38, 0.48), y: -0.1, color: main }, ...FACE(-0.05),
  ]);
}
/** Of you, as far as they can tell what you look like. */
export function drawYou(luck: Luck, maker: Model): ItemRecord {
  return drawing(luck, 'Drawing of you', one(luck, ['You are very big on it.', 'It is nearly right.', 'You have two eyes. It has counted.', 'Do you really look like that?']), [
    { form: 'box', w: 0.62, h: 0.52, color: '#b9dfe8' }, { form: 'round', w: 0.36, y: -0.06, color: one(luck, ['#f2c9a8', '#ffe28a', maker.colors.main]) }, ...FACE(0), { form: 'moon', w: 0.13, y: -0.2, rot: 90, color: INK },
    { form: 'heart', w: 0.14, x: 0.42, y: 0.36, color: '#e2697a' },
  ]);
}
const SIGHTS: Record<string, { name: string; note: string; picture: Layer[] }> = {
  butterfly: { name: 'Drawing of a butterfly', note: 'It did not wait to be finished.', picture: [{ form: 'heart', w: 0.4, x: -0.22, rot: -60, color: '#f2a65a' }, { form: 'heart', w: 0.4, x: 0.22, rot: 60, color: '#f2a65a' }, { form: 'stick', w: 0.3, h: 0.36, color: INK }] },
  firefly: { name: 'Drawing of a firefly', note: 'The dark was used up on it.', picture: [{ form: 'box', w: 0.78, h: 0.62, color: '#34476b' }, { form: 'round', w: 0.24, x: 0.1, y: 0.06, color: '#ffe28a' }, { form: 'round', w: 0.09, x: -0.4, y: 0.24, color: '#fff3c4' }] },
  frog: { name: 'Drawing of a frog', note: 'One can nearly hear it.', picture: [{ form: 'cap', w: 0.52, h: 0.5, y: -0.1, color: '#7fb069' }, { form: 'round', w: 0.13, x: -0.24, y: 0.24, color: '#e8f0c8' }, { form: 'round', w: 0.13, x: 0.24, y: 0.24, color: '#e8f0c8' }] },
  bat: { name: 'Drawing of a bat', note: 'It is the right way up. The bat was not.', picture: [{ form: 'moon', w: 0.36, x: -0.27, rot: 60, color: '#6b5a8c' }, { form: 'moon', w: 0.36, x: 0.27, rot: -60, color: '#6b5a8c' }, { form: 'round', w: 0.24, color: '#8a78ad' }, { form: 'round', w: 0.05, x: -0.07, y: 0.04, color: INK }, { form: 'round', w: 0.05, x: 0.07, y: 0.04, color: INK }] },
  moon: { name: 'Drawing of the moon', note: 'It was up there. Now it is here.', picture: [{ form: 'box', w: 0.78, h: 0.62, color: '#3f4f7a' }, { form: 'moon', w: 0.32, color: '#ffe9a8' }, { form: 'star', w: 0.1, x: 0.42, y: 0.26, color: '#ffffff' }] },
  egg: { name: 'Drawing of an egg', note: 'Nobody knows who is in it.', picture: [{ form: 'oval', w: 0.34, h: 0.5, color: '#c9b6e4' }, { form: 'round', w: 0.09, x: -0.1, y: 0.1, color: '#f6d98b' }, { form: 'round', w: 0.07, x: 0.12, y: -0.12, color: '#f6d98b' }] },
};
SIGHTS.dragonfly = SIGHTS.ladybird = SIGHTS.butterfly;
/** Of a thing, a visitor, or whatever comes to mind. */
export function drawThing(luck: Luck, about: string | undefined, m: Model | undefined): ItemRecord {
  const sight = SIGHTS[visitorKind(about) ?? (about?.startsWith('egg') ? 'egg' : '')];
  if (sight || !m) return drawing(luck, (sight ?? SIGHTS.moon).name, (sight ?? SIGHTS.moon).note, (sight ?? SIGHTS.moon).picture);
  const name = `Drawing of ${/^(the|a) /i.test(m.name) ? '' : 'the '}${m.name.toLowerCase()}`;
  return drawing(luck, name.length <= 24 ? name : 'Drawing of a thing', 'A good likeness, from the front.', [{ form: 'pebble', w: 0.5, y: -0.04, color: m.colors.main }, { form: 'round', w: 0.2, x: 0.08, y: 0.04, color: m.colors.accent }]);
}

/** Small things out of what lies about. */
const SMALL: ((luck: Luck, m: Model) => ItemRecord)[] = [
  (luck, m) => item({ name: 'Stack of pebbles', note: one(luck, ['Do not breathe.', 'Four. It was five once.', 'It took all morning.']), size: 0.17, bounce: 0.1, sound: 'rattle', layers: [
    { form: 'pebble', w: 0.92, h: 0.42, y: -0.62, color: '#8e949c' }, { form: 'pebble', w: 0.66, h: 0.36, x: between(luck, -0.12, 0.12), y: -0.12, color: '#b0a596' }, { form: 'pebble', w: 0.46, h: 0.32, x: between(luck, -0.14, 0.14), y: 0.32, color: '#9ba7a0' }, { form: 'pebble', w: 0.28, h: 0.24, y: 0.68, color: m.colors.accent }] }),
  (luck) => { const c = one(luck, ['#f0a9c0', '#ffdf8a', '#a78be0', '#e98f6e']); return item({ name: 'Bunch of flowers', note: one(luck, ['They were nearly all the same length.', 'Smells of the whole meadow.', 'One of them is a leaf.']), size: 0.17, bounce: 0.2, floats: true, layers: [
    { form: 'stick', w: 0.7, h: 0.8, x: -0.14, y: -0.4, rot: -14, color: '#6f9a4e', surface: 'leaf' }, { form: 'stick', w: 0.7, h: 0.8, x: 0.14, y: -0.4, rot: 14, color: '#7faa58', surface: 'leaf' },
    { form: 'star', w: 0.4, x: -0.4, y: 0.36, color: c }, { form: 'star', w: 0.44, x: 0.36, y: 0.3, color: '#fbf5e4' }, { form: 'star', w: 0.46, y: 0.6, color: c }, { form: 'round', w: 0.14, y: 0.6, color: '#f3bf4b' }, { form: 'round', w: 0.12, x: -0.4, y: 0.36, color: '#f3bf4b' }, { form: 'round', w: 0.12, x: 0.36, y: 0.3, color: '#f3bf4b' }] }); },
  (luck) => item({ name: 'Heap of berries', note: one(luck, ['Counted twice. Two different numbers.', 'None was eaten. Nearly none.']), size: 0.16, bounce: 0.2, layers: [
    { form: 'leaf', w: 0.6, h: 1, rot: 82, y: -0.72, color: '#6f9a4e', surface: 'leaf' }, ...[[-0.42, -0.36], [0.04, -0.4], [0.46, -0.34], [-0.2, 0.08], [0.26, 0.1], [0.02, 0.5]].map(([x, y], i): Layer => ({ form: 'round', w: 0.3, x, y, color: i % 3 ? '#c23b57' : '#d8506a', surface: 'glaze' }))] }),
  (luck, m) => item({ name: 'Leaf boat', note: 'For somebody very small.', size: 0.16, bounce: 0.3, floats: true, layers: [{ form: 'boat', w: 1, color: '#dd8a35', surface: 'leaf' }, { form: 'leaf', w: 0.42, h: 0.6, x: 0.06, y: 0.34, color: m.colors.main, surface: 'leaf' }] }),
  (luck) => item({ name: 'Leaf crown', note: one(luck, ['Too big for some, too small for others.', 'Whoever wears it is in charge of the leaves.']), size: 0.17, bounce: 0.2, rolls: true, floats: true, layers: [
    { form: 'cap', w: 0.95, h: 0.5, y: -0.45, color: '#8a6a45' }, ...[[-0.66, -24], [-0.24, -8], [0.22, 8], [0.64, 24]].map(([x, rot], i): Layer => ({ form: 'leaf', w: 0.34, h: 0.56, x, y: 0.12, rot, color: ['#dd8a35', '#c9553a', '#e3b04a'][i % 3], surface: 'leaf' }))] }),
  (luck, m) => item({ name: 'Painted stone', note: one(luck, ['It was grey and sad before.', 'The other side is painted too.']), size: 0.14, bounce: 0.1, rolls: true, layers: [{ form: 'pebble', color: m.colors.main }, { form: one(luck, ['star', 'heart', 'moon'] as const), w: 0.42, y: 0.02, color: m.colors.accent }, { form: 'round', w: 0.1, x: 0.6, y: 0.1, color: '#fbf5e4' }] }),
];
export const makeSmall = (luck: Luck, m: Model): ItemRecord => one(luck, SMALL)(luck, m);

/** The paper round a present. It shows who it is from, and nothing else. */
export const paper = (from: Model | undefined): ItemRecord => {
  const { main, accent } = from?.colors ?? { main: '#e98fae', accent: '#fbf5e4' };
  return item({ name: 'Present', note: 'Somebody has wrapped this up. Tap it to open it.', size: 0.2, bounce: 0.3, sound: 'rattle', layers: [
    { form: 'box', w: 0.92, h: 0.78, y: -0.2, color: main }, { form: 'box', w: 0.15, h: 0.78, y: -0.2, color: accent }, { form: 'box', w: 0.92, h: 0.13, y: -0.14, color: accent },
    { form: 'heart', w: 0.34, x: -0.3, y: 0.7, rot: -74, color: accent }, { form: 'heart', w: 0.34, x: 0.3, y: 0.7, rot: 74, color: accent }, { form: 'round', w: 0.15, y: 0.66, color: main }] });
};

/** What one can wish for: things that nobody here can make. You say yes, and there it is. */
const WISHES: (() => ItemRecord)[] = [
  () => item({ name: 'Moon biscuit', note: 'A bite is missing. It was like that.', size: 0.15, bounce: 0.15, layers: [{ form: 'moon', color: '#e8c078', surface: 'fuzz' }, { form: 'round', w: 0.1, x: -0.5, y: 0.2, color: '#8a5a3a' }, { form: 'round', w: 0.08, x: -0.36, y: -0.4, color: '#8a5a3a' }] }),
  () => item({ name: 'Star to borrow', note: 'It has to go back one day. Nobody knows when.', size: 0.16, bounce: 0.6, floats: true, light: '#ffe28a', sound: 'ring', layers: [{ form: 'star', color: '#ffe28a' }, { form: 'star', w: 0.5, color: '#fff6cf' }] }),
  () => item({ name: 'Bell without a cow', note: 'It rings when it wants to.', size: 0.14, sound: 'ring', layers: [{ form: 'cap', y: 0.1, color: '#e3b04a', surface: 'glaze' }, { form: 'round', w: 0.2, y: -0.62, color: '#8a6a45' }, { form: 'round', w: 0.16, y: 0.86, color: '#c98f35' }] }),
  () => item({ name: 'Very small lantern', note: 'Enough light for one.', size: 0.15, bounce: 0.2, light: '#ffc46b', layers: [{ form: 'jar', w: 0.7, h: 0.8, y: -0.12, color: '#ffd9a0' }, { form: 'drop', w: 0.26, h: 0.4, y: -0.16, color: '#ff9a45' }, { form: 'cap', w: 0.6, h: 0.3, y: 0.76, color: '#7a5a48' }] }),
  () => item({ name: 'Red ball', note: 'It always comes back. Mostly.', size: 0.15, bounce: 0.95, rolls: true, floats: true, sound: 'squeak', layers: [{ form: 'round', color: '#d9543f', surface: 'glaze' }, { form: 'oval', w: 1, h: 0.2, color: '#fbf5e4' }] }),
  () => item({ name: 'Cup of cloud', note: 'Drink it before it rains.', size: 0.15, bounce: 0.2, floats: true, layers: [{ form: 'round', w: 0.42, x: -0.34, y: 0.6, color: '#f4f7fb', surface: 'fuzz' }, { form: 'round', w: 0.5, x: 0.22, y: 0.7, color: '#ffffff', surface: 'fuzz' }, { form: 'cup', w: 0.86, h: 0.8, y: -0.16, color: '#8fb8d6' }, { form: 'heart', w: 0.24, y: -0.26, color: '#fbf5e4' }] }),
  () => item({ name: 'Hat for a stone', note: 'Stones get cold as well.', size: 0.15, bounce: 0.3, layers: [{ form: 'cap', color: '#7f6fc0', surface: 'fuzz' }, { form: 'oval', w: 1, h: 0.22, y: -0.42, color: '#f3bf4b' }, { form: 'round', w: 0.24, y: 0.8, color: '#fbf5e4', surface: 'fuzz' }] }),
  () => item({ name: 'Shell with a sea in it', note: 'A very small sea, far away.', size: 0.15, bounce: 0.2, sound: 'hum', layers: [{ form: 'cap', w: 1, h: 1.2, color: '#f3c7b6' }, ...[-34, 0, 34].map((rot): Layer => ({ form: 'stick', w: 0.4, h: 0.6, x: rot / 85, y: 0.06, rot, color: '#e59a86' })), { form: 'round', w: 0.16, y: -0.66, color: '#fbf5e4' }] }),
  () => item({ name: 'Piece of rainbow', note: 'The end of it. The pot was empty.', size: 0.16, bounce: 0.4, floats: true, light: '#ffd0e8', layers: [{ form: 'cap', w: 1, h: 1, color: '#e2697a' }, { form: 'cap', w: 0.8, h: 0.8, y: -0.1, color: '#f3bf4b' }, { form: 'cap', w: 0.6, h: 0.6, y: -0.2, color: '#7fc08a' }, { form: 'cap', w: 0.4, h: 0.4, y: -0.3, color: '#6aa9e0' }] }),
  () => item({ name: 'Sleeping gem', note: 'It hums if you hold it to your ear.', size: 0.15, bounce: 0.2, light: '#b9a6f2', sound: 'hum', layers: [{ form: 'gem', color: '#a78be0', surface: 'glaze' }, { form: 'gem', w: 0.5, y: 0.1, color: '#cbb8f7' }] }),
];
/** Something it does not have yet, if there is anything left. */
export function dreamUp(luck: Luck, known: string[]): ItemRecord {
  const all = WISHES.map((w) => w()), fresh = all.filter((r) => !known.includes(r.name));
  return one(luck, fresh.length ? fresh : all);
}
