// The settings as the server keeps them, for whoever shows them: the admin page, and the settings in the game. The server checks and
// saves every change, and refuses anybody but the owner. It is checked here too, so that a slider answers at once.
import { check } from '../shared/check.ts';
import type { Format } from '../shared/check.ts';
import { Settings, changeSetting, startingSettings } from '../shared/settings.ts';
import type { Link } from './link.ts';
import { changeRole, element, roleInWords, settingsForm } from './settings-form.ts';
import type { Change, Dress, Role } from './settings-form.ts';

export const fieldsOf = (f: Format<any>): Record<string, Format<any>> => (f.is.kind === 'object' ? f.is.fields : {});
export const GONE = 'The home cannot be reached at the moment, so nothing was changed.';

/** "money.perDay is more than money.perMonth" becomes a sentence with the names that stand in the panel. */
export function inWords(problem: string, dress: Record<string, Dress> = {}): string {
  return problem.replace(/\b(?:money|models|world|forms|pace|feel)(?:\.\w+)+/g, (path) => {
    let f: Format<any> | undefined = Settings;
    for (const key of path.split('.')) f = f && fieldsOf(f)[key];
    const name = dress[path]?.label ?? f?.about;
    return name ? `“${name}”` : path;
  });
}

export class KeptSettings {
  now: Settings = startingSettings();
  /** Whether what is shown is really what the server has. */
  loaded = false;
  #tell: Link['tell'];
  #changed: () => void;
  #dress: Record<string, Dress>;
  constructor(tell: Link['tell'], changed: () => void, dress: Record<string, Dress> = {}) {
    this.#tell = tell;
    this.#changed = changed;
    this.#dress = dress;
  }
  async load(): Promise<boolean> {
    this.loaded = false;
    try {
      const found = check(Settings, await (await fetch('/settings', { signal: AbortSignal.timeout(10_000) })).json());
      if (found.ok) (this.now = found.value), (this.loaded = true);
    } catch {}
    return this.loaded;
  }
  change: Change = async (path, to) => {
    const next = changeSetting(this.now, path, to);
    if (!next.ok) return inWords(next.problems[0], this.#dress);
    const answer = await this.#tell({ kind: 'change-setting', path, to });
    if (!answer.ok) return inWords(answer.why ?? 'That did not work.', this.#dress);
    // Read what is really saved now, instead of trusting our own sum: two pages may be open.
    if (!(await this.load())) this.now = next.value;
    this.#changed();
    return null;
  };
}

/** Who writes something, and who takes over: in words, then the choices, and the exact rule folded away. */
export function roleBox(job: keyof Settings['models'], format: Format<any>, kept: KeptSettings, change: Change, dress: Record<string, Dress> = {}): { box: HTMLElement; words: HTMLElement; more: HTMLDetailsElement; show(s: Settings): void } {
  const box = element('div', 'role'), words = element('p');
  const changeOne: Change = async (path, to) => {
    for (const [key, value] of changeRole(kept.now.models[job], path.split('.').pop()!, to)) {
      const problem = await change(`models.${job}.${key}`, value);
      if (problem) return problem;
    }
    return null;
  };
  const { use, backup, ...rest } = fieldsOf(format);
  const who = settingsForm({ ...format, is: { kind: 'object', fields: { use, backup } } }, `models.${job}`, changeOne, undefined, [], dress);
  const rule = settingsForm({ ...format, is: { kind: 'object', fields: rest } }, `models.${job}`, changeOne, undefined, [], dress);
  const more = element('details');
  more.append(element('summary', '', 'When does the backup take over?'), rule.box);
  box.append(element('h3', '', format.about ?? job), words, who.box, more);
  return {
    box, words, more,
    show(s) {
      const role: Role = s.models[job];
      words.textContent = roleInWords(role);
      who.show(role);
      rule.show(role);
      more.hidden = role.backup === 'nobody';
    },
  };
}
