// The view's position frame by frame through a drag and its release inside Deep: `node pan.ts OUT pc|phone`.
// Writes OUT/pan-KIND.json and prints the frames around the release, with how far the view moved in each.
import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); // the checkout this lies in
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const [out, kind = 'pc'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const [w, h, touch] = kind === 'phone' ? [390, 780, true] : [1280, 720, false];
const b = await openBrowser({ width: w, height: h, prefs: touch ? { 'ui.primaryPointerCapabilities': 1 } : {} });
await b.open(`${base}?look=deep&start=ring&rooms=12&still`);
for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
await pause(1500);
for (let i = 0; i < 6; i++) await b.wheel(w / 2, h / 2, -120); // nearer, so that there is room to pan
await pause(1500);
await b.run(`
  window.rec = [];
  const c = window, mark = (e) => rec.push({ t: performance.now(), ev: e.type });
  for (const k of ['pointerdown', 'pointerup']) c.addEventListener(k, mark, true);
  const step = () => { const p = tree.deep.camera.position; rec.push({ t: performance.now(), x: p.x, y: p.y, z: p.z }); if (rec.length < 600) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  return 1;`);
const track = [{ x: w * 0.65, y: h * 0.5 }];
for (let i = 1; i <= 12; i++) track.push({ x: w * 0.65 - i * (w * 0.03), y: h * 0.5 + i * 3, wait: 25 } as any);
await b.drag([track], touch ? 'touch' : 'mouse');
await pause(2000);
const rec = await b.run('return rec');
fs.writeFileSync(`${out}/pan-${kind}.json`, JSON.stringify(rec));
const up = rec.findIndex((r: any) => r.ev === 'pointerup'), down = rec.findIndex((r: any) => r.ev === 'pointerdown');
let prev: any = null;
const lines: string[] = [];
for (const [i, r] of rec.entries()) {
  if (r.ev) { lines.push(`   ${r.ev} at ${(r.t - rec[down].t).toFixed(0)} ms`); continue; }
  if (prev && i > down - 2 && i < up + 40) lines.push(`${(r.t - rec[down].t).toFixed(0).padStart(5)} ms  x ${r.x.toFixed(3)}  y ${r.y.toFixed(3)}  moved ${(Math.hypot(r.x - prev.x, r.y - prev.y) * 1000).toFixed(1)}`);
  prev = r;
}
console.log(lines.join('\n'));
console.log(b.log.filter((l: string) => l.startsWith('error')).slice(-3).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
