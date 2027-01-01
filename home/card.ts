// The row of small portraits, and the card about whoever was tapped. Names, notes and answers come from a model or the
// server, so they are only ever set as plain text.
//
// The card has five forms with the same parts: two grown ones for a wide screen, outside and for whoever is in the old tree
// (ui/creature-card.ts, ui/tree-card.ts), the same two as low sheets for a phone (ui/sheet-card.ts), and the small one of before. What is said here goes into all of them; `this.#grown` is
// the grown one that is up or was last, and `this.#grown.arranged` says whether one is.
import { isLeap } from '../shared/place.ts';
import { TREE, inTree } from '../shared/tree.ts';
import type { Stage } from '../shared/drawing.ts';
import type { Eye } from './eye.ts';
import type { Link } from './link.ts';
import type { OwnSheet } from './own-sheet.ts';
import type { Room } from './room.ts';
import { NO_LONGER_SHY, OWNER, PAIR_HEARTS } from '../shared/together.ts';
import type { Together } from '../shared/together.ts';
import type { Choice } from '../shared/questions.ts';
import type { CreatureNow, Act, ThingNow } from '../shared/messages.ts';
import { SHOP } from '../shared/shop.ts';
import { hearts, ladder } from './together.ts';
import type { Pictures } from './together.ts';
import { drawn, signNow } from './aim-signs.ts';
import { mindWords } from './minds-words.ts';
import { YOU, piecesOf } from './minds.ts';
import type { OnMind } from '../shared/mind.ts';
import { CreatureCard } from './ui/creature-card.ts';
import { onKind, screenIs } from './ui/screen.ts';
import { sheetCard } from './ui/sheet-card.ts';
import type { Form, Part } from './ui/creature-card.ts';
import { TreeCard } from './ui/tree-card.ts';
import { SIGNS } from './ui/arrange.ts';
import { FaceRow, face } from './ui/face-row.ts';
import type { UiSounds } from './ui/sound.ts';
import type { LookName } from './ui/themes.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** In plain words, because it cannot be taken back. */
export const whatGoodbyeMeans = (name: string): string[] => [
  'Everybody comes to the gate for a small party, right away.',
  `Then ${name} walks out through the gate and is gone for good. It cannot be stopped or undone from the game.`,
  `The others will miss ${name} for a few days, and then feel better.`,
  `The picture of ${name} and its last words stay under “Settings”, in “Who has left”.`,
];

/** Said as it is, and never as something that has to be done. */
export const dirtWords = (dirt: number): string => (dirt >= 0.7 ? 'Covered in mud, and rather proud of it.' : dirt >= 0.4 ? 'A little muddy.' : dirt >= 0.15 ? 'A little dusty.' : dirt > 0 ? 'Nearly clean.' : 'Clean and shining.');
/** What the card says about a thing out of the shop. `where`: whose it is now. */
export const wantWords = (name: string, where: string | undefined, who = 'it'): string =>
  `It would love to have this: ${name}. ${where === SHOP ? `The shop keeps it for today: tap it to get it for ${who}.` : where === OWNER ? 'It is in your basket: give it.' : 'Give it, if you like.'}`;
/** From this heart it asks you things, and from this one it remembers them (world/questions.ts). */
const ASKS_FROM = 5, REMEMBERS_FROM = 7;
const FEELS: Record<string, string> = { happy: 'Happy', joy: 'Full of joy', proud: 'Proud', sad: 'A little sad', shy: 'Shy', curious: 'Curious', calm: 'Calm', love: 'Fond', sleepy: 'Sleepy', cross: 'Cross', surprised: 'Surprised' };
const WITH: Record<string, string> = { proud: 'of', happy: 'with', joy: 'about', curious: 'about', love: 'of', sad: 'about', cross: 'about', surprised: 'by' };
/**
 * Its one feeling, with what it is about when that can be said: being upset says why, feeling left alone, a wish, and otherwise how it
 * feels in what it is doing now, and with what ("Proud of its jar"). Only what is true now: nothing about what comes next.
 */
export function feelingWords(c: CreatureNow, act: Act | undefined, e: Together['each'][number] | undefined, yourHearts: number, nameOf: (id: string) => string | undefined): string {
  const named = (id: string | undefined) => (id && nameOf(id)) || 'somebody';
  if (c.upset?.why === 'jealous') return `Jealous: your hand was on ${named(c.upset.of)}`;
  if (c.upset?.why === 'fell out') return `Hurt: it fell out with ${named(c.upset.of)}`;
  if (c.upset?.why === 'left alone') return 'Missed you: you were away so long';
  if (c.stance === 'sleep') return 'Asleep';
  if (c.stance === 'nap') return 'Having a nap';
  if (e?.lonely) return 'Would like to be stroked';
  if (c.carried) return yourHearts < NO_LONGER_SHY ? 'Wants to be put down' : 'Up in your hand';
  const thing = act?.about && act.feel === c.feel ? nameOf(act.about) : undefined, how = FEELS[c.feel] ?? 'Calm';
  if (thing && WITH[c.feel]) return `${how} ${WITH[c.feel]} the ${thing.toLowerCase()}`.slice(0, 60);
  if (yourHearts < NO_LONGER_SHY && (c.feel === 'calm' || c.feel === 'shy')) return 'Shy of you';
  return how;
}
/** What the bar says while you have the brush. `was`: how dirty it was when you began with it. */
export function brushWords(name: string | undefined, dirt: number, was: number): string {
  if (!name) return 'Rub somebody with the brush.';
  if (!dirt) return was > 0 ? `${name} is clean and shining!` : `${name} is clean already, and likes it all the same.`;
  return dirt >= 0.4 ? `Keep rubbing: the mud on ${name} comes off.` : `${name} is nearly clean.`;
}

export class Card {
  #room: Room;
  #eye: Eye;
  #stage: Stage;
  #tell: Link['tell'];
  #id: string | null = null;
  #faces = new Map<string, HTMLButtonElement>();
  #asked = 0;

  #pictures: Pictures;
  #showThing: (id: string, from?: HTMLElement) => void;
  #buyFor: (thing: string, who: string) => boolean; // the shop's window on that thing, for that creature; false if you have no shop
  #forms: { forCard(id: string | null): void; goTo(egg: string): void };
  #own: Pick<OwnSheet, 'open' | 'close' | 'refresh'>;
  #drag: (button: HTMLElement, id: string) => void;
  #opens: () => void; // whatever else is open there goes away
  #wanted = ''; // the thing out of the shop that whoever the card is about would love to have
  #more = false; // "More" is unfolded: it stays so for the next card too, until it is folded again
  #shown = ''; // what the lower part of the card was drawn from
  #onBoard = ''; // the thing on the board, in the tree
  #cards: Record<Form['name'], CreatureCard>;
  #grown: CreatureCard;
  #row: FaceRow;
  #lookIn: (x: number) => LookName;
  #fill: () => void;
  #goOut: (id: string) => void;
  #inHand: () => string | null;
  #sets: () => void;
  #carried: string | null = null; // whom your hand carries, or did when it was last looked
  #looked = -1e9; // when it was last looked up which look the card and the row should have

  constructor({ room, eye, stage, tell, pictures, showThing, buyFor, opens, forms, own, drag, brush, sounds, look, fill, goOut, inHand, sets }: { /** You have chosen where the view goes. */ sets: () => void; /** Whom your hand carries just now. */ inHand: () => string | null; /** Out of the old tree, to this one, and its card. */ goOut: (id: string) => void; /** The lines to talk and to say something, which others keep, for whoever the card is about now. */ fill: () => void; sounds: UiSounds; /** Which look the interface has at this place of the home. */ look: (x: number) => LookName; buyFor: (thing: string, who: string) => boolean; own: Pick<OwnSheet, 'open' | 'close' | 'refresh'>; brush: (who: string) => void; room: Room; eye: Eye; stage: Stage; tell: Link['tell']; pictures: Pictures; showThing: (id: string, from?: HTMLElement) => void; opens: () => void; forms: { forCard(id: string | null): void; goTo(egg: string): void }; drag: (button: HTMLElement, id: string) => void }) {
    this.#drag = drag;
    this.#opens = opens;
    this.#forms = forms;
    this.#own = own;
    this.#pictures = pictures;
    this.#showThing = showThing;
    this.#buyFor = buyFor;
    this.#room = room;
    this.#eye = eye;
    this.#stage = stage;
    this.#tell = tell;
    this.#lookIn = look;
    this.#fill = fill;
    this.#goOut = goOut;
    this.#inHand = inHand;
    this.#sets = sets;
    this.#row = new FaceRow(at('who'), sounds);
    const parts = { sounds, follows: () => !!this.#id && eye.following === this.#id, rowHeight: () => this.#row.height, left: (part: Part) => this.#left(part) };
    const dwelling = () => ({ room: room.tree?.rooms.find((r) => r.who === this.#id), face: at('card-face').querySelector('img') });
    this.#cards = { clearings: new CreatureCard(parts), hollow: new CreatureCard(parts, new TreeCard(dwelling)), sheet: new CreatureCard(parts, sheetCard(false)), 'sheet-tree': new CreatureCard(parts, sheetCard(true)) };
    this.#grown = this.#cards.clearings;
    const fits = () => {
      this.#row.arrange(screenIs.grown);
      if (this.#id && !this.#fits(this.#id)) this.#again(); // the window was made narrow, or wide
    };
    onKind(fits);
    fits();
    at('close').addEventListener('click', () => this.show(null));
    at('card-more').addEventListener('click', () => {
      if (this.#grown.arranged) return this.#grown.show('about'); // only a scene presses it there (scenes.ts)
      this.#more = !this.#more;
      this.#unfold();
    });
    at('follow').addEventListener('click', () => {
      const id = this.#id;
      if (id && eye.area === TREE.area && !inTree(this.#x(id))) return this.show(null), goOut(id); // it has left the tree meanwhile: after it
      eye.follow(eye.following === id ? null : id);
    });
    at('brush').addEventListener('click', () => this.#id && brush(this.#id));
    at('what').addEventListener('click', () => this.#ask());
    at('own-open').addEventListener('click', () => this.#id && own.open(this.#id));
    at('goodbye-ask').addEventListener('click', () => this.#goodbye(true));
    at('goodbye-no').addEventListener('click', () => this.#goodbye(false));
    at('goodbye-yes').addEventListener('click', () => this.#sayGoodbye());
    // From the shop: to its window, for this one. Otherwise (in your basket, or lying about) to look at it, which is all there is to do.
    at('card-want-picture').addEventListener('click', () => {
      const id = this.#id, thing = this.#wanted && this.#room.things.get(this.#wanted);
      if (!id || !thing) return;
      if (thing.in !== SHOP || !this.#buyFor(thing.id, id)) this.#showThing(thing.id);
    });
    // A wish is not for sale: the picture says what it is and what to do.
    at('card-wish-picture').addEventListener('click', () => {
      const name = this.#room.creatures.get(this.#id ?? '')?.record.name ?? 'It';
      at('card-wish-text').textContent = this.#room.may === 'act' ? `${name}'s wish is not in the shop. Answer it below: yes, and it comes true for nothing.` : `${name}'s wish is not in the shop. Only its owner can make it come true.`;
    });
    at('wish-yes').addEventListener('click', () => this.#wish(true));
    at('wish-no').addEventListener('click', () => this.#wish(false));
  }
  /** Whose card is open. */
  get who(): string | null {
    return at('card').hidden ? null : this.#id;
  }
  /** `stays`: the same card in its other form, and the view is left where it is. */
  show(id: string | null, stays = false): void {
    const who = id ? this.#room.creatures.get(id) : undefined;
    if (who && !stays && (id !== this.who || !this.#fits(id!)) && this.#eye.area === TREE.area && !inTree(this.#x(id!))) return void (this.show(null), this.#goOut(id!)); // you look into the tree, and it is outside: go there first (B38)
    if (who && this.#grown.on && id === this.#id && this.#fits(id!)) return this.#opens(); // a tap on whoever has it open already: it stays as it is
    this.#grown.close();
    this.#id = who ? id : null;
    if (who) {
      const form = this.#formFor(id!);
      this.#grown.arrange(false);
      if (form) (this.#grown = this.#cards[form]).arrange(true);
    }
    at('card').hidden = !who;
    at('card-lines').hidden = true;
    this.#goodbye(false);
    this.#own.close();
    if (!who) return this.#forms.forCard(null);
    this.#opens();
    at('card-name').textContent = who.record.name;
    at('card-note').textContent = who.record.note;
    at('card-face').replaceChildren(who.record.name.slice(0, 1));
    this.#unfold();
    this.#shown = '';
    this.together();
    at('what').hidden = at('brush').hidden = at('own-open').hidden = at('goodbye-ask').hidden = this.#room.may !== 'act';
    this.#forms.forCard(id);
    if (!this.#grown.arranged) return;
    this.#mind();
    this.#fill(); // before it opens, or it would grow a line a moment later
    this.#grown.open(this.#lookOf(id!));
  }
  /** Which grown card is for this one just now; null: the small one of before, on a phone with `?phone=old`. */
  #formFor(id: string): Form['name'] | null {
    if (!screenIs.grown) return null;
    return inTree(this.#x(id)) ? (screenIs.phone ? 'sheet-tree' : 'hollow') : screenIs.phone ? 'sheet' : 'clearings';
  }
  /** Is the card in the form it should have? */
  #fits(id: string): boolean {
    return (this.#grown.arranged ? this.#grown.form : null) === this.#formFor(id);
  }
  /** In the tree: does the view show the room of whoever the card is about? */
  views(inside: boolean): void {
    this.#grown.views(inside);
  }
  /** The card stays open beside its room. */
  get inTree(): boolean {
    return this.#grown.on && this.#grown.form === 'hollow';
  }
  #x(id: string): number {
    return this.#stage.where(id)?.middle.x ?? this.#room.creatures.get(id)?.at.x ?? 0;
  }
  #lookOf(id: string): LookName {
    return this.#lookIn(this.#x(id));
  }
  /** The same card once more, in its other form. */
  #again(): void {
    const id = this.#id;
    this.show(null);
    this.show(id, true);
  }
  /** A part of the grown card was closed: what was open in it is not open any more. */
  #left(part: Part): void {
    if (part === 'own') this.#own.close();
    if (part === 'goodbye') this.#goodbye(false);
  }
  #unfold(): void {
    at('card-extra').hidden = !this.#more;
    at('card-more').setAttribute('aria-expanded', String(this.#more));
    at('card').classList.toggle('more', this.#more);
  }
  /** How it stands with you, what it wishes for or wants out of the shop, and what is in its basket; and small signs on the round portraits. */
  together(): void {
    const { together, creatures, things, may } = this.#room;
    for (const [id, button] of this.#faces) {
      const e = together?.each.find((x) => x.who === id);
      button.classList.toggle('lonely', !!e?.lonely);
      button.classList.toggle('wishes', !!(e?.wish ?? e?.wants) && !e.lonely);
      button.classList.toggle('asks', !!e?.asks); // the grown row has a bud for it; the small one shows only wishes
    }
    const id = this.#id, who = id && creatures.get(id);
    if (!who || !at('goodbye').hidden) return; // while it asks about a goodbye there is nothing else on the card
    const pair = together?.pairs.find((p) => p.a === id && p.b === OWNER), wish = things.get(together?.each.find((x) => x.who === id)?.wish ?? ''), want = things.get(together?.each.find((x) => x.who === id)?.wants ?? ''), inside = [...things.values()].filter((t) => t.in === id && !t.room), kept = [...things.values()].filter((t) => t.in === id && t.room);
    const mud = dirtWords(who.dirt ?? 0), each = together?.each.find((x) => x.who === id), act = this.#room.acts.get(id), has = pair?.hearts ?? 0;
    const feel = feelingWords(who, act && act.ends > Date.now() - 4000 ? act : undefined, each, has, (x) => this.#room.nameOf(x) ?? this.#room.things.get(x)?.record.name);
    at('card-feel').textContent = feel;
    const others = (together?.pairs ?? []).filter((p) => p.b !== OWNER && (p.a === id || p.b === id));
    const told = this.#room.talks?.get(id)?.facts ?? []; // what it kept from talking, at nine hearts (world/talk.ts)
    if (this.#grown.arranged) this.#grown.bond(has, pair?.text ?? '');
    const now = JSON.stringify([id, mud, pair, wish?.id, want?.id, want?.in, may, inside.map((t) => [t.id, t.record.name]), kept.map((t) => t.id), each?.asks, each?.knows, told, others]);
    if (now === this.#shown) return;
    this.#shown = now;
    at('card-bond').replaceChildren(...(pair ? [ladder(pair.hearts), Object.assign(document.createElement('span'), { className: pair.text === 'would like to be stroked' ? 'text lonely' : 'text', textContent: pair.text })] : []));
    this.#asks(id, each?.asks, may === 'act');
    this.#knows(has, each?.knows ?? [], told);
    this.#others(id, others);
    at('card-dirt').textContent = mud;
    this.#asking('card-want', !!want);
    this.#wanted = want?.id ?? '';
    if (want) {
      at('card-want-picture').replaceChildren(this.#pictures.of(want.id, '?'));
      at('card-want-picture').setAttribute('aria-label', `Look at the ${want.record.name}`);
      at('card-want-text').textContent = wantWords(want.record.name, want.in, who.record.name);
    }
    this.#asking('card-wish', !!wish);
    if (wish) {
      at('card-wish-picture').replaceChildren(this.#pictures.of(wish.id, '?'));
      at('card-wish-text').textContent = `It wishes for this: ${wish.record.name}.`;
      at('card-wish-buttons').hidden = may !== 'act';
    }
    if (this.#grown.part === 'thing' && ![...inside, ...kept].some((t) => t.id === this.#onBoard)) this.#grown.show(null); // it has gone, so its board goes up
    at('card-basket').hidden = !inside.length;
    at('card-basket').replaceChildren(...inside.map((t, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.b = this.#shelved ? 'bare' : 'item'; // how the grown card paints it (ui/pieces.ts)
      button.title = t.record.name;
      button.setAttribute('aria-label', `In its basket: ${t.record.name}`);
      button.append(this.#pictures.of(t.id, t.record.name));
      if (!this.#shelved) button.dataset.thing = t.id; // where the thing's pane grows from; in the tree that is the board (`#look`)
      button.addEventListener('click', () => (this.#shelved ? this.#look(t, i) : this.#showThing(t.id, this.#grown.on ? button : undefined)));
      if (may === 'act') this.#drag(button, t.id); // out of its basket: to somebody else, into the home, or into yours
      return button;
    }));
    // What you gave it, kept in its room: tap one for its card ("Take it back"), or drag it into your basket.
    at('card-room').hidden = !kept.length;
    at('card-room-row').replaceChildren(...kept.map((t, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.b = this.#shelved ? 'bare' : 'item'; // how the grown card paints it (ui/pieces.ts)
      button.title = t.record.name;
      button.setAttribute('aria-label', `In its room: ${t.record.name}`);
      button.append(this.#pictures.of(t.id, t.record.name));
      if (!this.#shelved) button.dataset.thing = t.id; // where the thing's pane grows from; in the tree that is the board (`#look`)
      button.addEventListener('click', () => (this.#shelved ? this.#look(t, i) : this.#showThing(t.id, this.#grown.on ? button : undefined)));
      if (may === 'act') this.#drag(button, t.id);
      return button;
    }));
  }
  /** Its things stand on shelves, and in a basket, instead of in rows of buttons. */
  get #shelved(): boolean {
    return this.#grown.arranged && this.#grown.form === 'hollow';
  }
  /** One of its things, on a board in front of its room: what it is, and whose. The thing's own card has the rest (its name, who made it). */
  #look(t: ThingNow, i: number): void {
    const who = this.#id, name = this.#room.creatures.get(who ?? '')?.record.name ?? 'It', kept = !!t.room;
    const say = (tag: 'h3' | 'p', textContent: string, className = '') => Object.assign(document.createElement(tag), { textContent, className });
    const why = say('p', '', 'why');
    why.setAttribute('role', 'status');
    const press = (kind: string, step: number, words: string, does: () => void) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: words });
      Object.assign(b.dataset, { b: kind, step: String(step) });
      b.addEventListener('click', does);
      return b;
    };
    const buttons = Object.assign(document.createElement('div'), { className: 'buttons' }), words = document.createElement('div');
    buttons.append(press('yes', 2, 'Leave it', () => this.#grown.show(null)));
    if (kept && this.#room.may === 'act')
      buttons.append(press('plain', -1, 'Take it back', async () => {
        const { ok, why: no } = await this.#tell({ kind: 'keep-thing', thing: t.id });
        if (this.#id !== who || this.#grown.part !== 'thing' || !why.isConnected) return; // something else is open by now
        if (ok) this.#grown.show(null);
        else why.textContent = no ?? 'That did not work.';
      }));
    const picture = this.#pictures.of(t.id, t.record.name);
    picture.dataset.thing = t.id;
    this.#onBoard = t.id;
    // Whatever one tries first puts it back: the cross, or the thing itself once more.
    const shut = press('tiny', 0, '', () => this.#grown.show(null));
    shut.innerHTML = SIGNS.close; // our own drawing
    shut.className = 'shut';
    shut.setAttribute('aria-label', 'Put it back');
    picture.addEventListener('click', () => this.#grown.show(null));
    buttons.append(press('plain', 5, 'More', () => this.#showThing(t.id, picture))); // it grows out of the picture on the board
    words.append(say('h3', this.#room.names.get(t.id) ?? t.record.name), say('p', `${t.record.note}${t.record.food ? ' To eat.' : ''}`), say('p', kept ? 'You gave it this one.' : `${name} carries this with it.`, 'dim'), buttons, why);
    this.#grown.thing([picture, words, shut], i);
  }
  /** The grown card lets what was answered stay for a moment. */
  #asking(id: string, open: boolean): void {
    this.#grown.arranged ? this.#grown.asks(at(id), open) : (at(id).hidden = !open);
  }
  /** Its question that waits for your answer: the same pictures as over its head, to tap here. */
  #asks(id: string, open: Together['each'][number]['asks'], may: boolean): void {
    this.#asking('card-asks', !!open);
    if (!open) return;
    at('card-asks-words').textContent = `“${open.words}”`;
    at('card-asks-row').replaceChildren(...open.options.map((choice, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.disabled = !may;
      b.dataset.b = 'item';
      b.append(this.#choice(choice));
      b.setAttribute('aria-label', `Answer: ${this.#choiceName(choice)}`);
      b.title = this.#choiceName(choice);
      b.addEventListener('click', async () => {
        b.classList.add('chosen');
        const { ok, why } = await this.#tell({ kind: 'answer', who: id, asked: open.asked, pick: i });
        if (!ok && this.#id === id) at('card-asks-words').textContent = why ?? 'That did not work.';
      });
      return b;
    }));
  }
  /** Before heart 5 nothing; at 5 and 6 that it tries; from 7 the list (world/questions.ts). Never what comes next. */
  #knows(has: number, knows: Together['each'][number]['knows'], told: readonly string[] = []): void {
    const whole = Math.floor(has);
    at('card-knows').hidden = whole < ASKS_FROM;
    at('card-knows-not').hidden = whole >= REMEMBERS_FROM;
    at('card-knows-not').textContent = 'Tries to remember what you like. It is not good at it yet.';
    at('card-knows-list').hidden = whole < REMEMBERS_FROM;
    at('card-knows-list').replaceChildren(...knows.map((k) => {
      const li = document.createElement('li');
      li.append(this.#choice({ id: k.about, sign: k.sign }), Object.assign(document.createElement('span'), { textContent: k.text }));
      return li;
    }));
    // From nine hearts, what it kept from your talks, the newest first: a mark of a spoken line instead of a picture.
    at('card-knows-list').append(...[...told].reverse().map((text) => Object.assign(document.createElement('li'), { className: 'told', title: 'You told it this', textContent: text })));
    if (whole >= REMEMBERS_FROM && !knows.length && !told.length) at('card-knows-list').append(Object.assign(document.createElement('li'), { className: 'none', textContent: 'Nothing yet: answer its questions.' }));
  }
  /** Each of the others, with the hearts between the two (five, up and down) and how they stand. */
  #others(id: string, pairs: Together['pairs']): void {
    at('card-others').hidden = !pairs.length;
    at('card-others-list').replaceChildren(...pairs.sort((a, b) => b.hearts - a.hearts).map((p) => {
      const other = p.a === id ? p.b : p.a;
      if (this.#grown.arranged) {
        const name = this.#room.nameOf(other) ?? 'Somebody';
        return this.#grown.friend(this.#pictures.of(other, name), name, p.hearts, p.text, p.cross, () => this.goTo(other));
      }
      const li = document.createElement('li');
      li.className = p.cross ? 'cross' : '';
      const face = document.createElement('button');
      face.type = 'button';
      face.className = 'face';
      face.title = `${this.#room.nameOf(other) ?? ''}: open its card`;
      face.setAttribute('aria-label', face.title);
      face.append(this.#pictures.of(other, this.#room.nameOf(other) ?? '?'));
      face.addEventListener('click', () => this.goTo(other));
      li.append(face, hearts(p.hearts, PAIR_HEARTS), Object.assign(document.createElement('span'), { textContent: p.text }));
      return li;
    }));
  }
  /** A picture of a thing, somebody or a place or deed (a sign of our own). */
  #choice(c: Choice): HTMLElement {
    if (c.sign) {
      const box = document.createElement('span');
      box.className = 'portrait sign-picture';
      box.innerHTML = drawn(signNow(c.sign, this.#room.eggs.size > 0)); // our own drawing
      return box;
    }
    return this.#pictures.of(c.id ?? '', this.#choiceName(c));
  }
  #choiceName(c: Choice): string {
    const point = c.id ? this.#room.place?.points.find((p) => p.id === c.id) : undefined;
    return point ? point.text.split(/[,;(]/)[0] : c.id ? (this.#room.nameOf(c.id) ?? this.#room.things.get(c.id)?.record.name ?? 'it') : (c.sign ?? 'it');
  }
  async #wish(yes: boolean): Promise<void> {
    const who = this.#id;
    if (!who) return;
    const { ok, why } = await this.#tell({ kind: 'answer-wish', who, yes });
    if (ok && yes) this.#eye.follow(who); // to see its face
    if (this.#id === who && !ok) at('card-wish-text').textContent = why ?? 'That did not work.';
  }
  /** Its look has changed: another picture, and another note. */
  #looks = new Map<string, string>();
  #sameLook(id: string, button: HTMLButtonElement): void {
    const { record } = this.#room.creatures.get(id)!, look = JSON.stringify(record);
    if (this.#looks.get(id) !== look && button.querySelector('img')) {
      face(button, record.name);
      button.title = `Go to ${record.name}`; // it may have a new name
      button.setAttribute('aria-label', button.title);
      if (this.#id === id) {
        this.#shown = '';
        at('card-name').textContent = record.name;
        at('card-note').textContent = record.note;
        at('card-face').replaceChildren(record.name.slice(0, 1)); // its new look is drawn again
        this.#own.refresh();
      }
    }
    this.#looks.set(id, look);
  }
  /** Its face was pressed, in the row, among the friends of another (I80) or in the hearts: the view goes to it, and its card opens. */
  goTo(id: string): void {
    this.#sets(); // whichever button it was: sitting back ends, or the view would go back to whoever it was watching (B41)
    const egg = this.#room.creatures.has(id) ? null : this.#room.eggOf(id);
    if (egg) return this.#forms.goTo(egg); // it is changing: to its egg, as its face in the row does
    // Never the end of following (B47): that is the card's own button, moving the view, or choosing something else.
    if (this.#room.creatures.has(id) && this.#eye.following !== id) this.#eye.follow(id);
    this.show(id);
  }
  /** Somebody came or went. */
  refresh(): void {
    const row = at('who');
    for (const [id, button] of this.#faces)
      if (!this.#room.creatures.has(id)) {
        const inEgg = [...this.#room.eggs.values()].some((e) => e.of?.who === id); // then its egg is there instead
        if (inEgg) button.remove();
        else button.classList.add('leaves'); // slowly
        button.tabIndex = -1;
        setTimeout(() => button.remove(), 6200);
        this.#faces.delete(id);
        if (this.#eye.following === id) this.#eye.follow(null);
        if (this.#id === id) this.show(null);
      }
    for (const [id, { record }] of this.#room.creatures) {
      const known = this.#faces.get(id);
      if (known) this.#sameLook(id, known);
      if (known) continue;
      const button = row.appendChild(document.createElement('button'));
      button.type = 'button';
      button.dataset.who = id;
      // It would give the name away while the egg still cracks; but of one that only changes everybody knows who is in there.
      button.hidden = this.#room.hatched.has(id) && !(this.#room.opened?.who === id && this.#room.opened.again);
      button.title = `Go to ${record.name}`;
      button.setAttribute('aria-label', button.title);
      face(button, record.name);
      button.addEventListener('click', () => this.goTo(id));
      this.#faces.set(id, button);
    }
    this.together();
  }
  /** Heart 9: what it has on its mind, in words, under its hearts (world/mind.ts). Nothing before nine, nor for a page that only looks. */
  #mind(): void {
    const m = this.#id ? this.#room.minds.get(this.#id) : undefined, line = at('card-mind');
    const thing = (x: string) => this.#room.names.get(x) ?? ((name) => name && `the ${name.toLowerCase()}`)(this.#room.things.get(x)?.record.name); // a name you gave it is said as it is
    const nameOf = (x: string) => this.#room.nameOf(x) ?? thing(x);
    const words = m && at('goodbye').hidden ? mindWords(m, nameOf) : '';
    const says = this.#grown.arranged ? words.replace(/^On its mind: ./, (x) => x.at(-1)!.toUpperCase()) : words; // there it has a heading
    if (line.textContent !== says) line.textContent = says;
    if (line.hidden !== !words) line.hidden = !words;
    if (words && this.#grown.arranged) this.#grown.mind(m!, (x) => this.#mindPicture(x));
  }
  /** The first of the pictures that its bubble shows (minds.ts). */
  #mindPicture(m: OnMind): Node | null {
    const p = piecesOf(m).find((x) => !('sign' in x)) ?? piecesOf(m)[0];
    if (!p) return null;
    if ('of' in p) return this.#pictures.of(p.of, '');
    const box = Object.assign(document.createElement('span'), { className: 'portrait sign-picture' });
    box.innerHTML = 'you' in p ? YOU : drawn(signNow(p.sign, this.#room.eggs.size > 0)); // our own drawings
    return box;
  }
  /** Every frame: which button is pressed, and portraits that have been drawn by now. */
  update(): void {
    this.#mind();
    const { following } = this.#eye;
    if (performance.now() - this.#looked > 500) this.#dress();
    const box = at('card-face'), shown = box.querySelector('img');
    if (this.#id && (!shown || shown.dataset.egg)) {
      const picture = this.#stage.portrait(this.#id, 128), egg = !picture && !shown && this.#pictures.find(this.#id); // it is just coming out
      if (picture || egg) box.replaceChildren(Object.assign(new Image(), { src: picture || egg, alt: '' }));
      if (egg) box.querySelector('img')!.dataset.egg = 'yes';
    }
    const press = (e: HTMLElement, on: boolean) => e.getAttribute('aria-pressed') !== String(on) && e.setAttribute('aria-pressed', String(on));
    press(at('follow'), !!this.#id && following === this.#id);
    const now = performance.now();
    const ask = now - this.#asked > 200;
    if (ask) this.#asked = now;
    for (const [id, button] of this.#faces) {
      press(button, following === id);
      const at = this.#stage.where(id)?.middle;
      if (at) button.classList.toggle('elsewhere', isLeap(at, this.#eye.is));
      button.classList.toggle('jealous', this.#room.creatures.get(id)?.upset?.why === 'jealous');
      if (!ask || (button.querySelector('img') && !button.dataset.egg)) continue;
      const picture = this.#stage.portrait(id, 128), name = this.#room.creatures.get(id)?.record.name ?? '';
      if (!picture) { // it is still in its egg, or not drawn yet
        const egg = !button.hidden && !button.querySelector('img') && this.#pictures.find(id);
        if (egg) (button.dataset.egg = 'yes'), face(button, name, egg);
        continue;
      }
      delete button.dataset.egg;
      button.hidden = false;
      face(button, name, picture);
    }
  }
  /** Now and then: the look of the card and of the row, which change with the hour and with who goes where. */
  #dress(): void {
    this.#looked = performance.now();
    if (!this.#room.place) return;
    this.#row.look(this.#lookIn(this.#eye.is.x));
    this.#row.chosen = this.who ?? this.#eye.following;
    if (!this.who) return;
    // It went into the old tree, or came out, or into the cave. If you go along (you follow it, or your hand carries it there: B54), its
    // card changes with the place.
    // If not, you are in the middle of something: the open card stays as it is, and is another one only when it is opened anew (B45).
    const inHand = this.#inHand(), brought = [inHand, this.#carried].includes(this.who); // once more after it was let go of
    this.#carried = inHand;
    if (this.#eye.following !== this.who && !brought) return;
    if (!this.#fits(this.who)) return this.#again();
    if (this.#grown.on) this.#grown.look(this.#lookOf(this.who));
  }
  /** Asks once more, because it cannot be taken back. */
  #goodbye(asking: boolean): void {
    const name = (this.#id && this.#room.creatures.get(this.#id)?.record.name) ?? '';
    if (asking === !at('goodbye').hidden) return;
    at('goodbye').hidden = !asking;
    at('card-buttons').hidden = at('card-bond').hidden = asking;
    if (asking) at('card-extra').hidden = true;
    else {
      this.#unfold();
      this.#shown = '';
      this.together();
      if (this.#grown.part === 'goodbye') this.#grown.show(null);
    }
    if (!asking) return;
    at('card-lines').hidden = true;
    at('goodbye-text').textContent = `Say goodbye to ${name}? This is what will happen:`;
    at('goodbye-list').hidden = at('goodbye-end').hidden = false;
    at('goodbye-list').replaceChildren(...whatGoodbyeMeans(name).map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    if (this.#grown.arranged) this.#grown.show('goodbye');
    at('goodbye-no').focus({ preventScroll: this.#grown.arranged }); // there it may lie below what has to be read first
  }
  async #sayGoodbye(): Promise<void> {
    const who = this.#id;
    if (!who) return;
    const { ok, why } = await this.#tell({ kind: 'say-goodbye', who });
    if (ok) this.#eye.follow(who); // to the party
    if (this.#id !== who) return;
    if (ok) return this.show(null);
    at('goodbye-text').textContent = why ?? 'That did not work.';
    at('goodbye-list').hidden = at('goodbye-end').hidden = true;
  }
  async #ask(): Promise<void> {
    const who = this.#id;
    if (!who) return;
    const { ok, why, lines } = await this.#tell({ kind: 'what-happened', who });
    if (this.#id !== who) return; // somebody else was tapped meanwhile
    const said = ok ? (lines.length ? lines : ['Nothing much. It has been a quiet time.']) : [why ?? 'Nobody can say at the moment.'];
    at('card-lines').replaceChildren(...said.map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    at('card-lines').hidden = false;
    if (this.#grown.arranged) this.#grown.show('lines');
  }
}
