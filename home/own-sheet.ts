// The owner's page about one creature, inside its card: its name, and its voice a little higher or lower, quicker or slower.
// The sliders change nothing until the voice is kept; "Hear it" plays what they say now. Whatever is kept comes back from
// the world as news, so this page never guesses what the creature is called.
import type { CreatureRecord } from '../shared/creature.ts';
import { AS_IT_WAS, OWN_VOICE, UNTUNED, gone, wayOf } from '../shared/own-voice.ts';
import type { Way } from '../shared/own-voice.ts';
import type { Link } from './link.ts';
import type { Room } from './room.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Said every time, so that one setting can be compared with another. */
export const SAMPLE = 'hello you, what a lovely day';

export const pitchWords = (n: number): string => (n === 0 ? 'as it was' : `${Math.abs(n)} ${n > 0 ? 'higher' : 'lower'}`);
export const speedWords = (n: number): string => (n === 1 ? 'as it was' : `${Math.round(Math.abs(n - 1) * 100)}% ${n > 1 ? 'quicker' : 'slower'}`);

export class OwnSheet {
  #room: Room;
  #tell: Link['tell'];
  #hear: (voice: CreatureRecord['voice'], who: string) => void;
  #id: string | null = null;
  #name = at<HTMLInputElement>('own-name');
  #pitch = at<HTMLInputElement>('own-pitch');
  #speed = at<HTMLInputElement>('own-speed');

  constructor({ room, tell, hear }: { room: Room; tell: Link['tell']; hear: (voice: CreatureRecord['voice'], who: string) => void }) {
    this.#room = room;
    this.#tell = tell;
    this.#hear = hear;
    for (const [slider, { most, step }, least] of [[this.#pitch, OWN_VOICE.pitch, -OWN_VOICE.pitch.most], [this.#speed, OWN_VOICE.speed, OWN_VOICE.speed.least]] as const) {
      Object.assign(slider, { min: String(least), max: String(most), step: String(step) });
      slider.addEventListener('input', () => this.#show());
    }
    at('own-naming').addEventListener('submit', (e) => (e.preventDefault(), void this.#rename()));
    at('own-hear').addEventListener('click', () => this.#sound());
    at('own-keep').addEventListener('click', () => void this.#keep(this.#way));
    at('own-back').addEventListener('click', () => {
      this.#set(AS_IT_WAS);
      void this.#keep(AS_IT_WAS);
    });
    at('own-done').addEventListener('click', () => this.close());
  }
  open(id: string): void {
    const who = this.#room.creatures.get(id);
    if (!who) return;
    this.#id = id;
    this.#name.value = who.record.name;
    at('own-name-why').textContent = at('own-says').textContent = '';
    at('own-name-why').classList.remove('done');
    this.#set(who.voiceWas ? wayOf(who.voiceWas, { ...UNTUNED, ...who.record.voice.tuned }) : AS_IT_WAS);
    at('own').hidden = false;
    at('card').classList.add('own');
    this.refresh();
    at('card').scrollTop = 0;
  }
  close(): void {
    this.#id = null;
    at('own').hidden = true;
    at('card').classList.remove('own');
  }
  /** The creature has changed. What is being typed or slid is left as it is. */
  refresh(): void {
    const who = this.#id && this.#room.creatures.get(this.#id);
    if (!who) return;
    at('own-title').textContent = who.record.name;
    this.#show();
  }
  get #way(): Way {
    return { pitch: Number(this.#pitch.value), speed: Number(this.#speed.value) };
  }
  #set(way: Way): void {
    this.#pitch.value = String(way.pitch);
    this.#speed.value = String(way.speed);
    this.#show();
  }
  #show(): void {
    const { pitch, speed } = this.#way;
    at('own-pitch-says').textContent = pitchWords(pitch);
    at('own-speed-says').textContent = speedWords(speed);
    const changed = !!this.#room.creatures.get(this.#id ?? '')?.voiceWas;
    at<HTMLButtonElement>('own-back').disabled = !changed && pitch === 0 && speed === 1;
  }
  #sound(): void {
    const id = this.#id, who = id && this.#room.creatures.get(id);
    if (!who) return;
    const was = who.voiceWas ?? { ...UNTUNED, ...who.record.voice.tuned };
    this.#hear({ ...who.record.voice, tuned: gone(was, this.#way) }, id!);
  }
  async #rename(): Promise<void> {
    const who = this.#id;
    if (!who) return;
    const why = at('own-name-why');
    why.textContent = '';
    why.classList.remove('done');
    const answer = await this.#tell({ kind: 'rename-creature', who, name: this.#name.value.slice(0, 40) });
    if (this.#id !== who) return;
    why.classList.toggle('done', answer.ok); // only a refusal is in the colour of one
    why.textContent = answer.ok ? 'That is its name now.' : (answer.why ?? 'That did not work.');
    if (answer.ok) this.#name.blur();
  }
  async #keep(way: Way): Promise<void> {
    const who = this.#id;
    if (!who) return;
    const { ok, why } = await this.#tell({ kind: 'tune-voice', who, ...way });
    if (this.#id !== who) return;
    const back = way.pitch === 0 && way.speed === 1;
    at('own-says').textContent = ok ? (back ? 'Its voice is as it was.' : 'This is its voice now.') : (why ?? 'That did not work.');
    this.#show();
  }
}
