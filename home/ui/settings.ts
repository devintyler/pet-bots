// The settings on a wide screen: "A chest of drawers". On top what is really used, muting and paying with sparks; below, every other
// setting and page in a drawer that is pulled out beside the chest; on a phone the drawer lies over it until it is shut.
//
// It is built anew every time it opens, so closing it leaves nothing open, typed or half asked. It stands inside #sheet, which stays
// what the page looks at to know whether the settings are open: whoever sets `hidden` on it closes the chest. What is in the drawers is
// not made here: the rows come from shared/settings.ts (settings-form.ts), and the rest from the same boxes that the pages use.
// The server refuses everybody but the owner; here a visitor is only not shown what they could not use anyway.
import type { CreatureRecord } from '../../shared/creature.ts';
import type { Format } from '../../shared/check.ts';
import { Settings, startingSettings } from '../../shared/settings.ts';
import { heartsBox } from '../admin/set-hearts.ts';
import { signingBox } from '../admin/signing.ts';
import { tryBox } from '../admin/try-forms.ts';
import { GONE, KeptSettings, fieldsOf, roleBox } from '../kept-settings.ts';
import { showLeft } from '../left/left-box.ts';
import type { Link } from '../link.ts';
import { element, settingsForm, wordFor } from '../settings-form.ts';
import type { Change } from '../settings-form.ts';
import { askHealth, inTrouble, showHealth } from '../status/status-box.ts';
import { askTodo, todoBox, waiting } from '../todo/todo-box.ts';
import { Passing, Sparks, glow, plant, pop, push, smooth, sprigs, stem, swing, way } from './paint.ts';
import type { Brush, Spot, Sprig, Step } from './paint.ts';
import { Loop, calm, fineness } from './panel.ts';
import { DRAWERS, DRESS } from './settings-words.ts';
import type { Block } from './settings-words.ts';
import { TOPS } from './leave.ts';
import { safe, screenIs } from './screen.ts';
import type { UiSounds } from './sound.ts';
import { themeOf } from './themes.ts';
import type { LookName } from './themes.ts';
import { TONES, arch, boardShape, fern, hollow, lamp, moss, paintOn, trace } from './tree-wood.ts';
import type { Tone } from './tree-wood.ts';
import { WoodControls, knob } from './wood-controls.ts';

const ICONS = {
  watch: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  move: 'M4 20c-.6-6 1.800-9.500 5.500-9.500S15.600 14 15 20zM7.500 15v.6M11.500 15v.6M12.500 6.500c2.800-3.200 6.800-2.200 7.500 2.500M17.700 7.400L20 9.300l1.600-2.500',
  sky: 'M14.500 4.500a8 8 0 1 0 5 11.500A7.500 7.500 0 0 1 14.500 4.500zM19 5v3M17.500 6.500h3',
  days: 'M4 20h16M6 20c0-4 2.500-6.500 6-6.500s6 2.500 6 6.500M12 4v3.500M4.500 9l2.300 2.200M19.500 9l-2.300 2.200',
  you: 'M12 20.500l-1-1C6 15 3.500 12.600 3.500 9.300 3.500 6.700 5.500 5 7.700 5 9.500 5 11.200 6 12 7.600 12.800 6 14.500 5 16.300 5c2.200 0 4.200 1.700 4.200 4.300 0 3.300-2.500 5.700-7.500 10.200z',
  eggs: 'M12 3c3.800 0 6.800 6 6.800 10.600a6.800 6.800 0 0 1-13.600 0C5.200 9 8.200 3 12 3zM5.500 12.500l3 2.500 3-3.300 3.300 3.300 3.700-2.800',
  money: 'M12 4c4.700 0 8.500 1.500 8.500 3.300S16.700 10.600 12 10.600 3.500 9.100 3.500 7.300 7.300 4 12 4zM3.500 7.300v4.500c0 1.800 3.800 3.300 8.500 3.300s8.500-1.500 8.500-3.300V7.300M3.500 11.800v4.700c0 1.800 3.800 3.300 8.500 3.300s8.500-1.500 8.500-3.300v-4.700',
  write: 'M4 20.500C6 13 11 5.500 20.500 3.500c-.5 7-5 12-12.500 12.800M7.500 14.500l5.500-5M8 16.300l6.500-.3',
  door: 'M8 11.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12.700L19.500 4M16.500 7l2.700 2.700M14 9.600l2 2',
  status: 'M12 2.500v3M8 5.500h8M7.500 8.500C5 11 5 16 7.500 18.500h9C19 16 19 11 16.500 8.500zM9 21.500h6M12 11.200c1.800 1.800 1.800 3.900 0 4.900-1.800-1-1.800-3.100 0-4.900z',
  todo: 'M5 6.500l1.500 1.500L9 5M5 12.500L6.500 14 9 11M5 18.500L6.500 20 9 17M12.500 7H20M12.500 13H20M12.500 19H17',
  left: 'M5 21c.5-5 5-5 5.500-8.500S6 8.500 7.500 5M12.500 21c.5-4 5-4.500 5.500-8S14 8.500 15.500 5M16 5l2.500-2.500M7.500 5L10 2.500',
  sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9c1.600 1.700 1.600 4.300 0 6M18.300 6.500c3 3.200 3 7.800 0 11',
  test: 'M9.500 3h5M10.500 3v6L5 18.500c-.8 1.500 0 2.500 1.500 2.500h11c1.500 0 2.300-1 1.500-2.500L13.500 9V3M7.500 15h9',
} as const;
type Place = keyof typeof ICONS;
const NAMES: Record<Place, string> = { sound: 'Volumes', watch: 'Watching', move: 'How they move', sky: 'Night and weather', days: 'Their days', you: 'You and them', eggs: 'Eggs and changes', money: 'Money', write: 'Who writes', door: 'Signing in', status: 'How is it doing?', todo: 'To do', left: 'Who has left', test: 'Set hearts' };
const GROUPS: readonly (readonly [string, readonly Place[]])[] = [['How things are', ['status', 'todo', 'left']], ['The home you see', ['watch', 'move', 'sky']], ['Life in it', ['days', 'you', 'eggs']], ['Keeping it going', ['money', 'write', 'door']]];
const TEST: (typeof GROUPS)[number] = ['Only in a test home', ['test']];
/** The step of the scale of each place, so that no two drawers sound alike. */
const STEPS: Record<Place, number> = { sound: 1, status: 5, todo: 7, left: 0, watch: 0, move: 2, sky: 4, days: 1, you: 3, eggs: 5, money: 2, write: 4, door: 6, test: 3 };
/** The line that is drawn into our own markup. */
const icon = (of: Place): string => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[of]}"/></svg>`;
const CROSS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>';
const PATIENCE = 350; // ms that a drawer waits for its contents, so that it opens at its full size

type Parts = {
  /** The small sheet of a phone, the button that opens it, and the volumes in it. */
  sheet: HTMLElement; button: HTMLElement; mixer: HTMLElement;
  owner: () => boolean;
  rowHeight: () => number;
  tell: Link['tell'];
  sounds: UiSounds;
  look: () => LookName;
  sound: { muted: () => boolean; /** The browser lets nothing be heard yet. */ held: () => boolean; mute: (on: boolean) => void };
  /** Shows how the home would look with this setting, while a slider moves; null: as it is saved. */
  tryOut: (key: string | null, to?: number | string | boolean) => void;
  /** The drawing of somebody who is not here any more. */
  figure: (record: CreatureRecord) => string | null;
};

export class SettingsChest {
  #p: Parts;
  #kept: KeptSettings;
  #root: HTMLElement | null = null;
  #controls: WoodControls | null = null;
  #main: WoodPane | null = null;
  #side: { place: Place; pane: WoodPane; ends: (() => void)[] } | null = null;
  #asked: Place | null = null; // the drawer that is being filled
  #shows: ((s: Settings) => void)[] = []; // of what stands in the open drawer
  #timer: ReturnType<typeof setInterval> | undefined;
  #look: LookName = 'nook';
  #mixerPlace = document.createComment('mixer');

  constructor(parts: Parts) {
    this.#p = parts;
    this.#kept = new KeptSettings(parts.tell, () => this.#show(), DRESS);
    parts.mixer.before(this.#mixerPlace);
    new MutationObserver(() => parts.sheet.hidden && this.#gone()).observe(parts.sheet, { attributes: true, attributeFilter: ['hidden'] });
    addEventListener('resize', this.#fits);
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.#root) return;
      this.#side ? this.#shut() : this.close();
    });
  }
  get isOpen(): boolean {
    return !!this.#root;
  }
  /** On a low screen all of it is a little smaller, and it stands clear of the buttons above and the faces below (B43). */
  #fits = (): void => {
    const root = this.#root, phone = screenIs.phone, room = phone ? innerHeight - safe.top - safe.bottom - 20 : innerHeight - this.#p.rowHeight() - TOPS - 4, u = phone ? 1 : Math.max(0.82, Math.min(1, room / 800));
    root?.style.setProperty('--u', u.toFixed(4));
    root?.style.setProperty('--room', `${(room / u).toFixed(0)}px`);
  };
  close(): void {
    this.#p.sheet.hidden = true; // the rest follows (`#gone`)
  }
  /** Something was changed, here or on another page. */
  async heard(): Promise<void> {
    if (this.#root && this.#p.owner() && (await this.#kept.load())) this.#show();
  }
  /** Do the settings that are shown still say what the shop says? */
  sparks(on: boolean): void {
    if (this.#root && this.#kept.loaded && this.#kept.now.world.sparks !== on) void this.heard();
  }

  async open(): Promise<void> {
    if (this.#root) return;
    const { sheet, button, owner, look } = this.#p, own = owner();
    this.#look = look();
    const root = (this.#root = element('div', `s-chest ${this.#look}`));
    sheet.classList.add('chest');
    this.#fits();
    sheet.append(root);
    sheet.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    this.#controls = new WoodControls(root, themeOf(this.#look), this.#tone, (seed) => this.#p.sounds.hover(this.#look, seed % 7));
    root.addEventListener('click', (e) => this.#clicked(e));
    root.addEventListener('input', (e) => this.#slid(e, false));
    root.addEventListener('change', (e) => this.#slid(e, true));
    // What the chest shows on its outside, all asked for at once.
    const asked = own ? Promise.all([this.#kept.load(), askHealth(), askTodo(), isTestHome()]) : null;
    const [, health, todo, test] = (await soon(asked)) ?? [];
    if (this.#root !== root) return; // closed again meanwhile
    this.#main = new WoodPane('hollow', this.#look, this.#tone, this.#mainWords(own, !!test), this.#p.sounds);
    this.#main.root.setAttribute('aria-label', 'Settings');
    root.append(this.#main.root);
    this.#main.appears();
    this.#marks('status', !!health && inTrouble(health) ? '!' : '', 'Something is wrong', true);
    this.#marks('todo', todo ? String(waiting(todo) || '') : '', 'Waiting for you to try');
    this.#show();
    this.#controls?.scan(200);
    this.#p.sounds.open(this.#look);
    this.#timer = setInterval(() => {
      this.#quick();
      if (own && !this.#kept.loaded) void this.heard();
    }, 1000);
  }
  get #tone(): Tone {
    return this.#look === 'nook-day' ? TONES.day : TONES.night;
  }
  /** #sheet was hidden, by whomever. A chest that is on its way out can do nothing any more. */
  #gone(): void {
    const root = this.#root;
    if (!root) return;
    this.#lendBack();
    this.#endSide();
    this.#controls?.end();
    this.#main?.end();
    clearInterval(this.#timer);
    this.#root = this.#controls = this.#main = this.#asked = null;
    this.#p.sheet.classList.remove('chest');
    this.#p.button.setAttribute('aria-expanded', 'false');
    this.#p.tryOut(null); // a slider may have been let go of nowhere
    this.#p.sounds.close(this.#look);
    root.remove();
    if (calm.matches) return;
    root.inert = true;
    document.body.append(root);
    root.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '34px 0' }], { duration: 230, easing: 'ease-in', fill: 'forwards' }).onfinish = () => root.remove();
  }

  // ---- the chest itself ----
  #mainWords(own: boolean, test: boolean): HTMLElement[] {
    const head = element('div', 'head'), scroll = element('div', 'scroll');
    head.append(element('h2', '', 'Settings'), this.#cross('Close the settings', () => this.close()));
    const mute = this.#big('bell', 'Mute all'), volumes = Object.assign(element('button', '', 'Volumes'), { type: 'button' }), under = element('div', 'under');
    mute.dataset.is = 'mute';
    volumes.dataset.place = 'sound';
    volumes.setAttribute('aria-expanded', 'false');
    under.append(volumes);
    scroll.append(mute, under);
    if (!own) {
      scroll.append(element('p', 'hint', 'You are a visitor here. The sound is yours to set; everything else only the owner can see and change.'));
      return [head, scroll];
    }
    const sparks = this.#big('jar', DRESS['world.sparks'].label!), why = element('p', 'why');
    sparks.dataset.is = 'sparks';
    why.setAttribute('role', 'status');
    sparks.addEventListener('click', async () => (why.textContent = (await this.#change('world.sparks', !this.#kept.now.world.sparks)) ?? ''));
    scroll.append(sparks, why);
    const gone = element('p', 'why gone', 'The home cannot be reached at the moment. This tries again by itself.');
    gone.hidden = true;
    for (const [name, places] of [...GROUPS, ...(test ? [TEST] : [])]) {
      const set = element('div', 'set'), three = element('div', 'three');
      three.append(...places.map((place) => {
        const b = Object.assign(element('button', 'dr'), { type: 'button', innerHTML: `${icon(place)}<span>${NAMES[place]}</span>` }); // our own words and drawings
        Object.assign(b.dataset, { p: 'drawer', place });
        b.setAttribute('aria-expanded', 'false');
        return b;
      }));
      set.append(element('h4', '', name), three);
      scroll.append(set);
    }
    return [head, gone, scroll];
  }
  #big(kind: 'bell' | 'jar', name: string): HTMLButtonElement {
    const b = Object.assign(element('button', 'switch big'), { type: 'button' }), words = element('span', '', name);
    b.setAttribute('role', 'switch');
    b.dataset.p = kind;
    words.append(element('small'));
    b.append(words);
    return b;
  }
  #cross(label: string, does: () => void): HTMLButtonElement {
    const b = Object.assign(element('button', 'tiny'), { type: 'button', innerHTML: CROSS });
    b.dataset.p = 'tiny';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', does);
    return b;
  }
  /** A number on a drawer, or a red sign. */
  #marks(place: Place, text: string, label: string, sad = false): void {
    const drawer = this.#main?.root.querySelector(`[data-place="${place}"]`), mark = drawer?.querySelector('.mark');
    if (!text || !drawer) return void mark?.remove();
    const m = mark ?? drawer.appendChild(element('b', sad ? 'mark sad' : 'mark'));
    if (m.textContent !== text) m.textContent = text;
    m.setAttribute('aria-label', `${sad ? '' : `${text}, `}${label}`);
  }
  /** The two on top say how things stand. Also once a second: the browser may hold the sound back, and stop doing so. */
  #quick(): void {
    const set = (is: string, on: boolean, words: string) => {
      const b = this.#main?.root.querySelector(`[data-is="${is}"]`), small = b?.querySelector('small');
      if (b && b.getAttribute('aria-checked') !== String(on)) b.setAttribute('aria-checked', String(on));
      if (small && small.textContent !== words) small.textContent = words;
    };
    const { sound } = this.#p, muted = sound.muted(), sparks = this.#kept.now.world.sparks;
    set('mute', muted, muted ? 'All is quiet on this device.' : sound.held() ? 'The browser holds it back. Tap anywhere.' : 'You hear everything.');
    set('sparks', sparks, sparks ? 'The shop costs some.' : 'The shop is free. Yours are kept.');
    const gone = this.#main?.root.querySelector<HTMLElement>('.gone');
    if (gone && gone.hidden !== this.#kept.loaded) gone.hidden = this.#kept.loaded;
  }
  #show(): void {
    this.#quick();
    for (const one of this.#shows) one(this.#kept.now);
    this.#controls?.wake();
  }
  #change: Change = async (path, to) => {
    const problem = this.#kept.loaded ? await this.#kept.change(path, to) : GONE;
    if (problem) (this.#p.sounds.sorry(this.#look), path.startsWith('feel.') && this.#p.tryOut(null));
    return problem;
  };

  // ---- a drawer beside it ----
  async #pull(place: Place): Promise<void> {
    if (this.#side?.place === place) return this.#shut();
    const root = this.#root;
    this.#asked = place;
    this.#lendBack();
    this.#endSide()?.leaves();
    const head = element('div', 'head'), scroll = element('div', 'scroll'), name = element('h3', '', NAMES[place]), rows = scroll.appendChild(element('div', 'rows'));
    head.innerHTML = icon(place);
    head.append(name, this.#cross('Shut the drawer', () => this.#shut()));
    const side = (this.#side = { place, pane: new WoodPane('tray', this.#look, this.#tone, [head, scroll], this.#p.sounds), ends: [] as (() => void)[] });
    side.pane.root.setAttribute('aria-label', NAMES[place]);
    this.#mark();
    this.#p.sounds.drawer(this.#look, STEPS[place]);
    await soon(Promise.resolve(this.#fill(place, rows, side.ends)));
    if (this.#root !== root || this.#side !== side || !root) return; // another one, or none, by now
    root.append(side.pane.root);
    side.pane.appears();
    this.#show();
    this.#controls?.scan(150);
  }
  #shut(): void {
    if (!this.#side) return;
    this.#lendBack();
    this.#endSide()?.leaves();
    this.#p.sounds.close(this.#look, true);
    this.#mark();
  }
  #endSide(): WoodPane | null {
    const side = this.#side;
    this.#side = null;
    this.#shows = [];
    side?.ends.forEach((end) => end());
    side?.pane.end();
    return side?.pane ?? null;
  }
  #mark(): void {
    for (const e of this.#main?.root.querySelectorAll<HTMLElement>('[data-place]') ?? []) e.setAttribute('aria-expanded', String(e.dataset.place === this.#side?.place));
  }
  /** The volumes are those of the small sheet, moved here and back, so that there is only one of each. */
  #lendBack(): void {
    const { mixer } = this.#p;
    if (this.#mixerPlace.nextSibling === mixer) return;
    this.#controls?.release(mixer);
    this.#mixerPlace.after(mixer);
  }

  async #fill(place: Place, rows: HTMLElement, ends: (() => void)[]): Promise<void> {
    const { tell, mixer, figure } = this.#p, hint = (text: string) => element('p', 'hint', text);
    const every = (ms: number, does: () => void) => {
      const timer = setInterval(() => document.hidden || does(), ms);
      ends.push(() => clearInterval(timer));
    };
    switch (place) {
      case 'sound':
        return rows.append(hint('Only for this device: a phone and a PC each keep their own.'), mixer);
      case 'sky':
        rows.append(this.#sky(rows));
        break;
      case 'status': {
        const note = element('p'), facts = element('dl', 'facts'), look = async () => {
          const h = await askHealth();
          showHealth(note, facts, h);
          this.#marks('status', h && inTrouble(h) ? '!' : '', 'Something is wrong', true);
        };
        note.setAttribute('role', 'status');
        rows.append(note, facts);
        every(30_000, look);
        return look();
      }
      case 'todo': {
        const note = element('p', 'hint'), all = element('div', 'todo-lists');
        rows.append(note, all);
        const look = todoBox(note, all, (many) => {
          this.#marks('todo', String(many || ''), 'Waiting for you to try');
          for (const list of all.querySelectorAll<HTMLElement>('details [data-many]')) list.closest('details')!.querySelector('small')!.textContent = list.dataset.many!;
        });
        // The long lists are folded away here.
        for (const section of all.querySelectorAll<HTMLElement>('.group:has([data-in="bugs"], [data-in="improvements"], [data-in="next"], [data-in="later"], [data-in="upkeep"])')) section.replaceWith(folded(section.querySelector('h2')!.textContent!, '', section.querySelector('ul, ol')!));
        await look();
        return;
      }
      case 'left': {
        const note = hint('Looking…'), list = element('div', 'left-list');
        rows.append(note, list);
        const undrawn: { box: HTMLElement; record: CreatureRecord }[] = [];
        await showLeft(note, list, ({ record }) => {
          const box = element('span', 'pic');
          undrawn.push({ box, record });
          return box;
        });
        // One picture at a time, because each takes a moment.
        const timer = setInterval(() => {
          const next = undrawn[0], src = next && figure(next.record);
          if (src) (next.box.append(Object.assign(new Image(), { src, alt: '' })), undrawn.shift());
          if (!undrawn.length) clearInterval(timer);
        }, 60);
        ends.push(() => clearInterval(timer));
        return;
      }
      case 'door': {
        const { box, refresh } = signingBox();
        rows.append(box);
        return refresh();
      }
      case 'test': {
        const { box, refresh } = heartsBox(tell);
        rows.append(box);
        return refresh();
      }
      case 'write':
        for (const [job, format] of Object.entries(fieldsOf(fieldsOf(Settings).models)) as [keyof Settings['models'], Format<any>][]) {
          const role = roleBox(job, format, this.#kept, this.#change, DRESS), one = folded(format.about ?? job, '', role.box);
          role.words.className = 'hint';
          role.box.querySelector('h3')!.remove(); // it stands on the shelf
          this.#shows.push(role.show, (s) => {
            const { use, backup } = s.models[job];
            one.querySelector('small')!.textContent = `${wordFor(use)}, ${backup === 'nobody' ? 'no backup' : `then ${wordFor(backup)}`}`;
          });
          rows.append(one);
        }
        this.#start(rows);
        return;
      case 'money':
        rows.append(hint('At a limit nobody is asked any more, the backup included. Life at home goes on.'));
        break;
    }
    for (const block of DRAWERS[place] as readonly Block[]) {
      if (!('fold' in block)) rows.append(...block.map((path) => this.#row(path)));
      else {
        const inside = element('div', 'rows');
        if (block.about) inside.append(hint(block.about));
        inside.append(...block.paths.map((path) => this.#row(path)));
        rows.append(folded(block.fold, block.hint, inside));
      }
    }
    this.#start(rows);
    if (place === 'eggs') {
      const { box, refresh } = tryBox(tell);
      await refresh();
      if (!box.hidden) rows.append(folded('See a change now', 'costs money', box));
    }
    if (place === 'money') {
      const h = await askHealth();
      if (h) rows.append(hint(`Spent so far: $${h.spentToday.toFixed(2)} today, $${h.spentThisMonth.toFixed(2)} this month.`));
    }
  }
  /** One setting, by its path, such as `feel.speed`. */
  #row(path: string): HTMLElement {
    const [group, key] = path.split('.') as [keyof Settings, string], format = fieldsOf(Settings)[group];
    const feel = group === 'feel' ? (name: string, to: number | string | boolean) => this.#p.tryOut(name, to) : undefined;
    const form = settingsForm({ ...format, is: { kind: 'object', fields: { [key]: fieldsOf(format)[key] } } }, group, this.#change, feel, [], DRESS);
    this.#shows.push((s) => form.show(s[group]));
    form.show(this.#kept.now[group]);
    return form.box.firstElementChild as HTMLElement;
  }
  /** Every slider knows where it stands at the beginning. */
  #start(rows: HTMLElement): void {
    const start = startingSettings();
    for (const slider of rows.querySelectorAll<HTMLInputElement>('input[type="range"][id*="."]')) {
      const at = slider.id.split('.').reduce<any>((group, key) => group?.[key], start);
      if (typeof at === 'number') slider.dataset.start = String((at - Number(slider.min)) / (Number(slider.max) - Number(slider.min)));
    }
  }
  /** The day, and the night in it, which moves with the two sliders below. */
  #sky(rows: HTMLElement): HTMLElement {
    const sky = element('div', 'sky');
    sky.setAttribute('role', 'img');
    sky.setAttribute('aria-label', 'The day, and the night in it');
    for (const h of [6, 12, 18]) sky.append(Object.assign(element('span', '', `${h}:00`), { style: `left:${(h / 24) * 100}%` }));
    const paint = (from: number, to: number) => {
      const long = (to - from + 24) % 24, stops: string[] = [];
      for (let h = 0; h <= 24; h += 0.5) {
        const x = h % 24, edge = Math.min(...[from, to].map((e) => Math.min(Math.abs(x - (e % 24)), 24 - Math.abs(x - (e % 24)))));
        stops.push(`${edge < 0.6 ? '#f0ab7c' : (h - from + 24) % 24 < long ? '#1b2550' : '#9fd0ea'} ${((h / 24) * 100).toFixed(1)}%`);
      }
      sky.style.background = `linear-gradient(90deg, ${stops.join()})`;
    };
    const at = (id: string) => Number(rows.querySelector<HTMLInputElement>(`[id="world.${id}"]`)?.value);
    rows.addEventListener('input', () => paint(at('nightFrom'), at('nightTo')));
    this.#shows.push((s) => paint(s.world.nightFrom, s.world.nightTo));
    return sky;
  }

  // ---- your hand on it ----
  #clicked(e: MouseEvent): void {
    const b = (e.target as Element).closest<HTMLElement>('button, summary'), { sounds, sound } = this.#p, look = this.#look;
    if (!b || !this.#root) return;
    const box = b.getBoundingClientRect(), right = b.matches('.switch'), pane = this.#side?.pane.root.contains(b) ? this.#side.pane : this.#main;
    const sparkle = (many: number) => pane?.sparkle(right ? box.right - 32 : box.x + box.width / 2, box.y + box.height / 2, many);
    if (b.dataset.place) return void this.#pull(b.dataset.place as Place);
    if (b.dataset.is === 'mute') {
      const mute = !sound.muted();
      if (mute) sounds.hushed(look); // it is still heard: the sound goes a moment later
      sound.mute(mute);
      if (!mute) setTimeout(() => sounds.wakes(look), 60);
      return this.#quick();
    }
    if (b.tagName === 'SUMMARY') return sounds.unfold(look, !(b.parentElement as HTMLDetailsElement).open, [1, 3, 5, 2, 4][[...(b.closest('.rows, .todo-lists')?.querySelectorAll('summary') ?? [])].indexOf(b) % 5] ?? 1);
    if (b.matches('.switch')) {
      const on = b.getAttribute('aria-checked') !== 'true';
      sounds.turn(look, on);
      if (on) sparkle(b.dataset.is === 'sparks' ? 18 : 9);
      return;
    }
    if (b.matches('.tiny')) return; // it shuts something, which sounds by itself
    // One that asks once more has changed its words by now.
    if (b.textContent?.startsWith('Really?')) return sounds.sure(look);
    sounds.press(look, [-4, -2, 1, 3, 6][[...(b.parentElement?.children ?? [])].indexOf(b) % 5] ?? 1);
  }
  #slid(e: Event, done: boolean): void {
    const i = e.target as HTMLInputElement;
    if (i.type !== 'range') return;
    const part = (Number(i.value) - Number(i.min)) / (Number(i.max) - Number(i.min));
    done ? this.#p.sounds.set(this.#look, part) : this.#p.sounds.tick(this.#look, part);
  }
}

/** What is there within a moment; otherwise nothing, and it comes by itself later. */
const soon = <T>(asked: Promise<T> | null): Promise<T | null> => (asked ? Promise.race([asked, new Promise<null>((ok) => setTimeout(() => ok(null), PATIENCE))]) : Promise.resolve(null));
async function isTestHome(): Promise<boolean> {
  try {
    return (await (await fetch('/hearts')).json()).on === true;
  } catch {
    return false;
  }
}
/** Something folded away: what it is, a few words about it, and what is inside. Of those in one drawer only one is open. */
function folded(name: string, about: string, inside: Element): HTMLDetailsElement {
  const box = element('details'), summary = element('summary');
  box.name = 'drawer';
  summary.append(element('span', '', name), element('small', '', about));
  box.append(summary, inside);
  return box;
}

/** A piece of wood with words on it, as high as the words need: the chest, or a drawer that was pulled out. */
class WoodPane {
  readonly root = element('section', 'wood-pane');
  #kind: 'hollow' | 'tray';
  #look: LookName;
  #tone: Tone;
  #sounds: UiSounds;
  #wood = this.root.appendChild(element('canvas'));
  #moss = this.root.appendChild(element('canvas'));
  #grown = this.root.appendChild(element('canvas'));
  #words = this.root.appendChild(element('div', 'in'));
  #size = { w: 0, h: 0 };
  #begun = 0;
  #ivy: { steps: Step[]; sprigs: Sprig[]; from: number }[] = [];
  #passing = new Passing();
  #ferns: readonly (readonly [x: number, y: number, turn: number, size: number, from: number])[] = [];
  #sparks = new Sparks();
  #loop = new Loop((now, seconds) => this.#frame(now, seconds));
  #later: ReturnType<typeof setTimeout> | undefined;
  #watch = new ResizeObserver(() => {
    this.#edges();
    if (this.root.offsetHeight === this.#size.h && this.root.offsetWidth === this.#size.w) return;
    clearTimeout(this.#later);
    this.#later = setTimeout(() => this.#build(), this.#size.h ? 90 : 0); // once it has unfolded
  });

  constructor(kind: 'hollow' | 'tray', look: LookName, tone: Tone, words: HTMLElement[], sounds: UiSounds) {
    this.#kind = kind;
    this.#look = look;
    this.#tone = tone;
    this.#sounds = sounds;
    this.root.classList.add(kind);
    this.#words.append(...words);
    for (const c of [this.#wood, this.#moss, this.#grown]) c.setAttribute('aria-hidden', 'true');
    this.#words.querySelector('.scroll')?.addEventListener('scroll', () => this.#edges(), { passive: true });
    this.root.addEventListener('pointermove', (e) => this.#passes(e), { passive: true });
  }
  /** It is in the page now: it slides in, and grows. */
  appears(): void {
    this.#begun = performance.now() - (calm.matches ? 20_000 : 0);
    this.#build();
    this.#watch.observe(this.root);
    const scroll = this.#words.querySelector('.scroll');
    if (scroll) for (const e of scroll.children) this.#watch.observe(e);
    if (calm.matches) return;
    this.root.animate(this.#kind === 'hollow' ? [{ opacity: 0, translate: '60px 0' }, { opacity: 1, translate: '0 0' }] : [{ opacity: 0, translate: '210px 0' }, { opacity: 1, offset: 0.35 }, { translate: '-7px 0', offset: 0.8 }, { opacity: 1, translate: '0 0' }], { duration: this.#kind === 'hollow' ? 400 : 340, easing: 'cubic-bezier(.2,.8,.3,1)' });
    [...this.#words.children].forEach((e, i) => e.animate([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 320, delay: 120 + i * 65, fill: 'backwards' }));
    this.#moss.animate([{ clipPath: 'ellipse(0% 0%)' }, { clipPath: 'ellipse(75% 75%)' }], { duration: 1100, delay: 250, fill: 'backwards', easing: 'ease-in-out' });
  }
  /** A drawer goes back in. */
  leaves(): void {
    this.root.inert = true;
    if (calm.matches || !this.root.isConnected) return this.root.remove();
    this.root.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '150px 0' }], { duration: 230, easing: 'ease-in' }).onfinish = () => this.root.remove();
  }
  end(): void {
    this.#watch.disconnect();
    clearTimeout(this.#later);
  }
  sparkle(x: number, y: number, many: number): void {
    if (calm.matches) return;
    const r = this.root.getBoundingClientRect(), k = r.width / this.root.offsetWidth || 1; // it may be shown smaller
    this.#sparks.add((x - r.x) / k, (y - r.y) / k, many, 44, themeOf(this.#look).sparks);
    this.#loop.wake();
  }
  /** Words that go on above or below fade out there. */
  #edges(): void {
    const s = this.#words.querySelector<HTMLElement>('.scroll');
    s?.style.setProperty('--t', `${Math.min(26, s.scrollTop)}px`);
    s?.style.setProperty('--e', `${Math.min(44, Math.max(0, s.scrollHeight - s.clientHeight - s.scrollTop))}px`);
  }

  /** The wood is made anew for the size that the words need now. */
  #build(): void {
    const w = this.root.offsetWidth, h = this.root.offsetHeight, tone = this.#tone, day = this.#look === 'nook-day';
    if (!w) return;
    this.#size = { w, h };
    const [outline, grow] = this.#kind === 'hollow' ? [arch(w, h), this.#growHollow(w, h)] : [boardShape(0, 0, w, h, 1.5), this.#growTray(w, h)];
    const light = (g: Brush) => {
      g.save();
      trace(g, outline);
      g.clip();
      const hangs = this.#kind === 'hollow' && !day, x = hangs ? w - 122 : w * 0.55, y = hangs ? 70 : -20;
      g.globalCompositeOperation = 'soft-light';
      glow(g, x, y, hangs ? 430 : Math.max(470, w * 0.7), day ? '#fff3d2' : '#ffc37a', hangs ? 1 : 0.8);
      g.globalCompositeOperation = 'screen';
      if (hangs) glow(g, x, y, 215, '#ff9d45', 0.38);
      g.restore();
      if (hangs) lamp(g, x, y);
    };
    paintOn(this.#wood, w, h, ROUND, 1, (g) => {
      hollow(g, outline, tone, this.#kind === 'hollow' ? 20 : 13);
      if (this.#kind === 'tray' && !screenIs.phone) front(g, h, tone); // on a phone it fills the screen
      light(g);
    });
    paintOn(this.#moss, w, h, ROUND, 1, grow);
    paintOn(this.#grown, w, h, ROUND, 1, () => {});
    this.#edges();
    this.#loop.wake();
  }
  #vines(all: readonly { points: readonly Spot[]; seed: number; every: number; from: number }[]): void {
    this.#ivy = all.map(({ points, seed, every, from }) => {
      const steps = way(points);
      return { steps, sprigs: sprigs(steps, seed, every, 0.85), from };
    });
  }
  #growHollow(w: number, h: number): (g: Brush) => void {
    const s = h / 748;
    this.#vines([
      { points: [[36, 74 * s], [18, 140 * s], [24, 210 * s], [8, 280 * s], [16, 345 * s]], seed: 3, every: 8, from: 0.7 },
      { points: [[w - 60, 40 * s], [w - 24, 90 * s], [w - 10, 160 * s], [w - 18, 236 * s], [w - 6, 300 * s]], seed: 6, every: 9, from: 0.9 },
      { points: [[w * 0.36, -6], [w * 0.44, 12], [w * 0.52, 5], [w * 0.6, 20]], seed: 2, every: 7, from: 1.1 },
    ]);
    this.#ferns = [[-20, h + 10, -0.42, 1, 0.6], [8, h + 16, -0.08, 0.72, 0.8], [w + 20, h + 8, 0.42, 0.95, 0.7], [w - 6, h + 16, 0.8, 0.66, 0.9]];
    return (g) => {
      moss(g, [[-6, h * 0.26], [10, h * 0.15], [w * 0.1, 46], [w * 0.24, 10], [w * 0.42, -8], [w * 0.58, -13]], 20, 5);
      moss(g, [[-14, h + 14], [60, h + 15], [w * 0.36, h + 13]], 26, 7);
      moss(g, [[w - 150, h + 13], [w - 60, h + 15], [w + 14, h - 4]], 28, 9);
    };
  }
  #growTray(w: number, h: number): (g: Brush) => void {
    this.#vines([{ points: [[w * 0.18, -12], [w * 0.3, -4], [w * 0.42, -13], [w * 0.56, -6]], seed: 4, every: 8, from: 0.6 }]);
    this.#ferns = [[w - 8, h + 13, 0.4, 0.62, 0.6]];
    return (g) => {
      moss(g, [[w * 0.5, -12], [w * 0.7, -13], [w * 0.92, -11]], 12, 5);
      moss(g, [[-30, h + 15], [40, h + 13], [w * 0.3, h + 12]], 20, 9);
    };
  }
  #frame(now: number, seconds: number): boolean {
    if (!this.root.isConnected) return false;
    const t = ((now - this.#begun) / 1000) * 1.35, th = themeOf(this.#look), g = this.#grown.getContext('2d')!, k = fineness();
    let moves = t < 3.2;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.#grown.width, this.#grown.height);
    g.setTransform(k, 0, 0, k, ROUND * k, ROUND * k);
    for (const v of this.#ivy) {
      const part = smooth(0, 1, (t - v.from) / 1.5);
      stem(g, v.steps, part, 2.2, th.stem);
      for (const s of v.sprigs) {
        if (swing(s, seconds)) moves = true;
        const q = pop((part - s.at) * 4);
        if (q > 0) plant(g, th.leaves[s.kind], s.x, s.y, s.turn + s.ang + (1 - q) * s.side, q * s.size);
      }
    }
    for (const [x, y, turn, size, from] of this.#ferns) {
      const q = pop((t - from) / 1.4);
      if (q > 0) fern(g, x, y, turn + (1 - q) * 0.5, q * size);
    }
    return this.#sparks.paint(g, seconds, true) || moves;
  }
  /** A hand passes over the ivy. */
  #passes(e: PointerEvent): void {
    if (performance.now() - this.#begun < 2600 || Math.hypot(e.movementX, e.movementY) < 3) return;
    const r = this.root.getBoundingClientRect(), k = r.width / this.root.offsetWidth || 1;
    const x = (e.clientX - r.x) / k, y = (e.clientY - r.y) / k;
    let n = 0;
    for (const v of this.#ivy) n += push(v.sprigs, x, y, 40, Math.sign(e.movementX) * Math.min(26, Math.abs(e.movementX)) * 0.085);
    if (this.#passing.over(this.#ivy.flatMap((v) => v.sprigs), x, y)) this.#sounds.leaves(this.#look);
    if (n) this.#loop.wake();
  }
}
const ROUND = 80;
/** The front of the drawer that was pulled out, with its knob, to the left of what is in it. */
function front(g: Brush, h: number, tone: Tone): void {
  g.save();
  g.shadowColor = 'rgba(12,5,2,.65)';
  g.shadowBlur = 20;
  g.shadowOffsetX = -4;
  g.shadowOffsetY = 10;
  const wood = g.createLinearGradient(-34, 0, 0, 0);
  [tone.edge, tone.bark[0], tone.bark[2]].forEach((c, i) => wood.addColorStop([0, 0.3, 1][i], c));
  g.fillStyle = wood;
  trace(g, boardShape(-34, -15, 32, h + 30));
  g.fill();
  g.restore();
  knob(g, -36, h / 2, 12);
}
