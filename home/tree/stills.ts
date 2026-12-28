// Pictures of the tree page for looking at without a phone: a Firefox without a window (home/tools/browser.ts) opens it at a
// phone's size held upright and at a PC's, and takes the rings of 1 to 12 rooms, a room close, the four fires, the door.
//
//   node home/tree/stills.ts FOLDER
//
// It serves the page itself, on this machine only and on a port the system picks, and stops when it is done.
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { sendFile } from '../../tools/serve.ts';
import { openBrowser, pause } from '../tools/browser.ts';

const folder = process.argv[2];
if (!folder) {
  console.error('usage: node home/tree/stills.ts FOLDER');
  process.exit(2);
}
fs.mkdirSync(folder, { recursive: true });
const server = http.createServer((ask, answer) => sendFile(ask.url ?? '/', answer));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/home/tree/`;

for (const [kind, width, height, touch] of [['phone', 390, 780, true], ['pc', 1280, 720, false]] as const) {
  const browser = await openBrowser({ width, height, prefs: touch ? { 'ui.primaryPointerCapabilities': 1 } : {} });
  const go = async (query: string, name: string, wait = 600) => {
    await browser.open(`${base}?${query}`);
    for (let i = 0; i < 120 && !(await browser.run('return typeof tree !== "undefined"')); i++) await pause(500);
    await pause(wait);
    await browser.picture(path.join(folder, `${name}-${kind}.png`));
  };
  for (const n of [1, 2, 4, 7, 12]) await go(`start=ring&rooms=${n}`, `ring-${n}`);
  await go('start=ring&rooms=12&hour=night', 'ring-12-night');
  await go('room=0&rooms=7', 'room-awake');
  await go('room=2&rooms=7', 'room-asleep');
  await go('room=3&rooms=7', 'room-building');
  await go('room=6&rooms=12', 'room-golden');
  await go('rooms=7', 'outside');
  await go('rooms=7&door=open', 'outside-open');
  await go('start=ring&rooms=7&fires', 'fires');
  for (const fire of [1, 2, 3]) await go(`start=ring&rooms=12&fire=${fire}`, `fire-${fire + 1}-in-ring`);
  await go('start=ring&rooms=7&memory', 'memory');
  browser.close();
}
server.close();
console.log(`stills are in ${folder}`);
process.exit(0);
