import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); // the checkout this lies in
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const b = await openBrowser({ width: 1280, height: 720 });
await b.open(`${base}?look=deep&start=ring&rooms=7&still`);
for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
await pause(3500);
await b.run('tree.rooms().find(r=>r.k===1).state="out"; return 1');
for (let i = 0; i < 10; i++) { await b.picture(`${out}/out-${i}.png`); await pause(500); }
await b.run('tree.rooms().find(r=>r.k===4).state="awake"; return 1');
for (let i = 0; i < 10; i++) { await b.picture(`${out}/in-${i}.png`); await pause(500); }
console.log(b.log.filter((l) => l.startsWith('error')).slice(-3).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
