// The little pictures that are still to be chosen, each in the game's own bubble: alone, and beside whom it goes to.
import { drawn } from '../aim-signs.ts';
import { element } from '../settings-form.ts';
import { DESIGNS } from './designs.ts';
import { marksOf } from './marks.ts';

const TITLES: Record<keyof typeof DESIGNS, string> = {
  play: '“play”: to play, hop, toss or kick',
  make: '“make”: to make something',
  stroll: '“stroll”: going for a walk (the feet)',
};
// Somebody to go to: in the game it is that creature's portrait.
const FACE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><path d="M8 40C4 20 14 9 26 9s21 12 16 31c-6 8-28 8-34 0z" fill="#e9a7b8" stroke="#1e3b3a" stroke-width="2"/><circle cx="19" cy="25" r="3" fill="#1e3b3a"/><circle cx="32" cy="25" r="3" fill="#1e3b3a"/><path d="M21 33q4 4 9 0" fill="none" stroke="#1e3b3a" stroke-width="2" stroke-linecap="round"/></svg>')}`;

/** The same parts as bubbles.ts makes. */
function thought(svg: string, beside: boolean): HTMLElement {
  const box = element('div', 'bubble thinks aims'), row = box.appendChild(element('div')).appendChild(element('div', 'picture'));
  if (beside) {
    row.classList.add('pair');
    row.appendChild(element('img')).src = FACE;
  }
  row.appendChild(element('span', beside ? 'deed' : 'place')).innerHTML = svg; // our own drawings
  return box;
}
function scene(svg: string): HTMLElement {
  const s = element('div', 'scene');
  s.append(thought(svg, false), thought(svg, true));
  return s;
}
const whole = (inner: string) => drawn('play').replace(/(<svg[^>]*>).*(<\/svg>)/, (_, open: string, close: string) => open + inner + close); // the same pen as the game's

const marks = marksOf('signs', Object.fromEntries(Object.keys(DESIGNS).map((s) => [s, `third round for ${s}`])));
for (const sign of Object.keys(DESIGNS) as (keyof typeof DESIGNS)[]) {
  const card = element('section', 'card topic');
  card.append(element('h2', '', TITLES[sign]));
  const grid = card.appendChild(element('div', 'designs'));
  const all: [value: string, name: string, svg: string][] = [['today', 'Keep today’s', drawn(sign)], ...DESIGNS[sign].map(([name, inner], i): [string, string, string] => [`${'ABCD'[i]} ${name}`, `${'ABCD'[i]}. ${name}`, whole(inner)])];
  for (const [value, name, svg] of all) {
    const one = grid.appendChild(element('div', 'design'));
    one.dataset.value = value;
    one.append(scene(svg), element('div', '', name));
  }
  marks.into(card, sign, all.map(([value]) => [value, value === 'today' ? 'Today’s' : value[0]]), 'Or say what you would rather see');
  document.getElementById('topics')!.append(card);
  const button = (value: string | undefined) => card.querySelector<HTMLElement>(`button[data-value="${value}"]`);
  const show = () => grid.querySelectorAll<HTMLElement>('.design').forEach((d) => d.toggleAttribute('data-chosen', button(d.dataset.value)!.getAttribute('aria-pressed') === 'true'));
  // a tap on the picture itself chooses it too
  grid.addEventListener('click', (e) => button((e.target as Element).closest<HTMLElement>('.design')?.dataset.value)?.click());
  card.addEventListener('click', show);
  show();
}
