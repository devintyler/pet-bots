// zoom with the wheel and drag inside Deep; and leaving (not committed)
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
await b.open(`${base}?look=deep&start=ring&rooms=12&still`);
for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
await pause(2000);
await b.picture(`${out}/a-whole.png`);
if (touch) await b.drag([[{ x: 150, y: 400 }, { x: 120, y: 400, wait: 300 }], [{ x: 240, y: 400 }, { x: 330, y: 400, wait: 300 }]], 'touch');
else for (let i = 0; i < 6; i++) await b.wheel(900, 300, -120);
await pause(1200);
await b.picture(`${out}/b-zoomed.png`);
await b.drag([[{ x: w / 2, y: h / 2 }, { x: w / 2 - 120, y: h / 2 + 60, wait: 400 }]], touch ? 'touch' : 'mouse');
await pause(1200);
await b.picture(`${out}/c-panned.png`);
await b.run('tree.out(); return 1');
const t0 = Date.now();
for (let i = 0; i < 10; i++) await b.picture(`${out}/leave-${i}.png`);
console.log('leave', Date.now() - t0, 'ms;', b.log.filter((l) => l.startsWith('error')).slice(-3).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
