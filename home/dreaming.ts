// Who is dreaming at this moment, and which picture of the dream is to be seen (news `dream`). Without a screen, so that a
// test can ask it; dreams.ts draws it.
import type { Act, DreamNow } from '../shared/messages.ts';

export const EACH_PICTURE = 2600; // ms

type Dreaming = DreamNow & { since: number };
export class Sleepers {
  #on = new Map<string, Dreaming>();

  dream(dream: DreamNow, now: number): void {
    if (dream.until > now) this.#on.set(dream.who, { ...dream, since: now });
  }
  /** A dream is over as soon as the sleeper does anything but sleep on. */
  act(act: Act): void {
    if (act.do !== 'nap' && act.do !== 'wait') this.#on.delete(act.who);
  }
  /** The owner has poked it: it pops. */
  pop(who: string): void {
    this.#on.delete(who);
  }
  clear(): void {
    this.#on.clear();
  }
  now(now: number): (Dreaming & { picture: string })[] {
    for (const [who, d] of this.#on) if (now >= d.until) this.#on.delete(who);
    return [...this.#on.values()].map((d) => ({ ...d, picture: d.pictures[Math.floor((now - d.since) / EACH_PICTURE) % d.pictures.length] }));
  }
}
