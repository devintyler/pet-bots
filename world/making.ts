// What they make with their own hands, and what they may wish for. All of it is put together from the same few forms as any
// other thing (shared/item.ts), so it can be carried, given, thrown and kept. Dice and the colours of whoever made it see to
// it that no two are quite the same.
import { must } from '../shared/check.ts';
import type { CreatureRecord } from '../shared/creature.ts';
import { ItemRecord } from '../shared/item.ts';
import type { Season } from '../shared/season.ts';
import { visitorKind } from '../shared/visitor.ts';
import { between, chance, one } from './luck.ts';
import type { Luck } from './luck.ts';

export type Layer = Partial<ItemRecord['layers'][number]> & { color: string };
export const item = (record: { name: string; note?: string; size?: number; layers: Layer[]; bounce?: number; rolls?: boolean; floats?: boolean; light?: string; sound?: string; food?: string }): ItemRecord =>
  must(ItemRecord, { ...record, layers: record.layers.map((l) => ({ ...l, ...(l.rot && { rot: ((((l.rot + 180) % 360) + 360) % 360) - 180 }) })) }, record.name); // rings of leaves count on past 180 degrees
export const INK = '#3d4a55';
const PAPER = ['#fbf5e4', '#f4efdf', '#fdf1e2'];

/** Whoever or whatever is on a drawing. */
export type Model = { name: string; colors: { main: string; accent: string } };
export const modelOf = (r: CreatureRecord): Model => ({ name: r.name, colors: { main: r.colors.main, accent: r.colors.accent } });
export const modelOfThing = (r: ItemRecord): Model => ({ name: r.name, colors: { main: r.layers[0].color, accent: r.layers.at(-1)!.color } });

const FACE = (at: number): Layer[] => [{ form: 'round', w: 0.07, x: -0.17, y: at, color: INK }, { form: 'round', w: 0.07, x: 0.17, y: at, color: INK }];
/** The first of these names that is short enough for a thing. */
const named = (...names: string[]) => names.find((n) => n.length <= 24)!;
type Drawing = { name: string; note: string; picture: Layer[]; paper?: string };
/** Rather one that has not been made lately; if all of them have, the one that is longest ago. `lately`: names, the newest last. */
export function notLately<T extends { name: string }>(luck: Luck, all: T[], lately: string[]): T {
  const fresh = all.filter((x) => !lately.includes(x.name));
  return fresh.length ? one(luck, fresh) : all.reduce((a, b) => (lately.lastIndexOf(b.name) < lately.lastIndexOf(a.name) ? b : a));
}
const drawing = (luck: Luck, { name, note, picture, paper }: Drawing): ItemRecord =>
  item({ name, note, size: 0.17, bounce: 0.05, floats: true, layers: [{ form: 'box', w: 0.98, h: 0.84, rot: between(luck, -7, 7), color: paper ?? one(luck, PAPER) }, ...picture] });

/** Of somebody: a face, asleep, from far away, or together with whoever draws. One can see who is meant by the colours. */
export function drawSomebody(luck: Luck, m: Model, me: Model, lately: string[] = []): ItemRecord {
  const { main, accent } = m.colors, ears = one(luck, ['round', 'leaf', 'drop'] as const);
  return drawing(luck, notLately(luck, [
    { name: named(`Drawing of ${m.name}`, 'Drawing of a friend'), note: one(luck, ['One can see who it is.', 'The nose came last.', 'It had to sit still for this. It did not.', 'Drawn from memory.']), picture: [
      { form: ears, w: 0.2, h: 0.32, x: -0.3, y: 0.36, rot: -18, color: accent }, { form: ears, w: 0.2, h: 0.32, x: 0.3, y: 0.36, rot: 18, color: accent },
      { form: 'round', w: between(luck, 0.44, 0.54), h: between(luck, 0.38, 0.48), y: -0.1, color: main }, ...FACE(-0.05)] },
    { name: named(`${m.name}, asleep`, 'Somebody asleep'), note: 'Drawn very quietly.', paper: '#39486e', picture: [
      { form: 'moon', w: 0.17, x: 0.5, y: 0.38, color: '#ffe9a8' }, { form: 'oval', w: 0.56, h: 0.42, x: -0.05, y: -0.26, color: main }, { form: ears, w: 0.16, h: 0.26, x: -0.4, y: 0.02, rot: -30, color: accent },
      { form: 'stick', w: 0.3, h: 0.1, x: -0.2, y: -0.2, rot: 90, color: INK }, { form: 'stick', w: 0.3, h: 0.1, x: 0.12, y: -0.2, rot: 90, color: INK }] },
    { name: named(`${m.name} and me`, 'Two friends'), note: 'The heart was the easy part.', picture: [
      { form: 'round', w: 0.3, x: -0.4, y: -0.2, color: main }, { form: 'round', w: 0.3, x: 0.4, y: -0.2, color: me.colors.main }, { form: 'heart', w: 0.2, y: 0.34, color: '#e2697a' },
      ...[-0.48, -0.3, 0.32, 0.5].map((x): Layer => ({ form: 'round', w: 0.05, x, y: -0.16, color: INK }))] },
    { name: named(`${m.name} from far away`, 'Somebody far away'), note: 'That dot there. That is it.', paper: '#cfe6ee', picture: [
      { form: 'cap', w: 0.9, h: 0.5, y: -0.44, color: '#8fb95a' }, { form: 'round', w: 0.13, x: 0.2, y: 0.02, color: main }, { form: 'round', w: 0.06, x: 0.2, y: 0.18, color: accent }, { form: 'round', w: 0.15, x: -0.5, y: 0.4, color: '#ffdf8a' }] },
  ], lately));
}
/** Of you, as far as they can tell what you look like. */
export function drawYou(luck: Luck, me: Model, lately: string[] = []): ItemRecord {
  const skin = one(luck, ['#f2c9a8', '#ffe28a', '#c99a72', me.colors.main]);
  return drawing(luck, notLately(luck, [
    { name: 'Drawing of you', note: one(luck, ['You are very big on it.', 'It is nearly right.', 'You have two eyes. It has counted.', 'Do you really look like that?']), picture: [
      { form: 'box', w: 0.62, h: 0.52, color: '#b9dfe8' }, { form: 'round', w: 0.36, y: -0.06, color: skin }, ...FACE(0), { form: 'moon', w: 0.13, y: -0.2, rot: -90, color: INK }, { form: 'heart', w: 0.14, x: 0.42, y: 0.36, color: '#e2697a' }] },
    { name: 'Your hand', note: 'It is bigger than everything.', picture: [
      { form: 'round', w: 0.36, y: -0.28, color: skin }, ...[[-0.3, -26], [-0.1, -8], [0.1, 8], [0.3, 26]].map(([x, rot]): Layer => ({ form: 'oval', w: 0.11, h: 0.42, x: x * 1.05, y: 0.16, rot, color: skin })), { form: 'heart', w: 0.13, y: -0.28, color: '#e2697a' }] },
    { name: 'You and me', note: 'You are the long one.', picture: [
      { form: 'oval', w: 0.26, h: 0.8, x: -0.34, y: -0.02, color: skin }, { form: 'round', w: 0.24, x: 0.38, y: -0.32, color: me.colors.main }, { form: 'round', w: 0.05, x: -0.42, y: 0.24, color: INK }, { form: 'round', w: 0.05, x: -0.26, y: 0.24, color: INK },
      { form: 'round', w: 0.045, x: 0.31, y: -0.28, color: INK }, { form: 'round', w: 0.045, x: 0.45, y: -0.28, color: INK }, { form: 'heart', w: 0.15, x: 0.3, y: 0.32, color: '#e2697a' }] },
    { name: 'The window you live in', note: 'There is light in it when you come.', paper: '#46557c', picture: [
      { form: 'box', w: 0.5, h: 0.54, color: '#ffdf8a' }, { form: 'stick', w: 0.4, h: 0.54, color: '#7a5a48' }, { form: 'stick', w: 0.4, h: 0.5, rot: 90, color: '#7a5a48' }, { form: 'round', w: 0.16, x: 0.22, y: -0.24, color: skin }] },
  ], lately));
}
const SIGHTS: Record<string, Drawing> = {
  butterfly: { name: 'Drawing of a butterfly', note: 'It did not wait to be finished.', picture: [{ form: 'heart', w: 0.4, x: -0.22, rot: -60, color: '#f2a65a' }, { form: 'heart', w: 0.4, x: 0.22, rot: 60, color: '#f2a65a' }, { form: 'stick', w: 0.3, h: 0.36, color: INK }] },
  firefly: { name: 'Drawing of a firefly', note: 'The dark was used up on it.', picture: [{ form: 'box', w: 0.78, h: 0.62, color: '#34476b' }, { form: 'round', w: 0.24, x: 0.1, y: 0.06, color: '#ffe28a' }, { form: 'round', w: 0.09, x: -0.4, y: 0.24, color: '#fff3c4' }] },
  frog: { name: 'Drawing of a frog', note: 'One can nearly hear it.', picture: [{ form: 'cap', w: 0.52, h: 0.5, y: -0.1, color: '#7fb069' }, { form: 'round', w: 0.13, x: -0.24, y: 0.24, color: '#e8f0c8' }, { form: 'round', w: 0.13, x: 0.24, y: 0.24, color: '#e8f0c8' }] },
  bat: { name: 'Drawing of a bat', note: 'It is the right way up. The bat was not.', picture: [{ form: 'moon', w: 0.36, x: -0.27, rot: 60, color: '#6b5a8c' }, { form: 'moon', w: 0.36, x: 0.27, rot: -60, color: '#6b5a8c' }, { form: 'round', w: 0.24, color: '#8a78ad' }, { form: 'round', w: 0.05, x: -0.07, y: 0.04, color: INK }, { form: 'round', w: 0.05, x: 0.07, y: 0.04, color: INK }] },
  moon: { name: 'Drawing of the moon', note: 'It was up there. Now it is here.', picture: [{ form: 'box', w: 0.78, h: 0.62, color: '#3f4f7a' }, { form: 'moon', w: 0.32, color: '#ffe9a8' }, { form: 'star', w: 0.1, x: 0.42, y: 0.26, color: '#ffffff' }] },
  egg: { name: 'Drawing of an egg', note: 'Nobody knows who is in it.', picture: [{ form: 'oval', w: 0.34, h: 0.5, color: '#c9b6e4' }, { form: 'round', w: 0.09, x: -0.1, y: 0.1, color: '#f6d98b' }, { form: 'round', w: 0.07, x: 0.12, y: -0.12, color: '#f6d98b' }] },
};
SIGHTS.dragonfly = { name: 'Drawing of a dragonfly', note: 'It was gone before the wings were dry.', picture: [{ form: 'leaf', w: 0.3, h: 0.44, x: -0.28, y: 0.16, rot: -66, color: '#a9d8e0' }, { form: 'leaf', w: 0.3, h: 0.44, x: 0.28, y: 0.16, rot: 66, color: '#a9d8e0' }, { form: 'stick', w: 0.4, h: 0.56, y: -0.06, color: '#3f8a8a' }, { form: 'round', w: 0.1, y: 0.46, color: '#3f8a8a' }] };
SIGHTS.ladybird = { name: 'Drawing of a ladybird', note: 'All the dots are on it. Nearly all.', picture: [{ form: 'round', w: 0.2, y: 0.34, color: INK }, { form: 'round', w: 0.46, y: -0.08, color: '#d9543f' }, { form: 'stick', w: 0.2, h: 0.44, y: -0.08, color: INK }, ...[[-0.22, 0.08], [0.22, 0.08], [-0.2, -0.26], [0.2, -0.26]].map(([x, y]): Layer => ({ form: 'round', w: 0.09, x, y, color: INK }))] };
/** What comes to mind when nothing special is in sight. */
const VIEWS: Drawing[] = [
  SIGHTS.moon,
  { name: 'Drawing of the old tree', note: 'It did not fit on the paper.', picture: [{ form: 'stick', w: 0.9, h: 0.5, y: -0.3, color: '#8a6a45' }, { form: 'round', w: 0.32, x: -0.3, y: 0.18, color: '#7faa58' }, { form: 'round', w: 0.32, x: 0.3, y: 0.18, color: '#6f9a4e' }, { form: 'round', w: 0.34, y: 0.36, color: '#8fb95a' }] },
  { name: 'Drawing of the waterfall', note: 'It is still wet.', picture: [{ form: 'pebble', w: 0.7, h: 0.6, color: '#8e949c' }, { form: 'box', w: 0.2, h: 0.5, color: '#9fd4e8' }, { form: 'oval', w: 0.62, h: 0.2, y: -0.56, color: '#6aa9e0' }] },
  { name: 'Drawing of the sun', note: 'Do not look at it for too long.', paper: '#cfe6ee', picture: [{ form: 'star', w: 0.6, color: '#f3bf4b' }, { form: 'star', w: 0.6, rot: 36, color: '#f7cf6a' }, { form: 'round', w: 0.3, color: '#ffe28a' }, ...FACE(0.02)] },
  { name: 'Drawing of rain', note: 'Every drop is on it.', paper: '#dfe7ee', picture: [{ form: 'round', w: 0.26, x: -0.24, y: 0.28, color: '#9aa9bd' }, { form: 'round', w: 0.32, x: 0.12, y: 0.32, color: '#aebccd' }, ...[[-0.4, -0.2], [-0.1, -0.4], [0.18, -0.14], [0.44, -0.36]].map(([x, y]): Layer => ({ form: 'drop', w: 0.09, h: 0.13, x, y, color: '#6aa9e0' }))] },
  { name: 'Drawing of a toadstool', note: 'The real one jumps better.', picture: [{ form: 'stick', w: 0.9, h: 0.42, y: -0.32, color: '#f4efdf' }, { form: 'cap', w: 0.6, h: 0.5, y: 0.18, color: '#d9543f' }, { form: 'round', w: 0.1, x: -0.24, y: 0.16, color: '#fbf5e4' }, { form: 'round', w: 0.12, x: 0.08, y: 0.3, color: '#fbf5e4' }, { form: 'round', w: 0.09, x: 0.32, y: 0.08, color: '#fbf5e4' }] },
  { name: 'Map to a secret place', note: 'The place is not on it. That is why it is secret.', paper: '#ecd9ae', picture: [...[[-0.6, -0.34, 60], [-0.3, -0.12, 40], [0, -0.16, 110], [0.28, 0.08, 40]].map(([x, y, rot]): Layer => ({ form: 'stick', w: 0.24, h: 0.13, x, y, rot, color: '#8a6a45' })), { form: 'stick', w: 0.4, h: 0.22, x: 0.52, y: 0.3, rot: 45, color: '#c23b57' }, { form: 'stick', w: 0.4, h: 0.22, x: 0.52, y: 0.3, rot: -45, color: '#c23b57' }] },
  { name: 'Drawing of nothing', note: 'It took a long time to leave it all out.', picture: [{ form: 'round', w: 0.05, x: 0.3, y: -0.2, color: INK }] },
];
/** What `make` is told to draw when it should be one of these. */
export const VIEW = 'view';
/** Of a thing, a visitor, or whatever comes to mind. */
export function drawThing(luck: Luck, about: string | undefined, m: Model | undefined, lately: string[] = []): ItemRecord {
  const sight = SIGHTS[visitorKind(about) ?? (about?.startsWith('egg') ? 'egg' : '')];
  if (sight || !m) return drawing(luck, sight ?? notLately(luck, VIEWS, lately));
  const name = named(`Drawing of ${/^(the|a) /i.test(m.name) ? '' : 'the '}${m.name.toLowerCase()}`, 'Drawing of a thing');
  return drawing(luck, { name, note: 'A good likeness, from the front.', picture: [{ form: 'pebble', w: 0.5, y: -0.04, color: m.colors.main }, { form: 'round', w: 0.2, x: 0.08, y: 0.04, color: m.colors.accent }] });
}

/** Small things out of what lies about. */
type Small = { name: string; only?: Season; make: (luck: Luck, m: Model) => ItemRecord };
const small = (name: string, make: (luck: Luck, m: Model) => Omit<Parameters<typeof item>[0], 'name'>, only?: Season): Small => ({ name, only, make: (luck, m) => item({ name, ...make(luck, m) }) });
const SMALL: Small[] = [
  small('Stack of pebbles', (luck, m) => ({ note: one(luck, ['Do not breathe.', 'Four. It was five once.', 'It took all morning.']), size: 0.17, bounce: 0.1, sound: 'rattle', layers: [
    { form: 'pebble', w: 0.92, h: 0.42, y: -0.62, color: '#8e949c' }, { form: 'pebble', w: 0.66, h: 0.36, x: between(luck, -0.12, 0.12), y: -0.12, color: '#b0a596' }, { form: 'pebble', w: 0.46, h: 0.32, x: between(luck, -0.14, 0.14), y: 0.32, color: '#9ba7a0' }, { form: 'pebble', w: 0.28, h: 0.24, y: 0.68, color: m.colors.accent }] })),
  small('Bunch of flowers', (luck) => { const c = one(luck, ['#f0a9c0', '#ffdf8a', '#a78be0', '#e98f6e']); return { note: one(luck, ['They were nearly all the same length.', 'Smells of the whole meadow.', 'One of them is a leaf.']), size: 0.17, bounce: 0.2, floats: true, layers: [
    { form: 'stick', w: 0.7, h: 0.8, x: -0.14, y: -0.4, rot: -14, color: '#6f9a4e', surface: 'leaf' }, { form: 'stick', w: 0.7, h: 0.8, x: 0.14, y: -0.4, rot: 14, color: '#7faa58', surface: 'leaf' },
    { form: 'star', w: 0.4, x: -0.4, y: 0.36, color: c }, { form: 'star', w: 0.44, x: 0.36, y: 0.3, color: '#fbf5e4' }, { form: 'star', w: 0.46, y: 0.6, color: c }, { form: 'round', w: 0.14, y: 0.6, color: '#f3bf4b' }, { form: 'round', w: 0.12, x: -0.4, y: 0.36, color: '#f3bf4b' }, { form: 'round', w: 0.12, x: 0.36, y: 0.3, color: '#f3bf4b' }] }; }),
  small('Heap of berries', (luck) => ({ note: one(luck, ['Counted twice. Two different numbers.', 'None was eaten. Nearly none.']), size: 0.16, bounce: 0.2, food: 'fresh', layers: [
    { form: 'leaf', w: 0.6, h: 1, rot: 82, y: -0.72, color: '#6f9a4e', surface: 'leaf' }, ...[[-0.42, -0.36], [0.04, -0.4], [0.46, -0.34], [-0.2, 0.08], [0.26, 0.1], [0.02, 0.5]].map(([x, y], i): Layer => ({ form: 'round', w: 0.3, x, y, color: i % 3 ? '#c23b57' : '#d8506a', surface: 'glaze' }))] })),
  small('Leaf boat', (luck, m) => ({ note: 'For somebody very small.', size: 0.16, bounce: 0.3, floats: true, layers: [{ form: 'boat', w: 1, color: '#dd8a35', surface: 'leaf' }, { form: 'leaf', w: 0.42, h: 0.6, x: 0.06, y: 0.34, color: m.colors.main, surface: 'leaf' }] })),
  small('Leaf crown', (luck) => ({ note: one(luck, ['Too big for some, too small for others.', 'Whoever wears it is in charge of the leaves.']), size: 0.17, bounce: 0.2, rolls: true, floats: true, layers: [
    { form: 'cap', w: 0.95, h: 0.5, y: -0.45, color: '#8a6a45' }, ...[[-0.66, -24], [-0.24, -8], [0.22, 8], [0.64, 24]].map(([x, rot], i): Layer => ({ form: 'leaf', w: 0.34, h: 0.56, x, y: 0.12, rot, color: ['#dd8a35', '#c9553a', '#e3b04a'][i % 3], surface: 'leaf' }))] })),
  small('Painted stone', (luck, m) => ({ note: one(luck, ['It was grey and sad before.', 'The other side is painted too.']), size: 0.14, bounce: 0.1, rolls: true, layers: [{ form: 'pebble', color: m.colors.main }, { form: one(luck, ['star', 'heart', 'moon'] as const), w: 0.42, y: 0.02, color: m.colors.accent }, { form: 'round', w: 0.1, x: 0.6, y: 0.1, color: '#fbf5e4' }] })),
  small('Daisy chain', (luck) => ({ note: one(luck, ['It goes round and round.', 'Nobody knows which one was first.']), size: 0.17, bounce: 0.2, rolls: true, floats: true, layers: Array.from({ length: 8 }, (_, i): Layer => ({ form: 'star', w: 0.32, x: 0.62 * Math.cos(i * 0.785), y: 0.62 * Math.sin(i * 0.785), rot: i * 20, color: i % 2 ? '#fbf5e4' : '#ffdf8a' })) })),
  small('Mud cake', (luck, m) => ({ note: one(luck, ['Do not eat it. Say that it is good.', 'It baked in the sun for a whole day.']), size: 0.17, bounce: 0.05, layers: [{ form: 'box', w: 0.9, h: 0.4, y: -0.5, color: '#6e4e38', surface: 'stone' }, { form: 'box', w: 0.68, h: 0.34, y: 0.1, color: '#8a6446', surface: 'stone' }, { form: 'oval', w: 0.7, h: 0.18, y: 0.38, color: '#f4efdf' }, { form: 'round', w: 0.18, y: 0.62, color: m.colors.accent, surface: 'glaze' }] })),
  small('Acorn person', (luck) => ({ note: one(luck, ['It listens very well.', 'It has a name, and will not say it.']), size: 0.16, bounce: 0.3, rolls: true, layers: [{ form: 'stick', w: 0.4, h: 0.5, x: -0.56, y: -0.2, rot: -60, color: '#7a5a48' }, { form: 'stick', w: 0.4, h: 0.5, x: 0.56, y: -0.2, rot: 60, color: '#7a5a48' }, { form: 'oval', w: 0.56, h: 0.96, y: -0.2, color: '#d9a860' }, { form: 'cap', w: 0.68, h: 0.46, y: 0.58, color: '#8a5a3a', surface: 'wood' }, { form: 'round', w: 0.08, x: -0.18, y: 0.02, color: INK }, { form: 'round', w: 0.08, x: 0.18, y: 0.02, color: INK }] })),
  small('House for a snail', (luck, m) => ({ note: 'The snail already has one. This is the second.', size: 0.18, bounce: 0.05, layers: [{ form: 'box', w: 0.62, h: 0.56, y: -0.4, color: '#b98d5e', surface: 'wood' }, { form: 'cap', w: 0.94, h: 0.62, y: 0.32, color: m.colors.main }, { form: 'round', w: 0.24, h: 0.32, y: -0.62, color: '#5a4034' }, { form: 'round', w: 0.1, x: 0.36, y: -0.3, color: '#ffdf8a' }] })),
  small('Pipes out of reeds', (luck) => ({ note: one(luck, ['It knows one song. Half of it.', 'Blow in at the top. Not so hard.']), size: 0.17, bounce: 0.2, floats: true, sound: 'squeak', layers: [...[0.94, 0.8, 0.66, 0.52].map((h, i): Layer => ({ form: 'stick', w: 1.3, h, x: -0.54 + i * 0.36, y: 0.9 - h, color: i % 2 ? '#c9b26a' : '#b8a055' })), { form: 'box', w: 0.8, h: 0.12, y: 0.42, color: '#a83a5b' }] })),
  small('Very good feather', (luck, m) => ({ note: 'Whoever lost it can have it back. Perhaps.', size: 0.17, bounce: 0.1, floats: true, layers: [{ form: 'leaf', w: 0.62, h: 1, rot: 24, color: m.colors.main, surface: 'fuzz' }, { form: 'leaf', w: 0.36, h: 0.7, x: 0.08, y: 0.18, rot: 24, color: m.colors.accent, surface: 'fuzz' }, { form: 'stick', w: 0.3, h: 1.08, x: -0.04, y: -0.1, rot: 24, color: '#fbf5e4' }] })),
  small('Pine cone hedgehog', () => ({ note: 'It is only pretending to sleep.', size: 0.16, bounce: 0.2, rolls: true, layers: [...[-62, -34, -6, 22].map((rot): Layer => ({ form: 'leaf', w: 0.4, h: 0.62, x: 0.62 * Math.sin((rot * Math.PI) / 180) + 0.1, y: 0.5 * Math.cos((rot * Math.PI) / 180) - 0.2, rot, color: rot % 4 ? '#8a5a3a' : '#75492f' })), { form: 'oval', w: 0.72, h: 0.66, y: -0.34, color: '#a5764c' }, { form: 'drop', w: 0.3, h: 0.4, x: 0.66, y: -0.4, rot: 90, color: '#e8c9a0' }, { form: 'round', w: 0.07, x: 0.44, y: -0.24, color: INK }, { form: 'round', w: 0.09, x: 1, y: -0.4, color: INK }] })),
  small('Kite that stays down', (luck, m) => ({ note: 'It is waiting for the right wind.', size: 0.18, bounce: 0.1, floats: true, layers: [{ form: 'stick', w: 0.2, h: 0.5, x: -0.36, y: -0.66, rot: 40, color: '#8a6a45' }, { form: 'gem', w: 0.62, h: 0.86, x: 0.14, y: 0.14, rot: 22, color: m.colors.main }, { form: 'stick', w: 0.2, h: 0.8, x: 0.14, y: 0.14, rot: 22, color: '#8a6a45' }, { form: 'heart', w: 0.17, x: -0.36, y: -0.62, rot: 40, color: m.colors.accent }, { form: 'heart', w: 0.17, x: -0.64, y: -0.86, rot: 60, color: m.colors.accent }] })),
  small('Bed in a nutshell', (luck, m) => ({ note: 'Somebody very small is tired.', size: 0.16, bounce: 0.2, floats: true, layers: [{ form: 'oval', w: 0.34, h: 0.3, x: -0.44, y: 0.22, color: '#fbf5e4', surface: 'fuzz' }, { form: 'oval', w: 0.62, h: 0.46, x: 0.2, y: 0.12, color: m.colors.main, surface: 'fuzz' }, { form: 'cup', w: 0.98, h: 0.72, y: -0.3, color: '#a5764c', surface: 'wood' }] })),
  small('Drum', (luck, m) => ({ note: one(luck, ['Not in the morning.', 'It says what it means.']), size: 0.17, bounce: 0.4, rolls: true, sound: 'plop', layers: [{ form: 'box', w: 0.72, h: 0.56, y: -0.26, color: m.colors.main }, { form: 'oval', w: 0.76, h: 0.32, y: 0.3, color: '#f4e6c8' }, { form: 'box', w: 0.74, h: 0.09, y: 0.02, color: m.colors.accent }, { form: 'box', w: 0.74, h: 0.09, y: -0.72, color: m.colors.accent }, { form: 'stick', w: 0.34, h: 0.6, x: -0.06, y: 0.44, rot: 66, color: '#8a6a45' }, { form: 'stick', w: 0.34, h: 0.6, x: 0.06, y: 0.46, rot: -72, color: '#a5764c' }] })),
  small('Star out of twigs', () => ({ note: 'It fell up there and was mended here.', size: 0.17, bounce: 0.2, floats: true, layers: [0, 60, 120].map((rot): Layer => ({ form: 'stick', w: 0.6, h: 0.96, rot, color: rot ? '#a5764c' : '#8a6a45', surface: 'wood' })).concat([{ form: 'round', w: 0.2, color: '#c23b57' }]) })),
  small('Umbrella for one', (luck) => ({ note: 'For somebody up to here.', size: 0.18, bounce: 0.2, floats: true, layers: [{ form: 'stick', w: 0.5, h: 0.72, y: -0.24, color: '#f4efdf' }, { form: 'cap', w: 0.98, h: 0.72, y: 0.4, color: one(luck, ['#d9543f', '#e0913f', '#a78be0']), surface: 'glaze' }, { form: 'round', w: 0.13, x: -0.46, y: 0.32, color: '#fbf5e4' }, { form: 'round', w: 0.16, x: 0.02, y: 0.56, color: '#fbf5e4' }, { form: 'round', w: 0.12, x: 0.48, y: 0.26, color: '#fbf5e4' }] })),
  small('Petal soup', () => ({ note: 'It needs salt. Or a spoon.', size: 0.16, bounce: 0.1, sound: 'plop', food: 'warm', layers: [{ form: 'cup', w: 0.96, h: 0.86, y: -0.14, color: '#b98d5e', surface: 'wood' }, { form: 'oval', w: 0.84, h: 0.26, y: 0.44, color: '#e9c9dc' }, ...[[-0.42, 0.5, '#f0a9c0'], [0.02, 0.38, '#ffdf8a'], [0.4, 0.52, '#a78be0']].map(([x, y, color]): Layer => ({ form: 'heart', w: 0.17, x: x as number, y: y as number, color: color as string }))] })),
  small('Pillow out of moss', (luck, m) => ({ note: one(luck, ['Tested for a long time.', 'It smells green.']), size: 0.18, bounce: 0.6, floats: true, layers: [{ form: 'box', w: 0.98, h: 0.6, y: -0.3, color: '#7faa58', surface: 'fuzz' }, { form: 'oval', w: 0.78, h: 0.5, y: -0.26, color: '#97bf6c', surface: 'fuzz' }, { form: 'star', w: 0.24, y: -0.24, color: m.colors.accent }] })),
  small('Pot with a face', (luck, m) => ({ note: one(luck, ['It was going to be a cup.', 'It looks a little like somebody.']), size: 0.17, bounce: 0.1, layers: [{ form: 'jar', w: 0.84, h: 0.94, color: one(luck, ['#c9734f', '#b98d5e', '#8fa5b8']), surface: 'glaze' }, { form: 'round', w: 0.1, x: -0.28, y: 0, color: INK }, { form: 'round', w: 0.1, x: 0.28, y: 0, color: INK }, { form: 'moon', w: 0.2, y: -0.36, rot: -90, color: INK }, { form: 'leaf', w: 0.3, h: 0.44, y: 1.1, rot: 12, color: m.colors.accent }] })),
  small('Windmill for no wind', (luck, m) => ({ note: 'One has to blow.', size: 0.18, bounce: 0.1, floats: true, layers: [{ form: 'stick', w: 0.4, h: 0.78, y: -0.34, color: '#8a6a45' }, ...[0, 90, 180, 270].map((r): Layer => ({ form: 'leaf', w: 0.34, h: 0.44, x: 0.36 * Math.sin((r * Math.PI) / 180), y: 0.36 + 0.36 * Math.cos((r * Math.PI) / 180), rot: r + 24, color: r % 180 ? m.colors.main : m.colors.accent })), { form: 'round', w: 0.13, y: 0.36, color: '#f3bf4b' }] })),
  small('Mask', (luck, m) => ({ note: 'Nobody will know who it is.', size: 0.17, bounce: 0.2, floats: true, layers: [{ form: 'leaf', w: 0.36, h: 0.6, x: -0.62, y: 0.46, rot: -34, color: m.colors.accent }, { form: 'leaf', w: 0.36, h: 0.6, x: 0.62, y: 0.46, rot: 34, color: m.colors.accent }, { form: 'heart', w: 0.86, h: 0.62, y: -0.14, color: m.colors.main }, { form: 'oval', w: 0.17, h: 0.22, x: -0.34, y: 0.04, color: INK }, { form: 'oval', w: 0.17, h: 0.22, x: 0.34, y: 0.04, color: INK }] })),
  small('Ladder for an ant', () => ({ note: 'It goes up to about here.', size: 0.17, bounce: 0.1, floats: true, layers: [{ form: 'stick', w: 0.5, h: 0.98, x: -0.34, rot: 4, color: '#a5764c' }, { form: 'stick', w: 0.5, h: 0.98, x: 0.34, rot: -4, color: '#a5764c' }, ...[-0.6, -0.16, 0.28, 0.7].map((y): Layer => ({ form: 'stick', w: 0.36, h: 0.4, y, rot: 90, color: '#c9a06c' }))] })),
  small('Raft', (luck, m) => ({ note: 'It has never been in the water. It is ready.', size: 0.18, bounce: 0.1, floats: true, layers: [{ form: 'stick', w: 0.3, h: 0.76, y: 0.14, color: '#8a6a45' }, { form: 'leaf', w: 0.6, h: 0.6, x: 0.26, y: 0.3, rot: 8, color: m.colors.main, surface: 'leaf' }, ...[-0.6, -0.78].map((y, i): Layer => ({ form: 'stick', w: 0.9, h: 0.92, y, rot: 90, color: i ? '#8a5a3a' : '#a5764c', surface: 'wood' }))] })),
  small('Snow friend', (luck, m) => ({ note: 'It says little, and it is good at waiting.', size: 0.18, bounce: 0.05, layers: [{ form: 'round', w: 0.62, y: -0.4, color: '#f4f8fc', surface: 'cloud' }, { form: 'round', w: 0.42, y: 0.4, color: '#ffffff', surface: 'cloud' }, { form: 'box', w: 0.44, h: 0.1, y: 0.06, color: m.colors.accent }, { form: 'round', w: 0.07, x: -0.15, y: 0.48, color: INK }, { form: 'round', w: 0.07, x: 0.15, y: 0.48, color: INK }, { form: 'drop', w: 0.1, h: 0.2, x: 0.1, y: 0.34, rot: 90, color: '#e0913f' }] }), 'winter'),
  small('Icicle flute', () => ({ note: 'Play it quickly.', size: 0.17, bounce: 0.05, sound: 'ring', layers: [{ form: 'drop', w: 0.4, h: 0.96, rot: 158, color: '#bfe2f2', surface: 'gem' }, ...[0.4, 0.12, -0.14].map((y): Layer => ({ form: 'round', w: 0.09, x: -y * 0.4, y, color: '#6aa9c8' }))] }), 'winter'),
  small('Blossom wreath', () => ({ note: 'For a head, or for a stone that looks like one.', size: 0.17, bounce: 0.2, rolls: true, floats: true, layers: Array.from({ length: 8 }, (_, i): Layer => ({ form: 'heart', w: 0.3, x: 0.62 * Math.sin(i * 0.785), y: 0.62 * Math.cos(i * 0.785), rot: i * 45, color: i % 2 ? '#f7cbd8' : '#f0a9c0' })) }), 'spring'),
];
/** Something else than what was made lately. `season`: some things are only there at their time. */
export function makeSmall(luck: Luck, m: Model, lately: string[] = [], season?: Season): ItemRecord {
  return notLately(luck, SMALL.filter((x) => !x.only || x.only === season), lately).make(luck, m);
}
export const SMALL_NAMES = SMALL.map((x) => x.name);

// ---- what a model names ----------------------------------------------------------------------------------------------------

/** Words in a name that say which of the drawings above fits it. The first that is found counts. */
const LOOKS_LIKE: [RegExp, string][] = [
  [/soup|stew|tea|broth/, 'Petal soup'], [/crown|hat/, 'Leaf crown'], [/boat|ship/, 'Leaf boat'], [/raft/, 'Raft'], [/flower|bunch|bouquet|posy/, 'Bunch of flowers'],
  [/berr|jam/, 'Heap of berries'], [/chain|necklace|bracelet/, 'Daisy chain'], [/wreath/, 'Blossom wreath'], [/cake|pie|bread|biscuit/, 'Mud cake'],
  [/pillow|cushion/, 'Pillow out of moss'], [/bed|nest|cradle/, 'Bed in a nutshell'], [/house|home|hut|castle/, 'House for a snail'], [/pipe|whistle|flute|horn/, 'Pipes out of reeds'],
  [/drum/, 'Drum'], [/feather|quill/, 'Very good feather'], [/kite|flag/, 'Kite that stays down'], [/mask|face/, 'Mask'], [/ladder|stairs|bridge/, 'Ladder for an ant'],
  [/windmill|spinner|wheel|fan/, 'Windmill for no wind'], [/umbrella|roof|tent/, 'Umbrella for one'], [/pot|jar|cup|bowl|vase/, 'Pot with a face'], [/snow/, 'Snow friend'],
  [/star/, 'Star out of twigs'], [/hedgehog|cone/, 'Pine cone hedgehog'], [/doll|person|friend|guard|king|queen/, 'Acorn person'], [/tower|stack|pile|heap/, 'Stack of pebbles'],
  [/stone|rock|pebble/, 'Painted stone'],
];
/** The name, as it can stand on the card of a thing: one line, at most 24 letters, cut between words. Empty if nothing is left. */
export function tidyName(words: string): string {
  let name = words.replace(/[\p{C}\s]+/gu, ' ').trim().replace(/[.!?,;:]+$/, '');
  if (name.length > 24) name = name.slice(0, 25).replace(/\s+\S*$/, '').slice(0, 24);
  return name.charAt(0).toUpperCase() + name.slice(1);
}
/** Something that nothing above fits: a few odd parts in the colours of whoever made it, different every time. */
function whatsit(luck: Luck, name: string, m: Model): ItemRecord {
  const body = one(luck, ['round', 'oval', 'drop', 'pebble', 'box', 'jar', 'gem'] as const), top = one(luck, ['leaf', 'star', 'heart', 'moon', 'cap', 'round', 'drop'] as const);
  const feet: Layer[] = chance(luck, 0.5) ? [-0.36, 0.36].map((x): Layer => ({ form: 'round', w: 0.2, h: 0.16, x, y: -0.82, color: m.colors.accent })) : [{ form: 'stick', w: 0.4, h: 0.5, x: one(luck, [-0.6, 0.6]), y: -0.1, rot: one(luck, [-55, 55]), color: '#8a6a45', surface: 'wood' }];
  return item({ name, note: one(luck, ['It was made on purpose.', 'Nobody has seen one before.', 'It is exactly right.', 'It has a use. Nobody remembers it.']), size: 0.16, bounce: between(luck, 0.1, 0.5), rolls: body === 'round', floats: chance(luck, 0.5), layers: [
    ...feet, { form: body, w: between(luck, 0.66, 0.84), h: between(luck, 0.6, 0.8), y: -0.18, color: m.colors.main },
    { form: top, w: between(luck, 0.32, 0.5), x: between(luck, -0.2, 0.2), y: 0.66, rot: between(luck, -20, 20), color: one(luck, [m.colors.accent, '#f3bf4b', '#e98fae', '#8fd8e8']) },
    { form: 'round', w: between(luck, 0.14, 0.26), x: between(luck, -0.3, 0.3), y: between(luck, -0.35, 0.05), color: '#fbf5e4' }] });
}
/** What somebody has made and given a name of its own: drawn like something that the name says, and otherwise like nothing else. */
export function makeNamed(luck: Luck, name: string, m: Model): ItemRecord {
  const like = LOOKS_LIKE.find(([words]) => words.test(name.toLowerCase()))?.[1];
  return like ? { ...SMALL.find((x) => x.name === like)!.make(luck, m), name } : whatsit(luck, name, m);
}

/** The paper round a present. It shows who it is from, and nothing else. `whose`: it is not for you. */
export const paper = (from: Model | undefined, whose?: string): ItemRecord => {
  const { main, accent } = from?.colors ?? { main: '#e98fae', accent: '#fbf5e4' };
  return item({ name: 'Present', note: whose ? `This is for ${whose}, who will open it.` : 'Somebody has wrapped this up. Tap it to open it.', size: 0.2, bounce: 0.3, sound: 'rattle', layers: [
    { form: 'box', w: 0.92, h: 0.78, y: -0.2, color: main }, { form: 'box', w: 0.15, h: 0.78, y: -0.2, color: accent }, { form: 'box', w: 0.92, h: 0.13, y: -0.14, color: accent },
    { form: 'heart', w: 0.34, x: -0.3, y: 0.7, rot: -74, color: accent }, { form: 'heart', w: 0.34, x: 0.3, y: 0.7, rot: 74, color: accent }, { form: 'round', w: 0.15, y: 0.66, color: main }] });
};

/** What one can wish for: things that nobody here can make. You say yes, and there it is. */
const WISHES: (() => ItemRecord)[] = [
  () => item({ name: 'Moon biscuit', note: 'A bite is missing. It was like that.', size: 0.15, bounce: 0.15, food: 'sweet', layers: [{ form: 'moon', color: '#e8c078', surface: 'fuzz' }, { form: 'round', w: 0.1, x: -0.5, y: 0.2, color: '#8a5a3a' }, { form: 'round', w: 0.08, x: -0.36, y: -0.4, color: '#8a5a3a' }] }),
  () => item({ name: 'Star to borrow', note: 'It has to go back one day. Nobody knows when.', size: 0.16, bounce: 0.6, floats: true, light: '#ffe28a', sound: 'ring', layers: [{ form: 'star', color: '#ffe28a' }, { form: 'star', w: 0.5, color: '#fff6cf' }] }),
  () => item({ name: 'Bell without a cow', note: 'It rings when it wants to.', size: 0.14, sound: 'ring', layers: [{ form: 'cap', y: 0.1, color: '#e3b04a', surface: 'glaze' }, { form: 'round', w: 0.2, y: -0.62, color: '#8a6a45' }, { form: 'round', w: 0.16, y: 0.86, color: '#c98f35' }] }),
  () => item({ name: 'Very small lantern', note: 'Enough light for one.', size: 0.15, bounce: 0.2, light: '#ffc46b', layers: [{ form: 'jar', w: 0.7, h: 0.8, y: -0.12, color: '#ffd9a0' }, { form: 'drop', w: 0.26, h: 0.4, y: -0.16, color: '#ff9a45' }, { form: 'cap', w: 0.6, h: 0.3, y: 0.76, color: '#7a5a48' }] }),
  () => item({ name: 'Red ball', note: 'It always comes back. Mostly.', size: 0.15, bounce: 0.95, rolls: true, floats: true, sound: 'squeak', layers: [{ form: 'round', color: '#d9543f', surface: 'glaze' }, { form: 'oval', w: 1, h: 0.2, color: '#fbf5e4' }] }),
  () => item({ name: 'Cup of cloud', note: 'Drink it before it rains.', size: 0.15, bounce: 0.2, floats: true, food: 'strange', layers: [{ form: 'round', w: 0.42, x: -0.34, y: 0.6, color: '#f4f7fb', surface: 'fuzz' }, { form: 'round', w: 0.5, x: 0.22, y: 0.7, color: '#ffffff', surface: 'fuzz' }, { form: 'cup', w: 0.86, h: 0.8, y: -0.16, color: '#8fb8d6' }, { form: 'heart', w: 0.24, y: -0.26, color: '#fbf5e4' }] }),
  () => item({ name: 'Hat for a stone', note: 'Stones get cold as well.', size: 0.15, bounce: 0.3, layers: [{ form: 'cap', color: '#7f6fc0', surface: 'fuzz' }, { form: 'oval', w: 1, h: 0.22, y: -0.42, color: '#f3bf4b' }, { form: 'round', w: 0.24, y: 0.8, color: '#fbf5e4', surface: 'fuzz' }] }),
  () => item({ name: 'Shell with a sea in it', note: 'A very small sea, far away.', size: 0.15, bounce: 0.2, sound: 'hum', layers: [{ form: 'cap', w: 1, h: 1.2, color: '#f3c7b6' }, ...[-34, 0, 34].map((rot): Layer => ({ form: 'stick', w: 0.4, h: 0.6, x: rot / 85, y: 0.06, rot, color: '#e59a86' })), { form: 'round', w: 0.16, y: -0.66, color: '#fbf5e4' }] }),
  () => item({ name: 'Piece of rainbow', note: 'The end of it. The pot was empty.', size: 0.16, bounce: 0.4, floats: true, light: '#ffd0e8', layers: [{ form: 'cap', w: 1, h: 1, color: '#e2697a' }, { form: 'cap', w: 0.8, h: 0.8, y: -0.1, color: '#f3bf4b' }, { form: 'cap', w: 0.6, h: 0.6, y: -0.2, color: '#7fc08a' }, { form: 'cap', w: 0.4, h: 0.4, y: -0.3, color: '#6aa9e0' }] }),
  () => item({ name: 'Sleeping gem', note: 'It hums if you hold it to your ear.', size: 0.15, bounce: 0.2, light: '#b9a6f2', sound: 'hum', layers: [{ form: 'gem', color: '#a78be0', surface: 'glaze' }, { form: 'gem', w: 0.5, y: 0.1, color: '#cbb8f7' }] }),
  () => item({ name: 'Left shoe', note: 'The right one is somewhere else.', size: 0.16, bounce: 0.3, layers: [{ form: 'jar', w: 0.44, h: 0.72, x: -0.4, y: 0.02, color: '#c94f6d' }, { form: 'oval', w: 0.86, h: 0.5, x: 0.06, y: -0.5, color: '#c94f6d' }, { form: 'oval', w: 0.92, h: 0.16, x: 0.06, y: -0.8, color: '#fbf5e4' }, { form: 'round', w: 0.09, x: 0.02, y: -0.24, color: '#ffdf8a' }, { form: 'round', w: 0.09, x: 0.26, y: -0.34, color: '#ffdf8a' }] }),
  () => item({ name: 'Clock without hands', note: 'It is always right, in a way.', size: 0.16, bounce: 0.3, rolls: true, sound: 'rattle', layers: [{ form: 'round', color: '#e3b04a', surface: 'metal' }, { form: 'round', w: 0.8, color: '#fbf5e4' }, ...[0, 90, 180, 270].map((r): Layer => ({ form: 'round', w: 0.08, x: 0.58 * Math.sin((r * Math.PI) / 180), y: 0.58 * Math.cos((r * Math.PI) / 180), color: INK })), { form: 'round', w: 0.1, color: '#e3b04a' }] }),
  () => item({ name: 'Key to somewhere', note: 'The door has not been found yet.', size: 0.16, bounce: 0.3, sound: 'ring', layers: [{ form: 'stick', w: 0.7, h: 0.66, y: -0.3, color: '#e3b04a', surface: 'metal' }, { form: 'heart', w: 0.5, y: 0.54, color: '#e3b04a', surface: 'metal' }, { form: 'round', w: 0.15, y: 0.56, color: '#7a5a48' }, { form: 'box', w: 0.2, h: 0.09, x: 0.2, y: -0.58, color: '#e3b04a' }, { form: 'box', w: 0.16, h: 0.09, x: 0.18, y: -0.84, color: '#e3b04a' }] }),
  () => item({ name: 'Balloon that is tired', note: 'It does not want to go up today.', size: 0.18, bounce: 0.7, floats: true, layers: [{ form: 'stick', w: 0.16, h: 0.5, x: 0.08, y: -0.62, rot: 14, color: '#fbf5e4' }, { form: 'drop', w: 0.86, h: 0.72, y: 0.28, rot: 180, color: '#6aa9e0', surface: 'glaze' }, { form: 'oval', w: 0.14, h: 0.2, x: -0.3, y: 0.52, rot: 24, color: '#d3e8f8' }] }),
  () => item({ name: 'Very small planet', note: 'With a ring. Nobody lives there yet.', size: 0.17, bounce: 0.5, rolls: true, light: '#ffcf9a', layers: [{ form: 'round', w: 0.66, color: '#e0913f' }, { form: 'oval', w: 0.6, h: 0.14, y: 0.24, color: '#f0b46a' }, { form: 'oval', w: 0.62, h: 0.1, y: -0.22, color: '#c97434' }, { form: 'oval', w: 1.04, h: 0.16, rot: -16, color: '#cbb8f7' }] }),
  () => item({ name: 'Teacup with a fish', note: 'The fish is only visiting.', size: 0.16, bounce: 0.1, sound: 'plop', layers: [{ form: 'round', w: 0.24, x: 0.86, y: -0.1, color: '#fbf5e4' }, { form: 'heart', w: 0.26, h: 0.24, x: 0.02, y: 0.92, color: '#f2894f' }, { form: 'oval', w: 0.24, h: 0.42, x: 0, y: 0.5, color: '#f2894f' }, { form: 'cup', w: 0.88, h: 0.78, y: -0.2, color: '#fbf5e4', surface: 'glaze' }, { form: 'oval', w: 0.6, h: 0.1, y: -0.2, color: '#8fb8d6' }, { form: 'round', w: 0.1, x: -0.5, y: 0.86, color: '#bfe2f2' }] }),
  () => item({ name: 'Sock for a cloud', note: 'Clouds only have one foot.', size: 0.17, bounce: 0.3, layers: [{ form: 'box', w: 0.36, h: 0.62, x: -0.24, y: 0.24, color: '#7fc08a', surface: 'knit' }, { form: 'oval', w: 0.68, h: 0.44, x: 0.08, y: -0.5, color: '#7fc08a', surface: 'knit' }, { form: 'box', w: 0.42, h: 0.14, x: -0.24, y: 0.76, color: '#fbf5e4', surface: 'knit' }, { form: 'oval', w: 0.22, h: 0.28, x: 0.54, y: -0.52, color: '#fbf5e4', surface: 'knit' }] }),
  () => item({ name: 'Snow that stays', note: 'It is snowing in there. Only in there.', size: 0.17, bounce: 0.2, sound: 'ring', layers: [{ form: 'round', w: 0.8, y: 0.16, color: '#cfe6f4', surface: 'glaze' }, { form: 'cap', w: 0.62, h: 0.3, y: -0.22, color: '#ffffff' }, { form: 'gem', w: 0.24, h: 0.44, y: 0.16, rot: 180, color: '#5f9a6a' }, { form: 'box', w: 0.7, h: 0.18, y: -0.72, color: '#a83a5b' }, { form: 'round', w: 0.06, x: -0.36, y: 0.4, color: '#ffffff' }, { form: 'round', w: 0.06, x: 0.36, y: 0.5, color: '#ffffff' }] }),
];
/** Something that is not here yet and that nobody has wished for lately, if there is anything left. */
export const dreamUp = (luck: Luck, known: string[]): ItemRecord => notLately(luck, WISHES.map((w) => w()), known);
