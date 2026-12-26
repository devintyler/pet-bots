// Hands the page the shapes of the place, worked out ahead (home/tools/make-surfaces.ts). They are made once for a season and
// for the code as it is, by a process of their own that gives way to everything else, and kept in made/. Whoever asks while
// they are being made waits for them, unless it says `?if-ready` (a PC, which builds faster than it would wait); whoever gets
// nothing works the shapes out itself, so nothing here has to succeed.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const INTO = path.join(ROOT, 'made');
// Whatever the shapes come from. If one of these changes, they are made anew.
const FROM = ['draw/ink', 'home/scenery', 'home/places/glade-deep.json', 'home/tools/make-surfaces.ts', 'shared/place.ts', 'node_modules/delaunator/index.js'];
const LONGEST = 120_000; // ms: then something is wrong
const AGAIN = 10 * 60_000; // ms after a failure, before it is tried again

/** A short name for the code as it is. */
export function stampNow(): string {
  const files = FROM.flatMap((from) => {
    const full = path.join(ROOT, from);
    return fs.statSync(full).isFile() ? [full] : fs.readdirSync(full, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).sort().map((f) => path.join(full, f));
  });
  const seen = files.map((f) => `${f} ${fs.statSync(f).mtimeMs}`).join('\n');
  if (seen !== last.seen) {
    const hash = createHash('sha1');
    for (const f of files) hash.update(path.relative(ROOT, f)).update(fs.readFileSync(f));
    last = { seen, stamp: hash.digest('hex').slice(0, 16) };
  }
  return last.stamp;
}
let last = { seen: '', stamp: '' };

const making = new Map<string, Promise<boolean>>();
const failed = new Map<string, number>();
let queue: Promise<unknown> = Promise.resolve(); // one at a time: this machine has other things to do

/** Makes the file, unless it is there. True if it is there afterwards. */
export function makeReady(season: string, file = fileFor(season, stampNow())): Promise<boolean> {
  if (fs.existsSync(file)) return Promise.resolve(true);
  const known = making.get(file);
  if (known) return known;
  if (Date.now() - (failed.get(file) ?? -AGAIN) < AGAIN) return Promise.resolve(false);
  const one = queue.then(() => run(season, file)).then(
    (ok) => ok,
    // Such as a full disk. Nobody may be waiting for this one, and the next one must still get its turn.
    (error) => (console.error(error), false),
  ).then((ok) => {
    making.delete(file);
    if (!ok) {
      failed.set(file, Date.now());
      console.error(`the shapes for ${season} could not be made ahead; the pages work them out themselves`);
    }
    return ok;
  });
  queue = one;
  making.set(file, one);
  return one;
}
/** One making: a process of its own, and afterwards the older files of this season go. */
function run(season: string, file: string): Promise<boolean> {
  return new Promise((done, fail) => {
    fs.mkdirSync(INTO, { recursive: true });
    const child = spawn('nice', ['-n', '10', process.execPath, path.join(ROOT, 'home/tools/make-surfaces.ts'), season, file], { cwd: ROOT, stdio: 'ignore', timeout: LONGEST });
    child.once('error', () => done(false));
    child.once('exit', (code) => {
      try {
        const ok = code === 0 && fs.existsSync(file);
        if (ok) for (const old of fs.readdirSync(INTO)) if (old.startsWith(`surfaces-${season}-`) && path.join(INTO, old) !== file) fs.rmSync(path.join(INTO, old), { force: true });
        done(ok);
      } catch (error) {
        fail(error);
      }
    });
  });
}
const fileFor = (season: string, stamp: string) => path.join(INTO, `surfaces-${season}-${stamp}.gz`);

export async function sendMade(season: string, answer: ServerResponse, wait = true): Promise<void> {
  const none = () => void answer.writeHead(404, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end('There is nothing ready.');
  try {
    const stamp = stampNow(), file = fileFor(season, stamp), { headers } = answer.req;
    if (!/\bgzip\b/.test(String(headers['accept-encoding'] ?? ''))) return none();
    if (!wait && !fs.existsSync(file)) {
      void makeReady(season, file); // for the next visit
      return none();
    }
    if (!(await makeReady(season, file))) return none();
    const about = { 'cache-control': 'no-cache', etag: `"${stamp}-${season}"` };
    if (headers['if-none-match'] === about.etag) return void answer.writeHead(304, about).end();
    const body = await fs.promises.readFile(file);
    answer.writeHead(200, { ...about, 'content-type': 'application/octet-stream', 'content-encoding': 'gzip', 'content-length': body.length }).end(body);
  } catch (error) {
    console.error('the shapes made ahead cannot be sent:', error);
    if (!answer.headersSent) none();
  }
}
