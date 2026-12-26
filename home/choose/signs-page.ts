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

const signs = Object.keys(AIM_SIGNS) as (typeof AIMS)[number][];
const marks = marksOf('signs', Object.fromEntries(signs.flatMap((s) => [[s, s], [`new-${s}`, `new design for ${s}`]])));

for (const [sign, designs] of Object.entries(DESIGNS)) {
  const card = element('section', 'card topic');
  card.id = `new-${sign}`;
  card.append(element('h2', '', `“${sign}”: ${WHEN[sign as (typeof AIMS)[number]]}`));
  const all: [value: string, name: string, svg: string][] = [['today', 'Keep today’s', drawn(sign as (typeof AIMS)[number])], ...designs.map(([name, inner], i): [string, string, string] => [`${'ABCD'[i]} ${name}`, `${'ABCD'[i]}. ${name}`, whole(inner)])];
  const grid = card.appendChild(element('div', 'designs'));
  for (const [value, name, svg] of all) {
    const one = grid.appendChild(element('div', 'design'));
    one.dataset.value = value;
    one.append(scene(svg), element('div', '', name));
  }
  marks.into(card, `new-${sign}`, all.map(([value]) => [value, value === 'today' ? 'Today’s' : value[0]]), 'Or say what you would rather see');
  document.getElementById('new')!.append(card);
  const show = () => grid.querySelectorAll<HTMLElement>('.design').forEach((d) => d.toggleAttribute('data-chosen', card.querySelector(`button[data-value="${d.dataset.value}"]`)!.getAttribute('aria-pressed') === 'true'));
  // a tap on the picture itself chooses it too
  grid.addEventListener('click', (e) => card.querySelector<HTMLElement>(`button[data-value="${(e.target as Element).closest<HTMLElement>('.design')?.dataset.value}"]`)?.click());
  card.addEventListener('click', show);
  show();
}

signs.forEach((sign, i) => {
  const card = element('section', 'card');
  const title = element('h2', '', '');
  title.append(element('span', 'number', `S${i + 1}`), sign);
  card.append(title, element('p', '', WHEN[sign]), scene(drawn(sign)));
  marks.into(card, sign, [['like', 'Reads well'], ['no', 'Unclear']], 'What does it look like to you?');
  document.getElementById('today')!.append(card);
});
