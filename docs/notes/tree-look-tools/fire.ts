// The fire close, in motion: `node fire.ts OUT [rooms] [frames] [gap ms] [near] [extra query]`. Brings the view near the fire
// (near: 1 is the whole tree, 0.28 the nearest), takes frames and crops them round the fire into OUT/fire-I.png;
// then `python3 fire-sheet.py OUT` puts them side by side (with the owner's picture, if given, which stays out of the repo).
import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const [out, rooms = '6', frames = '8', gap = '120', near = '0.35', extra = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const b = await openBrowser({ width: 1280, height: 720 });
await b.open(`${base}?look=deep&start=ring&rooms=${rooms}&still${extra}`);
for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
await pause(1500);
let f = await b.run('return tree.deep.fireAt(1280, 720)');
await b.run(`tree.deep.zoom(${near}, { x: ${f.x / 1280 - 0.5}, y: ${0.5 - f.y / 720} }); return 1`);
await pause(2500);
f = await b.run('return tree.deep.fireAt(1280, 720)');
fs.writeFileSync(`${out}/fire.json`, JSON.stringify(f));
for (let i = 0; i < Number(frames); i++) { await b.picture(`${out}/full-${i}.png`); await pause(Number(gap)); }
console.log('fire at', f, b.log.filter((l: string) => l.startsWith('error')).slice(-2).join('\n').slice(0, 300) || 'no errors');
b.close(); server.close(); process.exit(0);
