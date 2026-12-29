import http from 'node:http';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); // the checkout this lies in
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const b = await openBrowser({ width: 1280, height: 720 });
await b.open(`${base}?look=deep&start=ring&rooms=7&still`);
for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
await b.run('await tree.sound.wake(); tree.sound.peek(); return 1');
await pause(1500);
const r = await b.run(`const rms=[], pk=[]; for (let i=0;i<400;i++){ rms.push(tree.sound.peek()); pk.push(tree.sound.peak()); await new Promise(ok=>setTimeout(ok,25)); } rms.sort((a,b)=>a-b); return { rumbleRms: rms[Math.floor(rms.length*0.5)], rumblePeakTypical: pk.slice().sort((a,b)=>a-b)[Math.floor(pk.length*0.5)], crackleMax: Math.max(...pk), windowsWithCrackle: pk.filter(p=>p>0.05).length }`);
const db = (v: number) => (20 * Math.log10(v)).toFixed(1);
console.log(r, 'rumble rms', db(r.rumbleRms), 'dB; crackle peak', db(r.crackleMax), 'dB; difference', (20 * Math.log10(r.crackleMax / r.rumblePeakTypical)).toFixed(1), 'dB over the rumble peaks');
b.close(); server.close(); process.exit(0);
