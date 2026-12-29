// node shots.ts OUT kind(phone|pc|both) name=query ...   (pictures of home/tree, not committed)
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); // the checkout this lies in
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const [out, which, ...jobs] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const sizes = [['phone', 390, 780, true], ['pc', 1280, 720, false]].filter((s) => which === 'both' || s[0] === which) as any[];
for (const [kind, width, height, touch] of sizes) {
  const dpr = process.env.DPR ? { 'layout.css.devPixelsPerPx': `"${process.env.DPR}"` as any } : {};
  const b = await openBrowser({ width, height, prefs: { ...(touch ? { 'ui.primaryPointerCapabilities': 1 } : {}), ...dpr } });
  for (const job of jobs) {
    const [name, query] = job.split('=', 2).length === 2 ? [job.slice(0, job.indexOf('=')), job.slice(job.indexOf('=') + 1)] : [job, ''];
    await b.open(`${base}?${query}`);
    for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(400);
    await pause(Number(process.env.WAIT ?? 900));
    await b.picture(path.join(out, `${name}-${kind}.png`));
  }
  const errs = b.log.filter((l) => l.startsWith('error'));
  if (errs.length) console.log(errs.slice(-6).join('\n'));
  b.close();
}
server.close();
process.exit(0);
