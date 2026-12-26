// The listening page for the fresh voices (home/voices/fresh/), and one address that takes the owner's marks from it.
// Only for testing: the game server takes nothing of the kind.
//
//   node home/voices/fresh/listen-server.ts 8815 100.78.201.111      then, on the phone: http://100.78.201.111:8815/
//
// Every tap on the page sends all its marks; they are kept in voice-marks/, one file for each visit, so a later tap
// replaces the earlier ones of the same visit and nothing of another visit is overwritten. Only our own page is heard:
// another web page in a browser that can reach this address is turned away.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { mayListenOn, sendFile } from '../../../tools/serve.ts';

const INTO = path.resolve(import.meta.dirname, '../../../voice-marks');
const MOST = 60_000; // bytes of one sending
const FILES = 300; // so that nobody can fill the disk

/** Only what our page sends: a name for the visit, and for each thing marked a few short words. */
export function understood(data: unknown): { visit: string; marks: Record<string, Record<string, string>> } | null {
  const { visit, marks } = (data ?? {}) as { visit?: unknown; marks?: unknown };
  if (typeof visit !== 'string' || !/^[\w-]{6,40}$/.test(visit)) return null;
  if (!marks || typeof marks !== 'object' || Array.isArray(marks)) return null;
  for (const mark of Object.values(marks)) {
    if (!mark || typeof mark !== 'object' || Array.isArray(mark)) return null;
    if (!Object.values(mark).every((v) => typeof v === 'string')) return null;
  }
  return { visit, marks: marks as Record<string, Record<string, string>> };
}

if (import.meta.main) {
  const [port, address = '127.0.0.1'] = process.argv.slice(2);
  if (!/^\d+$/.test(port ?? '') || !mayListenOn(address)) {
    console.error('usage: node home/voices/fresh/listen-server.ts PORT [ADDRESS]   (one address of this machine, not 0.0.0.0)');
    process.exit(2);
  }
  const here = `${address}:${port}`;
  http.createServer((ask, answer) => {
    if (ask.url === '/') return void answer.writeHead(302, { location: '/home/voices/fresh/' }).end();
    if (ask.method !== 'POST' || ask.url !== '/voice-marks') return sendFile(ask.url ?? '/', answer);
    const { host, origin } = ask.headers;
    if (host !== here || origin !== `http://${here}`) return void answer.writeHead(403).end('not from our page');
    let body = '';
    ask.on('data', (piece) => {
      body += piece;
      if (body.length > MOST) ask.destroy();
    });
    ask.on('end', () => {
      try {
        const got = understood(JSON.parse(body));
        if (!got) throw new Error('not ours');
        fs.mkdirSync(INTO, { recursive: true });
        const file = path.join(INTO, `${got.visit}.json`);
        if (!fs.existsSync(file) && fs.readdirSync(INTO).length >= FILES) return void answer.writeHead(413).end('too much');
        fs.writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), marks: got.marks }, null, 2));
        answer.end('kept');
      } catch {
        answer.writeHead(400).end('not understood');
      }
    });
  }).listen(Number(port), address, () => console.log(`http://${here}/   marks go to ${INTO}   (Ctrl+C to stop)`));
}
