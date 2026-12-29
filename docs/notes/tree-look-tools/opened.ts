// Taps in an opened room: `node opened.ts OUT pc|phone`. For 4 and 12 rooms, opens one, saves a still and a grid of
// "would a tap here keep it open" (OUT/open-N.json), then taps for real at a few points and prints whether it stayed open.
import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const [out, kind = 'pc'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const [w, h, touch] = kind === 'phone' ? [390, 780, true] : [1280, 720, false];
const b = await openBrowser({ width: w, height: h, prefs: touch ? { 'ui.primaryPointerCapabilities': 1 } : {} });
for (const n of [4, 12]) {
  await b.open(`${base}?look=deep&start=ring&rooms=${n}&still`);
  for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
  await pause(2000);
  const k = await b.run('return tree.rooms ? 0 : 0');
  await b.run(`tree.open(${k}); return 1`);
  await pause(2500);
  await b.picture(`${out}/open-${kind}-${n}.png`);
  const step = 8;
  const grid = await b.run(`const g=[]; for (let y=0;y<${h};y+=${step}){ const row=[]; for (let x=0;x<${w};x+=${step}) row.push(tree.keepsOpen(x,y)?1:0); g.push(row); } return g`);
  fs.writeFileSync(`${out}/open-${kind}-${n}.json`, JSON.stringify({ step, grid }));
  const tries = [[0.5, 0.06], [0.5, 0.15], [0.5, 0.5], [0.3, 0.3], [0.7, 0.75], [0.5, 0.9], [0.02, 0.5], [0.98, 0.98]];
  const said: string[] = [];
  for (const [fx, fy] of tries) {
    const [x, y] = [w * fx, h * fy];
    const would = await b.run(`return tree.keepsOpen(${x},${y})`);
    await b.drag([[{ x, y }, { x, y, wait: 60 }]], touch ? 'touch' : 'mouse');
    await pause(400);
    const m = await b.run('return tree.mode');
    said.push(`(${fx},${fy}) on room: ${would} -> ${m}`);
    if (m !== 'room') { await b.run(`tree.open(${k}); return 1`); await pause(2000); }
  }
  console.log(`${kind} ${n} rooms:\n  ` + said.join('\n  '));
}
console.log(b.log.filter((l: string) => l.startsWith('error')).slice(-3).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
