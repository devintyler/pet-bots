// The panel of the shop, and the button with your sparks. What is for sale are things like any other, so their pictures come from
// the stage. Names and notes may come from a model: they are only ever set as plain text.
import type { Offer, ShopNow } from '../shared/shop.ts';
import type { Link } from './link.ts';
import type { Room } from './room.ts';
import type { Pictures } from './together.ts';
import { sorry } from './scenery/snail.ts';
import type { HollowShop } from './ui/hollow.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.3 6.9.8-5.1 4.700 1.400 6.800L12 17.400 5.900 20.800l1.400-6.800L2.200 9.300l6.900-.8z" fill="#f6b93a" stroke="#1e3b3a" stroke-width="1.700" stroke-linejoin="round"/></svg>';
/** So many sparks, as a star and a number. */
function sparks(many: number | string): HTMLElement {
  const box = Object.assign(document.createElement('span'), { className: 'sparks', innerHTML: STAR }); // our own drawing
  box.append(String(many));
  return box;
}
export const plural = (n: number) => `${n} spark${n === 1 ? '' : 's'}`;
/** When there will be something new, in the words of somebody who does not look at the clock. */
export function whenNew(next: number | undefined, now: number): string {
  if (!next) return '';
  const hour = (at: number) => new Date(at).getHours(), today = new Date(next).toDateString() === new Date(now).toDateString();
  if (hour(next) >= 12) return today ? 'What is sold is filled up again in the afternoon.' : 'New things come tomorrow afternoon.';
  return today ? 'New things come later this morning.' : 'New things come tomorrow morning.';
}

type Parts = {
  room: Room; tell: Link['tell']; pictures: Pictures;
  now: () => number;
  bell: () => void;
  bought: (offer: Offer, to: string | null, note: string | undefined) => void; // `to`: whom it was given to, if it was bought for somebody
  wished: (thing: string, who: string) => boolean; // this one wants the very thing
  /** It is given what it wished for: the page goes there to see it, and then sends it (page.ts). The panel has closed. */
  gladden: (offer: Offer, who: string, send: () => ReturnType<Link['tell']>) => Promise<void>;
  look: () => void; // at the stall
  grown: HollowShop; // its form on a wide screen
};
export class ShopPanel {
  #p: Parts;
  #chosen: string | null = null;
  #for: string | null = null; // the creature whose wish it is: what is bought goes straight to it
  #drawn = '';
  #had: number | null = null;
  #busy = false;
  #mine = false; // it is for your own basket, although somebody would love it

  constructor(parts: Parts) {
    this.#p = parts;
    at('shop-buy').addEventListener('click', () => {
      if (at('shop-buy').getAttribute('aria-disabled') !== 'true') return void this.#buy();
      parts.grown.refused(); // the grown shop shows it: too dear
      sorry();
    });
    at('shop-sparks').addEventListener('click', () => this.#switch());
  }
  opened(): void {
    this.#chosen = this.#for = null;
    this.#mine = false;
    this.#drawn = '';
    at('shop-why').textContent = '';
    this.#p.look();
  }
  choose(id: string): void {
    if (id !== this.#chosen) (this.#for = null), (this.#mine = false); // another thing: it is not for that one any more
    this.#chosen = id;
    at('shop-why').textContent = '';
    if (this.#p.grown.arranged) this.#p.grown.picked(this.#p.room.things.get(id)?.slot ?? 0);
    this.refresh();
  }
  /** What somebody wishes for was tapped: the thing, for that one. If the shop has not got it today, the window says so. */
  chooseFor(id: string, who: string): void {
    const { shop, creatures } = this.#p.room, name = creatures.get(who)?.record.name ?? 'It';
    this.#drawn = '';
    if (!shop?.offers.some((o) => o.thing === id)) {
      this.#chosen = this.#for = null;
      at('shop-why').textContent = `${name} wished for something that is not in the shop at the moment. ${whenNew(shop?.next, this.#p.now())}`.trim();
      return this.refresh();
    }
    this.#for = who;
    this.choose(id);
    this.#for = who;
    this.refresh();
  }
  /** "Into my basket": bought, but not for the one who would love it. */
  forMe(): void {
    this.#for = null;
    this.#mine = true;
    void this.#buy();
  }
  /** Something has changed. It is called often, so only what looks different is drawn again. */
  refresh(): void {
    const { shop, things } = this.#p.room;
    if (!shop) return;
    this.#button(shop);
    if (at('shop').hidden) return;
    if (!shop.offers.some((o) => o.thing === this.#chosen)) {
      if (this.#for && this.#chosen) at('shop-why').textContent = 'That is not in the shop any more.';
      this.#chosen = this.#for = null;
    }
    const who = this.#for && this.#p.room.creatures.get(this.#for);
    if (this.#for && !who) this.#for = null; // it has left
    const now = JSON.stringify([this.#p.grown.arranged, this.#p.room.together?.each.map((e) => e.wants), shop, this.#chosen, this.#for, who && [who.record.name, who.carried, who.stance], shop.offers.map((o) => things.has(o.thing))]);
    if (now === this.#drawn) return;
    this.#drawn = now;
    this.#draw(shop);
  }
  /** Your sparks, always to be seen. While everything is free it is simply the shop. */
  #button(shop: ShopNow): void {
    const button = at('shop-open'), shows = shop.free ? 'free' : String(shop.sparks);
    if (button.dataset.shows !== shows) {
      button.dataset.shows = shows;
      button.replaceChildren(...(shop.free ? ['Shop'] : [sparks(shop.sparks)]));
      button.setAttribute('aria-label', shop.free ? 'The shop. Everything is free' : `The shop. You have ${plural(shop.sparks)}`);
      if (this.#had !== null && shop.sparks > this.#had && !shop.free) {
        button.classList.remove('more');
        void button.offsetWidth; // so that it hops again
        button.classList.add('more');
      }
    }
    this.#had = shop.sparks;
  }
  #draw(shop: ShopNow): void {
    const { things } = this.#p.room, { grown } = this.#p, wants = (thing: string) => this.#p.room.together?.each.find((e) => e.wants === thing)?.who;
    // In the grown shop a thing that somebody would love is for that one, unless you say otherwise.
    if (grown.arranged && this.#chosen && !this.#for && !this.#mine) this.#for = wants(this.#chosen) ?? null;
    at('shop-goods').replaceChildren(...shop.offers.map((o) => {
      const button = document.createElement('button'), record = things.get(o.thing)?.record, dear = !shop.free && o.price > shop.sparks;
      button.type = 'button';
      button.className = dear ? 'dear' : '';
      button.title = record?.name ?? '';
      button.setAttribute('aria-label', `${record?.name ?? 'Something'}, ${shop.free ? 'free' : plural(o.price)}`);
      button.setAttribute('aria-pressed', String(o.thing === this.#chosen));
      button.append(this.#p.pictures.of(o.thing, '?'), shop.free ? Object.assign(document.createElement('span'), { className: 'sparks', textContent: 'free' }) : sparks(o.price));
      button.addEventListener('click', () => this.choose(o.thing));
      if (grown.arranged) {
        const price = button.lastElementChild!, lover = wants(o.thing);
        button.removeAttribute('title'); // its name is on the board, and a tag would lie over it
        grown.good(button, things.get(o.thing)?.slot ?? 0, price, { dear, chosen: o.thing === this.#chosen, loves: lover ? this.#p.pictures.of(lover, this.#p.room.creatures.get(lover)?.record.name ?? '?') : null });
      }
      return button;
    }));
    const one = shop.offers.find((o) => o.thing === this.#chosen), record = one && things.get(one.thing)?.record;
    at('shop-one').hidden = !record;
    if (one && record) {
      at('shop-name').textContent = record.name;
      at('shop-note').textContent = `${record.note}${one.kind === 'food' ? ' To eat.' : ''}`;
      const buy = at<HTMLButtonElement>('shop-buy'), short = shop.free ? 0 : one.price - shop.sparks;
      const who = this.#for ? this.#p.room.creatures.get(this.#for) : undefined, name = who?.record.name ?? '';
      const held = !!who?.carried; // it cannot take it from the hand that holds it
      at('shop-for').textContent = !who ? '' : held ? `For ${name}. It is being held: put it down first, then it can be given.` : who.stance === 'nap' || who.stance === 'sleep' ? `For ${name}, who is asleep: it will find it when it wakes up.` : `For ${name}: it is given at once.`;
      if (who && grown.arranged) at('shop-for').textContent = held ? `Put ${name} down first, then it can be given.` : who.stance === 'nap' || who.stance === 'sleep' ? `${name} is asleep: it finds it when it wakes up.` : `${name} would love this one.`; // the board has less room
      buy.disabled = held || (short > 0 && !grown.arranged);
      const more = `${plural(short)} more, and it is ${who ? `${name}'s` : 'yours'}`;
      buy.replaceChildren(...(short > 0 ? [more] : who ? [shop.free ? `Give it to ${name}` : `Give it to ${name}${grown.arranged ? '' : ' for'} `, ...(shop.free ? [] : [sparks(one.price)])] : shop.free ? ['Take it'] : ['Take it for ', sparks(one.price)]));
    }
    if (grown.arranged) {
      const who = this.#for ? this.#p.room.creatures.get(this.#for)?.record.name ?? '' : '';
      grown.dress({ shop, one: record && one, picture: one ? this.#p.pictures.of(one.thing, '?') : null, who, short: one && !shop.free ? Math.max(0, one.price - shop.sparks) : 0 });
    }
    at('shop-next').textContent = shop.offers.length ? whenNew(shop.next, this.#p.now()) : `Everything is sold. ${whenNew(shop.next, this.#p.now())}`;
    at('shop-sparks').setAttribute('aria-checked', String(!shop.free));
    at('shop-about').textContent = shop.free ? `Everything is free. Your ${plural(shop.sparks)} ${shop.sparks === 1 ? 'is' : 'are'} kept until you switch this on again.` : 'Happy creatures leave sparks lying about, clean ones a few more. Tap one to pick it up.';
  }
  async #buy(): Promise<void> {
    const offer = this.#p.room.shop?.offers.find((o) => o.thing === this.#chosen);
    if (!offer || this.#busy) return;
    this.#busy = true;
    const to = this.#for;
    const send = () => this.#p.tell({ kind: 'buy', thing: offer.thing, ...(to && { for: to }) });
    if (to && this.#p.wished(offer.thing, to)) return this.#p.gladden(offer, to, send).finally(() => (this.#busy = false));
    const { ok, why } = await send().finally(() => (this.#busy = false));
    if (!ok) return void (at('shop-why').textContent = why ?? 'That did not work.');
    this.#p.grown.arranged ? this.#p.grown.bought() : this.#p.bell();
    this.#for = null;
    at('shop-why').textContent = why ?? ''; // said even though it worked: somebody asleep, or a gift that stayed in your basket
    this.#p.bought(offer, to, why);
  }
  async #switch(): Promise<void> {
    const { shop } = this.#p.room;
    if (!shop) return;
    const { ok, why } = await this.#p.tell({ kind: 'change-setting', path: 'world.sparks', to: shop.free });
    if (!ok) at('shop-about').textContent = why ?? 'That could not be saved.';
  }
}
