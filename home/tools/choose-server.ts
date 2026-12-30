// A page for choosing (now: the marshmallow samples, home/marsh/), and one address that takes what was marked there. Only for
// trying things: the game server takes nothing of the kind. Made again after the server of the earlier choosing rounds.
//
//   node home/tools/choose-server.ts 8873 100.78.201.111      then, on the phone: http://100.78.201.111:8873/
//
// Every "Send" is kept as a file of its own in choose-results/ (at the top of the checkout it runs from), so that nothing is
// overwritten. As in speed-server.ts, only our own page is heard: another web page in a browser that can reach this address
// is turned away.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { mayListenOn, sendFile } from '../../tools/serve.ts';

const INTO = path.resolve(import.meta.dirname, '../../choose-results');
const MOST = 100_000; // bytes of one sending
const FILES = 300; // so that nobody can fill the disk
const PAGES = ['marsh'];
const FIRST = '/home/marsh/';

/** Only the shape our pages send: id → a few words. Anything nested would be written far larger than it arrived. */
export const flat = (marks: unknown): boolean =>
  !!marks && typeof marks === 'object' && !Array.isArray(marks) &&
  Object.values(marks).every((m) => !!m && typeof m === 'object' && !Array.isArray(m) && Object.values(m).every((v) => typeof v === 'string'));

/** What may be kept of one sending: our page, our shape. */
export const acceptable = (body: unknown): body is { page: string; marks: Record<string, Record<string, string>> } =>
  !!body && typeof body === 'object' && PAGES.includes((body as { page?: unknown }).page as string) && flat((body as { marks?: unknown }).marks);

if (import.meta.main) {
  const [port, address = '127.0.0.1'] = process.argv.slice(2);
  if (!/^\d+$/.test(port ?? '') || !mayListenOn(address)) {
    console.error('usage: node home/tools/choose-server.ts PORT [ADDRESS]   (one address of this machine, not 0.0.0.0)');
    process.exit(2);
  }
  const here = `${address}:${port}`;
  http.createServer((ask, answer) => {
    if (ask.url === '/') return void answer.writeHead(302, { location: FIRST }).end();
    if (ask.method !== 'POST' || ask.url !== '/choose-result') return sendFile(ask.url ?? '/', answer);
    const { host, origin } = ask.headers;
    if (host !== here || origin !== `http://${here}`) return void answer.writeHead(403).end('not from our page');
    let body = '';
    ask.on('data', (piece) => {
      body += piece;
      if (body.length > MOST) ask.destroy();
    });
    ask.on('end', () => {
      try {
        const sent: unknown = JSON.parse(body);
        if (!acceptable(sent)) throw new Error('not ours');
        fs.mkdirSync(INTO, { recursive: true });
        if (fs.readdirSync(INTO).length >= FILES) return void answer.writeHead(413).end('too much');
        const file = `${sent.page}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
        fs.writeFileSync(path.join(INTO, file), JSON.stringify(sent.marks, null, 2));
        console.log(`choose-results/${file}`);
        answer.end('thank you');
      } catch {
        answer.writeHead(400).end('not understood');
      }
    });
  }).listen(Number(port), address, () => console.log(`http://${here}/   (Ctrl+C to stop)`));
}
