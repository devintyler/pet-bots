// Pictures of the tree page for looking at without a phone: a Firefox without a window (home/tools/browser.ts) opens it at a
// phone's size held upright and at a PC's, two pixels to a point, and takes for each look the rings of 1, 4 and 12 rooms,
// twelve at night, a room close; and the glade's side with the door shut and open.
//
//   node home/tree/stills.ts FOLDER [deep book paper first]
//
// It serves the page itself, on this machine only and on a port the system picks, and stops when it is done.
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { sendFile } from '../../tools/serve.ts';
import { openBrowser, pause } from '../tools/browser.ts';

const [folder, ...asked] = process.argv.slice(2);
if (!folder) {
  console.error('usage: node home/tree/stills.ts FOLDER [deep book paper first]');
  process.exit(2);
}
const looks = asked.length ? asked : ['deep', 'book', 'paper', 'first'];
fs.mkdirSync(folder, { recursive: true });
const server = http.createServer((ask, answer) => sendFile(ask.url ?? '/', answer));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/home/tree/`;

for (const [kind, width, height, touch] of [['phone', 390, 780, true], ['pc', 1280, 720, false]] as const) {
  // devPixelsPerPx is a text setting in Firefox, so it goes in quotes
  const browser = await openBrowser({ width, height, prefs: { 'layout.css.devPixelsPerPx': '"2.0"' as unknown as number, ...(touch ? { 'ui.primaryPointerCapabilities': 1 } : {}) } });
  const go = async (query: string, name: string, wait = 2200) => {
    await browser.open(`${base}?${query}`);
    for (let i = 0; i < 120 && !(await browser.run('return typeof tree !== "undefined"')); i++) await pause(500);
    await pause(wait); // the 3D look lets its creatures settle and its camera arrive
    await browser.picture(path.join(folder, `${name}-${kind}.png`));
  };
  for (const look of looks) {
    for (const n of [1, 4, 6, 12]) await go(`look=${look}&start=ring&rooms=${n}&still`, `${look}-ring-${n}`);
    await go(`look=${look}&start=ring&rooms=12&hour=night`, `${look}-ring-12-night`);
    await go(`look=${look}&room=1&rooms=12`, `${look}-room`);
  }
  await go('rooms=12', 'outside');
  await go('rooms=12&door=open&hour=dusk', 'outside-open');
  const errors = browser.log.filter((l) => l.startsWith('error'));
  if (errors.length) console.log(errors.slice(-5).join('\n'));
  browser.close();
}
server.close();
console.log(`stills are in ${folder}`);
process.exit(0);
