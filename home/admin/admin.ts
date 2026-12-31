// The admin panel: everything in shared/settings.ts, in groups. The server checks and saves every change. The page checks it
// too (kept-settings.ts), so that a slider answers at once.
import type { Format } from '../../shared/check.ts';
import { Settings } from '../../shared/settings.ts';
import { live } from '../link.ts';
import { heartsBox } from './set-hearts.ts';
import { tryBox } from './try-forms.ts';
import { signingBox } from './signing.ts';
import type { Link } from '../link.ts';
import { GONE, KeptSettings, fieldsOf, roleBox } from '../kept-settings.ts';
import { element, settingsForm } from '../settings-form.ts';
import type { Change } from '../settings-form.ts';

const TITLES: Record<keyof Settings, string> = { money: 'Money', models: 'Who writes', world: 'The world', forms: 'Transformations', pace: 'Pace', feel: 'Look and sound' };
const NOTES: Partial<Record<keyof Settings, string>> = {
  money: 'When a limit is reached, nobody is asked any more, the backup included. Life at home goes on.',
  forms: 'Only if the home is started with “--paid forms”. Every form costs about 30 to 40 cents, so more of them cost more; the limits under Money hold for them too.',
  feel: 'These can also be changed in the home itself, where you see and hear the difference.',
};

const note = document.getElementById('note')!;
const shows: ((s: Settings) => void)[] = [];
let state: 'waiting' | 'owner' | 'looker' = 'waiting';
const groups = fieldsOf(Settings) as Record<keyof Settings, Format<any>>;

// ---- changing something ----
let link: Link;
const kept = new KeptSettings((say) => link.tell(say), show);
const change: Change = async (path, to) => (state === 'waiting' ? GONE : kept.change(path, to));

// ---- the groups ----
for (const [key, format] of Object.entries(groups) as [keyof Settings, Format<any>][]) {
  const box = element('section', 'group');
  box.append(element('h2', '', TITLES[key] ?? key));
  if (NOTES[key]) box.append(element('p', '', NOTES[key]));
  if (key === 'models') for (const [job, format2] of Object.entries(fieldsOf(format))) {
    const role = roleBox(job as keyof Settings['models'], format2, kept, change);
    shows.push(role.show);
    box.append(role.box);
  }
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

// ---- where the values come from ----
function show(): void {
  for (const one of shows) one(kept.now);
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
    const loaded = await kept.load();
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
