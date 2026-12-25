// The page files as tools/serve.ts hands them out, and one address that takes the numbers of a speed test (home/speed.ts).
// Only for testing: the game server takes nothing of the kind.
//
//   node home/tools/speed-server.ts 8810 100.78.201.111      then, on the phone: /home/?recording=deep&speed
//
// What arrives is kept in speed-results/, one file for each run.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { mayListenOn, sendFile } from '../../tools/serve.ts';

const INTO = path.resolve(import.meta.dirname, '../../speed-results');
const MOST = 200_000; // bytes; a run is far smaller

const [port, address = '127.0.0.1'] = process.argv.slice(2);
if (!/^\d+$/.test(port ?? '') || !mayListenOn(address)) {
  console.error('usage: node home/tools/speed-server.ts PORT [ADDRESS]   (one address of this machine, not 0.0.0.0)');
  process.exit(2);
}
http.createServer((ask, answer) => {
  answer.setHeader('access-control-allow-origin', '*'); // the scratch game server's page sends its numbers here too
  if (ask.method !== 'POST' || ask.url !== '/speed-result') return sendFile(ask.url ?? '/', answer);
  let body = '';
  ask.on('data', (piece) => {
    body += piece;
    if (body.length > MOST) ask.destroy();
  });
  ask.on('end', () => {
    try {
      const runs = JSON.parse(body) as { id: string }[];
      const id = String(runs[0].id).replace(/[^\w-]/g, ''); // it names the file
      fs.mkdirSync(INTO, { recursive: true });
      fs.writeFileSync(path.join(INTO, `${id}.json`), JSON.stringify(runs, null, 1));
      console.log(`speed-results/${id}.json`);
      answer.end('thank you');
    } catch {
      answer.writeHead(400).end('not understood');
    }
  });
}).listen(Number(port), address, () => console.log(`http://${address}:${port}/home/?recording=deep&speed   (Ctrl+C to stop)`));
