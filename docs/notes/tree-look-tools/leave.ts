// One creature goes out, recorded: `node leave.ts OUT [pc|phone]`. Every 100 ms, each creature body on the stage near the
// door (where it is, whether it is shown, its fade, and which creature the tree thinks it is), for 16 s; at 10 s it comes home again.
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
const [w, h] = kind === 'phone' ? [390, 780] : [1280, 720];
const b = await openBrowser({ width: w, height: h });
await b.open(`${base}?look=deep&start=ring&rooms=7&still`);
for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
await pause(3000);
const before = await b.run('return tree.deep.probe().length');
await b.run(`window.rec = []; const t0 = performance.now();
  const id = setInterval(() => rec.push({ t: Math.round(performance.now() - t0), all: tree.deep.probe() }), 100);
  setTimeout(() => clearInterval(id), 16000);
  tree.rooms().find((r) => r.k === 1).state = 'out'; setTimeout(() => (tree.rooms().find((r) => r.k === 1).state = 'awake'), 10000); return 1`);
await pause(16500);
const rec = await b.run('return rec');
fs.writeFileSync(`${out}/leave-${kind}.json`, JSON.stringify(rec));
// the bodies that are not in a room: those of the one going out (and anything walking off)
let last = '';
for (const r of rec) {
  const moving = r.all.filter((a: any) => a.known === 'c1' || a.known === '');
  const line = moving.map((a: any) => `${a.known || '(not the tree\'s)'} x ${a.x.toFixed(2)} z ${a.z.toFixed(2)} ${a.visible ? 'shown' : 'hidden'} fade ${a.fade.toFixed(2)}`).join(' | ') || 'none';
  if (line.replace(/-?\d+\.\d+/g, (n) => (Math.round(Number(n) * 5) / 5).toFixed(1)) !== last) console.log(String(r.t).padStart(6), 'ms', `${r.all.length} bodies:`, line);
  last = line.replace(/-?\d+\.\d+/g, (n) => (Math.round(Number(n) * 5) / 5).toFixed(1));
}
console.log('bodies before', before, b.log.filter((l: string) => l.startsWith('error')).slice(-3).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
