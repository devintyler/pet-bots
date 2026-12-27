// The volumes of this device: everything together, and music, surroundings, voices, and movement and things each by itself.
// Kept in the browser, so that a phone and a PC each have their own. It stands in the Settings panel; so does the switch
// that mutes everything, which page.ts looks after.
import { element } from './settings-form.ts';

export const CHANNELS = ['overall', 'music', 'around', 'voices', 'things'] as const;
export type Channel = (typeof CHANNELS)[number];
const NAMES: Record<Channel, string> = { overall: 'Everything', music: 'Music', around: 'Surroundings', voices: 'Voices', things: 'Movement and things' };
const KEPT = 'mixer';

/** What was kept, and only what makes sense of it. */
export function readLevels(text: string | null): Partial<Record<Channel, number>> {
  let got: Record<string, unknown> = {};
  try {
    got = Object(JSON.parse(text ?? '{}'));
  } catch {} // then as if nothing was kept
  return Object.fromEntries(CHANNELS.flatMap((c) => {
    const level = got[c];
    return typeof level === 'number' && level >= 0 && level <= 1 ? [[c, level]] : [];
  }));
}

/** Sliders into `box`. `set` hears every level, also at once; `home` gives where "Everything" starts on a new device. */
export function mixer(box: HTMLElement, set: (channel: Channel, level: number) => void): { home(volume: number): void } {
  const kept = readLevels(localStorage.getItem(KEPT));
  const rows = CHANNELS.map((channel) => {
    const row = element('div', 'row'), label = element('label', '', NAMES[channel]), shown = element('output');
    const slider = Object.assign(element('input'), { type: 'range', id: `mix-${channel}`, min: '0', max: '100', step: '1' });
    label.htmlFor = slider.id;
    const show = (level: number) => {
      slider.value = String(Math.round(level * 100));
      shown.textContent = `${slider.value} %`;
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
    show(kept[channel] ?? 1);
    return { channel, show };
  });
  return {
    home(volume) {
      if (kept.overall === undefined) rows[0].show(volume);
    },
  };
}
