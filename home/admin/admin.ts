// The admin panel: everything in shared/settings.ts, in groups. The server checks and saves every change. The page checks it
// too, so that a slider answers at once.
import { check } from '../../shared/check.ts';
import type { Format } from '../../shared/check.ts';
import { Settings, changeSetting, startingSettings } from '../../shared/settings.ts';
import { live } from '../link.ts';
import { heartsBox } from './set-hearts.ts';
import { tryBox } from './try-forms.ts';
import { signingBox } from './signing.ts';
import type { Link } from '../link.ts';
import { changeRole, element, roleInWords, settingsForm } from '../settings-form.ts';
import type { Role } from '../settings-form.ts';

const TITLES: Record<keyof Settings, string> = { money: 'Money', models: 'Who writes', world: 'The world', forms: 'Transformations', pace: 'Pace', feel: 'Look and sound' };
const NOTES: Partial<Record<keyof Settings, string>> = {
  money: 'When a limit is reached, nobody is asked any more, the backup included. Life at home goes on.',
  forms: 'Only if the home is started with “--paid forms”. Every form costs about 30 to 40 cents, so more of them cost more; the limits under Money hold for them too.',
  feel: 'These can also be changed in the home itself, where you see and hear the difference.',
};

const note = document.getElementById('note')!;
const shows: ((s: Settings) => void)[] = [];
let settings = startingSettings();
let state: 'waiting' | 'owner' | 'looker' = 'waiting';

const fields = (f: Format<any>) => (f.is.kind === 'object' ? f.is.fields : {});
const groups = fields(Settings) as Record<keyof Settings, Format<any>>;

// ---- changing something ----
let link: Link;
async function change(path: string, to: number | string | boolean): Promise<string | null> {
  if (state === 'waiting') return 'The home cannot be reached at the moment, so nothing was changed.';
  const next = changeSetting(settings, path, to);
  if (!next.ok) return inWords(next.problems[0]);
  const answer = await link.tell({ kind: 'change-setting', path, to });
  if (!answer.ok) return inWords(answer.why ?? 'That did not work.');
  // Read what is really saved now, instead of trusting our own sum: two pages may be open.
  if (!(await load())) settings = next.value;
  show();
  return null;
}
/** "money.perDay is more than money.perMonth" becomes a sentence with the names that stand in the panel. */
function inWords(problem: string): string {
  return problem.replace(/\b(?:money|models|world|forms|pace|feel)(?:\.\w+)+/g, (path) => {
    let f: Format<any> | undefined = Settings;
    for (const key of path.split('.')) f = f && fields(f)[key];
    return f?.about ? `“${f.about}”` : path;
  });
}

// ---- the groups ----
for (const [key, format] of Object.entries(groups) as [keyof Settings, Format<any>][]) {
  const box = element('section', 'group');
  box.append(element('h2', '', TITLES[key] ?? key));
  if (NOTES[key]) box.append(element('p', '', NOTES[key]));
  if (key === 'models') for (const [job, role] of Object.entries(fields(format))) box.append(roleBox(job as keyof Settings['models'], role));
  else {
    const form = settingsForm(format, key, change, undefined, key === 'feel' ? ['volume'] : []); // volumes: each device's mixer
    shows.push((s) => form.show(s[key]));
    box.append(form.box);
  }
  document.getElementById('groups')!.append(box);
}
const forms = tryBox((say) => link.tell(say));
document.getElementById('groups')!.append(forms.box);
const hearts = heartsBox((say) => link.tell(say));
document.getElementById('groups')!.append(hearts.box);
const signing = signingBox();
document.getElementById('groups')!.append(signing.box);

function roleBox(job: keyof Settings['models'], format: Format<any>): HTMLElement {
  const box = element('div', 'role');
  const words = element('p');
  const changeOne = async (path: string, to: number | string | boolean) => {
    for (const [key, value] of changeRole(settings.models[job], path.split('.').pop()!, to)) {
      const problem = await change(`models.${job}.${key}`, value);
      if (problem) return problem;
    }
    return null;
  };
  // Who does it stands in front; the exact rule for changing over is folded away.
  const { use, backup, ...rest } = fields(format);
  const who = settingsForm({ ...format, is: { kind: 'object', fields: { use, backup } } }, `models.${job}`, changeOne);
  const rule = settingsForm({ ...format, is: { kind: 'object', fields: rest } }, `models.${job}`, changeOne);
  const more = element('details');
  more.append(element('summary', '', 'When does the backup take over?'), rule.box);
  box.append(element('h3', '', format.about ?? job), words, who.box, more);
  shows.push((s) => {
    const role: Role = s.models[job];
    words.textContent = roleInWords(role);
    who.show(role);
    rule.show(role);
    more.hidden = role.backup === 'nobody';
  });
  return box;
}

// ---- where the values come from ----
async function load(): Promise<boolean> {
  try {
    const found = check(Settings, await (await fetch('/settings')).json());
    if (!found.ok) return false;
    settings = found.value;
    return true;
  } catch {
    return false;
  }
}
function show(): void {
  for (const one of shows) one(settings);
}
function say(text: string): void {
  note.textContent = text;
  note.hidden = !text;
}
show();
say('Looking for the home… These are the values it starts with.');
link = live({
  async news(news) {
    if (news.kind !== 'welcome' && news.kind !== 'feel') return;
    if (news.kind === 'welcome') {
      state = news.may === 'act' ? 'owner' : 'looker';
      document.getElementById('groups')!.inert = state === 'looker';
      document.getElementById('todo-link')!.hidden = state !== 'owner';
    }
    const loaded = await load();
    show();
    if (state === 'owner') void forms.refresh();
    if (state === 'owner') void hearts.refresh();
    else hearts.box.hidden = true;
    if (state === 'owner') void signing.refresh();
    else signing.box.hidden = true;
    say(!loaded ? 'The settings cannot be read at the moment.' : state === 'looker' ? 'You can look at the settings, but only the owner can change them.' : '');
  },
  away(away) {
    if (away) {
      state = 'waiting';
      say('The home cannot be reached at the moment. This page tries again by itself.');
    } else say('');
  },
}, { watches: false });
