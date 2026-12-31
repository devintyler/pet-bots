// Builds sliders, buttons and switches from the format of the settings (shared/settings.ts): kind, limits and text all come
// from there. A new setting therefore appears by itself. Used by the admin panel, by the small sheet in the home on a phone, and by
// the settings in the game on a wide screen, which say some things in other words (`Dress`; ui/settings-words.ts).
import type { Format } from '../shared/check.ts';
import type { MODELS } from '../shared/settings.ts';

type Value = number | string | boolean;
/** Sends one change. The answer is null, or why it is not possible. */
export type Change = (path: string, to: Value) => Promise<string | null>;
/** Other words for one setting: its name, how a number is said, what the ends of the slider mean, a line under it, the choices. */
export type Dress = { label?: string; say?: (value: number) => string; ends?: readonly [string, string]; note?: string; words?: Record<string, string>; about?: Record<string, string> };
export type Form = { box: HTMLElement; show(values: unknown): void };

const WORDS: Record<string, string> = {
  haiku: 'Haiku', deepseek: 'DeepSeek', opus: 'Opus', nobody: 'Nobody',
  card: 'Card flip', round: 'Face rolls round',
  yours: 'You', 'big-moments': 'Big moments', 'sitting-back': 'Sitting back',
  record: 'As each is made', face: 'Whole face', pupils: 'Only the pupils', nothing: 'Nothing',
};
export const wordFor = (word: string): string => WORDS[word] ?? word;

/** A step that suits the length of a slider. */
export function stepFor(least: number, most: number, whole: boolean): number {
  const span = most - least;
  return whole ? 1 : span <= 2 ? 0.05 : span <= 5 ? 0.25 : span <= 60 ? 0.5 : 1;
}
export function rounded(value: number, least: number, most: number, step: number): number {
  return Math.min(most, Math.max(least, Number((Math.round(value / step) * step).toFixed(2))));
}

/** One row per setting. `tryOut` is called while a slider moves, before anything is sent. */
export function settingsForm(format: Format<any>, path: string, change: Change, tryOut?: (key: string, to: Value) => void, leaveOut: readonly string[] = [], dress: Record<string, Dress> = {}): Form {
  if (format.is.kind !== 'object') throw new Error(`${path} is not a group of settings`);
  const box = element('div', 'rows');
  const rows = Object.entries(format.is.fields).filter(([key]) => !leaveOut.includes(key)).map(([key, field]) => {
    const row = element('div', 'row');
    const why = element('p', 'why');
    why.setAttribute('role', 'status');
    const send = async (to: Value) => {
      why.textContent = '';
      row.classList.add('sending');
      const problem = await change(`${path}.${key}`, to);
      row.classList.remove('sending');
      if (!problem) return;
      why.textContent = problem;
      show(now); // back to what it was
    };
    let now: Value;
    const paint = control(field, row, `${path}.${key}`, send, (to) => tryOut?.(key, to), dress[`${path}.${key}`]);
    const show = (value: Value) => paint((now = value));
    row.append(why);
    box.append(row);
    return { key, show };
  });
  return {
    box,
    show(values) {
      for (const { key, show } of rows) show((values as Record<string, Value>)[key]);
    },
  };
}

function control(field: Format<any>, row: HTMLElement, id: string, send: (to: Value) => void, moving: (to: Value) => void, dress: Dress = {}): (value: Value) => void {
  const { is } = field, about = dress.label ?? field.about ?? id;
  const note = () => dress.note && row.append(element('p', 'hint', dress.note));
  if (is.kind === 'number') {
    const step = stepFor(is.least, is.most, is.whole);
    const label = element('label', '', about);
    const value = element('output');
    // `any`: the browser would otherwise move a value that lies between two steps, without anybody asking for it.
    const slider = Object.assign(element('input'), { type: 'range', id, min: String(is.least), max: String(is.most), step: 'any' });
    label.htmlFor = id;
    const read = () => rounded(Number(slider.value), is.least, is.most, step);
    let holding = false;
    const say = (now: number) => {
      value.textContent = dress.say ? dress.say(now) : String(now);
      if (dress.say) slider.setAttribute('aria-valuetext', value.textContent);
    };
    slider.addEventListener('input', () => {
      holding = true;
      say(read());
      moving(read());
    });
    slider.addEventListener('change', () => ((holding = false), send(read())));
    slider.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!by) return;
      e.preventDefault(); // with `any` the browser's own steps would be too fine
      slider.value = String(rounded(read() + by * step, is.least, is.most, step));
      say(read());
      moving(read());
      send(read());
    });
    row.append(label, value, slider);
    if (dress.ends) {
      const ends = row.appendChild(element('div', 'ends'));
      ends.append(...dress.ends.map((end) => element('span', '', end)));
    }
    note();
    return (now) => {
      if (holding) return; // never pull it out of the hand
      slider.value = String(now);
      say(Number(now));
    };
  }
  if (is.kind === 'word') {
    row.append(element('span', 'label', about));
    const all = row.appendChild(element('div', 'choices'));
    all.setAttribute('role', 'group');
    all.setAttribute('aria-label', about);
    const buttons = is.words.map((word) => {
      const button = all.appendChild(element('button', '', dress.words?.[word] ?? wordFor(word)));
      button.type = 'button';
      button.addEventListener('click', () => send(word));
      return { word, button };
    });
    const says = dress.about && row.appendChild(element('p', 'hint'));
    note();
    return (now) => {
      buttons.forEach(({ word, button }) => button.setAttribute('aria-pressed', String(word === now)));
      if (says) says.textContent = dress.about![String(now)] ?? '';
    };
  }
  if (is.kind === 'name') {
    const label = element('label', '', about);
    const field = Object.assign(element('input'), { type: 'text', id, maxLength: is.most, autocomplete: 'off', spellcheck: false });
    label.htmlFor = id;
    let saved = '';
    field.addEventListener('change', () => field.value.trim() !== saved && send(field.value)); // with Enter, or when one goes elsewhere
    row.append(label, field);
    note();
    return (now) => {
      if (document.activeElement !== field || field.value.trim() === saved) field.value = String(now);
      saved = String(now);
    };
  }
  if (is.kind === 'yes or no') {
    const button = Object.assign(element('button', 'switch', about), { type: 'button' });
    button.setAttribute('role', 'switch');
    button.addEventListener('click', () => send(button.getAttribute('aria-checked') !== 'true'));
    if (dress.note) button.append(element('small', '', dress.note));
    row.append(button);
    return (now) => button.setAttribute('aria-checked', String(now));
  }
  throw new Error(`no control for ${is.kind}`);
}

export type Role = { use: ModelName; backup: ModelName | 'nobody'; tries: number; badJobs: number; ofLast: number; restMinutes: number };
type ModelName = (typeof MODELS)[number];

/** Who is asked first and who is the backup, in plain words. */
export function roleInWords(r: Role): string {
  const [first, second] = [wordFor(r.use), wordFor(r.backup)];
  const bad = r.tries === 1 ? 'one bad answer' : `${r.tries} bad answers`;
  if (r.backup === 'nobody') return `${first} is asked. After ${bad} it is left for another time: there is no backup.`;
  return `${first} is asked first. After ${bad}, ${second} takes over that job. If ${r.badJobs} of the last ${r.ofLast} jobs went to ${second}, ${first} rests for ${lasting(r.restMinutes)} and ${second} does everything.`;
}
function lasting(minutes: number): string {
  if (minutes === 60) return 'an hour';
  return minutes % 60 ? `${minutes} minutes` : `${minutes / 60} hours`;
}

/**
 * The single changes for a new first model or backup. Choosing the one that already does the other job swaps the two; each
 * step has to be allowed by itself, and nobody may be their own backup, so for a moment there is no backup.
 */
export function changeRole(role: Role, key: string, to: Value): [string, Value][] {
  if (key === 'use' && to === role.backup) return [['backup', 'nobody'], ['use', to], ['backup', role.use]];
  if (key === 'backup' && to === role.use) {
    if (role.backup === 'nobody') return [[key, to]]; // cannot be; the settings will say why
    return [['backup', 'nobody'], ['use', role.backup], ['backup', to]];
  }
  return [[key, to]];
}

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}
