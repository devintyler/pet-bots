// Scenes to watch, in a TEST HOME ONLY (shared/staged.ts says why): a "Scenes" button, a list, and each scene played on the
// real page when it is pressed, as often as one likes. The world sets the stage (POST /scene); this half moves the view there
// (into the tree when the scene is in it) and, where a scene needs your hand, plays it: real pointer events on the picture,
// so the page's own hand (hand.ts) answers them as it answers a finger, with a soft fingertip on the screen to show where.
// The running game never shows the button: GET /hearts says `on` only in a test home, and the server refuses /scene anyway.
import type { Camera, Vector3 } from 'three';
import type { StageAnswer, StageAsk } from '../shared/staged.ts';
import type { CeremonyNow } from '../shared/ceremony.ts';
import { TREE } from '../shared/tree.ts';
import type { TreeVisit } from './tree/visit.ts';
import { HOLD } from './grip.ts';
import { OWLS_IN_GAME, OWL_KINDS } from './owl.ts';
import type { Owl } from './owl.ts';

type Parts = {
  canvas: HTMLCanvasElement;
  camera: Camera;
  where(id: string): { middle: Vector3; height: number } | null;
  /** The view follows this one (null: nobody), and the page does not take the view back by itself for a while. */
  follow(id: string | null): void;
  visit(): TreeVisit | null;
  /** One owl's call of this kind, now (owl.ts): to compare them by ear. */
  owl(kind: Owl): void;
  /** Opens this one's card (null: closes it). */
  card(id: string | null): void;
  /** The shop, open at this thing, for this one. */
  shop(thing: string, who: string): boolean;
  /** The opening of a room, which the page plays by the world's news (ceremony/play.ts): how far it is, or null if none goes on. */
  opening(): number | null;
  /** The same, as the world told it. */
  opens(): CeremonyNow | null;
};
/** A scene: its name in the list, and what happens, step by step. */
type Scene = { title: string; play: (s: Player) => Promise<void> };

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** A finger that is not a real one: its own number, so that it is never mixed up with the owner's. */
const FINGER = 4242;
/** ms that the finger rests until it has hold of somebody or something (HOLD in grip.ts, and a little). */
const TAKES_HOLD = HOLD + 90;

const SCENES: Scene[] = [
  { title: 'Shy, no hearts: watches from behind', play: async (s) => s.glade((await s.ask({ name: 'shy-0' })).who) },
  { title: 'Shy, one heart: keeps back and peeks', play: async (s) => s.glade((await s.ask({ name: 'shy-1' })).who) },
  {
    title: 'Shy, two hearts: a stroke, then off, pleased',
    play: async (s) => {
      const { who } = await s.ask({ name: 'shy-2' });
      await s.glade(who);
      await s.pet(who, 2600);
    },
  },
  {
    title: 'Picked up too soon: struggles, pops free',
    play: async (s) => {
      const { who } = await s.ask({ name: 'grab' });
      await s.glade(who);
      await s.grab(who);
    },
  },
  {
    title: 'New, stroked a while: two seconds, then off',
    play: async (s) => {
      const { who } = await s.ask({ name: 'pet-run' });
      await s.glade(who);
      await s.pet(who, 3800);
    },
  },
  {
    title: 'The third heart, then the notice (tap it)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'room-before' });
      await s.glade(who);
      await wait(1200);
      await s.ask({ name: 'room-3', who }); // the moment; some twelve seconds after it the notice comes, and the tap on it is yours
    },
  },
  // The opening of its room, as often as one likes (docs/notes/room-ceremony.md): its room is built again from the start, and
  // everybody comes in to watch, from wherever they are. First the one farthest back, then with every "Again" the next one round the
  // ring, so that all places can be judged.
  {
    title: 'Three hearts: the room opens',
    play: async (s) => {
      s.noCard();
      const { who } = await s.ask({ name: 'ceremony-before', who: s.nextRoom() });
      s.roomNow(who);
      await s.tree(null);
      await s.opens(who);
    },
  },
  { title: 'Three hearts: "its room is ready" (tap it)', play: async (s) => void (await s.ask({ name: 'room-ready', who: s.nextRoom() })) },
  // In the tree the view comes closer, to the fire, so that a creature there is big enough to see on a phone.
  { title: 'Too near the fire', play: async (s) => (await s.tree(null, 0.5), void (await s.ask({ name: 'scorch' }))) },
  { title: 'A visit to a friend at home', play: async (s) => (await s.tree(null, 0.75), void (await s.ask({ name: 'visit' }))) },
  { title: 'Sitting by the fire', play: async (s) => (await s.tree(null, 0.6), void (await s.ask({ name: 'fire' }))) },
  // Toasting a marshmallow (world/toasting.ts): each ending, with a friend beside it and alone (alone, tap the flame to help).
  ...(['golden', 'saved', 'lost'] as const).flatMap((ending) => [
    { title: `A marshmallow, ${ending === 'golden' ? 'golden' : ending === 'saved' ? 'catches fire, saved' : 'catches fire, lost'}, with a friend`, play: async (s: Player) => (await s.tree(null, 0.45), void (await s.ask({ name: 'toast', ending }))) },
    { title: `A marshmallow, ${ending === 'golden' ? 'golden' : ending === 'saved' ? 'catches fire, saved' : 'catches fire, lost'}, alone`, play: async (s: Player) => (await s.tree(null, 0.35), void (await s.ask({ name: 'toast-alone', ending }))) },
  ]),
  // Your hand carries one in through the door: held there, you go in with it and see all the rooms, still holding it.
  {
    title: 'Carried home, onto its cushion',
    play: async (s) => {
      const { who } = await s.ask({ name: 'carry-in' });
      await s.glade(who);
      await s.carryIn(who, 'room');
    },
  },
  {
    title: 'Carried in, put down anywhere',
    play: async (s) => {
      const { who } = await s.ask({ name: 'carry-in' });
      await s.glade(who);
      await s.carryIn(who, 'middle');
    },
  },
  // The middle of the ladder. The questions wait for your tap: answer, or let it give up.
  {
    title: 'Four hearts: "throw it!" (drag the thing away), and it fetches',
    play: async (s) => {
      const { who } = await s.ask({ name: 'throw-ask' });
      await s.glade(who);
      // Three times: it brings the thing and asks. You throw it, or after a few seconds the fingertip does, as a finger would.
      for (let round = 0; round < 3; round++) {
        let thing = '';
        await s.until(async () => (thing = (await s.ask({ name: 'throw', who })).thing!), 25_000);
        if (await s.waitsForYou(who, 6000)) await s.fling(thing, who);
        await wait(1500);
      }
    },
  },
  { title: 'Five hearts: a question (tap a picture)', play: async (s) => s.glade((await s.ask({ name: 'ask' })).who) },
  { title: 'Five hearts: tries to remember, gets it wrong (tap the right one)', play: async (s) => s.glade((await s.ask({ name: 'forgets' })).who) },
  { title: 'Seven hearts: an old answer right at last', play: async (s) => s.glade((await s.ask({ name: 'right-at-last' })).who) },
  { title: 'Seven hearts: brings you the thing you like', play: async (s) => s.glade((await s.ask({ name: 'remembers' })).who) },
  { title: 'Seven hearts: tells a friend what you like', play: async (s) => s.glade((await s.ask({ name: 'tells' })).who) },
  { title: 'Six hearts: the first transformation (tap the egg when it glows)', play: async (s) => s.glade((await s.ask({ name: 'sixth' })).who) },
  {
    title: 'Eight hearts: first to you when you come, with something it brought (tap it to take it)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'first-before' });
      await s.glade(who);
      await wait(2500);
      await s.ask({ name: 'first', who }); // you were away five hours, and come back now
    },
  },
  { title: 'Eight hearts: its moment, and the rhythm game it teaches (tap the drum)', play: async (s) => s.glade((await s.ask({ name: 'heart', hearts: 8 })).who) },
  { title: 'Eight hearts: it starts the rhythm game (tap the drum)', play: async (s) => s.glade((await s.ask({ name: 'rhythm' })).who) },
  {
    title: 'Eight hearts: the rhythm game, tapped back right three times (the fingertip taps)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'rhythm' });
      await s.glade(who);
      for (let round = 0; round < 3; round++) await s.drum(true, 40_000);
    },
  },
  {
    title: 'Eight hearts: the rhythm game, tapped wrong once (it shows it again)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'rhythm' });
      await s.glade(who);
      await s.drum(false, 40_000);
      await s.drum(true, 40_000);
    },
  },
  // With the others.
  {
    title: 'Two hearts: jealous, shyly (sulks and peeks while another is stroked)',
    play: async (s) => {
      const { who, other } = await s.ask({ name: 'jealous-shy' });
      await s.glade(who); // the one under your hand; the jealous one is a step beside it
      await s.pet(who, 9000);
      await s.glade(other!); // then the view goes to the jealous one: it goes on for some minutes
    },
  },
  { title: 'Sad, and a friend comes over to console it', play: async (s) => s.glade((await s.ask({ name: 'console' })).who) },
  // What you gave it, kept in its room.
  {
    title: 'A present: it carries it home to its shelf',
    play: async (s) => {
      const { who } = await s.ask({ name: 'gift-home' });
      await s.glade(who);
      await s.ask({ name: 'gift-give', who }); // as your hand would give it
      await s.inside(who, 40_000); // it walks to the door and in
      await s.tree(s.roomOf(who)); // and the view goes after it, to its room, to see it put it on the shelf
    },
  },
  { title: 'Its shelf: what you gave it (two more in the chest)', play: async (s) => s.tree(s.roomOf((await s.ask({ name: 'gifts-shelf' })).who)) },
  { title: 'Out in the glade, a present taken from its room to play with', play: async (s) => s.glade((await s.ask({ name: 'gift-out' })).who) },
  // You give it what it wanted: the shop stands open at that thing, and the button is yours to press.
  { title: 'It wants something from the shop: give it (it is across the glade)', play: async (s) => s.shop(await s.ask({ name: 'wants' })) },
  { title: 'It wants something from the shop: give it (it is in the old tree)', play: async (s) => s.shop(await s.ask({ name: 'wants-tree' })) },
  { title: 'It wants something from the shop: give it (it is in the cave)', play: async (s) => s.shop(await s.ask({ name: 'wants-cave' })) },
  {
    title: 'Taking a present back off its shelf',
    play: async (s) => {
      const { who } = await s.ask({ name: 'gifts-shelf' });
      await s.tree(s.roomOf(who));
      await wait(1200);
      await s.tapGift();
      await wait(1400);
      await s.press('thing-keep'); // "Take it back": into your basket; it says a small "oh"
    },
  },
  // Sleeping in its room.
  {
    title: 'Bedtime: it walks home and lies down on its cushion',
    play: async (s) => {
      const { who } = await s.ask({ name: 'bed-home' });
      await s.glade(who);
      await s.inside(who, 40_000);
      await s.tree(s.roomOf(who));
    },
  },
  {
    title: 'Asleep in their rooms: the whole tree, then one room',
    play: async (s) => {
      const { who } = await s.ask({ name: 'asleep-home' });
      await s.tree(null);
      await wait(5000);
      await s.tree(s.roomOf(who));
    },
  },
  {
    title: 'Asleep at home: a tap wakes it (it goes back to sleep)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'asleep-home' });
      await s.tree(s.roomOf(who));
      await wait(2500);
      await s.tap(who);
    },
  },
  // Heart 9: its thoughts, over its head while you follow it or have its card open (world/mind.ts, home/minds.ts).
  { title: 'Nine hearts: the moment, and its first thought: you', play: async (s) => s.glade((await s.ask({ name: 'heart', hearts: 9 })).who) },
  { title: 'Nine hearts: its thoughts as it goes about (followed)', play: async (s) => s.glade((await s.ask({ name: 'thoughts' })).who) },
  { title: 'Nine hearts: off to the water, thinking of it', play: async (s) => s.glade((await s.ask({ name: 'thought-going' })).who) },
  {
    title: 'Nine hearts: a wish, and a quarrel (its card says both)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'thought-wish' });
      await s.glade(who);
      s.card(who);
    },
  },
  {
    title: 'Nine hearts: jealous of your hand on another',
    play: async (s) => {
      const { who, other } = await s.ask({ name: 'thought-jealous' });
      await s.glade(other!); // the jealous one; the one under your hand is beside it
      await s.pet(who, 9000);
      s.card(other!);
    },
  },
  // Heart 9: talking, on its card (world/talk.ts, home/talk.ts). In a test home the pretend model answers.
  {
    title: 'Nine hearts: talking with it (types three lines)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'talk' });
      await s.glade(who);
      s.card(who);
      for (const line of ['hello!', 'i went to the sea today', 'what did you dream?']) {
        await s.type(line);
        await wait(5200);
      }
    },
  },
  {
    title: 'Nine hearts: what it kept from your talks (More)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'talk-told' });
      await s.glade(who);
      s.card(who, true);
    },
  },
  {
    title: 'Nine hearts: tired of words today (babbles)',
    play: async (s) => {
      const { who } = await s.ask({ name: 'talk-tired' });
      await s.glade(who);
      s.card(who);
      await s.type('are you still there?');
    },
  },
  {
    title: 'Carried out through the door',
    play: async (s) => {
      await s.tree(null);
      const { who } = await s.ask({ name: 'carry-out' });
      await wait(1200); // it comes down on its cushion
      await s.carryOut(who);
    },
  },
];

class Player {
  #p: Parts;
  #tip: HTMLDivElement;
  constructor(p: Parts, tip: HTMLDivElement) {
    this.#p = p;
    this.#tip = tip;
  }
  /** Opens its card, as a tap on it does; `more`: with "More" unfolded. */
  card(who: string, more = false): void {
    this.#p.card(who);
    const button = document.getElementById('card-more');
    if (more && button?.getAttribute('aria-expanded') === 'false') button.click();
  }
  /** The shop, at what it wants, as a tap on that on its card does. */
  async shop({ who, thing }: { who: string; thing?: string }): Promise<void> {
    this.#p.follow(null);
    await wait(500); // the news are on their way
    if (!thing || !this.#p.shop(thing, who)) throw new Error('the shop is not open');
  }
  /** Whose room was opened last, and whose is next round the ring: nobody in particular the first time. */
  #opened: string | null = null;
  roomNow(who: string): void {
    this.#opened = who;
  }
  nextRoom(): string | undefined {
    const rooms = this.#p.visit()?.home.rooms ?? [], k = rooms.findIndex((r) => r.who === this.#opened);
    return k < 0 ? undefined : rooms[(k + 1) % rooms.length].who;
  }
  noCard(): void {
    this.#p.card(null);
  }
  /** Everybody comes in, and its room is opened: until it is over. */
  async opens(who: string): Promise<void> {
    await this.ask({ name: 'ceremony', who });
    for (let tries = 0; this.#p.opening() === null && tries < 20; tries++) await wait(100); // the news are on their way
    // The line that says which scene this is hangs right over the room: away with it until it is over.
    const line = document.getElementById('scene-now');
    if (line) line.style.visibility = 'hidden';
    do await wait(300);
    while (this.#p.opening() !== null);
    if (line) line.style.visibility = '';
  }
  /**
   * For scripts that look at it: a room's opening at this second of its STEPS, without playing it through. Everybody stands there
   * at once, and it runs from a little earlier, so that what was begun by then is under way. Gives the second it is at.
   */
  async roomAt(second: number, who?: string, tries = 3): Promise<number> {
    this.noCard();
    const before = await this.ask({ name: 'ceremony-before', who });
    await this.tree(null);
    await this.ask({ name: 'ceremony', who: before.who, from: second - 2 });
    for (let i = 0; this.#p.opening() === null && i < 100; i++) await wait(20); // the news are on their way
    for (let at = this.#p.opening(); at !== null; at = this.#p.opening()) {
      if (at < second) {
        await wait(15);
        continue;
      }
      const { who: own, cast } = this.#p.opens()!;
      // Its own creature may have gone in already: that is near enough to its place here.
      const away = cast.find((s) => { const m = this.#p.where(s.who)?.middle; return !m || Math.hypot(m.x - s.x, m.z - s.z) > (s.who === own ? 4 : 0.3); });
      if (!away) return at;
      // Whoever was far off in the tree slides to its place, slowly. Once more: by now it is nearly there.
      if (tries > 1) return this.roomAt(second, before.who, tries - 1);
      throw new Error(`${away.who} is not at its place, so this is not what one would see`);
    }
    throw new Error('it is over before that second');
  }
  /** Types a line on the open card and sends it, letter by letter as a person would (talking at nine hearts: home/talk.ts). */
  async type(words: string): Promise<void> {
    const form = document.getElementById('card-talk-line') as HTMLFormElement | null, input = form?.querySelector('input');
    // The news of its ninth heart may come a moment after the stage is set: the line shows then.
    for (let tries = 0; form?.closest('[hidden]') && tries < 30; tries++) await wait(200);
    if (!form || !input || form.closest('[hidden]')) throw new Error('there is no line to talk on: does it have nine hearts, and is talking on?');
    input.value = '';
    for (const letter of words) {
      input.value += letter;
      await wait(55);
    }
    form.requestSubmit();
  }
  /** The world sets the stage. A refusal ends the scene, and says why. */
  async ask(ask: StageAsk): Promise<{ who: string; other?: string; thing?: string }> {
    const reply = await fetch('/scene', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ask) });
    const a = (await reply.json()) as StageAnswer;
    if (!a.ok) throw new Error(a.why);
    return a;
  }
  /** Out in the glade, following this one. */
  async glade(who: string): Promise<void> {
    const v = this.#p.visit();
    // Out of the tree first; a page still busy with another trip ignores the first word, so it is said again.
    for (let tries = 0; v?.inside && tries < 4; tries++) {
      v.goOut();
      await wait(1300);
    }
    if (v?.inside) throw new Error('the view would not leave the tree');
    this.#p.follow(who);
    await wait(900); // the view has gone there; on a slow phone, or from the other area, it may take longer
    // The page may still have had it in the tree when the view set off (the world has only just put it in the glade): out again.
    const out = () => { const at = this.#p.where(who)?.middle; return !!at && Math.abs(at.x - TREE.x) > 15; };
    if (v?.inside && out()) {
      v.goOut();
      await wait(1300);
      this.#p.follow(who);
      await wait(900);
    }
    const r = this.#p.canvas.getBoundingClientRect(), seen = () => { try { const at = this.#on(who); return at.x > r.left + 20 && at.x < r.right - 20 && at.y > r.top && at.y < r.bottom; } catch { return false; } };
    for (let tries = 0; !seen() && tries < 30; tries++) await wait(100);
    await wait(300);
  }
  /** Into the tree (and straight on to a room, if one is given), or already there. `closer`: and the view comes that much closer to the fire. */
  async tree(room: number | null = null, closer = 1): Promise<void> {
    const v = this.#p.visit();
    if (!v) throw new Error('this home has no tree');
    this.#p.follow(null);
    if (v.inside && room === null) (v.home.close(), v.home.whole());
    v.goIn(room);
    await wait(1500);
    if (closer < 1) {
      const fire = v.fireOnScreen(), r = this.#p.canvas.getBoundingClientRect();
      v.home.zoomBy(closer, { x: (fire.x - r.left) / r.width - 0.5, y: 0.5 - (fire.y - r.top) / r.height });
      await wait(700);
    }
  }
  /** Asks again and again until the world says yes, or the time is up (then its last answer is the scene's trouble). */
  async until(ask: () => Promise<unknown>, ms: number): Promise<void> {
    const end = performance.now() + ms;
    for (;;) {
      try {
        return void (await ask());
      } catch (e) {
        if (performance.now() > end) throw e;
        await wait(700);
      }
    }
  }
  /** Waits until it is inside the tree (it walks in by itself), or the time is up. */
  async inside(who: string, ms: number): Promise<void> {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const at = this.#p.where(who)?.middle;
      if (at && Math.abs(at.x - TREE.x) < 15) return;
      await wait(300);
    }
    throw new Error('it did not go in');
  }
  /** The finger taps it, once. */
  async tap(who: string): Promise<void> {
    const at = this.#on(who);
    this.#press('pointerdown', at.x, at.y);
    await wait(120);
    this.#press('pointerup', at.x, at.y);
  }
  /** The finger taps the first thing on the opened room's shelf. */
  async tapGift(): Promise<void> {
    const v = this.#p.visit(), r = this.#p.canvas.getBoundingClientRect(), g = v?.home.giftsOnScreen(this.#p.camera)[0];
    if (!g) throw new Error('nothing on its shelf');
    this.#press('pointerdown', r.left + g.x, r.top + g.y);
    await wait(120);
    this.#press('pointerup', r.left + g.x, r.top + g.y);
  }
  /** The finger presses a button of the page, by its id: shown where the button is, and clicked. */
  async press(id: string): Promise<void> {
    const b = document.getElementById(id);
    if (!b || b.hidden || !b.offsetParent) throw new Error(`no ${id} to press`);
    const box = b.getBoundingClientRect(), tip = this.#tip;
    tip.style.transform = `translate(${box.left + box.width / 2}px, ${box.top + box.height / 2}px)`;
    tip.classList.add('shown', 'down');
    await wait(350);
    b.click();
    tip.classList.remove('down');
    setTimeout(() => tip.classList.remove('shown'), 350);
  }
  /**
   * The drum of the rhythm game (drum.ts): waits until it is your turn, then taps it back with the fingertip, `right` or with a
   * tap too few. The dots on the drum are spaced as the rhythm is, so the taps follow them, at a pace of their own (any pace is fine).
   */
  async drum(right: boolean, ms: number): Promise<void> {
    const box = document.getElementById('drum'), end = performance.now() + ms;
    while (!box?.classList.contains('yours') || box.hidden) {
      if (performance.now() > end) throw new Error('nobody waited for a rhythm');
      await wait(200);
    }
    await wait(900);
    const pad = box.querySelector<HTMLElement>('.pad')!, at = pad.getBoundingClientRect(), tip = this.#tip;
    const spots = [...box.querySelectorAll<HTMLElement>('.dots i')].map((i) => parseFloat(i.style.left) / 100), long = 450 * (spots.length - 1);
    const taps = right ? spots : spots.slice(0, -1).map((_, i, all) => i / Math.max(1, all.length - 1));
    tip.style.transform = `translate(${at.left + at.width / 2}px, ${at.top + at.height / 2}px)`;
    tip.classList.add('shown');
    const start = performance.now();
    for (const t of taps) {
      while (performance.now() - start < t * long) await wait(5);
      tip.classList.add('down');
      pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: FINGER, isPrimary: true }));
      setTimeout(() => tip.classList.remove('down'), 90);
    }
    setTimeout(() => tip.classList.remove('shown'), 600);
    while (box.classList.contains('yours') && !box.hidden && performance.now() < end) await wait(200); // it has heard them
    await wait(1500);
  }
  roomOf(who: string): number | null {
    return this.#p.visit()?.home.roomOf(who) ?? null;
  }

  /** The finger rests on it a while, moving a little as a stroke does, and lets go. */
  async pet(who: string, ms: number): Promise<void> {
    const at = this.#on(who);
    this.#press('pointerdown', at.x, at.y);
    const end = performance.now() + ms;
    for (let i = 0; performance.now() < end; i++) {
      await wait(i ? 110 : TAKES_HOLD);
      this.#press('pointermove', at.x + Math.sin(i * 0.9) * 9, at.y + Math.cos(i * 0.9) * 4); // never far enough to pick it up
    }
    this.#press('pointerup', at.x, at.y);
  }
  /** True if it is still asking for the throw after `ms`; false as soon as it runs after the thing (you threw it). */
  async waitsForYou(who: string, ms: number): Promise<boolean> {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      await wait(400);
      if (!(await this.ask({ name: 'throw', who }).then(() => true, () => false))) return false;
    }
    return true;
  }
  /** The finger takes the thing and flings it away from `who`, letting go while still moving: a throw. */
  async fling(thing: string, who: string): Promise<void> {
    const at = this.#on(thing), me = this.#on(who), r = this.#p.canvas.getBoundingClientRect();
    const side = at.x >= me.x ? 1 : -1, far = Math.min(r.width * 0.3, 220);
    this.#press('pointerdown', at.x, at.y);
    await wait(TAKES_HOLD);
    const to = await this.#slide(at, { x: Math.max(r.left + 30, Math.min(r.right - 30, at.x + side * far)), y: at.y - 40 }, 360);
    this.#press('pointerup', to.x, to.y);
  }
  /** The finger picks it up and pulls it upwards and to the side, steadily, until it is let go of. */
  async grab(who: string): Promise<void> {
    const at = this.#on(who);
    this.#press('pointerdown', at.x, at.y);
    await wait(TAKES_HOLD);
    for (let i = 1; i <= 50; i++) {
      await wait(50);
      this.#press('pointermove', at.x - i * 2.4, at.y - i * 4.4);
    }
    await wait(300);
    this.#press('pointerup', at.x - 50 * 2.4, at.y - 50 * 4.4);
  }

  /**
   * The finger picks it up in the glade, carries it to the tree's door and holds it there until the view has gone in with it;
   * then over its room until the room glows, and lets go (`room`), or lets go at once beside the fire (`middle`).
   */
  async carryIn(who: string, end: 'room' | 'middle'): Promise<void> {
    const v = this.#p.visit()!, at = this.#on(who);
    this.#press('pointerdown', at.x, at.y);
    await wait(TAKES_HOLD);
    let f = { ...at };
    for (let i = 0; i < 160 && !v.inside; i++) {
      await wait(40);
      const d = v.onScreen('door');
      f = { x: f.x + (d.x - f.x) * 0.12, y: f.y + (d.y - f.y) * 0.12 };
      this.#press('pointermove', f.x, f.y);
    }
    if (!v.inside) throw new Error('the door did not take it in');
    await wait(900); // all the rooms are seen, and it is still in the hand
    const k = this.roomOf(who), fire = v.fireOnScreen();
    const to = end === 'room' && k !== null ? v.onScreen(k) : { x: fire.x + (f.x > fire.x ? 1 : -1) * 90, y: fire.y + 30 };
    f = await this.#slide(f, to, 900);
    await wait(end === 'room' ? 1100 : 300); // over its room it glows, and stays lit
    this.#press('pointerup', f.x, f.y);
  }
  /** The finger picks it up inside, carries it down to the door and holds it there until it is out with you; then lets go. */
  async carryOut(who: string): Promise<void> {
    const v = this.#p.visit()!, at = this.#on(who);
    this.#press('pointerdown', at.x, at.y);
    await wait(TAKES_HOLD);
    let f = await this.#slide(at, v.onScreen('door'), 1000);
    for (let i = 0; i < 80 && v.inside; i++) (await wait(40), this.#press('pointermove', f.x + Math.sin(i) * 2, f.y));
    if (v.inside) throw new Error('the door did not take it out');
    await wait(700);
    f = await this.#slide(f, { x: f.x + 120, y: f.y + 40 }, 700);
    this.#press('pointerup', f.x, f.y);
  }
  /** The finger moves there steadily in `ms`. */
  async #slide(from: { x: number; y: number }, to: { x: number; y: number }, ms: number): Promise<{ x: number; y: number }> {
    const steps = Math.ceil(ms / 40);
    for (let i = 1; i <= steps; i++) {
      await wait(40);
      this.#press('pointermove', from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
    }
    return to;
  }

  /** Where it is on the screen (for the scripts that try scenes). */
  on(who: string): { x: number; y: number } {
    return this.#on(who);
  }
  /** Where it is on the screen, from the page's top left: a little above the middle of its body, where one would touch it. */
  #on(who: string): { x: number; y: number } {
    const w = this.#p.where(who);
    if (!w) throw new Error('it is not on the screen');
    const p = w.middle.clone().setY(w.middle.y + w.height * 0.1).project(this.#p.camera), r = this.#p.canvas.getBoundingClientRect();
    return { x: r.left + (p.x * 0.5 + 0.5) * r.width, y: r.top + (0.5 - p.y * 0.5) * r.height };
  }
  #press(kind: 'pointerdown' | 'pointermove' | 'pointerup', x: number, y: number): void {
    const tip = this.#tip;
    tip.style.transform = `translate(${x}px, ${y}px)`;
    if (kind === 'pointerdown') tip.classList.add('shown', 'down');
    if (kind === 'pointerup') {
      tip.classList.remove('down');
      setTimeout(() => tip.classList.remove('shown'), 350);
    }
    this.#p.canvas.dispatchEvent(new PointerEvent(kind, { clientX: x, clientY: y, pointerId: FINGER, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, button: 0, buttons: kind === 'pointerup' ? 0 : 1 }));
  }
}

/** The button, the list and the fingertip. Shown only if this is a test home. */
export async function sceneButton(p: Parts): Promise<void> {
  const on = await fetch('/hearts').then((r) => (r.ok ? r.json() : null), () => null);
  if (!on?.on) return;
  const tip = document.createElement('div'), open = document.createElement('button'), list = document.createElement('section'), playing = document.createElement('div');
  tip.id = 'scene-finger';
  open.id = 'scenes-open';
  open.type = 'button';
  open.textContent = 'Scenes';
  open.setAttribute('aria-expanded', 'false');
  list.id = 'scenes';
  list.hidden = true;
  list.setAttribute('aria-label', 'Scenes to watch');
  playing.id = 'scene-now';
  playing.hidden = true;
  const player = new Player(p, tip);
  let last: Scene | null = null, busy = false;

  const play = async (scene: Scene) => {
    show(false);
    // One at a time. A press while another still plays is not lost without a word (B29): it says which one is still playing.
    if (busy) return void (playing.querySelector('span')!.textContent = `${last?.title ?? 'A scene'} is still playing: "${scene.title}" can start when it is over`);
    [busy, last] = [true, scene];
    playing.hidden = false;
    playing.querySelector('span')!.textContent = scene.title;
    playing.classList.remove('trouble');
    // A synthetic finger has no real pointer to capture: the hand's capture is a no-op while a scene plays.
    p.canvas.setPointerCapture = () => {};
    try {
      await scene.play(player);
    } catch (e) {
      playing.querySelector('span')!.textContent = `${scene.title}: ${(e as Error).message}`;
      playing.classList.add('trouble');
    } finally {
      delete (p.canvas as Partial<HTMLCanvasElement>).setPointerCapture;
      busy = false;
      if (!playing.classList.contains('trouble')) playing.querySelector('span')!.textContent = scene.title; // after a "still playing"
    }
  };
  const show = (shown: boolean) => {
    list.hidden = !shown;
    open.setAttribute('aria-expanded', String(shown));
  };

  const heading = document.createElement('h2');
  heading.textContent = 'Scenes to watch';
  list.append(heading);
  for (const scene of SCENES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = scene.title;
    b.addEventListener('click', () => void play(scene));
    list.append(b);
  }
  // The other hearts' moments: a row of numbers.
  const row = document.createElement('div'), label = document.createElement('span');
  row.className = 'hearts';
  label.textContent = 'Heart moments:';
  row.append(label);
  for (const n of [1, 2, 4, 5, 6, 7, 8, 9, 10]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = String(n);
    b.setAttribute('aria-label', `The moment of heart ${n}`);
    const scene: Scene = { title: `The moment of heart ${n}`, play: async (s) => s.glade((await s.ask({ name: 'heart', hearts: n })).who) };
    b.addEventListener('click', () => void play(scene));
    row.append(b);
  }
  list.append(row);
  // The owl's kinds, to compare by ear (I40): each button plays one call now, whatever the hour.
  const owls = document.createElement('div'), owlLabel = document.createElement('span');
  owls.className = 'hearts';
  owlLabel.textContent = 'Owl:';
  owls.append(owlLabel);
  const OWL_NAMES: Record<Owl, string> = { two: 'A', close: 'B', long: 'C', copy: 'D', pipe: 'old' };
  for (const kind of OWL_KINDS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = OWL_NAMES[kind];
    b.setAttribute('aria-label', `The owl, ${OWL_NAMES[kind]}${OWLS_IN_GAME.includes(kind) ? ' (one of the two the night plays now)' : ''}`);
    b.addEventListener('click', () => p.owl(kind));
    owls.append(b);
  }
  list.append(owls);

  playing.innerHTML = '<span></span><button type="button">Again</button><button type="button" aria-label="Close">×</button>';
  const [again, close] = playing.querySelectorAll('button');
  again.addEventListener('click', () => last && void play(last));
  close.addEventListener('click', () => (playing.hidden = true));
  open.addEventListener('click', () => show(list.hidden !== false));
  document.body.append(open, list, playing, tip);
  // A few handles for the scripts that try scenes in a browser (test homes only); nothing in the page uses them.
  (window as unknown as { scenes: object }).scenes = {
    play: (title: string) => { const scene = SCENES.find((x) => x.title.startsWith(title)); return scene ? play(scene) : Promise.reject(new Error('no such scene')); },
    on: (id: string) => { try { return player.on(id); } catch { return null; } },
    at: (id: string) => { const w = p.where(id); return w && { x: w.middle.x, y: w.middle.y, z: w.middle.z }; }, // in the world, not on the screen
    ask: (a: StageAsk) => player.ask(a), glade: (who: string) => player.glade(who), fling: (thing: string, who: string) => player.fling(thing, who), tree: () => player.tree(null), roomAt: (second: number, who?: string) => player.roomAt(second, who),
    get busy() { return busy; },
  };
}
