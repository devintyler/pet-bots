// Hands our files to a browser, with the types taken out of the TypeScript, so that nothing has to be built.
//
//   node tools/serve.ts 8801                  only this machine
//   node tools/serve.ts 8801 192.168.50.92    the home network too, for a phone
//
// `world/` can use `sendFile` in its own server, so that there is one way of doing this.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { ServerResponse } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { sendMade } from './made.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
// Only these can be asked for: never `.env`, the saved world, or the code that spends money.
const FOLDERS = ['shared', 'draw', 'home', 'studio'];
const OF_STUDIO = /^\/studio\/(page\/|size\.ts$)/; // the page that draws; the rest there makes creatures and pays for them
const LIBRARIES = new Map([
  ['/lib/three.module.js', 'three/build/three.module.js'],
  ['/lib/three.core.js', 'three/build/three.core.js'],
  ['/lib/delaunator.js', 'delaunator/index.js'],
  ['/lib/robust-predicates/index.js', 'robust-predicates/index.js'],
]);
const TYPES: Record<string, string> = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.ts': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

/** The file on disk for an address such as `/home/page.ts`, or null if there is none that may be handed out. */
export function findFile(address: string): string | null {
  let wanted: string;
  try {
    wanted = decodeURIComponent(address.split('?')[0]);
  } catch {
    return null; // a broken address
  }
  if (wanted.endsWith('/')) wanted += 'index.html';
  const library = LIBRARIES.get(wanted) ?? (/^\/lib\/robust-predicates\/esm\/[\w-]+\.js$/.test(wanted) ? wanted.slice('/lib/'.length) : null);
  if (library) return isFile(path.join(ROOT, 'node_modules', library));
  if (!FOLDERS.includes(wanted.split('/')[1]) || (wanted.startsWith('/studio/') && !OF_STUDIO.test(wanted)) || !TYPES[path.extname(wanted)] || /\/\.|\0/.test(wanted)) return null;
  const file = path.join(ROOT, wanted);
  // `..` and links must not lead out of the folder
  if (!isFile(file)) return null;
  return FOLDERS.some((f) => fs.realpathSync(file).startsWith(path.join(fs.realpathSync(ROOT), f) + path.sep)) ? file : null;
}
function isFile(file: string): string | null {
  try {
    return fs.statSync(file).isFile() ? file : null;
  } catch {
    return null; // not there, or a name no disk can hold
  }
}

type Ready = { changed: string; etag: string; plain: Buffer; small: Buffer | null };
const ready = new Map<string, Ready>(); // each file as it is sent, so that it is prepared only once
const PACKED = new Set(['.png', '.jpg', '.webp', '.woff2']); // compressed already

function prepare(file: string): Ready {
  const { mtimeMs, size } = fs.statSync(file), changed = `${mtimeMs} ${size}`, known = ready.get(file);
  if (known?.changed === changed) return known;
  const kind = path.extname(file);
  const plain = kind === '.ts' ? Buffer.from(stripTypeScriptTypes(fs.readFileSync(file, 'utf8'))) : fs.readFileSync(file);
  const made = { changed, etag: createHash('sha1').update(plain).digest('base64url'), plain, small: PACKED.has(kind) ? null : gzipSync(plain) };
  ready.set(file, made);
  return made;
}

/**
 * Never throws: one bad address, or a file somebody is still typing in, must not stop the server. The browser may keep what
 * it got, but asks every time whether it has changed: then only that answer comes over the line.
 */
export function sendFile(address: string, answer: ServerResponse): void {
  const season = /^\/made\/surfaces-(spring|summer|autumn|winter)(\?|$)/.exec(address)?.[1];
  if (season) return void sendMade(season, answer, !address.endsWith('?if-ready'));
  const file = findFile(address);
  if (!file) return void answer.writeHead(404, { 'content-type': 'text/plain' }).end('There is nothing here.');
  let now: Ready;
  try {
    now = prepare(file);
  } catch (error) {
    console.error(`${address} cannot be sent:`, error);
    return void answer.writeHead(500, { 'content-type': 'text/plain' }).end('This file cannot be read.');
  }
  const { headers } = answer.req;
  const small = now.small && /\bgzip\b/.test(String(headers['accept-encoding'] ?? '')) ? now.small : null;
  const etag = `"${now.etag}${small ? '-gz' : ''}"`;
  const about = { 'cache-control': 'no-cache', etag, vary: 'accept-encoding' };
  if (headers['if-none-match'] === etag) return void answer.writeHead(304, about).end();
  answer.writeHead(200, { ...about, 'content-type': `${TYPES[path.extname(file)]}; charset=utf-8`, ...(small && { 'content-encoding': 'gzip' }) }).end(small ?? now.plain);
}

/** Our servers listen on one address that was named, and never on all of them. */
export function mayListenOn(address: string): boolean {
  return !['', '0', '0.0.0.0', '::', '[::]', '*'].includes(address.trim());
}

if (import.meta.main) {
  const [port, address = '127.0.0.1'] = process.argv.slice(2);
  if (!/^\d+$/.test(port ?? '') || !mayListenOn(address)) {
    console.error('usage: node tools/serve.ts PORT [ADDRESS]   (one address of this machine, not 0.0.0.0)');
    process.exit(2);
  }
  http.createServer((ask, answer) => sendFile(ask.url ?? '/', answer)).listen(Number(port), address, () => {
    console.log(`http://${address}:${port}/   for instance /home/ or /draw/   (Ctrl+C to stop)`);
  });
}
