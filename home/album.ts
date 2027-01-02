// See it again: the button, the panel with the moments of the last days, and playing one of them. What is kept, and which
// five of a day, the server has decided (world/album.ts). The owner's page only.
//
// While one is watched, the page is fed from what was kept instead of from the server (replay.ts), and everything that
// comes from the server meanwhile is dropped. When it ends, the page asks how things are now, as after a pause.
import { check } from '../shared/check.ts';
import type { Stage } from '../shared/drawing.ts';
import { News } from '../shared/messages.ts';
import { MomentsNow, Playback } from '../shared/moments.ts';
import type { MomentCard, MomentWord } from '../shared/moments.ts';
import { replay } from './replay.ts';
import type { Room } from './room.ts';
import { element } from './settings-form.ts';

const DAYS = 5;
const ASK_EVERY = 60_000;
const AFTER = 3500; // ms that the last picture is played on after its last news
const LEAST = 8000; // a quiet picture has no news at all, and is looked at for a while
const REMEMBER = 1600; // ms that the first picture stands in its old colours before the moment begins
const FADES = 1000; // ms that the old colours take to come back at the end, before the picture stops
const BIG = ['hatching', 'form', 'matching', 'farewell', 'room', 'first'];

export type AlbumHost = {
  room: Room;
  stage: Stage;
  /** Other panels go away. */
  closeOthers(): void;
  /** From now on the room is fed by a kept moment, which begins at once. */
  begin(): void;
  /** The first news of it has arrived: look at these, wherever they are. */
  look(cast: string[]): void;
  /** The moment begins so many ms after its first picture. */
  holds(ms: number): void;
  /** The moment goes so many times as fast from now on. */
  speed(rate: number): void;
  /** Back to how things are now. */
  end(): void;
};

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class Album {
  #host: AlbumHost;
  #now: MomentsNow | null = null;
  #replay: ReturnType<typeof replay> | null = null;
  #rate = 1; // how fast the one that is watched goes
  #left = { ms: 0, since: 0 }; // until its end, in its own time, as it was at `since`
  #done: ReturnType<typeof setTimeout> | undefined;
  #one: MomentCard | null = null;
  #stops: ReturnType<typeof setTimeout>[] = [];
  /** It is over and the picture stands: the page draws no new one. */
  still = false;
  /** New since the panel was opened the last time: kept while it is open, so that one can see which they are. */
  #fresh = new Set<string>();
  #told = 0; // how many new ones have been spoken of
  /**
   * Whether the page was the owner's before a kept moment was played (I17). A kept moment comes with its own welcome, which
   * says "only look"; until the home's next welcome the room still says so, and the Album, opened from the moment, closed
   * itself again. Forgotten once the room says "act" again.
   */
  #was: Room['may'] | null = null;

  constructor(host: AlbumHost) {
    this.#host = host;
    at('album-open').addEventListener('click', () => (at('album').hidden ? void this.open() : this.close()));
    at('album-says').addEventListener('click', () => void this.open());
    at('album-close').addEventListener('click', () => this.close());
    at('moment-back').addEventListener('click', () => this.stop());
    // Back to the list the moment was picked from, not all the way home.
    at('moment-album').addEventListener('click', () => (this.stop(), void this.open()));
    at('moment-fast').addEventListener('click', () => this.#faster(this.#rate === 1 ? 2 : 1));
    at('moment-again').addEventListener('click', () => this.#one && void this.watch(this.#one));
    at('moment-keep').addEventListener('click', () => this.#one && void this.#keep(this.#one, at('moment-keep')));
    addEventListener('keydown', (e) => e.key === 'Escape' && (this.watching ? this.stop() : this.close()));
    setInterval(() => !document.hidden && void this.ask(), ASK_EVERY);
    document.addEventListener('visibilitychange', () => !document.hidden && void this.ask());
  }
  get watching(): boolean {
    return !!this.#one;
  }

  // ---- what there is ----
  /** Asks the server. Not for somebody who only looks, and not while one is watched (the room is then of another time). */
  async ask(): Promise<void> {
    if (this.watching) return;
    const button = at('album-open');
    if (this.#host.room.may === 'act') this.#was = null;
    if ((this.#was ?? this.#host.room.may) !== 'act') {
      this.#now = null;
      button.hidden = true;
      this.close();
      return;
    }
    try {
      const reply = await fetch('/moments', { signal: AbortSignal.timeout(8000) });
      if (!reply.ok) return;
      const read = check(MomentsNow, await reply.json());
      if (!read.ok) return void console.warn('moments that cannot be understood:', read.problems);
      this.#now = read.value;
    } catch {
      return; // the home cannot be reached: the page says so already
    }
    button.hidden = false;
    this.#badge();
    if (!at('album').hidden) this.#draw();
  }
  /** A number on the button, for what you have probably missed, and once a few words beside it. */
  #badge(): void {
    const news = this.#now!.moments.filter((m) => m.fresh && (m.away || BIG.includes(m.kind)));
    const count = at('album-count'), says = at('album-says');
    count.textContent = news.length ? String(news.length) : '';
    at('album-open').classList.toggle('more', !!news.length);
    at('album-open').setAttribute('aria-label', news.length ? `See it again: ${news.length} new` : 'See it again');
    if (news.length > this.#told) {
      says.textContent = 'New memory!';
      says.classList.add('shown');
      setTimeout(() => says.classList.remove('shown'), 7000);
    }
    this.#told = news.length;
  }

  // ---- the panel ----
  async open(): Promise<void> {
    this.#host.closeOthers();
    at('album').hidden = false;
    at('album-open').setAttribute('aria-expanded', 'true');
    at('album-says').classList.remove('shown');
    this.#draw();
    await this.ask();
    if (at('album').hidden || !this.#now) return;
    // Now they have been looked at.
    for (const m of this.#now.moments) if (m.fresh) this.#fresh.add(m.id);
    this.#draw();
    await this.#say({ kind: 'looked' });
    this.#now.moments.forEach((m) => (m.fresh = false));
    this.#badge();
  }
  close(): void {
    if (at('album').hidden) return;
    at('album').hidden = true;
    at('album-open').setAttribute('aria-expanded', 'false');
    this.#fresh.clear();
  }
  #draw(): void {
    const list = at('album-list'), now = this.#now;
    at('album-trouble').textContent = now?.trouble ?? '';
    if (!now) return void list.replaceChildren(element('p', '', 'One moment…'));
    if (!now.moments.length) return void list.replaceChildren(element('p', '', 'Nothing yet. What happens in the next days can be seen here again.'));
    const recent = now.moments.filter((m) => m.day > now.today - DAYS), older = now.moments.filter((m) => m.day <= now.today - DAYS);
    const out: HTMLElement[] = [];
    let day = -1;
    for (const m of recent) {
      if (m.day !== day) out.push(element('h3', '', dayName((day = m.day), now.today)));
      out.push(this.#card(m, now.today));
    }
    if (older.length) out.push(element('h3', '', 'Kept'), ...older.map((m) => this.#card(m, now.today)));
    list.replaceChildren(...out);
    this.#faces();
  }
  #card(m: MomentCard, today: number): HTMLElement {
    const box = element('article', 'moment');
    const picture = element('button', `picture ${sky(m)}`);
    picture.type = 'button';
    picture.setAttribute('aria-label', `Watch: ${m.line}`);
    for (const face of m.faces.slice(0, 4)) {
      const img = Object.assign(element('img'), { alt: face.record.name });
      img.dataset.record = JSON.stringify(face.record);
      picture.append(img);
    }
    picture.append(element('i', '', '▶'));
    if (this.#fresh.has(m.id) || m.fresh) picture.append(element('b', '', 'New'));
    picture.addEventListener('click', () => void this.watch(m));
    const when = new Date(m.at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
    const about = element('p', 'when', `${m.day > today - DAYS ? when : `${date(m.day)}, ${when}`}${m.away ? ' · while you were away' : ''}`);
    const keep = element('button', 'keep');
    keep.type = 'button';
    showKept(keep, m.kept);
    keep.addEventListener('click', () => void this.#keep(m, keep));
    box.append(picture, element('p', 'line', m.line), about, keep);
    return box;
  }
  /** One picture at a time, so that a phone stays quick: each is drawn from the record, as whoever it was looked then. */
  #faces(): void {
    const next = at('album-list').querySelector<HTMLImageElement>('img[data-record]');
    if (!next || at('album').hidden) return;
    const src = this.#host.stage.figure(JSON.parse(next.dataset.record!), 128);
    if (src) {
      next.src = src;
      delete next.dataset.record;
    }
    setTimeout(() => this.#faces(), src ? 30 : 300);
  }

  async #keep(m: MomentCard, button: HTMLElement): Promise<void> {
    const on = !m.kept;
    // Letting go of an old one cannot be taken back: a second tap is asked for.
    if (!on && !m.stays && !button.classList.contains('sure')) {
      button.classList.add('sure');
      button.textContent = 'Sure? It will be gone';
      return;
    }
    const answer = await this.#say({ kind: 'keep', id: m.id, on });
    if (!answer.ok) return void (button.textContent = answer.why ?? 'That did not work');
    m.kept = on;
    showKept(button, on);
    for (const other of this.#now?.moments ?? []) if (other.id === m.id) other.kept = on;
    if (!on && !m.stays && this.#now) this.#now.moments = this.#now.moments.filter((x) => x.id !== m.id);
    if (!at('album').hidden) this.#draw();
  }
  async #say(word: MomentWord): Promise<{ ok: boolean; why?: string }> {
    try {
      const reply = await fetch('/moments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(word), signal: AbortSignal.timeout(8000) });
      return await reply.json();
    } catch {
      return { ok: false, why: 'The home cannot be reached' };
    }
  }

  // ---- watching one ----
  async watch(m: MomentCard): Promise<void> {
    let news: News[] = [];
    let why = 'The home cannot be reached at the moment.';
    try {
      const reply = await fetch(`/moment?id=${encodeURIComponent(m.id)}`, { signal: AbortSignal.timeout(10_000) });
      const read = check(Playback, await reply.json());
      if (read.ok) ({ news, why = why } = read.value);
      else why = 'This one cannot be played any more.';
    } catch {}
    if (news[0]?.kind !== 'welcome') return this.#cannot(m, why);
    if (!this.watching) this.#was = this.#host.room.may; // "Once more" plays it again from within: the room says "look" by then
    this.#end();
    this.close();
    this.#one = m;
    try {
      this.#play(m, news);
    } catch (error) {
      console.error('a kept moment could not be played:', error);
      this.stop();
      this.#cannot(m, 'This one cannot be played any more.');
    }
  }
  #play(m: MomentCard, news: News[]): void {
    document.body.classList.add('watching', 'remembering');
    at('moment').hidden = false;
    at('moment-line').textContent = m.line;
    at('moment-day').textContent = this.#now ? dayName(m.day, this.#now.today) : '';
    at('moment-again').hidden = true;
    at('moment-fast').hidden = false;
    showKept(at('moment-keep'), m.kept);
    this.#host.begin();
    let began = false;
    this.#replay = replay({ about: m.line.slice(0, 200), news }, {
      news: (one) => {
        if (one.kind === 'welcome' && began) return this.#finished();
        this.#host.room.hear(one);
        if (one.kind !== 'welcome') return;
        began = true;
        this.#host.holds(REMEMBER);
        this.#host.look(m.faces.map((f) => f.id));
        this.#stops.push(setTimeout(() => document.body.classList.remove('remembering'), REMEMBER / this.#rate));
      },
      away: () => {},
    }, { may: 'look', pause: 60_000, hold: REMEMBER, rate: this.#rate });
    this.#endsIn(REMEMBER + Math.max(LEAST, news.at(-1)!.when - news[0].when + AFTER));
  }
  #endsIn(ms: number): void {
    clearTimeout(this.#done);
    this.#left = { ms, since: performance.now() };
    this.#done = setTimeout(() => this.#finished(), ms / this.#rate);
  }
  #faster(rate: number): void {
    const gone = (performance.now() - this.#left.since) * this.#rate;
    this.#rate = rate;
    at('moment-fast').setAttribute('aria-pressed', String(rate !== 1));
    this.#host.speed(rate);
    if (!this.#replay) return;
    this.#replay.speed(rate);
    this.#endsIn(Math.max(0, this.#left.ms - gone));
  }
  /** Its end: the old colours come back, the picture stops, and stays until you say what now. */
  #finished(): void {
    this.#end();
    document.body.classList.add('remembering');
    this.#stops.push(setTimeout(() => (this.still = true), FADES));
    at('moment-again').hidden = false;
    at('moment-fast').hidden = true;
  }
  #end(): void {
    this.#replay?.close();
    this.#replay = null;
    clearTimeout(this.#done);
    this.#stops.forEach(clearTimeout);
    this.#stops = [];
    this.still = false;
  }
  stop(): void {
    if (!this.watching) return;
    this.#end();
    this.#one = null;
    this.#faster(1); // home goes at its own pace
    document.body.classList.remove('watching', 'remembering');
    at('moment').hidden = true;
    this.#host.end();
  }
  #cannot(m: MomentCard, why: string): void {
    at('album-trouble').textContent = `${m.line}: ${why}`;
    if (at('album').hidden) void this.open();
  }
}

function showKept(button: HTMLElement, kept: boolean): void {
  button.classList.remove('sure');
  button.textContent = kept ? '★ Kept' : '☆ Keep';
  button.setAttribute('aria-pressed', String(kept));
}
/** `day` counts days of the home since 1970. */
const date = (day: number) => new Date(day * 86_400_000).toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayName = (day: number, today: number) => (day === today ? 'Today' : day === today - 1 ? 'Yesterday' : day > today - 7 ? new Date(day * 86_400_000).toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' }) : date(day));
/** The colour behind the little figures: the light of that hour, or the cave. */
const sky = (m: MomentCard) => (m.cave ? 'cave' : m.hour < 6 || m.hour >= 21 ? 'night' : m.hour < 9 ? 'morning' : m.hour >= 17 ? 'evening' : 'day');
