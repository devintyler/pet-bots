// An opened room with each kind of cushion, awake and asleep, on a PC and a phone: `node pillows.ts OUT`.
import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const [out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
for (const [kind, w, h, touch] of [['pc', 1280, 720, false], ['phone', 390, 780, true]] as const) {
  const b = await openBrowser({ width: w, height: h, prefs: touch ? { 'ui.primaryPointerCapabilities': 1 } : {} });
  for (const pillow of ['round', 'square', 'cloud']) {
    await b.open(`${base}?look=deep&start=ring&rooms=12&still&pillow=${pillow}`);
    for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
    await pause(1500);
    // an awake one and a sleeping one (Tuft sleeps in the page's made-up rooms)
    for (const k of await b.run('return [tree.rooms().find((r) => r.state === "awake").k, tree.rooms().find((r) => r.state === "asleep").k]')) {
      await b.run(`tree.open(${k}); return 1`);
      await pause(2500);
      await b.picture(`${out}/${kind}-${pillow}-${k}.png`);
      await b.run('tree.back(); return 1');
      await pause(1200);
    }
  }
  console.log(kind, b.log.filter((l: string) => l.startsWith('error')).slice(-2).join('\n').slice(0, 300) || 'no errors');
  b.close();
}
server.close(); process.exit(0);
