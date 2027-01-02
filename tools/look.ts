// Looks at a builder's own test home in a real browser: signs in, waits until the page is there, takes pictures or runs a small
// script, counts the page's errors, and closes the browser, whatever happens. How and when to use it: docs/testing.md.
//
//   node tools/look.ts 8859 --data FOLDER --out FOLDER             one picture of the home
//     --shot NAME            what the picture is called (home)
//     --phone                an iPhone instead of a window of 1280 x 800; --size 1600x900 for another window
//     --with '?hour=21'      goes behind /home/ in the address
//     --room-at 12,18.5,26   a picture of a room's opening at each of these seconds (shared/ceremony.ts), without playing it through;
//                            --who ID: whose room (otherwise the one farthest back)
//     --run FILE             a script: `export default async ({ page, shot, log }) => { ... }`, with Playwright's `page`
//     --most 180             give up after so many seconds
//     --host ADDRESS         where the server listens (127.0.0.1)
//
// It ends with 1 if something failed or the page had an error. It needs Playwright, which is no package of this project: it is
// found through NODE_PATH. On this machine: NODE_PATH=/tmp/owl7/pw/node_modules
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';

/** Without the graphics chip a picture takes seconds. */
const GPU = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl-egl', '--autoplay-policy=no-user-gesture-required'];
const REAL_GAME = { port: '8802', data: path.resolve(import.meta.dirname, '../data') };

const { values: ask, positionals: [port] } = parseArgs({
  allowPositionals: true,
  options: {
    data: { type: 'string' }, out: { type: 'string' }, shot: { type: 'string' }, phone: { type: 'boolean' }, size: { type: 'string', default: '1280x800' }, with: { type: 'string', default: '' },
    'room-at': { type: 'string' }, who: { type: 'string' }, run: { type: 'string' }, most: { type: 'string', default: '180' }, host: { type: 'string', default: '127.0.0.1' },
  },
});
const stop = (why: string): never => {
  console.error(why);
  process.exit(2);
};
const size = /^(\d+)x(\d+)$/.exec(ask.size!), seconds = (ask['room-at'] ?? '').split(',').filter(Boolean).map(Number);
if (!/^\d+$/.test(port ?? '') || !ask.data || !size || !(Number(ask.most) > 0) || seconds.some(Number.isNaN)) stop('usage: node tools/look.ts PORT --data FOLDER [--out FOLDER] [--shot NAME] [--room-at 12,18.5] [--run FILE] ... (the top of the file has all)');
const real = (folder: string) => (fs.existsSync(folder) ? fs.realpathSync(folder) : path.resolve(folder));
if (port === REAL_GAME.port || real(ask.data!) === real(REAL_GAME.data) || path.basename(real(ask.data!)) === 'data') stop('this is for a test home with a folder of its own, never for the running game');
const keyFile = path.join(ask.data!, 'owner-key');
if (!fs.existsSync(keyFile)) stop(`no ${keyFile}: has a server been started on this folder?`);
if (!ask.out && (!ask.run || ask.shot || seconds.length)) stop('--out FOLDER: where do the pictures go?');

let chromium: any, devices: any;
try {
  ({ chromium, devices } = createRequire(import.meta.url)('playwright'));
} catch {
  stop('Playwright was not found. Set NODE_PATH to the node_modules folder it is in (docs/testing.md).');
}

const began = performance.now(), since = () => ((performance.now() - began) / 1000).toFixed(1);
const log = (...words: unknown[]) => console.log(`${since()} s`, ...words);
const errors: string[] = [];
let failed = false;
// A new browser works out every shader of the place again, most of the wait for the page. Those are kept beside the test home from one
// time to the next; the rest (settings, files of the page) is cleared, so that every look is that of a new visitor.
const profile = path.join(ask.data!, 'look-browser'), kept = /^(GPUCache|DawnGraphiteCache|DawnWebGPUCache|GrShaderCache|ShaderCache|Default)$/;
const clear = () => {
  for (const folder of [profile, path.join(profile, 'Default')])
    for (const name of fs.existsSync(folder) ? fs.readdirSync(folder) : []) if (!kept.test(name)) fs.rmSync(path.join(folder, name), { recursive: true, force: true });
};
clear();
const { defaultBrowserType: _, ...phone } = devices['iPhone 14'];
// Playwright itself ends the browser when this program is interrupted, and the browser ends itself when this program is killed.
const browser = await chromium.launchPersistentContext(profile, { args: GPU, ...(ask.phone ? phone : { viewport: { width: Number(size![1]), height: Number(size![2]) } }) });
const late = setTimeout(async () => {
  console.error(`given up after ${ask.most} s`);
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]);
  process.exit(1);
}, Number(ask.most) * 1000);
// A script that never lets go (an endless loop) would stop that clock too: then the whole program is killed, and the browser with it.
new Worker('setTimeout(() => process.kill(process.pid, "SIGKILL"), require("node:worker_threads").workerData)', { eval: true, workerData: Number(ask.most) * 1000 + 10_000 }).unref();
try {
  // The cookie that the owner's link gives (world/door.ts). This way the key is in no address, and so in no message either.
  await browser.addCookies([{ name: 'pets-owner', value: fs.readFileSync(keyFile, 'utf8').trim(), domain: ask.host, path: '/', httpOnly: true, sameSite: 'Strict' }]);
  const page = await browser.newPage();
  page.on('pageerror', (e: Error) => errors.push(String(e.stack ?? e)));
  page.on('console', (m: any) => m.type() === 'error' && !/\/made\/.*if-ready/.test(m.location().url) /* not made yet: the page does without */ && errors.push(`${m.text()} (${m.location().url})`));
  await page.goto(`http://${ask.host}:${port}/home/${ask.with}`);
  // The loading screen goes once the whole place is built and the first picture has been drawn: nothing is missing after that.
  await page.waitForFunction(() => (window as any).pets?.room.place && document.getElementById('loading')!.hidden, null, { timeout: 0, polling: 100 });
  log('the page is ready');
  const shot = async (name: string): Promise<void> => {
    fs.mkdirSync(ask.out!, { recursive: true });
    const file = path.join(ask.out!, `${name}.png`);
    await page.screenshot({ path: file });
    log(file);
  };
  for (const second of seconds) {
    const at = await page.evaluate(async ([s, who]: [number, string?]) => {
      const scenes = (window as any).scenes;
      if (!scenes) throw new Error('no scenes here: start the test home with --test-hearts');
      const { clock } = (window as any).pets, at = await scenes.roomAt(s, who);
      // Taking the picture takes a second or two: the home's clock stands still for it.
      (window as any).held = performance.now();
      clock.speed(0);
      return at;
    }, [second, ask.who]);
    log(`the room's opening at ${at.toFixed(2)}`);
    await shot(`${ask.shot ?? 'room'}-${String(second).padStart(4, '0')}`);
    await page.evaluate(() => {
      const { clock } = (window as any).pets;
      clock.speed(1);
      clock.behind((window as any).held - performance.now()); // and is right again afterwards
    });
  }
  if (ask.run) await (await import(pathToFileURL(path.resolve(ask.run)).href)).default({ page, shot, log });
  else if (!seconds.length) await shot(ask.shot ?? 'home');
} catch (error) {
  failed = true;
  console.error(error instanceof Error ? error.message : error);
} finally {
  await browser.close();
  clearTimeout(late);
  clear(); // the cookie too
}
log(`${errors.length} page errors, the browser is closed`);
for (const e of errors.slice(0, 5)) console.log(e);
process.exit(failed || errors.length ? 1 : 0);
