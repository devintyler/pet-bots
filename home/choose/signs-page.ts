// Every little picture of a thought (aim-signs.ts) in the game's own bubble, and new designs for those that are hard to read.
import { AIMS } from '../../shared/messages.ts';
import { AIM_SIGNS, drawn } from '../aim-signs.ts';
import { element } from '../settings-form.ts';
import { DESIGNS } from './designs.ts';
import { marksOf } from './marks.ts';

const WHEN: Record<(typeof AIMS)[number], string> = {
  bed: 'going to sleep', water: 'to the water', view: 'to the lookout', portal: 'through the portal', nest: 'to the nest', gifts: 'to the presents',
  play: 'to play, hop, toss or kick', hide: 'to hide', shelf: 'to the shelf', shop: 'to the shop', gate: 'to the gate', stroll: 'going for a walk',
  make: 'to make something', dance: 'to dance', sit: 'to sit down', love: 'to hug or comfort', give: 'to give or show', bath: 'to the bathtub', eat: 'to eat',
};
// Somebody to go to, for the small sign in the corner: in the game it is that creature's portrait.
const FACE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><path d="M8 40C4 20 14 9 26 9s21 12 16 31c-6 8-28 8-34 0z" fill="#e9a7b8" stroke="#1e3b3a" stroke-width="2"/><circle cx="19" cy="25" r="3" fill="#1e3b3a"/><circle cx="32" cy="25" r="3" fill="#1e3b3a"/><path d="M21 33q4 4 9 0" fill="none" stroke="#1e3b3a" stroke-width="2" stroke-linecap="round"/></svg>')}`;

/** The same parts as bubbles.ts makes. */
function thought(svg: string, beside: boolean): HTMLElement {
  const box = element('div', 'bubble thinks aims'), row = box.appendChild(element('div')).appendChild(element('div', 'picture'));
  if (beside) row.appendChild(element('img')).src = FACE;
  row.appendChild(element('span', beside ? 'sign' : 'place')).innerHTML = svg; // our own drawings
  return box;
}
function scene(svg: string): HTMLElement {
  const s = element('div', 'scene');
  s.append(thought(svg, false), thought(svg, true));
  return s;
}
const whole = (inner: string) => drawn('play').replace(AIM_SIGNS.play, () => inner); // the same pen as the game's

/** Ways to show whom it goes to together with what it will do there. */
const LAYOUTS: [value: string, name: string][] = [
  ['today', 'Today’s: the sign over the face'],
  ['A', 'A. Big action, small face beside it'],
  ['B', 'B. Side by side, the same size'],
  ['C', 'C. Small face, arrow, action'],
];
function together(layout: string, sign: (typeof AIMS)[number]): HTMLElement {
  const box = thought(drawn(sign), true);
  if (layout === 'today') return box;
  const row = box.querySelector<HTMLElement>('.picture')!, mark = row.querySelector('.sign')!;
  row.classList.add('pair', `pair-${layout}`);
  mark.className = 'deed';
  if (layout === 'C') mark.before(element('span', 'arrow', '→'));
  return box;
}

const PUT_IN = ['water', 'portal', 'nest', 'shelf', 'gate', 'sit', 'give'] as const;
const signs = Object.keys(AIM_SIGNS) as (typeof AIMS)[number][];
/** A thing of which the owner chooses one: each shown in a tile, with a button for each below. */
function topic(where: string, id: string, title: string, all: [value: string, name: string, shown: HTMLElement][], ask: string): void {
  const card = element('section', 'card topic');
  card.id = id;
  card.append(element('h2', '', title));
  const grid = card.appendChild(element('div', `designs ${where}`));
  for (const [value, name, shown] of all) {
    const one = grid.appendChild(element('div', 'design'));
    one.dataset.value = value;
    one.append(shown, element('div', '', name));
  }
  marks.into(card, id, all.map(([value]) => [value, value === 'today' ? 'Today’s' : value[0]]), ask);
  document.getElementById(where)!.append(card);
  const show = () => grid.querySelectorAll<HTMLElement>('.design').forEach((d) => d.toggleAttribute('data-chosen', card.querySelector(`button[data-value="${d.dataset.value}"]`)!.getAttribute('aria-pressed') === 'true'));
  // a tap on the picture itself chooses it too
  grid.addEventListener('click', (e) => card.querySelector<HTMLElement>(`button[data-value="${(e.target as Element).closest<HTMLElement>('.design')?.dataset.value}"]`)?.click());
  card.addEventListener('click', show);
  show();
}

const title = (sign: string) => (sign === 'empty-nest' ? 'An empty nest (today it shows the egg)' : `“${sign}”: ${WHEN[sign as (typeof AIMS)[number]]}`);
const marks = marksOf('signs', Object.fromEntries([['layout', 'bubble layout'], ...Object.keys(DESIGNS).map((s) => [`new-${s}`, `second round for ${s}`]), ...PUT_IN.map((s) => [s, s])]));

topic('layouts', 'layout', 'Whom it goes to, and what it will do', LAYOUTS.map(([value, name]) => {
  const shown = element('div', 'scene');
  shown.append(...(['play', 'love', 'give'] as const).map((sign) => together(value, sign)));
  return [value, name, shown];
}), 'What would be clearer?');

for (const [sign, designs] of Object.entries(DESIGNS)) {
  const today = drawn(sign === 'empty-nest' ? 'nest' : (sign as (typeof AIMS)[number]));
  const all: [value: string, name: string, shown: HTMLElement][] = [['today', 'Keep today’s', scene(today)], ...designs.map(([name, inner], i): [string, string, HTMLElement] => [`${'ABCD'[i]} ${name}`, `${'ABCD'[i]}. ${name}`, scene(whole(inner))])];
  topic('new', `new-${sign}`, title(sign), all, 'Or say what you would rather see');
}

for (const sign of PUT_IN) {
  const card = element('section', 'card');
  card.append(element('h2', '', sign), element('p', '', WHEN[sign]), scene(drawn(sign)));
  marks.into(card, sign, [['like', 'Good'], ['no', 'Not yet']], 'Anything to change?');
  document.getElementById('put-in')!.append(card);
}
