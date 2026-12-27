// The volumes of this device: everything together, and music, surroundings, voices, and movement and things each by itself.
// Kept in the browser, so that a phone and a PC each have their own. It stands in the Settings panel; so does the switch
// that mutes everything, which page.ts looks after.
import { element } from './settings-form.ts';

export const CHANNELS = ['overall', 'music', 'around', 'voices', 'things'] as const;
export type Channel = (typeof CHANNELS)[number];
const NAMES: Record<Channel, string> = { overall: 'Everything', music: 'Music', around: 'Surroundings', voices: 'Voices', things: 'Movement and things' };
const KEPT = 'mixer';
/** How far a slider goes, in percent: above 100 so that a mix can also turn something up. */
const MOST = 150;

/**
 * Where every slider starts, for everybody, in percent. "Copy these settings" gives a line in just this form: to make a mix
 * the new default, put it here. A device keeps the sliders it has moved itself.
 */
export const DEFAULTS: Record<Channel, number> = { overall: 100, music: 100, around: 100, voices: 100, things: 100 };

/** All the levels (1 is 100 %) as one short line that can be pasted above. */
export const asText = (levels: Record<Channel, number>): string => `{ ${CHANNELS.map((c) => `${c}: ${Math.round(levels[c] * 100)}`).join(', ')} }`;

/** What was kept, and only what makes sense of it. */
export function readLevels(text: string | null): Partial<Record<Channel, number>> {
  let got: Record<string, unknown> = {};
  try {
    got = Object(JSON.parse(text ?? '{}'));
  } catch {} // then as if nothing was kept
  return Object.fromEntries(CHANNELS.flatMap((c) => {
    const level = got[c];
    return typeof level === 'number' && level >= 0 && level <= MOST / 100 ? [[c, level]] : [];
  }));
}

/** Sliders into `box`, and the button that gives them as text. `set` hears every level, also at once. */
export function mixer(box: HTMLElement, set: (channel: Channel, level: number) => void): void {
  const kept = readLevels(localStorage.getItem(KEPT));
  const levels = {} as Record<Channel, number>;
  for (const channel of CHANNELS) {
    const row = element('div', 'row'), label = element('label', '', NAMES[channel]), shown = element('output');
    const slider = Object.assign(element('input'), { type: 'range', id: `mix-${channel}`, min: '0', max: String(MOST), step: '1' });
    label.htmlFor = slider.id;
    const show = (level: number) => {
      slider.value = String(Math.round(level * 100));
      shown.textContent = `${slider.value} %`;
      levels[channel] = level;
      set(channel, level);
    };
    slider.addEventListener('input', () => {
      const level = Number(slider.value) / 100;
      kept[channel] = level;
      localStorage.setItem(KEPT, JSON.stringify(kept));
      show(level);
    });
    row.append(label, shown, slider);
    box.append(row);
    show(kept[channel] ?? DEFAULTS[channel] / 100);
  }
  copier(box, () => asText(levels));
}

/** The button, and the line in a box: a phone on plain http may not let a page write to the clipboard by itself. */
function copier(box: HTMLElement, text: () => string): void {
  const button = Object.assign(element('button', '', 'Copy these settings'), { type: 'button' });
  const line = Object.assign(element('textarea'), { id: 'mix-text', readOnly: true, rows: 3, hidden: true }), says = element('p', 'why');
  line.setAttribute('aria-label', 'The volumes as text');
  says.setAttribute('role', 'status');
  button.addEventListener('click', async () => {
    line.value = text();
    line.hidden = false;
    line.select();
    let copied = false;
    try {
      await navigator.clipboard.writeText(line.value);
      copied = true;
    } catch {
      copied = document.execCommand('copy'); // the older way, which also works without https
    }
    says.textContent = copied ? 'Copied.' : 'Select the text above and copy it.';
  });
  box.append(button, line, says);
}
