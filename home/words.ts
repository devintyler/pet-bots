// What you call things, and what you say to them: the line on a card to type a name, the small card about a spot or a visitor,
// the line to say something, your own words at the edge of the screen, and the small tag that asks for a name. Only the owner's
// page gets any of it. What you type is only ever set as plain text.
import { setHidden } from './ui/arrange.ts';
import type { Place } from '../shared/place.ts';
import { VISITOR_KINDS } from '../shared/visitor.ts';
import { SHOP } from '../shared/shop.ts';
import { SNOWMAN } from '../shared/sky.ts';
import { TREE, TREE_FIRE, fireAt } from '../shared/tree.ts';
import type { Stage } from '../shared/drawing.ts';
import type { Link, Say } from './link.ts';
import type { Room } from './room.ts';
import type { Pictures } from './together.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SAID = 4000; // how long your own words stay at the edge of the screen
const TAG = 3500; // and how long the tag stays at a spot that was tapped

/** The snowman, as a spot like any other: it can be tapped and named. It is not a point of the place, so nobody walks to it. */
export const snowmanPoint = (place: Place): Place['points'][number] | undefined =>
  place.snowman && { id: SNOWMAN, kind: 'view', at: { patch: place.patches[0].id, ...place.snowman }, text: 'the snowman that they built' };
/** The fire in the old tree, as a spot too: it moves as the ring of rooms grows, so the page says how many there are. */
let fireRooms = 0;
export const treeRooms = (n: number): void => void (fireRooms = n);
const firePoint = (): Place['points'][number] | undefined => (fireRooms ? { id: TREE_FIRE, kind: 'view', at: { patch: TREE.area, ...fireAt(fireRooms) }, text: 'the fire in the old tree' } : undefined);
export const pointOf = (place: Place | null | undefined, id: string): Place['points'][number] | undefined =>
  place?.points.find((p) => p.id === id) ?? (place && id === SNOWMAN ? snowmanPoint(place) : id === TREE_FIRE ? firePoint() : undefined);

/** What can be named that is not a thing: a point of the place, or a kind of visitor. */
export type Named = { point: string } | { visitor: string };

/** "Beware", "Beware and Selvedge", "Beware, Selvedge and Steepwell". */
export const together = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** What stands over the line to all: who is going to hear it. */
export const willHear = (names: readonly string[]): string => (names.length ? `${together(names)} will hear it.` : 'Nobody is on the screen just now.');
export const linesLeft = (left: number): string => (left === 0 ? 'No more lines today' : left === 1 ? '1 line left today' : `${left} lines left today`);
/** A kind of visitor, as one says it. */
export const kindWords = (kind: string): string => (kind === 'leaf' ? 'the falling leaf' : `the ${kind}`);

type Parts = {
  room: Room;
  tell: (say: Say) => ReturnType<Link['tell']>;
  stage: Pick<Stage, 'where'>;
  pictures: Pictures;
  /** Who is on the screen at this moment: they are the ones a line to all reaches. */
  seen: () => string[];
  /** A picture of a point of the place: there is none of the scenery itself. */
  sign: (point: string) => HTMLElement | null;
  thing: () => string | null; // whose card is open
  who: () => string | null; // whose card is open
  /** On a phone one can pick who hears a line (ui/phone-bar.ts): draws that row, with the one that is picked. */
  toWhom?: (chosen: string | null, pick: (id: string | null) => void) => void;
  /** The other cards and panels go away. */
  closeOthers: () => void;
  showThing: (id: string) => void;
  /** Where on the screen a spot of the home is; null if it is not in the picture. */
  screen: (at: { x: number; y: number; z: number }) => { x: number; y: number } | null;
  /** Where the drawing of a point is. */
  spot: (point: Place['points'][number]) => { x: number; y: number; z: number };
};

/** One line to type, with its button and a place for why not. */
class Line {
  readonly form: HTMLFormElement;
  readonly input: HTMLInputElement;
  readonly button: HTMLButtonElement;
  #why: HTMLElement;
  #busy = false;
  constructor(id: string, send: (words: string) => Promise<{ ok: boolean; why?: string }>) {
    this.form = at<HTMLFormElement>(id);
    this.input = this.form.querySelector('input')!;
    this.button = this.form.querySelector('button')!;
    this.#why = this.form.querySelector('.why')!;
    this.form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.#busy) return;
      this.#busy = true;
      this.#why.textContent = '';
      const { ok, why } = await send(this.input.value.replace(/\s+/g, ' ').trim());
      this.#busy = false;
      if (ok) this.input.blur(); // the keyboard goes down, and one sees what happens
      else this.#why.textContent = why ?? 'That did not work.';
    });
  }
  clear(value = ''): void {
    this.input.value = value;
    this.#why.textContent = '';
  }
}

export class Words {
  #p: Parts;
  #thing: Line;
  #spot: Line;
  #card: Line;
  #say: Line;
  #spotIs: Named | null = null;
  #to: string | null = null; // the line to all is for this one alone
  #tag: { named: Named; until: number } | null = null;
  #cardOf: string | null = null; // whose card the line on it was typed for
  #saidUntil = 0;
  #drawn = { thing: '', card: '', spot: '', say: '', tag: '', hear: '' };

  constructor(parts: Parts) {
    this.#p = parts;
    this.#thing = new Line('thing-naming', (name) => this.#name(this.#p.thing(), name));
    this.#spot = new Line('spot-naming', (name) => this.#name(this.#spotIs && this.#what(this.#spotIs), name));
    this.#card = new Line('card-say', (words) => this.#speak(this.#card, words, this.#p.who() ?? undefined));
    this.#say = new Line('say-line', async (words) => {
      const answer = await this.#speak(this.#say, words, this.#to ?? undefined);
      if (answer.ok) this.close();
      return answer;
    });
    at('say-open').addEventListener('click', () => this.openSay(null));
    at('say-close').addEventListener('click', () => this.close());
    at('spot-close').addEventListener('click', () => this.close());
    at('name-tag').addEventListener('click', () => {
      const wanted = this.#p.room.nameWanted, tag = this.#tag?.named;
      if (tag) return this.show(tag);
      if (!wanted) return;
      if (this.#p.room.things.has(wanted.what)) return this.#p.showThing(wanted.what);
      const kind = VISITOR_KINDS.find((k) => k === wanted.what);
      this.show(kind ? { visitor: kind } : { point: wanted.what });
    });
  }
  /** The line to everybody on the screen, or on a phone to one of them; pressed again, it closes. */
  openSay(to: string | null): void {
    const open = at('say').hidden;
    this.#p.closeOthers();
    this.close();
    at('say').hidden = !open;
    this.#drawn.say = '';
    this.#say.clear();
    this.#pick(to);
    this.update();
    if (open) this.#say.input.focus();
  }
  #pick(to: string | null): void {
    this.#to = to && this.#p.room.creatures.has(to) ? to : null;
    this.#drawn.hear = '';
    this.#say.input.placeholder = this.#to ? `To ${this.#nameOf(this.#to)} only` : 'They all hear it';
    this.#p.toWhom?.(this.#to, (id) => (this.#pick(id), this.update(), this.#say.input.focus()));
  }
  /** A line is being typed into: nothing should move or fade meanwhile. */
  get typing(): boolean {
    return document.activeElement instanceof HTMLInputElement && !!document.activeElement.closest('.line');
  }
  get #mine(): boolean {
    return this.#p.room.may === 'act';
  }
  #what(named: Named): string {
    return 'point' in named ? named.point : named.visitor;
  }
  async #name(what: string | null | undefined, name: string): Promise<{ ok: boolean; why?: string }> {
    if (!what) return { ok: false };
    const answer = await this.#p.tell({ kind: 'name', what, name });
    if (answer.ok) this.#drawn.spot = this.#drawn.thing = '';
    return answer;
  }
  async #speak(line: Line, words: string, to?: string): Promise<{ ok: boolean; why?: string }> {
    if (!words) return { ok: false, why: 'Type something first.' };
    const answer = await this.#p.tell({ kind: 'say', words, ...(to ? { to } : { seen: this.#p.seen().slice(0, 12) }) });
    if (!answer.ok) return answer;
    line.clear();
    const said = at('said');
    said.replaceChildren(Object.assign(document.createElement('b'), { textContent: to ? `To ${this.#nameOf(to)}` : 'To all' }), words);
    said.classList.add('shown');
    this.#saidUntil = performance.now() + SAID;
    return answer;
  }
  /** A short word of the home's own, in the same place as your lines: why something cannot be just now. */
  note(text: string): void {
    const said = at('said');
    said.textContent = text;
    said.classList.add('shown');
    this.#saidUntil = performance.now() + SAID;
  }
  #nameOf(id: string): string {
    return this.#p.room.creatures.get(id)?.record.name ?? 'it';
  }
  /** Your line has reached these: said under your own words, so that one knows also of those one cannot see. */
  heard(who: readonly string[]): void {
    const said = at('said');
    if (!said.classList.contains('shown')) return;
    said.querySelector('small')?.remove();
    said.append(Object.assign(document.createElement('small'), { textContent: who.length ? `${together(who.map((id) => this.#nameOf(id)))} heard you` : 'Nobody heard it' }));
    this.#saidUntil = performance.now() + SAID;
  }

  /** A spot of the scenery was tapped: a small tag there offers to name it. */
  tag(named: Named): void {
    if (!this.#mine) return;
    this.#tag = { named, until: performance.now() + TAG };
    this.#drawn.tag = '';
  }
  /** The small card about a spot or a visitor. */
  show(named: Named): void {
    if (!this.#mine) return;
    this.#p.closeOthers();
    this.close();
    this.#spotIs = named;
    this.#tag = null;
    this.#spot.clear();
    this.#drawn.spot = '';
    at('spot').hidden = false;
    this.update();
  }
  /** Its cards go away, for instance because something else was tapped. */
  close(): void {
    at('spot').hidden = at('say').hidden = true;
    this.#spotIs = null;
    this.#tag = null;
    this.#drawn.tag = '';
  }

  /** Every frame. Only what has changed is written. */
  update(): void {
    const { room } = this.#p, mine = this.#mine, saying = mine ? room.saying : null, may = !!saying?.perDay;
    at('say-open').hidden = !may;
    if (!may) at('say').hidden = true;
    if (!mine) at('spot').hidden = true;
    // somebody else's card has been opened, by a portrait for instance: one card at a time
    if ((this.#p.who() || this.#p.thing()) && (!at('spot').hidden || !at('say').hidden)) this.close();
    const now = performance.now();
    if (now >= this.#saidUntil) at('said').classList.remove('shown');

    const thing = this.#p.thing(), t = thing ? room.things.get(thing) : undefined;
    this.#fresh('thing', [thing, mine, t?.wrapped, t?.in === SHOP, thing && room.names.get(thing), room.nameWanted?.what === thing], () => {
      this.#thing.form.hidden = !mine || !t || !!t.wrapped || t.in === SHOP;
      if (!t) return;
      const known = room.names.get(t.id) ?? '', asks = room.nameWanted?.what === t.id ? room.creatures.get(room.nameWanted.who)?.record.name : undefined;
      this.#thing.clear(known);
      this.#thing.input.placeholder = asks ? `${asks} wants a name for it` : 'What do you call it?';
      this.#thing.button.textContent = known ? 'Rename' : 'Name it';
    });

    const who = this.#p.who();
    if (who !== this.#cardOf) {
      this.#cardOf = who;
      this.#card.clear(); // what was typed to one is not for the next
    }
    const talks = !document.getElementById('card-talk')!.hidden; // nine hearts: it is talked with instead (talk.ts)
    this.#fresh('card', [who, may, talks, saying?.left, room.creatures.get(who ?? '')?.record.name], () => {
      this.#card.form.hidden = !who || !may || talks;
      if (!who || !may || talks) return;
      const name = this.#nameOf(who);
      this.#card.input.placeholder = `To ${name} only`;
      this.#card.input.setAttribute('aria-label', `Say something to ${name} only`);
      this.#card.input.disabled = this.#card.button.disabled = !saying!.left;
      at('card-say-who').textContent = `Say to ${name} only. Nobody else hears it.`;
      at('card-say-left').textContent = linesLeft(saying!.left);
    });
    this.#fresh('say', [may, saying?.left], () => {
      this.#say.input.disabled = this.#say.button.disabled = !saying?.left;
      at('say-left').textContent = saying ? linesLeft(saying.left) : '';
    });

    if (!at('say').hidden) {
      if (this.#to && !room.creatures.has(this.#to)) this.#pick(null); // it has left meanwhile
      const names = this.#to ? [] : this.#p.seen().map((id) => this.#nameOf(id)), only = this.#to && `Only ${this.#nameOf(this.#to)} will hear it.`;
      this.#fresh('hear', [only, names], () => (at('say-hear').textContent = only || willHear(names)));
    }
    const spot = this.#spotIs;
    if (spot) this.#fresh('spot', [spot, room.names.get(this.#what(spot)), room.nameWanted?.what === this.#what(spot)], () => this.#spotCard(spot));
    this.#showTag(now);
  }
  #fresh(what: 'thing' | 'card' | 'spot' | 'say' | 'tag' | 'hear', from: unknown, draw: () => void): void {
    const now = JSON.stringify(from);
    if (this.#drawn[what] === now) return;
    this.#drawn[what] = now;
    draw();
  }
  #spotCard(named: Named): void {
    const { room, pictures } = this.#p, what = this.#what(named), known = room.names.get(what) ?? '';
    const text = 'point' in named ? (pointOf(room.place, what)?.text ?? '') : '';
    let picture: HTMLElement | null = null;
    if ('point' in named) picture = this.#p.sign(what);
    else {
      const one = [...room.visitors.values()].find((v) => v.kind === what);
      picture = one ? pictures.of(one.id, what) : null;
    }
    at('spot-picture').replaceChildren(...(picture ? [picture] : []));
    at('spot-name').textContent = known || ('point' in named ? (what === SNOWMAN ? 'The snowman' : what === TREE_FIRE ? 'The fire' : 'This spot') : kindWords(what).replace(/^./, (c) => c.toUpperCase()));
    at('spot-text').textContent = text.replace(/^./, (c) => c.toUpperCase());
    const asks = room.nameWanted?.what === what ? room.creatures.get(room.nameWanted.who)?.record.name : undefined;
    this.#spot.clear(known);
    this.#spot.input.placeholder = asks ? `${asks} wants a name for it` : 'What do you call it?';
    this.#spot.button.textContent = known ? 'Rename' : 'Name it';
  }
  /** The tag at a tapped spot, or at what somebody wants a name for. */
  #showTag(now: number): void {
    const { room, stage, screen } = this.#p, tag = at<HTMLButtonElement>('name-tag');
    if (this.#tag && now >= this.#tag.until) this.#tag = null;
    const wanted = this.#mine ? room.nameWanted : null;
    const what = this.#tag ? this.#what(this.#tag.named) : wanted?.what;
    const busy = !at('spot').hidden || (!this.#tag && this.#p.thing() === what);
    const point = what ? pointOf(room.place, what) : undefined;
    const visitor = what ? [...room.visitors.values()].find((v) => v.kind === what) : undefined;
    const body = what && !point ? (stage.where(visitor?.id ?? what)?.middle ?? null) : null;
    const spot = point ? this.#p.spot(point) : body && { x: body.x, y: body.y + 0.3, z: body.z };
    const where = what && !busy && spot ? screen(spot) : null;
    setHidden(tag, !where);
    if (!where) return;
    const words = this.#tag ? (room.names.get(what!) ?? 'Name it') : 'Name it?';
    if (this.#drawn.tag !== words) {
      this.#drawn.tag = words;
      tag.querySelector('span')!.textContent = words;
    }
    tag.classList.toggle('asks', !this.#tag);
    // below the buttons at the top, and on the screen also when the spot is at its edge
    const half = tag.offsetWidth / 2 + 6, x = Math.min(Math.max(where.x, half), innerWidth - half), y = Math.max(where.y, tag.offsetHeight + 62);
    tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }
}
