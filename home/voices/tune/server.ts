// The tuning page for the voices, and one address that keeps what the owner sets there. Only for testing: the game
// server takes nothing of the kind.
//
//   node home/voices/tune/server.ts 8815 100.78.201.111      then, on the phone: http://100.78.201.111:8815/
//
// Every slider that moves is kept in voice-tune/settings.json (and, one file for each visit, in voice-tune/visits/).
// voice-tune/creatures.json, if it is there, puts the owner's own creatures on the page: [{id, name, size, voice}].
// Neither is committed. Only our own page is heard: another web page that can reach this address is turned away.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { mayListenOn, sendFile } from '../../../tools/serve.ts';
import { understood } from './saved.ts';

const INTO = path.resolve(import.meta.dirname, '../../../voice-tune');
const MOST = 60_000; // bytes of one sending
const VISITS = 300; // so that nobody can fill the disk

const read = (file: string): unknown => {
  try {
    return JSON.parse(fs.readFileSync(path.join(INTO, file), 'utf8'));
  } catch {
    return null;
  }
};
/** Written beside and then moved over, so that a half-written file is never what is kept. */
function keep(file: string, data: unknown): void {
  fs.writeFileSync(`${file}.new`, JSON.stringify(data, null, 2));
  fs.renameSync(`${file}.new`, file);
}

if (import.meta.main) {
  const [port, address = '127.0.0.1'] = process.argv.slice(2);
  if (!/^\d+$/.test(port ?? '') || !mayListenOn(address)) {
    console.error('usage: node home/voices/tune/server.ts PORT [ADDRESS]   (one address of this machine, not 0.0.0.0)');
    process.exit(2);
  }
  const here = `${address}:${port}`;
  http.createServer((ask, answer) => {
    if (ask.url === '/') return void answer.writeHead(302, { location: '/home/voices/tune/' }).end();
    if (ask.url === '/voice-tune' && ask.method === 'GET') {
      return void answer.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ saved: understood(read('settings.json')), creatures: read('creatures.json') ?? [] }));
    }
    if (ask.method !== 'POST' || ask.url?.split('?')[0] !== '/voice-tune') return sendFile(ask.url ?? '/', answer);
    const { host, origin } = ask.headers;
    if (host !== here || origin !== `http://${here}`) return void answer.writeHead(403).end('not from our page');
    const visit = /\?visit=([\w-]{6,40})$/.exec(ask.url)?.[1];
    let body = '';
    ask.on('data', (piece) => {
      body += piece;
      if (body.length > MOST) ask.destroy();
    });
    ask.on('end', () => {
      try {
        const got = understood(JSON.parse(body));
        if (!got || !visit) throw new Error('not ours');
        const visits = path.join(INTO, 'visits');
        fs.mkdirSync(visits, { recursive: true });
        const one = path.join(visits, `${visit}.json`);
        const kept = { at: new Date().toISOString(), ...got };
        if (fs.existsSync(one) || fs.readdirSync(visits).length < VISITS) keep(one, kept);
        keep(path.join(INTO, 'settings.json'), kept);
        answer.end('kept');
      } catch {
        answer.writeHead(400).end('not understood');
      }
    });
  }).listen(Number(port), address, () => console.log(`http://${here}/   settings go to ${INTO}   (Ctrl+C to stop)`));
}
