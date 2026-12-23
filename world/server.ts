// The server: lets the world run, sends the news to every open page, and takes words from them. What happens is decided
// in run.ts and the files it uses; here are only the clock, the network and the saving.
import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { check } from '../shared/check.ts';
import { Word } from '../shared/messages.ts';
import type { Answer, Health, News } from '../shared/messages.ts';
import { changeSetting } from '../shared/settings.ts';
import type { Settings } from '../shared/settings.ts';
import { mayListenOn, sendFile } from '../tools/serve.ts';
import { Door } from './door.ts';
import { Life } from './life.ts';
import { drop, giveThing, moveThing, ownerWatches, pet, pickUp, poke, somebodyLooks } from './owner.ts';
import { advance } from './run.ts';
import { DAY, MINUTE } from './state.ts';
import type { World } from './state.ts';
import type { Store } from './store.ts';
import { linesFor } from './tell.ts';
import { welcome } from './welcome.ts';

/** The world runs this much ahead of the clock, so that the news of an act is there before the act begins. */
const AHEAD = 250;
const KEEP = 500; // news that a page can still ask for after its connection was gone for a moment
const PAGES = 40;

type Page = { id: string; may: 'act' | 'look'; visible: boolean; line: ServerResponse | null; since: number };
export type Options = {
  port: number;
  address: string;
  names?: string[]; // other names this machine has, for instance in Tailscale
  store: Store;
  world: World;
  clock?: () => number;
  offset?: (at: number) => number; // minutes that the clock on the wall is ahead of UTC
  onScene?: (life: Life) => Life['onScene'];
  patience?: number; // how long a page may be gone before it counts as gone, in ms
};

export class WorldServer {
  life: Life;
  door: Door;
  store: Store;
  http: http.Server;
  options: Options;
  private pages = new Map<string, Page>();
  private sent: News[] = [];
  private timer: NodeJS.Timeout | undefined;
  private savedAt = 0;
  private lastPage = 0;
  private lastLine = 0;
  private clock: () => number;
  private patience: number;

  constructor(options: Options) {
    const { address, store, world } = options;
    if (!mayListenOn(address)) throw new Error('the server listens on one address of this machine, not on all of them');
    this.options = options;
    this.store = store;
    this.clock = options.clock ?? Date.now;
    this.patience = options.patience ?? 15_000;
    this.life = new Life(world);
    this.life.onScene = options.onScene?.(this.life) ?? null;
    this.door = new Door(store.folder, []);
    this.http = http.createServer((ask, answer) => {
      this.answer(ask, answer).catch((error) => {
        console.error(`${ask.method} ${ask.url?.split('?')[0]} went wrong:`, error);
        if (!answer.headersSent) answer.writeHead(500);
        answer.end();
      });
    });
    world.count.news += 1000; // pages from before a restart hold numbers that were never saved: do not give them out twice
    // Whoever was watching when the server stopped is not watching any more. The last save is the best guess for when.
    if (world.owner.watching) ownerWatches(this.life, false);
    somebodyLooks(this.life, false);
    for (const c of world.creatures) store.keepRecord(c.id, world.now, c.record);
  }

  async start(): Promise<number> {
    this.tick(); // catches up with the time that the server was not running
    this.save();
    await new Promise<void>((ok, fail) => this.http.once('error', fail).listen(this.options.port, this.options.address, ok));
    const { port } = this.http.address() as { port: number };
    const names = [this.options.address, ...(this.options.names ?? []), ...(/^127\./.test(this.options.address) ? ['localhost'] : [])];
    this.door.hosts = new Set(names.map((n) => `${n.toLowerCase()}:${port}`));
    this.run();
    return port;
  }
  /** While somebody looks: ten times a second. Otherwise once a minute, which gives the same life with less work. */
  private run(): void {
    clearTimeout(this.timer);
    const looked = [...this.pages.values()].some((p) => p.line);
    this.timer = setTimeout(() => {
      try {
        this.tick();
      } catch (error) {
        console.error('the world stumbled:', error); // try again in a moment rather than stop
      }
      this.run();
    }, looked ? 100 : MINUTE);
  }
  tick(): void {
    const now = this.clock();
    this.forgetPages(now);
    this.life.world.offset = this.options.offset?.(now) ?? -new Date(now).getTimezoneOffset();
    advance(this.life, now + AHEAD);
    this.send();
    if (now - this.lastLine > 20_000) {
      this.lastLine = now;
      for (const p of this.pages.values()) p.line?.write(': still here\n\n'); // so that nobody in between hangs up
    }
    if (now - this.savedAt > 10_000) this.save();
    const wall = new Date(now + this.life.world.offset * MINUTE); // read with the UTC functions, it shows the wall clock
    if (wall.getUTCHours() >= 4 && !this.copied(wall.toISOString().slice(0, 10))) this.save();
  }
  private copiedDay = '';
  private copied(day: string): boolean {
    if (this.copiedDay === day) return true;
    this.copiedDay = day;
    try {
      this.store.copy(day);
    } catch (error) {
      console.error('the nightly copy did not work:', error);
    }
    return false;
  }
  save(): void {
    const { life } = this;
    this.savedAt = this.clock();
    const events = life.events;
    this.store.save(life.world, events);
    life.events = []; // only now: if saving failed, they are tried again
  }
  async stop(): Promise<void> {
    clearTimeout(this.timer);
    this.save();
    for (const p of this.pages.values()) p.line?.end();
    this.http.closeAllConnections();
    await new Promise((ok) => this.http.close(ok));
    this.store.close();
  }

  // ---- news ----------------------------------------------------------------------------------------------------------

  private send(): void {
    const { news } = this.life;
    if (!news.length) return;
    this.life.news = [];
    this.sent.push(...news);
    if (this.sent.length > KEEP) this.sent.splice(0, this.sent.length - KEEP);
    for (const p of this.pages.values()) {
      if (!p.line) continue;
      if (p.line.writableLength > 2_000_000) p.line.destroy(); // a page that has stopped listening; it will come back
      else p.line.write(news.map((n) => say(n, p)).join(''));
    }
  }
  private connect(ask: IncomingMessage, answer: ServerResponse): void {
    const may = this.door.isOwner(ask) ? 'act' : 'look';
    if ([...this.pages.values()].filter((p) => p.line).length >= PAGES) return void answer.writeHead(503).end();
    this.tick(); // up to this moment, also if nobody was looking until now
    // The number we send with the news also carries the name of the page: "1234.page-7". So a page that comes back is known.
    const [, number, id] = /^(\d+)\.(page-\d+-[a-z0-9]+)$/.exec(String(ask.headers['last-event-id'] ?? '')) ?? [];
    const known = this.pages.get(id ?? '');
    const missed = known && known.may === may && this.missedSince(Number(number));
    const page: Page = known && missed ? known : { id: `page-${++this.lastPage}-${Math.random().toString(36).slice(2, 8)}`, may, visible: false, line: null, since: 0 };
    page.line?.end();
    page.line = answer;
    this.pages.set(page.id, page);
    answer.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' });
    answer.write('retry: 2000\n\n');
    answer.write((missed || [welcome(this.life.world, page.id, may, this.clock())]).map((n) => say(n, page)).join(''));
    answer.on('close', () => {
      if (page.line !== answer) return;
      page.line = null;
      page.since = this.clock();
    });
    this.run();
  }
  /** Everything after this number, or null if we do not have all of it any more. */
  private missedSince(number: number): News[] | null {
    const first = this.sent[0]?.number ?? Infinity, last = this.life.world.count.news;
    if (number === last) return [];
    return number >= first - 1 && number < last ? this.sent.filter((n) => n.number > number) : null;
  }

  // ---- attention -----------------------------------------------------------------------------------------------------

  private forgetPages(now: number): void {
    for (const p of this.pages.values()) if (!p.line && now - p.since > this.patience) this.pages.delete(p.id);
    this.attention();
  }
  /** Only the owner's open and visible pages are attention. A page that reloads is still there. */
  private attention(): void {
    const pages = [...this.pages.values()].filter((p) => p.visible);
    ownerWatches(this.life, pages.some((p) => p.may === 'act'));
    somebodyLooks(this.life, pages.length > 0);
  }

  // ---- requests ------------------------------------------------------------------------------------------------------

  private async answer(ask: IncomingMessage, answer: ServerResponse): Promise<void> {
    const url = new URL(ask.url ?? '/', 'http://here');
    answer.setHeader('x-content-type-options', 'nosniff');
    answer.setHeader('referrer-policy', 'no-referrer');
    answer.setHeader('content-security-policy', "frame-ancestors 'none'"); // nobody may put our page inside theirs
    if (!this.door.knows(ask)) return void answer.writeHead(421, { 'content-type': 'text/plain' }).end('Nobody of that name lives here.');
    if (ask.method === 'POST' && url.pathname === '/tell') return this.tell(ask, answer);
    if (ask.method !== 'GET' && ask.method !== 'HEAD') return void answer.writeHead(405).end();
    switch (url.pathname) {
      case '/': return void answer.writeHead(302, { location: '/home/' }).end();
      case '/owner': return this.door.letIn(url.searchParams.get('key'), answer);
      case '/news': return ask.method === 'GET' ? this.connect(ask, answer) : void answer.writeHead(405).end();
      case '/settings': return this.door.isOwner(ask) ? json(answer, 200, this.life.world.settings) : json(answer, 403, no('only the owner sees the settings'));
      case '/health': return this.door.isOwner(ask) ? json(answer, 200, this.health()) : json(answer, 403, no('only the owner sees this'));
      default: return sendFile(ask.url ?? '/', answer);
    }
  }
  health(): Health {
    // No model is asked yet, so nothing is spent and nobody is resting. `mind/` will fill these in.
    return { now: Math.round(this.clock()), lastBackup: this.store.lastCopy(), spentThisMonth: 0, spentToday: 0, modelErrorsToday: 0, resting: [], eggsInReserve: 0 };
  }
  private async tell(ask: IncomingMessage, answer: ServerResponse): Promise<void> {
    if (!this.door.fromOurPage(ask)) return json(answer, 403, no('this word did not come from our own page'));
    if (!/^application\/json\s*(;|$)/i.test(ask.headers['content-type'] ?? '')) return json(answer, 415, no('a word is sent as application/json'));
    const text = await body(ask, 10_000);
    if (text === null) return json(answer, 413, no('that is too long'));
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return json(answer, 400, no('that is not JSON'));
    }
    const word = check(Word, data);
    if (!word.ok) return json(answer, 400, no(word.problems.join('; ').slice(0, 200)));
    const page = this.pages.get(word.value.page);
    if (!page) return json(answer, 409, no('this page is not known any more; connect to /news again'));
    // What counts is the cookie that comes with this word, not only what the page was once allowed.
    if (word.value.kind !== 'watching' && !(page.may === 'act' && this.door.isOwner(ask))) return json(answer, 403, no('only the owner may do things here'));
    this.tick();
    const reply = this.hear(word.value, page);
    this.send();
    this.save();
    return json(answer, 200, reply);
  }
  private hear(word: Word, page: Page): Answer {
    const { life } = this;
    switch (word.kind) {
      case 'watching':
        page.visible = word.visible;
        this.attention();
        return yes;
      case 'pick-up': return pickUp(life, word.who);
      case 'drop': return drop(life, word.who, word.at);
      case 'pet': return pet(life, word.who);
      case 'poke': return poke(life, word.who);
      case 'move-thing': return moveThing(life, word.thing, word.at);
      case 'give-thing': return giveThing(life, word.thing, word.to);
      case 'open-egg': return no('there is no egg that is ready');
      case 'say-goodbye': return no('saying goodbye comes in a later round');
      case 'what-happened': return { ok: true, lines: this.whatHappened(word.who) };
      case 'change-setting': return this.change(word.path, word.to);
    }
  }
  private whatHappened(who?: string): string[] {
    this.save(); // so that the last few seconds are in it
    const { life } = this;
    const name = (id?: string) => life.creature(id)?.record.name ?? life.thing(id)?.record.name ?? id;
    const recent = this.store.latest(300, who).filter((e) => life.world.now - e.when < DAY && !['felt', 'thing-put'].includes(e.kind));
    return linesFor(recent, name).slice(-12).map((l) => l.slice(0, 300));
  }
  private change(path: string, to: unknown): Answer {
    const { world } = this.life, next = changeSetting(world.settings, path, to);
    if (!next.ok) return no(next.problems.join('; ').slice(0, 200));
    const was = at(world.settings, path);
    world.settings = next.value;
    this.store.settingChanged(this.clock(), path, was, to);
    if (path.startsWith('feel.')) this.life.tell({ kind: 'feel', feel: next.value.feel });
    // The hours of the night have moved: whoever sleeps looks at the clock again.
    if (path.startsWith('world.night')) for (const c of world.creatures) if (c.stance === 'sleep') c.freeAt = Math.min(c.freeAt, this.life.night ? this.life.nextTime(next.value.world.nightTo) : world.now + 2000);
    if (path === 'pace.sceneMinutes') world.later = world.later.filter((l) => l.kind !== 'ask-scene'); // the next one is planned anew
    return yes;
  }
}

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });
const at = (settings: Settings, path: string): unknown => path.split('.').reduce((group: any, key) => group[key], settings);
const say = (news: News, page: Page) => `id: ${news.number}.${page.id}\ndata: ${JSON.stringify(news)}\n\n`;
function json(answer: ServerResponse, status: number, value: unknown): void {
  answer.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(value));
}
/** The whole text of a request, or null if it is longer than it should be. */
async function body(ask: IncomingMessage, most: number): Promise<string | null> {
  const parts: Buffer[] = [];
  let long = 0;
  for await (const part of ask as AsyncIterable<Buffer>) {
    long += part.length;
    if (long <= most) parts.push(part); // the rest is read and thrown away, so that our refusal still gets through
    if (long > 100 * most) return null;
  }
  return long > most ? null : Buffer.concat(parts).toString('utf8');
}
