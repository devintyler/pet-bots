// Talking at nine hearts, on its card (world/talk.ts says how it works): the last lines of this visit, three dots while it thinks,
// "Tired of words today" when there are no more answers today, and the line to type in. It answers out loud over its head as well,
// in a bubble and its babble, like every line. Only the owner's page has any of it. What you type and what it says are only ever
// set as plain text.
import { setHidden } from './ui/arrange.ts';
import { TALK_FROM, TALK_TYPED } from '../shared/talk.ts';
import type { TalkNow } from '../shared/talk.ts';
import { OWNER } from '../shared/together.ts';
import type { Link } from './link.ts';
import type { Room } from './room.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** After so long no answer comes any more (the server gives up earlier): then one may type again, whatever was heard. */
const PATIENCE = 60_000; // ms
export const TIRED = 'Tired of words today. Tomorrow again.';

/** Can one talk with `who` on this page: talking is on in this home, this is the owner's page, and it has nine hearts. */
export function talksHere(room: Room, who: string | null): TalkNow | null {
  if (!who || room.may !== 'act' || !room.talks) return null;
  const hearts = room.together?.pairs.find((p) => p.a === who && p.b === OWNER)?.hearts ?? 0;
  return hearts >= TALK_FROM ? (room.talks.get(who) ?? null) : null;
}
/** What the card shows of the talk, in order; as data, so that it can be tested without a page. */
export function talkRows(t: TalkNow, name: string): { kind: 'you' | 'it' | 'thinking'; words: string; unsure?: boolean }[] {
  return [
    ...t.lines.map((l) => ({ kind: l.you ? ('you' as const) : ('it' as const), words: l.words, ...(l.unsure && { unsure: true }) })),
    ...(t.waiting ? [{ kind: 'thinking' as const, words: `${name} is thinking` }] : []),
  ];
}

export class TalkLine {
  #room: Room;
  #tell: Link['tell'];
  #who: () => string | null;
  #follow: (who: string) => void;
  #drawn = '';
  #for: string | null = null; // whose card the line was typed for
  #busy = false;
  #thinks = false;
  #since = 0; // since when
  readonly form = at<HTMLFormElement>('card-talk-line');
  readonly input = this.form.querySelector('input')!;

  constructor({ room, tell, who, follow }: { room: Room; tell: Link['tell']; who: () => string | null; follow: (who: string) => void }) {
    this.#room = room;
    this.#tell = tell;
    this.#who = who;
    this.#follow = follow;
    this.input.maxLength = TALK_TYPED;
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.#send();
    });
    // On a phone the keyboard comes up over the card (page.css lifts it): the line and the last answers stay in sight.
    this.input.addEventListener('focus', () => setTimeout(() => this.form.scrollIntoView({ block: 'nearest' }), 300));
  }
  /** It is talked with on this card: the old line "to say something" gives way to this one (words.ts). */
  get shown(): boolean {
    return !at('card-talk').hidden;
  }
  async #send(): Promise<void> {
    const who = this.#who(), words = this.input.value.replace(/\s+/g, ' ').trim(), why = this.form.querySelector('.why')!;
    if (!who || this.#busy || this.#thinks) return;
    if (!words) return void (why.textContent = 'Type something first.');
    this.#busy = true;
    why.textContent = '';
    const answer = await this.#tell({ kind: 'talk', who, words });
    this.#busy = false;
    if (!answer.ok) return void (why.textContent = answer.why ?? 'That did not work.');
    this.input.value = '';
    // The view goes along with it, so that its answer is never said where you cannot see it (I47): it may walk off while you type.
    this.#follow(who);
    // The keyboard stays up on a phone, so that one can go on talking; the answer comes over its head and here, above the line.
  }
  /** It thinks about the last line: the line says so, and no other can be sent (I53). What is typed meanwhile stays. */
  #think(thinks: boolean, name: string): void {
    const says = thinks ? `${name} is thinking…` : `Talk to ${name}`, button = this.form.querySelector('button')!;
    if (this.input.placeholder !== says) this.input.placeholder = says;
    if (thinks === this.#thinks) return;
    this.#thinks = button.disabled = thinks;
    this.form.classList.toggle('thinks', thinks);
    button.title = thinks ? says : '';
  }
  /** Every frame; only what has changed is drawn. */
  update(): void {
    const who = this.#who(), t = talksHere(this.#room, who);
    setHidden(at('card-talk'), !t);
    if (who !== this.#for) {
      this.#for = who;
      this.#since = 0;
      this.input.value = ''; // what was typed to one is not for the next
      this.form.querySelector('.why')!.textContent = '';
    }
    if (!t || !who) return;
    const name = this.#room.creatures.get(who)?.record.name ?? 'It', now = JSON.stringify([t, name]);
    if (!t.waiting) this.#since = 0;
    else this.#since ||= performance.now();
    this.#think(t.waiting && performance.now() - this.#since < PATIENCE, name);
    if (now === this.#drawn) return;
    this.#drawn = now;
    this.input.setAttribute('aria-label', `Talk to ${name}`);
    at('card-talk-tired').hidden = !t.tired;
    at('card-talk-tired').textContent = TIRED;
    const list = at('card-talk-lines');
    list.hidden = !t.lines.length && !t.waiting;
    list.replaceChildren(...talkRows(t, name).map((row) => {
      const li = document.createElement('li');
      li.className = `${row.kind}${row.unsure ? ' unsure' : ''}`;
      if (row.kind === 'thinking') {
        li.setAttribute('aria-label', row.words);
        li.append(...[0, 1, 2].map(() => document.createElement('i')));
      } else li.textContent = row.words;
      if (row.unsure) li.title = `${name} made this up`;
      return li;
    }));
    list.scrollTop = list.scrollHeight; // the newest at the bottom, next to the line
  }
}
