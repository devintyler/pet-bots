// Opens one of our pages in a Firefox without a window and waits for what the page sends back with `report`.
//
//   node draw/look/firefox.ts /draw/look/ink.html out.png
//
// This is how pages are looked at on a machine without a screen. Motion cannot be judged this way.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { sendFile } from '../../tools/serve.ts';

export type Report = { text?: string; png?: string; error?: string };

export async function visit(address: string, seconds = 120): Promise<Report> {
  let done: (r: Report) => void;
  const report = new Promise<Report>((ok) => (done = ok));
  const server = http.createServer((ask, answer) => {
    if (ask.url !== '/report') return sendFile(ask.url ?? '/', answer);
    const parts: Buffer[] = [];
    ask.on('data', (p) => parts.push(p)).on('end', () => {
      answer.end('thank you');
      done(JSON.parse(Buffer.concat(parts).toString()));
    });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'draw-look-'));
  const wishes = { 'webgl.force-enabled': true, 'webgl.disable-fail-if-major-performance-caveat': true, 'browser.shell.checkDefaultBrowser': false, 'datareporting.policy.dataSubmissionEnabled': false, 'app.update.enabled': false };
  fs.writeFileSync(path.join(home, 'user.js'), Object.entries(wishes).map(([k, v]) => `user_pref("${k}", ${v});\n`).join(''));
  const page = `http://127.0.0.1:${(server.address() as AddressInfo).port}${address}`;
  // in a process group of its own, so that closing it takes its helpers along
  const firefox = spawn('firefox', ['--headless', '--no-remote', '--profile', home, page], { stdio: 'ignore', detached: true });
  firefox.on('error', (e) => done({ error: `Firefox does not start: ${e.message}` }));
  const patience = setTimeout(() => done({ error: `no report after ${seconds} seconds` }), seconds * 1000);
  const result = await report;
  clearTimeout(patience);
  if (firefox.pid && firefox.exitCode === null) {
    const gone = new Promise((ok) => firefox.once('exit', ok));
    process.kill(-firefox.pid, 'SIGTERM');
    await Promise.race([gone, new Promise((ok) => setTimeout(ok, 5000))]);
  }
  server.closeAllConnections();
  server.close();
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  return result;
}

if (import.meta.main) {
  const [address, picture] = process.argv.slice(2);
  const { text, png, error } = await visit(address, 300);
  if (text) console.log(text);
  if (png && picture) fs.writeFileSync(picture, Buffer.from(png.split(',')[1], 'base64'));
  if (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
