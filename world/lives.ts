// A life in a few lines, for whoever designs a new form: what was done with it, whom it likes, what it does all day. Counted by
// code from what really happened, so a form follows from its life. Nothing about the owner themselves is in here.
import { OWNER } from '../shared/together.ts';
import { basketOf } from './baskets.ts';
import { bondOf, gamesWith } from './bonds.ts';
import type { Life } from './life.ts';
import { DAY } from './state.ts';
import type { Creature } from './state.ts';

/** What was done to it, in the measure of a visit: one stroking is many strokes. */
const BY_YOU: [string, number, string][] = [
  ['pet', 8, 'stroked'], ['play', 1, 'played with'], ['gift', 0.5, 'given presents'], ['wish', 0.25, 'granted wishes'], ['want', 0.25, 'given what it asked for'], ['lift', 4, 'carried about'], ['pester', 2, 'teased'],
];
const WITH_FRIENDS: Record<string, string> = { hug: 'hug', dance: 'dance together', chase: 'run after each other', give: 'give each other things', comfort: 'comfort each other', show: 'show each other what they have found', say: 'talk', sit: 'sit side by side' };
/** What the ideas of ideas.ts are called when somebody loves them. */
const LOVES: Record<string, string> = {
  stroll: 'wandering about', 'sit and look': 'sitting and looking', study: 'studying things from both sides', toss: 'throwing things up and catching them', kick: 'kicking things about', 'jump out': 'jumping out at others',
  dance: 'dancing by itself', patrol: 'walking its rounds', nap: 'napping', 'evening light': 'watching the evening light', play: 'jumping into heaps and puddles', 'watch a visitor': 'watching butterflies and other small visitors', 'after a visitor': 'running after butterflies',
  'sit still': 'sitting so still that butterflies land on it', make: 'making things', swim: 'swimming', 'through the ring': 'going through the old stone ring to the crystal cave', gather: 'collecting things in one spot',
  snack: 'eating', 'takes a bath': 'sitting in the bathtub', 'at the shop': 'looking at what the little shop has',
};

const often = <T>(list: readonly T[], much: (x: T) => number) => list.filter((x) => much(x) > 0).sort((a, b) => much(b) - much(a));

export function lifeOf(life: Life, c: Creature): string[] {
  const w = life.world, times = (by: string, deed: string) => c.past[`${by} ${deed}`] ?? 0, lines: string[] = [];
  const days = Math.max(1, Math.round((w.now - (c.came ?? w.now)) / DAY));
  lines.push(`It has lived here for ${days} ${days === 1 ? 'day' : 'days'}.`);

  const [most, second] = often(BY_YOU, ([deed, per]) => (deed === 'play' ? gamesWith(c) : times(OWNER, deed)) / per);
  if (most) lines.push(`Of all things it was most often ${most[2]} by the one who looks after the home${second ? `, and after that ${second[2]}` : ''}.`);
  else lines.push('It has mostly been left to itself, and watched.');

  const [friend] = w.creatures.filter((o) => o !== c).sort((a, b) => bondOf(life.world, c, b.id) - bondOf(life.world, c, a.id));
  if (friend && bondOf(life.world, c, friend.id) > 0.3) {
    const deeds = often(Object.keys(WITH_FRIENDS), (d) => times(friend.id, d)).slice(0, 2).map((d) => WITH_FRIENDS[d]);
    lines.push(`Its best friend is ${friend.record.name} (${friend.record.note})${deeds.length ? ` They ${deeds.join(' and ')}.` : ''}`);
  }
  const loves = often(Object.keys(LOVES), (idea) => (c.bent[idea] ?? 0) - 1.1).slice(0, 2).map((i) => LOVES[i]);
  if (loves.length) lines.push(`It loves ${loves.join(' and ')}.`);

  const made = w.things.filter((t) => t.by === c.id && !t.wrapped).slice(-4).map((t) => t.record.name);
  if (made.length) lines.push(`It has made: ${made.join(', ')}.`);
  const kept = basketOf(w, c.id).filter((t) => !t.wrapped && t.by !== c.id).slice(-3).map((t) => t.record.name);
  if (kept.length) lines.push(`It keeps in its basket: ${kept.join(', ')}.`);
  const dear = life.thing(c.dear.thing), place = w.place.points.find((p) => p.id === c.dear.point);
  if (dear && !dear.wrapped) lines.push(`Its favourite thing is the ${dear.record.name}.`);
  if (place) lines.push(`Its favourite place: ${place.text}.`);
  for (const f of c.wardrobe?.forms.filter((x) => x.kind === 'second-egg').slice(-3) ?? []) lines.push(`It has changed before, and one of its forms is: ${f.record.note} This time it should become something else.`);
  return lines;
}
