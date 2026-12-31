// The volumes of this device: everything together, and music, surroundings, voices, and movement and things each by itself.
// Kept in the browser, so that a phone and a PC each have their own. It stands in the Settings panel; so does the switch
// that mutes everything, which page.ts looks after.
import { element } from './settings-form.ts';

export const CHANNELS = ['overall', 'music', 'around', 'voices', 'things', 'ui', 'hints'] as const;
export type Channel = (typeof CHANNELS)[number];
const NAMES: Record<Channel, string> = { overall: 'Everything', music: 'Music', around: 'Surroundings', voices: 'Voices', things: 'Movement and things', ui: 'Buttons and panels', hints: 'Hovering and leaves' };
/** Of the interface that grows on a wide screen: the small panels of a phone make no sound, so there these are not shown. */
const GROWN: readonly Channel[] = ['ui', 'hints'];
const KEPT = 'mixer';
const BEHIND = 'background';
const BUBBLES = 'bubbles';
/** How far a slider goes, in percent: above 100 so that a mix can also turn something up. */
const MOST = 150;

/**
 * A phone's small speaker wants another mix than a computer's, so there are two to start from. `iPhone` is for iPhones and
 * iPads, `desktop` for everything else; which browser it is does not matter.
 */
export type Kind = 'iPhone' | 'desktop';
/** `agent` and `touches` are the navigator's. An iPad calls itself a Mac, but no Mac has a screen to touch. */
export const kindOf = (agent: string, touches: number): Kind => (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1) ? 'iPhone' : 'desktop');

/**
 * Where every slider starts, for everybody, in percent. "Copy these settings" gives a line in just this form, with the kind
 * of device it was mixed on: to make a mix the new default, put the line here. A device keeps the sliders it has moved itself.
 */
export const DEFAULTS: Record<Kind, Record<Channel, number>> = {
  iPhone: { overall: 115, music: 60, around: 100, voices: 100, things: 90, ui: 90, hints: 90 },
  desktop: { overall: 115, music: 60, around: 100, voices: 100, things: 90, ui: 90, hints: 90 },
};

/** All the levels (1 is 100 %) as one short line that can be pasted above. */
export const asText = (kind: Kind, levels: Record<Channel, number>): string => `${kind}: { ${CHANNELS.map((c) => `${c}: ${Math.round(levels[c] * 100)}`).join(', ')} },`;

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

/**
 * Sliders into `box`, a switch for the little bubbles of a soft body (on) and one for playing on out of sight (off), and
 * the button that gives the levels as text. `set` hears every level, `bubbles` and `behind` their switches, also at once.
 */
export function mixer(box: HTMLElement, set: (channel: Channel, level: number) => void, bubbles: (on: boolean) => void, behind: (plays: boolean) => void): void {
  const kept = readLevels(localStorage.getItem(KEPT));
  const levels = {} as Record<Channel, number>;
  const kind = kindOf(navigator.userAgent, navigator.maxTouchPoints);
  for (const channel of CHANNELS) {
    const row = element('div', GROWN.includes(channel) ? 'row grown-only' : 'row'), label = element('label', '', NAMES[channel]), shown = element('output');
    const slider = Object.assign(element('input'), { type: 'range', id: `mix-${channel}`, min: '0', max: String(MOST), step: '1' });
    label.htmlFor = slider.id;
    slider.dataset.start = String(DEFAULTS[kind][channel] / MOST); // where it began, for whoever shows it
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
    // The interface went by "Movement and things" before it had sliders of its own: whoever moved that one hears no difference.
    show(kept[channel] ?? (GROWN.includes(channel) ? kept.things : undefined) ?? DEFAULTS[kind][channel] / 100);
  }
  onOff(box, 'Little body sounds', BUBBLES, true, bubbles);
  onOff(box, 'Keep playing in the background', BEHIND, false, behind);
  copier(box, () => asText(kind, levels));
}

/** A switch that is kept on this device; `starts` is how it is until somebody changes it. */
function onOff(box: HTMLElement, name: string, key: string, starts: boolean, set: (on: boolean) => void): void {
  const button = Object.assign(element('button', 'switch', name), { type: 'button' });
  button.setAttribute('role', 'switch');
  const show = (on: boolean) => {
    button.setAttribute('aria-checked', String(on));
    set(on);
  };
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-checked') !== 'true';
    localStorage.setItem(key, on ? 'on' : 'off');
    show(on);
  });
  show((localStorage.getItem(key) ?? (starts ? 'on' : 'off')) === 'on');
  box.append(button);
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
