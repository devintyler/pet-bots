// The listening page for the sounds, and one address that keeps what the owner marks there. Only for choosing: the game
// server takes nothing of the kind.
//
//   node home/listen/server.ts 8815 100.78.201.111      then, on the phone: http://100.78.201.111:8815/
//
// What is marked is kept in sound-choices/choices.json (and, one file for each visit, in sound-choices/visits/). Not
// committed. Only our own page is heard: another web page that can reach this address is turned away.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { mayListenOn, sendFile } from '../../tools/serve.ts';

const INTO = path.resolve(import.meta.dirname, '../../sound-choices');
const MOST = 60_000; // bytes of one sending
const VISITS = 300; // so that nobody can fill the disk

/** Only what the page sends, each part cut to a length, so that what is written stays small whatever came in. */
function understood(got: unknown): object {
  const clip = (v: unknown, long: number) => (typeof v === 'string' ? v.slice(0, long) : undefined);
  const { marks, picks, all } = (got ?? {}) as { marks?: unknown; picks?: unknown; all?: unknown };
  if (typeof marks !== 'object' || !marks) throw new Error('not ours');
  const some = Object.entries(marks as Record<string, { mark?: unknown; note?: unknown } | null>).slice(0, 80);
  const chosen = Object.entries((picks ?? {}) as Record<string, unknown>).slice(0, 20);
  return { picks: Object.fromEntries(chosen.map(([key, v]) => [key.slice(0, 40), clip(v, 40)])), marks: Object.fromEntries(some.map(([key, m]) => [key.slice(0, 80), { mark: clip(m?.mark, 20), note: clip(m?.note, 300) }])), all: clip(all, 3000) };
}

/** Written beside and then moved over, so that a half-written file is never what is kept. */
function keep(file: string, data: unknown): void {
  fs.writeFileSync(`${file}.new`, JSON.stringify(data, null, 2));
  fs.renameSync(`${file}.new`, file);
}

const [port, address = '127.0.0.1'] = process.argv.slice(2);
if (!/^\d+$/.test(port ?? '') || !mayListenOn(address)) {
  console.error('usage: node home/listen/server.ts PORT [ADDRESS]   (one address of this machine, not 0.0.0.0)');
  process.exit(2);
}
const here = `${address}:${port}`;
http.createServer((ask, answer) => {
  if (ask.url === '/') return void answer.writeHead(302, { location: '/home/listen/' }).end();
  if (ask.method !== 'POST') return sendFile(ask.url ?? '/', answer);
  const { host, origin } = ask.headers, visit = /^\/sound-choices\?visit=([\w-]{6,40})$/.exec(ask.url ?? '')?.[1];
  if (!visit || host !== here || origin !== `http://${here}`) return void answer.writeHead(403).end('not from our page');
  let body = '';
  ask.on('data', (piece) => {
    body += piece;
    if (body.length > MOST) ask.destroy();
  });
  ask.on('end', () => {
    try {
      const visits = path.join(INTO, 'visits'), one = path.join(visits, `${visit}.json`), kept = { at: new Date().toISOString(), ...understood(JSON.parse(body)) };
      fs.mkdirSync(visits, { recursive: true });
      if (fs.existsSync(one) || fs.readdirSync(visits).length < VISITS) keep(one, kept);
      keep(path.join(INTO, 'choices.json'), kept);
      answer.end('kept');
    } catch {
      answer.writeHead(400).end('not understood');
    }
  });
}).listen(Number(port), address, () => console.log(`http://${here}/   marks go to ${INTO}   (Ctrl+C to stop)`));
