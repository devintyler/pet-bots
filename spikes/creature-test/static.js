// A very small file server: only the folders a page needs, and never the file that says who wrote what.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const OPEN = ['src/', 'vendor/', 'page/', 'style.css'];

export function serveFile(url, res) {
  let name;
  try {
    name = path.normalize(decodeURIComponent(url.split('?')[0])).replace(/^\/+/, '');
  } catch {
    name = '';
  }
  const file = path.join(HERE, name);
  if (!OPEN.some((o) => name.startsWith(o)) || name === 'src/records.js' || !TYPES[path.extname(name)] || !fs.existsSync(file)) {
    res.writeHead(404).end('Not here');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(name)], 'cache-control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}
export async function body(req, limit = 3e7) {
  const parts = [];
  let n = 0;
  for await (const p of req) {
    n += p.length;
    if (n > limit) throw new Error('too big');
    parts.push(p);
  }
  return Buffer.concat(parts).toString('utf8');
}
