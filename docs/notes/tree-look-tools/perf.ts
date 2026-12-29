// Where a phone's frame goes, roughly: `node perf.ts`. At phone size (two pixels to a point), the time between frames and
// the page's own time for one frame (tree.frameMs), with the page as it is and with one part switched off at a time.
// Headless Firefox draws in software, so pixel work shows larger than on a phone's graphics chip: compare, do not read
// the numbers as a phone's.
import http from 'node:http';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const b = await openBrowser({ width: 390, height: 780, prefs: { 'ui.primaryPointerCapabilities': 1 } });
const hide = (test: string) => `const hidden = setInterval(() => tree.deep.scene.traverse((o) => { const m = o.material; if (m && (${test})) o.visible = false; }), 50);`;
const tries: [string, string, string][] = [
  ['as it is', '', ''],
  ['one pixel to a point', '&dpr=1', ''],
  ['no flames', '', hide("m.uniforms?.uTongues")],
  ['no trunk wall', '', hide("/fibre/.test(m.fragmentShader ?? '')")],
  ['no ink drawings', '', hide('m.uniforms?.uFade')], // creatures, stones, logs, cushions, shelves
  ['no room walls/floors', '', hide("/uRug|uPattern|uWindow/.test(m.fragmentShader ?? '')")],
];
for (const [name, query, code] of tries) {
  await b.open(`${base}?look=deep&start=ring&rooms=12&still&dpr=2${query}`);
  for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
  await pause(2500);
  if (code) await b.run(code + ' return 1');
  await pause(500);
  const r = await b.run(`const gaps = []; let t = performance.now(); await new Promise((done) => { const f = () => { const n = performance.now(); gaps.push(n - t); t = n; gaps.length < 90 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); gaps.sort((a, b) => a - b); return { median: gaps[45], own: tree.frameMs() }`);
  console.log(name.padEnd(24), 'between frames', r.median.toFixed(1), 'ms; the page\'s own work', r.own.toFixed(1), 'ms');
}
b.close(); server.close(); process.exit(0);
