// Who may come in, and who may do something.
//
// Three different dangers, three small rules:
//   1. Another web page in the owner's browser could talk to this server, because the browser can reach it. So a request
//      has to name this server by a name we know, and a word has to come from our own page.
//   2. Others on the home network may look, but not act. The owner has opened a link with a secret key once, and has
//      carried a cookie since. A password that the owner has set gives the same cookie (password.ts).
//   3. The key must not leak: it is compared in constant time, kept in a file only its user can read, and it leaves the
//      address bar right away.
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

export class Door {
  key: string;
  private file: string;
  hosts: Set<string>; // "192.168.50.92:8802"
  constructor(folder: string, hosts: string[]) {
    this.hosts = new Set(hosts.map((h) => h.toLowerCase()));
    const file = path.join(folder, 'owner-key');
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(24).toString('base64url'), { mode: 0o600, flag: 'wx' });
    this.key = fs.readFileSync(file, 'utf8').trim();
    if (this.key.length < 20) throw new Error(`${file} does not hold a proper key; remove it and a new one is made`);
    this.file = file;
  }
  /** Every browser that has the old cookie may only look from now on, and the old link opens nothing. */
  newKey(): void {
    const key = crypto.randomBytes(24).toString('base64url'), next = `${this.file}.new`;
    fs.rmSync(next, { force: true });
    fs.writeFileSync(next, key, { mode: 0o600, flag: 'wx' });
    fs.renameSync(next, this.file);
    this.key = key;
  }
  /** What makes a browser the owner's. */
  get cookie(): string {
    return `pets-owner=${this.key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${400 * 24 * 3600}`;
  }
  private fits(given: string | undefined | null): boolean {
    const hash = (text: string) => crypto.createHash('sha256').update(text).digest(); // the same length, whatever is given
    return !!given && crypto.timingSafeEqual(hash(given), hash(this.key));
  }
  knows(ask: IncomingMessage): boolean {
    return this.hosts.has((ask.headers.host ?? '').toLowerCase());
  }
  /** Browsers always say where a POST comes from. Whatever does not say so is not our page. */
  fromOurPage(ask: IncomingMessage): boolean {
    return ask.headers.origin === `http://${(ask.headers.host ?? '').toLowerCase()}` && this.knows(ask);
  }
  isOwner(ask: IncomingMessage): boolean {
    const cookie = (ask.headers.cookie ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith('pets-owner='));
    return this.fits(cookie?.slice('pets-owner='.length));
  }
  /** The link that was printed: `/owner?key=…`. Gives the cookie and sends the browser on to the page. */
  letIn(given: string | null, answer: ServerResponse): void {
    if (!this.fits(given)) return void answer.writeHead(403, { 'content-type': 'text/plain' }).end('This key does not fit.');
    answer.writeHead(303, { 'set-cookie': this.cookie, location: '/home/', 'cache-control': 'no-store' }).end();
  }
}
