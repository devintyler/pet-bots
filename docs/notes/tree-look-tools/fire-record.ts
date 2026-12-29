// Records ten seconds of the fire as the page plays it inside (no music, no creatures): `node fire-record.ts OUT`.
// Writes OUT/fire-mine.wav, to be measured as the owner's recording was (the ffmpeg lines in docs/notes/tree-look.md).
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
const b = await openBrowser({ width: 1280, height: 720 });
await b.open(`${base}?look=deep&start=ring&rooms=7&still`);
for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
await b.run('await tree.sound.wake(); return 1');
await pause(2000);
const r = await b.run(`const a = await tree.sound.record(10); let s = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { rate: new AudioContext().sampleRate, data: btoa(s) }`);
const samples = new Float32Array(new Uint8Array(Buffer.from(r.data, 'base64')).buffer);
const pcm = Buffer.alloc(samples.length * 2);
samples.forEach((v, i) => pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), i * 2));
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
head.writeUInt32LE(r.rate, 24); head.writeUInt32LE(r.rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(`${out}/fire-mine.wav`, Buffer.concat([head, pcm]));
console.log(samples.length / r.rate, 's;', b.log.filter((l: string) => l.startsWith('error')).slice(-3).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
