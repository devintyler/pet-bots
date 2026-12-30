// The drum for the rhythm game at heart 8 (world/rhythm.ts). While one hops you a rhythm, a round drum in its colours comes
// up at the bottom of the screen with its portrait and a row of dots: the rhythm, spaced as it is. Each time it lands, the drum
// thumps and a dot lights ("listen…"). Then it is your turn ("tap it back!"): every tap on the drum is a tik you hear, a squish,
// and the next dot lights. With as many taps as it hopped, or after a pause, the taps go to the world, which says whether they
// were roughly right; the creature answers in the home. The whole drum is the target: a thumb cannot miss it.
//
// Your own pages only (a page that only looks has nothing to tap). Nothing is decided here: the world judges (`matches`).
import type { Act, CreatureNow } from '../shared/messages.ts';
import type { Say } from './link.ts';
import type { Heard } from '../shared/drawing.ts';
import type { Room } from './room.ts';

type Parts = {
  room: Pick<Room, 'creatures' | 'acts' | 'may'>;
  /** The server's time now, in ms. */
  now(): number;
  tell(say: Say): void;
  sound(heard: Heard): void;
  portrait(id: string): HTMLElement;
  /** Is it in the part of the place on the screen? The drum is for one you can watch; the notice leads you to the others. */
  here(id: string): boolean;
};
/** After your last tap, so long without another and the taps are sent anyway (ms). */
const PAUSE = 1600;
/** After the right number of taps, a moment before they are sent: a last tap of a bouncing finger still counts as one. */
const SETTLE = 220;

/** What the drum shows: whose rhythm, and whether it is hopping it now (listen) or waiting for you (tap). */
export type DrumNow = { who: string; beats: number[]; hops?: Act; listens: boolean } | null;

/** Who has a rhythm going now, if anybody: one that hops it (an act with `beats`), or waits for your taps. */
export function drumNow(room: Pick<Room, 'creatures' | 'acts'>, now: number, here: (id: string) => boolean = () => true): DrumNow {
  for (const c of room.creatures.values()) {
    if (!here(c.id)) continue;
    const act = room.acts.get(c.id), hops = act?.beats && now < act.ends ? act : undefined;
    if (hops) return { who: c.id, beats: hops.beats!.map((b) => b - hops.beats![0]), hops, listens: false };
    if (c.rhythm && now < c.rhythm.until) return { who: c.id, beats: c.rhythm.beats, listens: true };
  }
  return null;
}

export class Drum {
  #p: Parts;
  #box: HTMLElement;
  #pad: HTMLButtonElement;
  #dots: HTMLElement;
  #say: HTMLElement;
  #face: HTMLElement;
  #now: DrumNow = null;
  #shownFor = '';
  #taps: number[] = []; // performance.now() of each of your taps
  #sendAt = 0;
  #sent = ''; // the rhythm the taps were sent for: no more taps until it is hopped again or another
  #flashed = new Set<number>(); // the beats of the hop now that have thumped already

  constructor(parts: Parts) {
    this.#p = parts;
    this.#box = Object.assign(document.createElement('div'), { id: 'drum', hidden: true });
    this.#face = Object.assign(document.createElement('div'), { className: 'face' });
    this.#say = Object.assign(document.createElement('b'), { className: 'say' });
    this.#pad = Object.assign(document.createElement('button'), { type: 'button', className: 'pad', ariaLabel: 'drum: tap the rhythm back' });
    this.#pad.append(Object.assign(document.createElement('span'), { className: 'skin' }));
    this.#dots = Object.assign(document.createElement('div'), { className: 'dots' });
    this.#box.append(this.#face, this.#say, this.#pad, this.#dots);
    document.body.append(this.#box);
    // pointerdown, not click: a click comes late, and a rhythm is about the moment.
    this.#pad.addEventListener('pointerdown', (e) => (e.preventDefault(), this.#tap()));
    this.#pad.addEventListener('animationend', () => this.#pad.classList.remove('thump', 'tik')); // back to plain, ready for the next
    this.#pad.addEventListener('keydown', (e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && (e.preventDefault(), this.#tap()));
  }

  /** Every frame. */
  update(): void {
    const { room } = this.#p, now = this.#p.now(), was = this.#now;
    const is = room.may === 'act' ? drumNow(room, now, this.#p.here) : null;
    this.#now = is;
    if (!is) {
      if (!this.#box.hidden) this.#box.hidden = true;
      this.#shownFor = '';
      this.#taps = [];
      return;
    }
    const c = room.creatures.get(is.who)!, key = `${is.who} ${is.beats.join()}`;
    if (this.#shownFor !== key) this.#show(c, is.beats, key);
    this.#box.hidden = false;
    if (is.hops) {
      // It hops: the drum thumps on each landing, and the dots light one after the other.
      if (was?.hops?.act !== is.hops.act) (this.#flashed.clear(), (this.#taps = []), (this.#sent = ''));
      is.hops.beats!.forEach((b, i) => {
        if (now >= is.hops!.arrives + b && !this.#flashed.has(i)) {
          this.#flashed.add(i);
          this.#light(i, 'its');
          this.#thump('its');
        }
      });
    }
    const yours = is.listens && this.#sent !== key;
    this.#box.classList.toggle('yours', yours);
    this.#box.classList.toggle('listen', !!is.hops);
    const say = is.hops ? 'listen…' : this.#sent === key ? '…' : this.#taps.length ? 'tap tap…' : 'your turn: tap it back!';
    if (this.#say.textContent !== say) this.#say.textContent = say;
    if (!is.hops && !this.#taps.length && this.#sent !== key && was?.hops) this.#lightAll(false);
    // Enough taps, or a pause after the last: off they go.
    if (this.#taps.length && performance.now() >= this.#sendAt) this.#send(key);
  }

  #show(c: CreatureNow, beats: number[], key: string): void {
    this.#shownFor = key;
    this.#face.replaceChildren(this.#p.portrait(c.id));
    this.#box.style.setProperty('--main', c.record.colors.main);
    this.#box.style.setProperty('--second', c.record.colors.second ?? c.record.colors.main);
    // The dots are spaced as the rhythm is: one can see the gap one has to wait.
    const long = beats.at(-1) || 1;
    this.#dots.replaceChildren(...beats.map((b) => Object.assign(document.createElement('i'), { style: `left: ${(b / long) * 100}%` })));
    this.#taps = [];
    this.#flashed.clear();
  }
  #tap(): void {
    const is = this.#now;
    this.#thump('yours');
    if (!is?.listens || is.hops || this.#sent === this.#shownFor) return; // a tap while it hops, or after sending, is only a drum
    const t = performance.now();
    if (this.#taps.length && t - this.#taps.at(-1)! < 80) return; // a bouncing finger
    this.#taps.push(t);
    this.#light(this.#taps.length - 1, 'yours');
    this.#sendAt = t + (this.#taps.length >= is.beats.length ? SETTLE : PAUSE);
  }
  #send(key: string): void {
    const is = this.#now!, first = this.#taps[0];
    const taps = this.#taps.slice(0, 12).map((t) => Math.min(20_000, Math.round(t - first)));
    this.#taps = [];
    this.#sent = key;
    this.#p.tell({ kind: 'rhythm', who: is.who, taps });
    setTimeout(() => this.#lightAll(false), 500);
  }
  #thump(whose: 'its' | 'yours'): void {
    const pad = this.#pad;
    pad.classList.remove('thump', 'tik');
    void pad.offsetWidth; // the animation again from the start
    pad.classList.add(whose === 'its' ? 'thump' : 'tik');
    if (whose === 'yours') this.#p.sound({ what: 'beat', id: 'finger', strength: 1 }); // its own thumps are heard from its feet (draw)
  }
  #light(i: number, whose: 'its' | 'yours'): void {
    const dot = this.#dots.children[i] as HTMLElement | undefined;
    if (!dot) return;
    dot.className = whose;
    dot.animate([{ transform: 'translate(-50%, -50%) scale(1.8)' }, { transform: 'translate(-50%, -50%) scale(1)' }], { duration: 260, easing: 'cubic-bezier(.3, 1.6, .5, 1)' });
  }
  #lightAll(on: boolean): void {
    for (const dot of this.#dots.children) (dot as HTMLElement).className = on ? 'its' : '';
  }
}
