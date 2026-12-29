// A short password that makes a browser the owner's, for where the long link is a nuisance. Only the owner can set it, from a
// browser that is theirs already, and only a salted, slow hash of it is kept (`owner-password` in the data folder).
//
// A short password is only as good as the limit on guessing it: after a few wrong tries one has to wait, longer each time,
// whoever asks from one address, and everybody together. The owner's link does not go through here and always works.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const SHORTEST = 4; // short, so the limit on guessing below is what protects it
export const LONGEST = 200;

const SECOND = 1000, MINUTE = 60 * SECOND;
const PER_ADDRESS = { free: 3, most: 60 * MINUTE };
// Anybody at home can change their address, so there is a limit for all together. It is gentler, because it also holds for the
// owner: no single wait is longer than this. Somebody who keeps guessing can still keep this way shut; the owner's link stays.
const OVERALL = { free: 10, most: 10 * MINUTE };
const FORGOTTEN = 24 * 60 * MINUTE; // wrong tries are forgotten after a quiet day
const ADDRESSES = 500; // remembered at most
// About 0.2 s and 64 MB for one hash. `scrypt` works beside the game, not in it.
const COST = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

type Stored = { salt: string; hash: string };
type Wrong = { count: number; last: number; until: number };
export type Tried = { ok: true } | { ok: false; status: 403 | 409 | 429; why: string };

const hash = (word: string, salt: Buffer) =>
  new Promise<Buffer>((ok, fail) => crypto.scrypt(word.normalize('NFC'), salt, 32, COST, (error, key) => (error ? fail(error) : ok(key))));

export class Password {
  private file: string;
  private clock: () => number;
  private from = new Map<string, Wrong>();
  private all: Wrong = { count: 0, last: 0, until: 0 };
  private busy = false; // one try at a time: tries side by side would all be let in before any of them counts as wrong

  constructor(folder: string, clock: () => number) {
    this.file = path.join(folder, 'owner-password');
    this.clock = clock;
  }
  /** Read each time: deleting the file by hand removes the password. A file that cannot be read lets nobody in. */
  private stored(): Stored | null {
    try {
      const found = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return typeof found?.salt === 'string' && typeof found?.hash === 'string' ? found : null;
    } catch {
      return null;
    }
  }
  get set(): boolean {
    return !!this.stored();
  }
  /**
   * Sets it, or removes it with null. Gives back why not, in words for the owner. `still` is asked after the slow part: whoever
   * was signed out in the meantime changes nothing.
   */
  async change(word: string | null, still: () => boolean = () => true): Promise<string | null> {
    if (word === null) {
      fs.rmSync(this.file, { force: true });
      return null;
    }
    const long = [...word].length;
    if (long < SHORTEST) return `The password needs at least ${SHORTEST} characters.`;
    if (long > LONGEST) return `The password can have at most ${LONGEST} characters.`;
    const salt = crypto.randomBytes(16), made: Stored = { salt: salt.toString('base64'), hash: (await hash(word, salt)).toString('base64') };
    if (!still()) return 'This browser has been signed out, so nothing was changed.';
    // Written beside it and then moved over it, so that there is never half a file.
    const next = `${this.file}.new`;
    fs.rmSync(next, { force: true });
    fs.writeFileSync(next, JSON.stringify(made), { mode: 0o600, flag: 'wx' });
    fs.renameSync(next, this.file);
    this.all = { count: 0, last: 0, until: 0 }; // tries at the old one say nothing about the new one
    this.from.clear();
    return null;
  }
  /** Somebody at `address` says this is the password. */
  async try(word: string, address: string): Promise<Tried> {
    const stored = this.stored();
    if (!stored) return { ok: false, status: 409, why: 'No password is set.' };
    const now = this.clock(), own = this.wrongAt(address, now);
    if (now - this.all.last > FORGOTTEN) this.all = { count: 0, last: 0, until: 0 };
    const wait = Math.max(own.until, this.all.until) - now;
    if (wait > 0) return { ok: false, status: 429, why: `Too many wrong tries. Wait ${lasting(wait)}, then try again.` };
    if (this.busy) return { ok: false, status: 429, why: 'Another try is being looked at. Try again in a moment.' };
    this.busy = true;
    try {
      const given = await hash(word, Buffer.from(stored.salt, 'base64')), right = Buffer.from(stored.hash, 'base64');
      // Also not if the password was changed while we worked.
      if (given.length === right.length && crypto.timingSafeEqual(given, right) && this.stored()?.hash === stored.hash) {
        this.from.delete(address);
        return { ok: true };
      }
    } finally {
      this.busy = false;
    }
    const then = this.clock();
    count(own, PER_ADDRESS, then);
    count(this.all, OVERALL, then);
    this.from.delete(address); // and in again at the end: the oldest is dropped first
    this.from.set(address, own);
    if (this.from.size > ADDRESSES) this.from.delete(this.from.keys().next().value!);
    console.error(`a wrong password from ${address} (${own.count} from there, ${this.all.count} in all)`);
    return { ok: false, status: 403, why: 'That is not the password.' };
  }
  private wrongAt(address: string, now: number): Wrong {
    const found = this.from.get(address);
    return found && now - found.last <= FORGOTTEN ? found : { count: 0, last: 0, until: 0 };
  }
}

/** The free tries, then 5 seconds, 10, 20 and so on. */
function count(wrong: Wrong, limit: { free: number; most: number }, now: number): void {
  wrong.count++;
  wrong.last = now;
  if (wrong.count >= limit.free) wrong.until = now + Math.min(limit.most, 5 * SECOND * 2 ** (wrong.count - limit.free));
}
function lasting(ms: number): string {
  const seconds = Math.ceil(ms / SECOND);
  if (seconds < 90) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  return `${Math.ceil(seconds / 60)} minutes`;
}
