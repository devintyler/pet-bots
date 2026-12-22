// The page with the 36 creatures:   node serve.js [--practice] [--host 192.168.50.92] [--port 8790]
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Answers } from './mix.js';
import { HERE, body, serveFile } from './static.js';

export function makeServer(dir) {
  const answers = new Answers(dir);
  return http.createServer(async (req, res) => {
    const json = (o) => res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(o));
    try {
      if (req.url === '/') return res.writeHead(302, { location: '/page/index.html' }).end();
      if (req.url === '/api/test') return json(answers.view());
      if (req.url === '/api/answers' && req.method === 'POST') return json(answers.save(JSON.parse(await body(req, 1e5))));
      serveFile(req.url, res);
    } catch (e) {
      res.writeHead(400).end(String(e.message));
    }
  });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (name, def) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : def),
    host = arg('--host', '127.0.0.1'),
    port = +arg('--port', 8790);
  try {
    makeServer(path.join(HERE, process.argv.includes('--practice') ? 'out-fake' : 'out')).listen(port, host, () =>
      console.log(`Open http://${host}:${port}   (Ctrl+C stops it)`),
    );
  } catch (e) {
    console.error('Not ready: ' + e.message);
    process.exitCode = 1;
  }
}
