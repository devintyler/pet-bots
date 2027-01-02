// The server: lets the world run, sends the news to every open page, and takes words from them. What happens is decided
// in run.ts and the files it uses; here are only the clock, the network and the saving.
import { answer } from './questions.ts';
import { goHome, treeNow } from './tree.ts';
import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { check } from '../shared/check.ts';
import type { EventKind, WorldEvent } from '../shared/event.ts';
import { SHOP } from '../shared/shop.ts';
import { DREAM } from '../shared/together.ts';
import { Word } from '../shared/messages.ts';
import type { Answer, Health, News } from '../shared/messages.ts';
import { areaAt } from '../shared/place.ts';
import { changeSetting } from '../shared/settings.ts';
import type { Settings } from '../shared/settings.ts';
import type { Situation } from '../shared/scene.ts';
import type { Mind } from '../mind/mind.ts';
import type { Talker } from '../mind/talk.ts';
import type { Chooser } from '../mind/room.ts';
import { asksWhy, toldWhy, wantsWhy } from './choosing.ts';
import { openRoom } from './ceremony.ts';
import { TREE } from '../shared/tree.ts';
import { answered as talkAnswered, talk, talksNow } from './talk.ts';
import { tapped } from './rhythm.ts';
import type { TalkMoment } from '../mind/prompts/talk.ts';
import { catchUp } from '../mind/ready.ts';
import { answered, ponder, questionOut, tendKept } from './answers.ts';
import { dreamsOf } from './dreams.ts';
import type { Incubator } from '../studio/incubator.ts';
import type { Shelf } from '../studio/shelf.ts';
import type { Tailor } from '../studio/tailor.ts';
import { mayListenOn, sendFile } from '../tools/serve.ts';
import { happeningDue, storiesToTell, storyLine } from './away.ts';
import { brush } from './care.ts';
import { buy, hasShop, sparksSwitched, takeSpark, tendShop, forNest } from './shop.ts';
import { answerWish, keepThing, openPresent, tossThing, shelveThing } from './baskets.ts';
import { tryHeart } from './moment.ts';
import { heartsNow, seen, setHeartsOf, togetherNow } from './bonds.ts';
import { Minds } from './mind.ts';
import { stage } from './staged.ts';
import { isStaged } from '../shared/staged.ts';
import type { StageAsk } from '../shared/staged.ts';
import { Door } from './door.ts';
import { LONGEST, Password } from './password.ts';
import { OwnDevices } from './tailscale.ts';
import { Album } from './album.ts';
import { MomentWord } from '../shared/moments.ts';
import { atHome, nestOf, openEgg, tellEgg, tendNest } from './eggs.ts';
import { formsNow, tendForms, tryForm } from './forms.ts';
import { answerForm, wear } from './wardrobe.ts';
import { sayGoodbye, whoLeft } from './farewell.ts';
import { showGrowth } from './growth.ts';
import { Life } from './life.ts';
import { between, one } from './luck.ts';
import { drop, giveThing, heldOver, letGoOf, moveThing, ownerWatches, pet, pickUp, poke, somebodyLooks } from './owner.ts';
import { advance } from './run.ts';
import { situationNow, startScene } from './scenes.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature, World } from './state.ts';
import { Refused } from './store.ts';
import type { Store } from './store.ts';
import { linesFor, sentence } from './tell.ts';
import { newsFor } from './called.ts';
import { rename, tuneVoice } from './own.ts';
import { APPROVED } from '../mind/prompts/approved.ts';
import { giveName, namesSaid } from './names.ts';
import { say, sayingNow } from './saying.ts';
import { gust, touch } from './touched.ts';
import { lookedAt } from './looked.ts';
import { welcome } from './welcome.ts';
import { helpToast } from './toasting.ts';
import { TodoWord } from '../shared/todo.ts';
import { DOCS, Inbox, readLists } from './todo.ts';

/** The world runs this much ahead of the clock, so that the news of an act is there before the act begins. */
const AHEAD = 250;
const KEEP = 500; // news that a page can still ask for after its connection was gone for a moment
const PAGES = { act: 20, look: 30 }; // open at once. Counted apart, so that guests can never lock the owner out
const PIECE = 40; // ms: missed time is worked out in pieces of this length, and between them pages get their files
/** Concerns everybody, whoever's card you have opened. */
const BIG: EventKind[] = ['hatched', 'left', 'wrapped', 'turned', 'matched', 'unmatched'];

type Page = { id: string; may: 'act' | 'look'; visible: boolean; active?: boolean; area?: string; line: ServerResponse | null; since: number; said?: number; waits?: boolean }; // area: which one it shows. said: when it told so. waits: for its welcome
export type ServerOptions = {
  port: number;
  address: string;
  also?: string[]; // more addresses of this machine to listen on, for instance its Tailscale one
  names?: string[]; // other names this machine has, for instance in Tailscale
  store: Store;
  world: World;
  clock?: () => number;
  offset?: (at: number) => number; // minutes that the clock on the wall is ahead of UTC
  onScene?: (life: Life) => Life['onScene'];
  mind?: Mind; // writes the scenes and looks back at night. Without one there are only habits
  talk?: Talker; // answers when you talk with one at nine hearts (talk.ts). Without one nobody talks: `--paid talk`, or a test home
  chooser?: Chooser; // says why a creature takes the colour of its room (choosing.ts). Without one the words are code's own: `--paid rooms`, or a test home
  away?: boolean; // it may also write what happens while nobody watches
  wishes?: boolean; // it may think up things to wish for
  shelf?: Shelf; // finished eggs for the nest
  incubator?: Incubator; // makes new ones. IT SPENDS MONEY, so it is there only if the owner asked for it
  tailor?: Tailor; // draws new forms. IT SPENDS MONEY too, and without it nobody transforms
  spending?: () => Omit<Health, 'now' | 'lastBackup' | 'eggsInReserve'>;
  patience?: number; // how long a page may be gone before it counts as gone, in ms
  testHearts?: boolean; // "Set hearts" in the admin panel. ONLY for a test home: main.ts allows it only with `--test-hearts`, its own data folder and nothing paid
  devices?: OwnDevices; // who counts as the owner's own Tailscale device (tests give a pretend one)
  docs?: string; // where the two lists of the To do page are; docs/ of this checkout
};

export class WorldServer {
  life: Life;
  door: Door;
  password: Password;
  devices: OwnDevices;
  album: Album;
  inbox: Inbox;
  store: Store;
  http: http.Server;
  private more: http.Server[] = []; // listening on the `also` addresses
  private again: NodeJS.Timeout[] = [];
  options: ServerOptions;
  private pages = new Map<string, Page>();
  private sent: News[] = [];
  private timer: NodeJS.Timeout | undefined;
  private savedAt = 0;
  private lastPage = 0;
  private lastLine = 0;
  private tendedAt = -Infinity;
  private thinking = new Set<Promise<void>>(); // questions to a model that are still open
  private ready = false; // the missed time is worked out: from now on the world keeps up with the clock
  private stopping = false;
  notSaved: Health['notSaved']; // saving fails since then, and why
  private clock: () => number;
  private patience: number;

  constructor(options: ServerOptions) {
    const { address, store, world } = options;
    if (!mayListenOn(address)) throw new Error('the server listens on one address of this machine, not on all of them');
    this.options = options;
    this.store = store;
    this.clock = options.clock ?? Date.now;
    this.patience = options.patience ?? 15_000;
    this.life = new Life(world);
    this.life.onScene = options.mind ? (situation) => this.meanwhile(this.askMind(situation)) : (options.onScene?.(this.life) ?? null);
    this.life.asksWhy = !!options.chooser;
    this.life.onHatched = this.life.onGrown = (c) => store.keepRecord(c.id, world.now, c.record);
    this.door = new Door(store.folder, []);
    this.password = new Password(store.folder, this.clock);
    this.devices = options.devices ?? new OwnDevices(store.folder);
    this.album = new Album(store.folder, this.life);
    this.inbox = new Inbox(store.folder, this.clock);
    this.http = this.listener();
    if (!(options.also ?? []).every(mayListenOn)) throw new Error('the server listens on named addresses of this machine, not on all of them');
    world.count.news += 1000; // pages from before a restart hold numbers that were never saved: do not give them out twice
    // Whoever was watching when the server stopped is not watching any more. The last save is the best guess for when.
    if (world.owner.watching) ownerWatches(this.life, false);
    somebodyLooks(this.life, false);
    for (const c of world.creatures) {
      store.keepRecord(c.id, world.now, c.record);
      c.came ??= store.firstSeen(c.id) ?? world.now; // older worlds do not know
    }
  }

  private listener(): http.Server {
    return http.createServer((ask, answer) => {
      this.answer(ask, answer).catch((error) => {
        console.error(`${ask.method} ${ask.url?.split('?')[0]} went wrong:`, error);
        if (!answer.headersSent) answer.writeHead(500);
        answer.end();
      });
    });
  }
  /**
   * The further addresses, on the same port. One may not be there yet (Tailscale comes up after the home network), so a
   * failure is noted and tried again, and never stops the home.
   */
  private async listenAlso(address: string, port: number): Promise<void> {
    const server = this.listener();
    this.more.push(server);
    await new Promise<void>((ok) => {
      server.on('error', (error) => {
        console.error(`not listening on ${address}:${port} yet:`, error.message);
        if (!this.stopping) this.again.push(setTimeout(() => server.listen(port, address), 30 * SECOND).unref());
        ok();
      });
      server.once('listening', ok);
      server.listen(port, address);
    });
  }

  async start(): Promise<number> {
    // First the port, and only then the world: if we cannot run, nothing has changed. And pages open right away.
    await new Promise<void>((ok, fail) => this.http.once('error', fail).listen(this.options.port, this.options.address, ok)).catch((error) => {
      throw error.code === 'EADDRINUSE' ? new Refused(`Port ${this.options.port} on ${this.options.address} is in use by another program. Is the home running already?`) : error;
    });
    const { port } = this.http.address() as { port: number };
    const names = [this.options.address, ...(this.options.also ?? []), ...(this.options.names ?? []), ...(/^127\./.test(this.options.address) ? ['localhost'] : [])];
    this.door.hosts = new Set(names.map((n) => `${n.toLowerCase()}:${port}`));
    for (const address of this.options.also ?? []) await this.listenAlso(address, port);
    await this.catchUp();
    if (this.stopping) return port;
    this.album.listen(); // only now: what was caught up on, nobody saw
    this.tick();
    this.save();
    this.ready = true;
    for (const p of this.pages.values()) if (p.waits) this.greet(p);
    this.run();
    return port;
  }
  /** Works out the time that the server was not running. Whoever opens the page meanwhile sees it loading until this is done. */
  private async catchUp(): Promise<void> {
    const { life } = this, w = life.world;
    while (!this.stopping) {
      const now = this.clock(), until = performance.now() + PIECE;
      w.offset = this.offset(now);
      while (w.now < now && performance.now() < until) advance(life, Math.min(now, w.now + 5 * MINUTE));
      life.news = []; // nobody saw the world before this: a page begins with a welcome
      if (w.now >= now) return;
      await new Promise((ok) => setImmediate(ok));
    }
  }
  private offset(now: number): number {
    return this.options.offset?.(now) ?? -new Date(now).getTimezoneOffset();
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
    this.life.world.offset = this.offset(now);
    advance(this.life, now + AHEAD);
    tendKept(this.life);
    ponder(this.life);
    this.album.tick(now);
    this.tendEggs(now);
    if (this.ready) tendForms(this.life, this.tailor);
    if (now - this.toldTogether > SECOND) this.tellTogether(now);
    if (now - this.toldMinds > SECOND / 4) {
      this.toldMinds = now;
      this.minds.update(this.life); // what those with nine hearts have on their minds, when it changes
    }
    this.send();
    if (now - this.lastLine > 20_000) {
      this.lastLine = now;
      for (const p of this.pages.values()) p.line?.write(': still here\n\n'); // so that nobody in between hangs up
    }
    if (now - this.savedAt > 10_000) this.save();
    if (this.options.mind?.nightIsDue && !this.notSaved) this.meanwhile(this.lookBack());
    if (this.options.mind && this.options.away && this.ready && happeningDue(this.life)) this.meanwhile(this.askAway());
    if (this.options.mind && this.options.wishes && this.ready && now >= this.wishAt) this.meanwhile(this.askWish(now));
    const chooses = this.options.chooser && this.ready && !this.choosing && !this.stopping ? wantsWhy(this.life) : null;
    if (chooses) this.meanwhile(this.askWhy(chooses));
    const wall = new Date(now + this.life.world.offset * MINUTE); // read with the UTC functions, it shows the wall clock
    if (wall.getUTCHours() >= 4 && !this.copied(wall.toISOString().slice(0, 10))) this.save();
  }

  private toldTogether = -Infinity;
  private toldMinds = -Infinity;
  private minds = new Minds();
  private together = '';
  private saying = '';
  private tree = '';
  /** Hearts, wishes and what is new, whenever any of it has changed. */
  private tellTogether(now: number): void {
    this.toldTogether = now;
    // What is left of your lines: it changes with a line, with the day and with the setting.
    const saying = sayingNow(this.life), left = JSON.stringify(saying);
    if (this.saying && left !== this.saying) this.life.tell({ kind: 'saying', ...saying });
    this.saying = left;
    const tree = treeNow(this.life), rooms = JSON.stringify(tree ?? null);
    if (tree && rooms !== this.tree) this.life.tell({ kind: 'tree', tree });
    this.tree = rooms;
    if (this.options.talk) this.tellTalks();
    const together = togetherNow(this.life), text = JSON.stringify(together);
    if (text === this.together) return;
    this.together = text;
    this.life.tell({ kind: 'together', together });
  }

  private talks = new Map<string, string>();
  /** Talking at nine hearts: the card of each one that can talk, whenever it has changed (also when a new day ends "tired"). */
  private tellTalks(): void {
    for (const t of talksNow(this.life)) {
      const text = JSON.stringify(t);
      if (this.talks.get(t.who) === text) continue;
      this.talks.set(t.who, text);
      this.life.tell({ kind: 'talk', talk: t });
    }
  }

  // ---- models and eggs: the world never waits for them ---------------------------------------------------------------

  /** Your line to one at nine hearts: refused, babbled to at once, or on its way to the model while it thinks. */
  private talkTo(who: string, words: string): Answer {
    const { answer, asks } = talk(this.life, who, words);
    if (asks) this.meanwhile(this.askTalk(who, asks, this.life.world.now));
    return answer;
  }
  private async askTalk(who: string, asks: TalkMoment, asked: number): Promise<void> {
    const talked = await this.options.talk!.answer(asks);
    if ('none' in talked) console.error(`talking: no answer (${talked.why})`);
    if (!this.http.listening) return;
    this.tick();
    talkAnswered(this.life, who, asked, talked);
    this.tellTogether(this.clock());
    this.send();
  }

  private choosing = false; // one question at a time
  /** Why it takes that colour for its room: asked ahead, once for each, while its room waits (choosing.ts). */
  private async askWhy(c: Creature): Promise<void> {
    this.choosing = true;
    try {
      const asks = asksWhy(this.life, c);
      if (!this.save()) return; // that it was asked has to be written down before it costs something
      const why = toldWhy(this.life, c.id, await this.options.chooser!.ask(asks));
      // An error, though the game goes on: what is only printed never reaches the log of the running game (deploy/pets-home.service).
      if (why) console.error(`a room's colour: plain words for ${c.id}: ${why}`);
    } finally {
      this.choosing = false;
    }
  }

  private meanwhile(work: Promise<void>): void {
    const open = work.catch((error) => console.error('the world goes on without a model:', error)).finally(() => void this.thinking.delete(open));
    this.thinking.add(open);
  }
  /** Habits go on while a model thinks. The scene comes when it comes, and is read again against that moment. */
  private async askMind(asked: Situation): Promise<void> {
    const area = areaAt(this.life.world.place, asked.cast[0].at.x)?.id;
    this.life.asking = area ?? null;
    questionOut(this.life, asked);
    const scene = await this.options.mind!.scene(asked).finally(() => (this.life.asking = this.life.question = null));
    if (!scene || !this.http.listening) return;
    this.tick();
    answered(this.life, scene, asked, area);
    this.send();
  }
  /** You are away, and something bigger happens. `mind/` keeps to its few calls a day (`AWAY_CALLS`); here is only when to ask again. */
  private async askAway(): Promise<void> {
    const { life } = this, w = life.world, asked = situationNow(life);
    w.nextHappening = w.now + HOUR; // if nothing comes of it: no money, a pause, a model that is down
    const area = areaAt(w.place, asked.cast[0].at.x)?.id;
    life.asking = area ?? null;
    const { said, ...unheard } = asked; // your line is for a scene that you see
    void said;
    const scene = await this.options.mind!.happening(unheard, (w.now - w.owner.since) / HOUR).finally(() => (life.asking = null));
    if (!scene || !this.http.listening) return;
    this.tick();
    w.nextHappening = w.now + between(w.luck, 2, 3) * HOUR;
    if (life.night) return;
    // If you came back meanwhile, you simply see it.
    startScene(life, { ...catchUp(scene, asked, situationNow(life, area)), leaves: [] }, { away: !w.owner.watching, area });
    this.send();
  }
  private wishAt = 0; // not before this
  /** Whoever may soon have a wish gets one thought up for it, ahead of time. It waits in `dream` until it is wished for. */
  private async askWish(now: number): Promise<void> {
    if (this.life.question) return; // the model is writing a scene: in a moment
    this.wishAt = now + 10 * MINUTE;
    const { world: w } = this.life, c = w.creatures.find((x) => !x.wish && !x.dream);
    // Not right when you come: the model takes one question at a time, and the scene for your visit goes first.
    if (!w.owner.watching || w.now - w.owner.since < MINUTE) return void (this.wishAt = 0);
    // Everybody has something to wish for: then one of the same few calls a day thinks up something for the shop.
    const forShop = !c && hasShop(w) && !w.shop.dream ? one(w.shop.luck, w.creatures) : undefined, muse = c ?? forShop;
    if (!muse) return;
    const dream = await this.options.mind!.wish({ who: muse.id, name: muse.record.name, note: muse.record.note, mind: { ...muse.record.mind } }, w.things.map((t) => t.record.name));
    if (!dream) return; // the model is busy with a scene, or had nothing: in ten minutes again, and `mind/` counts the calls
    this.wishAt = now + HOUR;
    if (c) c.dream = dream;
    else w.shop.dream = dream;
  }
  /** Once a night. Everybody is part of it, sleepers too. */
  private async lookBack(): Promise<void> {
    this.save(); // so that the last events are in the log
    const { life } = this, mind = this.options.mind!, { things, place, left, now, forms } = life.world;
    const creatures = [...life.world.creatures, ...(forms?.wrapped ? [forms.wrapped.creature] : [])]; // in its second egg it dreams of the day too
    // Until the owner has said yes to the words for a model, it hears nothing of your names, your lines or your touches.
    const given = APPROVED.yourWord, events = this.store.after(mind.lookedUntil(creatures.map((c) => c.id)));
    await mind.lookBack({
      cast: creatures.map((c) => ({ who: c.id, name: c.record.name, note: c.record.note, mind: { ...c.record.mind }, at: c.at, feel: 'calm', asleep: true, opinions: [] })),
      things: things.filter((t) => t.in !== DREAM && t.in !== SHOP).map((t) => ({ id: t.id, name: life.nameOf(t.id, given)!, fixed: false })),
      points: place.points.map((p) => ({ id: p.id, text: p.text, hide: p.kind === 'hide' })),
      events: given ? events : events.filter((e) => e.kind !== 'owner-touched' && e.kind !== 'owner-said'),
      gone: left.filter((l) => now - l.when < 5 * DAY).map(({ creature: c }) => ({ who: c.id, name: c.record.name })),
      say: (e) => sentence(e, (id) => life.nameOf(id, given)),
    });
    // What the night made of their day is what they dream of from now on.
    dreamsOf(life.world).said = Object.fromEntries(creatures.flatMap((c) => {
      const dream = mind.dreamOf(c.id);
      return dream ? [[c.id, dream]] : [];
    }));
  }
  /** Only Opus is known there. */
  private get tailor(): Tailor | undefined {
    return this.life.world.settings.models.creatures.use === 'opus' ? this.options.tailor : undefined;
  }
  private tendEggs(now: number): void {
    const { shelf, incubator } = this.options, { world } = this.life;
    if (!shelf) return tellEgg(this.life);
    // The nest takes the oldest egg and the shop the newest. The nest leaves the one on the counter alone as long as it has another.
    tendNest(this.life, () => forNest(shelf.ready(nestOf(world).given), world.shop.egg?.creature.id));
    tendShop(this.life, () => shelf.ready(nestOf(world).given));
    // One is made for the nest if there will be room for it (the egg in the nest has the next free place), and one is kept spare
    // for the shop, also while the home is full: a bought egg rests in the nest until there is room.
    const room = atHome(world) + (nestOf(world).egg ? 1 : 0) < world.settings.world.creatures, shop = hasShop(world);
    if (!room && !shop) return;
    if (!incubator || now - this.tendedAt < MINUTE || world.settings.models.creatures.use !== 'opus') return; // only Opus is known there
    this.tendedAt = now;
    const { given, egg } = nestOf(world);
    incubator.tend({ given, room, shop, residents: [...world.creatures.map((c) => c.record), ...(world.forms?.wrapped ? [world.forms.wrapped.creature.record] : []), ...(egg ? [egg.creature.record] : [])] });
  }

  private copiedDay = '';
  private copyAgain = 0; // after a copy that did not work, such as on a full disk: not before this
  private copied(day: string): boolean {
    if (this.copiedDay === day || this.clock() < this.copyAgain) return true;
    try {
      this.store.copy(day);
      this.album.copy(this.store.folder);
      this.copiedDay = day;
    } catch (error) {
      this.copyAgain = this.clock() + 60 * MINUTE;
      console.error('the nightly copy did not work, and is tried again in an hour:', error);
    }
    return false;
  }
  /** If it fails, life goes on, the status page says so, and it is tried again. */
  save(): boolean {
    const { life } = this;
    this.savedAt = this.clock();
    const events = life.events;
    try {
      this.store.save(life.world, events);
    } catch (error) {
      if (!this.notSaved) console.error('THE WORLD CANNOT BE SAVED. It is tried again and again; until then, everything since the last time would be lost:', error);
      this.notSaved = { since: this.notSaved?.since ?? Math.round(this.savedAt), why: String((error as Error).message).slice(0, 200) };
      return false;
    }
    if (this.notSaved) console.error('The world is saved again.');
    this.notSaved = undefined;
    life.events = []; // only now: if saving failed, they are tried again
    try {
      this.options.mind?.hear(events);
    } catch (error) {
      console.error('the mind could not take in what happened:', error);
    }
    return true;
  }
  async stop(): Promise<void> {
    this.stopping = true;
    clearTimeout(this.timer);
    this.album.stop();
    this.save();
    for (const p of this.pages.values()) p.line?.end();
    this.again.forEach(clearTimeout);
    for (const server of [this.http, ...this.more]) {
      server.closeAllConnections();
      await new Promise((ok) => server.close(ok)); // also answers at once for one that never listened
    }
    // An answer that is on its way is paid for: it is waited for, but not for ever. What has not come by then stays counted
    // with the most it can cost.
    let bell: NodeJS.Timeout | undefined;
    await Promise.race([Promise.all([...this.thinking, this.options.incubator?.stop(), this.options.tailor?.stop()]), new Promise((ok) => (bell = setTimeout(ok, 60 * SECOND)))]);
    clearTimeout(bell);
    this.store.close();
  }

  // ---- news ----------------------------------------------------------------------------------------------------------

  /** What the creatures call the owner is nobody else's business: a visitor hears "you" instead (called.ts). */
  private say(news: News, page: Page): string {
    const { world: w } = this.life, owner = page.may === 'act';
    const shown = newsFor(news, owner ? w.settings.world.callsYou : '', w.called, owner ? [] : namesSaid(this.life), owner, w.hush);
    return shown ? written(shown, page) : '';
  }
  private send(): void {
    const { news } = this.life;
    if (!news.length) return;
    this.life.news = [];
    this.sent.push(...news);
    if (this.sent.length > KEEP) this.sent.splice(0, this.sent.length - KEEP);
    for (const p of this.pages.values()) {
      if (!p.line || p.waits) continue;
      if (p.line.writableLength > 2_000_000) p.line.destroy(); // a page that has stopped listening; it will come back
      else p.line.write(news.map((n) => this.say(n, p)).join(''));
    }
  }
  private connect(ask: IncomingMessage, answer: ServerResponse): void {
    const may = this.door.isOwner(ask) ? 'act' : 'look';
    if ([...this.pages.values()].filter((p) => p.line && p.may === may).length >= PAGES[may]) return void answer.writeHead(503).end();
    if (this.ready) this.tick(); // up to this moment, also if nobody was looking until now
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
    if (missed) answer.write(missed.map((n) => this.say(n, page)).join(''));
    else if (this.ready) this.greet(page);
    else page.waits = true;
    answer.on('close', () => {
      if (page.line !== answer) return;
      page.line = null;
      page.since = this.clock();
    });
    if (this.ready) this.run();
  }
  private greet(page: Page): void {
    page.waits = false;
    page.line?.write(this.say(welcome(this.life, page.id, page.may, this.clock(), this.minds.now(this.life), this.options.talk && talksNow(this.life)), page));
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
    ownerWatches(this.life, pages.some((p) => p.may === 'act'), pages.filter((p) => p.may === 'act').sort((a, b) => (b.said ?? 0) - (a.said ?? 0))[0]?.area);
    this.life.treeSeen = pages.some((p) => p.may === 'act' && p.area === TREE.area); // for the opening of a room, which waits for eyes (ceremony.ts)
    // An older page cannot say whether anybody is really there: then it counts.
    this.life.world.owner.active = pages.some((p) => p.may === 'act' && p.active !== false);
    somebodyLooks(this.life, pages.length > 0);
  }

  // ---- requests ------------------------------------------------------------------------------------------------------

  private async answer(ask: IncomingMessage, answer: ServerResponse): Promise<void> {
    const url = new URL(ask.url ?? '/', 'http://here');
    answer.setHeader('x-content-type-options', 'nosniff');
    answer.setHeader('referrer-policy', 'no-referrer');
    answer.setHeader('content-security-policy', "frame-ancestors 'none'"); // nobody may put our page inside theirs
    if (!this.door.knows(ask)) return void answer.writeHead(421, { 'content-type': 'text/plain' }).end('Nobody of that name lives here.');
    if (ask.method === 'GET' && HOME_PAGE.has(url.pathname) && !this.door.isOwner(ask)) await this.recognise(ask, answer);
    if (ask.method === 'POST' && url.pathname === '/tell') return this.tell(ask, answer);
    if (ask.method === 'POST' && SIGNING.includes(url.pathname)) return this.signing(ask, answer, url.pathname);
    if (url.pathname === '/moments' || url.pathname === '/moment') return this.moments(ask, answer, url);
    if (url.pathname === '/todo') return this.todo(ask, answer);
    if (ask.method === 'POST' && url.pathname === '/scene') return this.scene(ask, answer);
    if (ask.method !== 'GET' && ask.method !== 'HEAD') return void answer.writeHead(405).end();
    switch (url.pathname) {
      case '/': return void answer.writeHead(302, { location: '/home/' }).end();
      case '/owner': return this.door.letIn(url.searchParams.get('key'), answer);
      // Anybody may ask whether there is a password: the page has to know what to offer somebody who only looks.
      case '/sign-in': return json(answer, 200, { set: this.password.set, ...(this.door.isOwner(ask) && { own: this.devices.on }) });
      case '/news': return ask.method === 'GET' ? this.connect(ask, answer) : void answer.writeHead(405).end();
      case '/settings': return this.door.isOwner(ask) ? json(answer, 200, this.life.world.settings) : json(answer, 403, no('only the owner sees the settings'));
      case '/left': return this.door.isOwner(ask) ? json(answer, 200, whoLeft(this.life, (id) => this.store.firstSeen(id))) : json(answer, 403, no('only the owner sees this'));
      case '/forms': return this.door.isOwner(ask) ? json(answer, 200, formsNow(this.life, !!this.tailor, this.tailor?.mistakes.at(-1)?.what)) : json(answer, 403, no('only the owner sees this'));
      case '/hearts': return this.door.isOwner(ask) ? json(answer, 200, heartsNow(this.life, !!this.options.testHearts)) : json(answer, 403, no('only the owner sees this'));
      case '/health': return this.door.isOwner(ask) ? json(answer, 200, this.health()) : json(answer, 403, no('only the owner sees this'));
      default: return sendFile(ask.url ?? '/', answer);
    }
  }
  /**
   * The owner's own Tailscale devices get the ordinary owner cookie, on a plain GET of the page itself and nowhere else: the
   * cookie is SameSite=Strict, so other web pages still cannot act as the owner, and every word still needs it. The name in
   * the Host header was checked against ours before we got here (a page on another name that points at us gets nothing).
   */
  private async recognise(ask: IncomingMessage, answer: ServerResponse): Promise<void> {
    const site = ask.headers['sec-fetch-site'], dest = ask.headers['sec-fetch-dest'];
    if (site === 'cross-site' || (dest !== undefined && dest !== 'document')) return; // not a person opening the page
    if (this.door.knows(ask) && (await this.devices.recognises(ask.socket.remoteAddress, ask.socket.localAddress))) answer.setHeader('set-cookie', this.door.cookie);
  }
  health(): Health {
    const { spending, shelf } = this.options;
    return {
      now: Math.round(this.clock()), lastBackup: this.store.lastCopy(), ...(this.notSaved && { notSaved: this.notSaved }), eggsInReserve: shelf?.ready(nestOf(this.life.world).given).length ?? 0,
      ...(spending?.() ?? { spentThisMonth: 0, spentToday: 0, modelErrorsToday: 0, resting: [] }),
    };
  }
  private async tell(ask: IncomingMessage, answer: ServerResponse): Promise<void> {
    const data = await this.fromPage(ask, answer, 10_000);
    if (data === undefined) return;
    const word = check(Word, data);
    if (!word.ok) return json(answer, 400, no(word.problems.join('; ').slice(0, 200)));
    const page = this.pages.get(word.value.page);
    if (!page) return json(answer, 409, no('this page is not known any more; connect to /news again'));
    // What counts is the cookie that comes with this word, not only what the page was once allowed.
    if (word.value.kind !== 'watching' && !(page.may === 'act' && this.door.isOwner(ask))) return json(answer, 403, no('only the owner may do things here'));
    this.tick();
    const reply = this.hear(word.value, page);
    this.tellTogether(this.clock());
    this.send();
    this.save();
    return json(answer, 200, reply);
  }
  /** A scene to watch, in a TEST HOME ONLY (shared/staged.ts, world/staged.ts): the owner's alone; the running game refuses it. */
  private async scene(ask: IncomingMessage, answer: ServerResponse): Promise<void> {
    if (!this.door.isOwner(ask)) return json(answer, 403, no('only the owner may do this'));
    if (!this.options.testHearts) return json(answer, 403, no('scenes can only be played in a test home'));
    const data = (await this.fromPage(ask, answer, 1000)) as Partial<StageAsk> | undefined;
    if (data === undefined) return;
    if (!isStaged(data?.name) || (data.who !== undefined && typeof data.who !== 'string') || (data.hearts !== undefined && typeof data.hearts !== 'number') || (data.ending !== undefined && !['golden', 'saved', 'lost'].includes(data.ending)) || (data.from !== undefined && typeof data.from !== 'number')) return json(answer, 400, no('there is no such scene'));
    this.tick();
    const reply = stage(this.life, { name: data.name, who: data.who, hearts: data.hearts, ending: data.ending, from: data.from }, !!this.tailor);
    this.tellTogether(this.clock());
    this.send();
    this.save();
    return json(answer, 200, reply);
  }
  /** The moments to watch again (album.ts): the owner's alone. */
  private async moments(ask: IncomingMessage, answer: ServerResponse, url: URL): Promise<void> {
    if (!this.door.isOwner(ask)) return json(answer, 403, no('only the owner sees this'));
    if (url.pathname === '/moment' && ask.method === 'GET') return json(answer, 200, this.album.play(url.searchParams.get('id') ?? ''));
    if (url.pathname === '/moments' && ask.method === 'GET') return json(answer, 200, this.album.cards());
    if (url.pathname !== '/moments' || ask.method !== 'POST') return void answer.writeHead(405).end();
    const data = await this.fromPage(ask, answer, 500);
    if (data === undefined) return;
    const word = check(MomentWord, data);
    if (!word.ok) return json(answer, 400, no(word.problems.join('; ').slice(0, 200)));
    if (word.value.kind === 'looked') {
      this.album.looked();
      return json(answer, 200, yes);
    }
    const why = this.album.keep(word.value.id, word.value.on);
    return json(answer, 200, why ? no(why) : yes);
  }
  /** The "To do" page (todo.ts): the owner's alone. */
  private async todo(ask: IncomingMessage, answer: ServerResponse): Promise<void> {
    if (!this.door.isOwner(ask)) return json(answer, 403, no('only the owner sees this'));
    if (ask.method === 'GET') {
      const lists = readLists(this.options.docs ?? DOCS), { sent, problems } = this.inbox.waiting();
      return json(answer, 200, { ...lists, sent, problems: [...lists.problems, ...problems] });
    }
    if (ask.method !== 'POST') return void answer.writeHead(405).end();
    const data = await this.fromPage(ask, answer, 5000);
    if (data === undefined) return;
    const word = check(TodoWord, data);
    if (!word.ok) return json(answer, 400, no('that cannot be sent: it is empty, or longer than 500 characters'));
    const why = this.inbox.add(word.value);
    return json(answer, 200, why ? no(why) : yes);
  }
  /** What our own page has sent, as JSON; or undefined, and then the refusal is on its way already. */
  private async fromPage(ask: IncomingMessage, answer: ServerResponse, most: number): Promise<unknown> {
    if (!this.door.fromOurPage(ask)) return void json(answer, 403, no('this word did not come from our own page'));
    if (!/^application\/json\s*(;|$)/i.test(ask.headers['content-type'] ?? '')) return void json(answer, 415, no('a word is sent as application/json'));
    const text = await body(ask, most);
    if (text === null) return void json(answer, 413, no('that is too long'));
    try {
      return JSON.parse(text);
    } catch {
      return void json(answer, 400, no('that is not JSON'));
    }
  }
  /** Signing in with the password, and what the owner does about it. A password is in no log and no answer. */
  private async signing(ask: IncomingMessage, answer: ServerResponse, path: string): Promise<void> {
    const data = await this.fromPage(ask, answer, 2000);
    if (data === undefined) return;
    const word = (data as { password?: unknown } | null)?.password;
    if (path === '/sign-in') {
      if (typeof word !== 'string' || word.length > 2 * LONGEST) return json(answer, 400, no('a password is missing'));
      const tried = await this.password.try(word, ask.socket.remoteAddress ?? '');
      if (!tried.ok) return json(answer, tried.status, no(tried.why));
      answer.setHeader('set-cookie', this.door.cookie);
      return json(answer, 200, yes);
    }
    if (!this.door.isOwner(ask)) return json(answer, 403, no('only the owner may do this'));
    if (path === '/password') {
      if (typeof word !== 'string' && word !== null) return json(answer, 400, no('a password is missing'));
      const problem = await this.password.change(word, () => this.door.isOwner(ask));
      return json(answer, 200, problem ? no(problem) : yes);
    }
    if (path === '/own-devices') {
      const on = (data as { on?: unknown } | null)?.on;
      if (typeof on !== 'boolean') return json(answer, 400, no('on or off is missing'));
      this.devices.on = on;
      return json(answer, 200, yes);
    }
    this.signOutOthers(answer);
  }
  /** A new owner key. Only the browser that asked gets the new cookie. */
  private signOutOthers(answer: ServerResponse): void {
    this.door.newKey();
    answer.setHeader('set-cookie', this.door.cookie);
    json(answer, 200, yes);
    // Pages that are open would go on hearing what only the owner hears. They are cut off and come back as what they now are.
    for (const p of this.pages.values()) {
      if (p.may !== 'act') continue;
      p.line?.end();
      this.pages.delete(p.id);
    }
    this.attention();
    // The key itself stays out of the log: who needs the new link finds the key in the data folder.
    console.log('The owner has a new key, and every other browser is signed out. The new key is in the owner-key file of the data folder.');
  }
  private hear(word: Word, page: Page): Answer {
    const { life } = this;
    switch (word.kind) {
      case 'watching':
        page.visible = word.visible;
        page.area = word.area ?? page.area;
        page.active = word.active ?? page.active;
        page.said = this.clock();
        this.attention();
        return yes;
      case 'pick-up': return pickUp(life, word.who);
      case 'held-over': return heldOver(life, word.who, word.over);
      case 'drop': return drop(life, word.who, word.at, word.onto);
      case 'go-home': return goHome(life, word.who);
      case 'open-room': return openRoom(life, word.who);
      case 'help-toast': return helpToast(life, word.who);
      case 'pet': return pet(life, word.who);
      case 'poke': return poke(life, word.who);
      case 'look-at': return lookedAt(life, word.who, word.quiet);
      case 'move-thing': return moveThing(life, word.thing, word.at);
      case 'give-thing': return giveThing(life, word.thing, word.to, word.lend);
      case 'open-egg': return openEgg(life, word.egg);
      case 'open-present': return openPresent(life, word.thing);
      case 'keep-thing': return keepThing(life, word.thing);
      case 'shelve-thing': return shelveThing(life, word.thing);
      case 'toss-thing': return tossThing(life, word.thing);
      case 'answer-wish': return answerWish(life, word.who, word.yes);
      case 'answer': return answer(life, word.who, word.asked, word.pick);
      case 'buy': return buy(life, word.thing, word.for);
      case 'take-spark': return takeSpark(life, word.spark);
      case 'brush': return brush(life, word.who);
      case 'let-be': return letGoOf(life, word.who);
      case 'seen':
        seen(life.world, word.number);
        return yes;
      case 'say-goodbye': return sayGoodbye(life, word.who);
      case 'answer-form': return answerForm(life, word.who, word.keep);
      case 'wear': return wear(life, word.who, word.form);
      case 'set-hearts': return this.options.testHearts ? setHeartsOf(life, word.who, word.hearts) : no('hearts can only be set in a test home');
      case 'try-heart': return this.options.testHearts ? tryHeart(life, word.who, word.hearts) : no('hearts can only be tried in a test home');
      case 'try-form': return tryForm(life, word.who, word.with, !!this.tailor);
      case 'touch': return touch(life, word.point);
      case 'gust': return gust(life, word.from, word.to, word.up === undefined ? undefined : { up: word.up, slope: word.slope ?? 0 });
      case 'name': return giveName(life, word.what, word.name);
      case 'say': return say(life, word.words, word.to, word.seen);
      case 'talk': return this.talkTo(word.who, word.words);
      case 'rhythm': return tapped(life, word.who, word.taps);
      case 'rename-creature': {
        const { answer, from, to } = rename(life, word.who, word.name);
        if (from !== undefined) this.options.mind?.renamed(from, to!); // what a model is told comes from there too
        return answer;
      }
      case 'tune-voice': return tuneVoice(life, word.who, { pitch: word.pitch, speed: word.speed });
      case 'what-happened': return { ok: true, lines: this.whatHappened(word.who) };
      case 'change-setting': return this.change(word.path, word.to);
    }
  }
  private whatHappened(who?: string): string[] {
    this.save(); // so that the last few seconds are in it
    const { life } = this;
    // What happened while you were away comes first, as stories; its single steps are left out below.
    const stories = storiesToTell(life.world, who), told = (e: WorldEvent) => stories.some((s) => e.from === 'scene' && e.when >= s.began && e.when <= s.ended);
    const recent = this.store.latest(300, who).filter((e) => life.world.now - e.when < DAY && !['felt', 'thing-put', ...BIG].includes(e.kind) && !told(e));
    const name = (id?: string) => life.nameOf(id), big = linesFor(this.store.ofKinds(BIG, life.world.now - DAY), name).slice(-2); // or they would be lost among the small things
    // What the scenes you watched were about, in the words of whoever wrote them. Those of the stories are told already.
    const scenes = this.store.ofKinds(['scene-began'], life.world.now - DAY)
      .filter((e) => e.from !== 'owner' && (!who || e.who === who) && !stories.some((s) => s.scene === e.scene))
      .flatMap((e) => this.options.mind?.whyOf(e.scene!) ?? []).slice(-4);
    const first = [...stories.map((s) => storyLine(life, s)), ...big, ...scenes];
    return [...first, ...linesFor(recent, name).slice(-Math.min(11, Math.max(4, 20 - first.length)))].slice(0, 20).map((l) => l.slice(0, 300));
  }
  private change(path: string, to: unknown): Answer {
    const { world } = this.life, next = changeSetting(world.settings, path, to);
    if (!next.ok) return no(next.problems.join('; ').slice(0, 200));
    const was = at(world.settings, path);
    world.settings = next.value;
    const { callsYou } = next.value.world;
    if (callsYou && !world.called.includes(callsYou)) world.called = [...world.called, callsYou];
    this.store.settingChanged(this.clock(), path, was, to);
    if (path.startsWith('feel.')) this.life.tell({ kind: 'feel', feel: next.value.feel });
    if (path === 'world.sparks') sparksSwitched(this.life);
    if (path === 'world.growing') showGrowth(this.life);
    // The hours of the night have moved: whoever sleeps looks at the clock again.
    if (path.startsWith('world.night')) for (const c of world.creatures) if (c.stance === 'sleep') c.freeAt = Math.min(c.freeAt, this.life.night ? this.life.nextTime(next.value.world.nightTo) : world.now + 2000);
    if (path === 'pace.sceneMinutes') world.later = world.later.filter((l) => l.kind !== 'ask-scene'); // the next one is planned anew
    return yes;
  }
}

const SIGNING = ['/sign-in', '/password', '/sign-out-others', '/own-devices'];
const HOME_PAGE = new Set(['/home/', '/home/index.html']);
const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });
const at = (settings: Settings, path: string): unknown => path.split('.').reduce((group: any, key) => group[key], settings);
const written = (news: News, page: Page) => `id: ${news.number}.${page.id}\ndata: ${JSON.stringify(news)}\n\n`;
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
