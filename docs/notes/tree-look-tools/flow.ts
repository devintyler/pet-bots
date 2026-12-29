// hold the door, go in, tap a room, go back, go out; check sound and errors (not committed)
import http from 'node:http';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); // the checkout this lies in
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const b = await openBrowser({ width: 390, height: 780, prefs: { 'ui.primaryPointerCapabilities': 1 } });
for (const look of ['deep']) {
  await b.open(`${base}?look=${look}&rooms=7`);
  for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(400);
  await pause(1500);
  const d = await b.run('const d = tree.doorAt ? null : null; const r = document.querySelector("#view").getBoundingClientRect(); return null');
  // the door's place, from the page
  const door = await b.run(`return (window.tree && window.tree.doorRect) ? window.tree.doorRect() : null`);
  const at = door ?? { x: 195, y: 470, h: 120 };
  await b.drag([[{ x: at.x, y: at.y - at.h / 2 }, { x: at.x + 1, y: at.y - at.h / 2, wait: 800 }]], 'touch');
  await pause(2600);
  const mode1 = await b.run('return tree.mode');
  await b.run('await tree.sound.wake(); return 1');
  await pause(1500);
  await b.run('tree.sound.peek(); return 1'); await pause(700);
  const loud = await b.run('let m = 0; for (let i = 0; i < 5; i++) { m = Math.max(m, tree.sound.peek()); await new Promise((ok) => setTimeout(ok, 120)); } return m');
  // tap the first room
  const room = await b.run(`return tree.roomPoint ? tree.roomPoint(0) : null`);
  if (room) { await b.drag([[room, { ...room, wait: 60 }]], 'touch'); await pause(1500); }
  const mode2 = await b.run('return tree.mode');
  await b.run('tree.back && tree.back(); return 1');
  await pause(800);
  console.log(look, { door: !!door, afterHold: mode1, sound: Number(loud).toFixed(4), afterTap: mode2, room: !!room, state: await b.run('return tree.sound.state') });
}
console.log(b.log.filter((l) => l.startsWith('error')).slice(-8).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
