import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); // the checkout this lies in
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const b = await openBrowser({ width: 1280, height: 720, prefs: { 'layout.css.devPixelsPerPx': '"2.0"' as any } });
for (const style of ['picture', 'round', 'tall', 'licking']) for (const n of [1, 6, 12]) {
  if (n !== 6 && style !== 'picture') continue;
  await b.open(`${base}?look=deep&start=ring&rooms=${n}&still&flames=${style}`);
  for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
  await pause(2500);
  const f = await b.run("return tree.deep.fireAt(1280, 720)"); fs.writeFileSync(`${out}/${style}-${n}.json`, JSON.stringify(f));
  for (let i = 0; i < 6; i++) { await b.picture(`${out}/${style}-${n}-${i}.png`); await pause(150); }
}
console.log(b.log.filter((l) => l.startsWith("error")).slice(-2).join("\n").slice(0, 300) || "no errors");
b.close(); server.close(); process.exit(0);
