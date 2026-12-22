// The studio: a Firefox without a window that draws a record and gives back one picture.
// The page (page/studio.html) asks this server for work and posts the picture back.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { body, serveFile } from './static.js';

export class Studio {
  constructor({ firefox = 'firefox', patience = 120000 } = {}) {
    Object.assign(this, { firefox, patience, jobs: [], asking: null, waiting: new Map(), n: 0 });
  }
  async open() {
    this.server = http.createServer((req, res) => this.answer(req, res).catch(() => res.destroy()));
    await new Promise((ok) => this.server.listen(0, '127.0.0.1', ok));
    this.profile = fs.mkdtempSync(path.join(os.tmpdir(), 'creature-studio-'));
    fs.writeFileSync(
      path.join(this.profile, 'user.js'),
      ['webgl.force-enabled', 'webgl.disable-fail-if-major-performance-caveat'].map((p) => `user_pref("${p}", true);\n`).join('') +
        'user_pref("browser.shell.checkDefaultBrowser", false);\nuser_pref("datareporting.policy.dataSubmissionEnabled", false);\n',
    );
    this.browser = spawn(
      this.firefox,
      ['--headless', '--no-remote', '--profile', this.profile, `http://127.0.0.1:${this.server.address().port}/page/studio.html`],
      { stdio: 'ignore', detached: true }, // its own group, so closing takes the helper processes along
    );
    this.browser.on('error', () => {});
    return this;
  }
  async answer(req, res) {
    if (req.url === '/job') {
      this.asking = res;
      res.on('close', () => this.asking === res && (this.asking = null));
      return this.hand();
    }
    if (req.url === '/done' && req.method === 'POST') {
      const out = JSON.parse(await body(req));
      res.end('ok');
      const w = this.waiting.get(out.id);
      this.waiting.delete(out.id);
      if (!w) return;
      clearTimeout(w.timer);
      if (out.error) w.fail(new Error('the studio could not draw it: ' + out.error));
      else w.ok({ png: Buffer.from(out.png.split(',')[1], 'base64'), problems: out.problems });
      return;
    }
    serveFile(req.url, res);
  }
  hand() {
    if (!this.asking || !this.jobs.length) return;
    this.asking.end(JSON.stringify(this.jobs.shift()));
    this.asking = null;
  }
  draw(record) {
    return new Promise((ok, fail) => {
      const id = ++this.n,
        timer = setTimeout(() => {
          this.waiting.delete(id);
          fail(new Error('the studio did not answer (is Firefox able to start?)'));
        }, this.patience);
      this.waiting.set(id, { ok, fail, timer });
      this.jobs.push({ id, record });
      this.hand();
    });
  }
  async close() {
    const b = this.browser;
    if (b?.pid && b.exitCode === null) {
      const gone = new Promise((r) => b.once('exit', r));
      try {
        process.kill(-b.pid, 'SIGTERM');
      } catch {}
      await Promise.race([gone, new Promise((r) => setTimeout(r, 5000))]);
    }
    this.server?.closeAllConnections();
    this.server?.close();
    if (this.profile) fs.rmSync(this.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
