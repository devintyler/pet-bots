// The page files as tools/serve.ts hands them out, and one address that takes the numbers of a speed test (home/speed.ts).
// Only for testing: the game server takes nothing of the kind.
//
//   node home/tools/speed-server.ts 8810 100.78.201.111      then, on the phone: /home/?recording=deep&speed
//   node home/tools/speed-server.ts 8810 100.78.201.111 http://100.78.201.111:8811      also takes them from that page
//
// What arrives is kept in speed-results/, one file for each run. Numbers are taken only from our own page and from the pages
// named at the start: any other web page in a browser that can reach this address is turned away.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { mayListenOn, sendFile } from '../../tools/serve.ts';

const INTO = path.resolve(import.meta.dirname, '../../speed-results');
const MOST = 200_000; // bytes, of what arrives and of what is written; a run is far smaller
const FILES = 50; // so that nobody can fill the disk with runs

const [port, address = '127.0.0.1', ...others] = process.argv.slice(2);
if (!/^\d+$/.test(port ?? '') || !mayListenOn(address)) {
  console.error('usage: node home/tools/speed-server.ts PORT [ADDRESS [OTHER-PAGE...]]   (one address of this machine, not 0.0.0.0)');
  process.exit(2);
}
const here = `${address}:${port}`;
const pages = new Set([`http://${here}`, ...others]);
http.createServer((ask, answer) => {
  if (ask.method !== 'POST' || ask.url !== '/speed-result') return sendFile(ask.url ?? '/', answer);
  const { host, origin } = ask.headers;
  if (host !== here || !origin || !pages.has(origin)) return void answer.writeHead(403).end('not from our page');
  answer.setHeader('access-control-allow-origin', origin);
  let body = '';
  ask.on('data', (piece) => {
    body += piece;
    if (body.length > MOST) ask.destroy();
  });
  ask.on('end', () => {
    try {
      const runs = JSON.parse(body) as { id: string }[];
      const id = String(runs[0].id).replace(/[^\w-]/g, '').slice(0, 40); // it names the file
      const text = JSON.stringify(runs), file = path.join(INTO, `${id}.json`);
      fs.mkdirSync(INTO, { recursive: true });
      // A run is sent again after every step, and replaces itself.
      if (!id || text.length > MOST || (!fs.existsSync(file) && fs.readdirSync(INTO).length >= FILES)) return void answer.writeHead(413).end('too much');
      fs.writeFileSync(file, text);
      console.log(`speed-results/${id}.json`);
      answer.end('thank you');
    } catch {
      answer.writeHead(400).end('not understood');
    }
  });
}).listen(Number(port), address, () => console.log(`http://${address}:${port}/home/?recording=deep&speed   (Ctrl+C to stop)`));
