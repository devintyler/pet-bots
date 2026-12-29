// frames of motion (not committed): node motion.ts OUT kind
import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); // the checkout this lies in
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const [out, kind] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const [w, h, touch] = kind === 'phone' ? [390, 780, true] : [1280, 720, false];
const b = await openBrowser({ width: w, height: h, prefs: touch ? { 'ui.primaryPointerCapabilities': 1 } : {} });
const ready = async () => { for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300); };
const shots = async (name: string, n: number, gap = 0) => { const t0 = Date.now(); for (let i = 0; i < n; i++) { await b.picture(`${out}/${name}-${String(i).padStart(2, '0')}.png`); if (gap) await pause(gap); } console.log(name, n, 'frames in', Date.now() - t0, 'ms'); };
await b.open(`${base}?look=deep&rooms=7`); await ready(); await pause(2000);
// entering: hold the door
const d = await b.run('return tree.doorRect()');
const hold = b.drag([[{ x: d.x, y: d.y - d.h / 2 }, { x: d.x + 1, y: d.y - d.h / 2, wait: 700 }]], touch ? 'touch' : 'mouse');
await shots('enter', 14);
await hold; await pause(1500);
await shots('fire', 8, 80);
await b.run('tree.open(2); return 1');
await shots('room', 10);
await pause(1200);
await b.run('tree.back(); return 1'); await pause(1500);
await b.run('tree.out(); return 1');
await shots('leave', 14);
console.log(b.log.filter((l) => l.startsWith('error')).slice(-5).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
