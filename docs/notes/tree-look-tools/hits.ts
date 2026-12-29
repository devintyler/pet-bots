import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); // the checkout this lies in
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const [out, kind] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const [w, h, touch] = kind === 'phone' ? [390, 780, true] : [1280, 720, false];
const b = await openBrowser({ width: w, height: h, prefs: touch ? { 'ui.primaryPointerCapabilities': 1 } : {} });
for (const n of [4, 6, 9, 12]) {
  await b.open(`${base}?look=deep&start=ring&rooms=${n}&still`);
  for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
  await pause(3000);
  await b.picture(`${out}/hit-${n}.png`);
  const step = kind === 'phone' ? 4 : 6;
  const grid = await b.run(`const g=[]; for (let y=0;y<${h};y+=${step}){ const row=[]; for (let x=0;x<${w};x+=${step}) row.push(tree.roomAtPoint(x,y)); g.push(row); } return g`);
  fs.writeFileSync(`${out}/hit-${n}.json`, JSON.stringify({ step, grid }));
}
b.close(); server.close(); process.exit(0);
