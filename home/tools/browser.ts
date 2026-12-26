// A Firefox without a window that a script can steer: open a page, run code in it, use mouse or fingers, take a picture.
// There is no Playwright on this machine; Firefox speaks the same language (WebDriver BiDi) by itself.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PREFS = {
  'webgl.force-enabled': true,
  'webgl.disable-fail-if-major-performance-caveat': true,
  'browser.shell.checkDefaultBrowser': false,
  'datareporting.policy.dataSubmissionEnabled': false,
  'media.autoplay.default': 0, // sound may start without a tap here
};
type Move = { x: number; y: number; wait?: number };

/** `prefs` for Firefox, such as `{ 'ui.primaryPointerCapabilities': 1 }`: the page then takes it for a phone. */
export async function openBrowser({ width = 1280, height = 720, prefs = {} as Record<string, number | boolean> } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-look-'));
  fs.writeFileSync(path.join(profile, 'user.js'), Object.entries({ ...PREFS, ...prefs }).map(([k, v]) => `user_pref("${k}", ${v});\n`).join(''));
  const firefox = spawn('firefox', ['--headless', '--no-remote', '--profile', profile, '--remote-debugging-port', '0'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
  // Its own group, so that its helper processes go with it.
  const stop = () => {
    try {
      process.kill(-firefox.pid!, 'SIGKILL');
    } catch {}
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {}
  };
  process.once('exit', stop);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => process.exit(1)); // so that `exit` happens then too
  const address = await new Promise<string>((ok, fail) => {
    let said = '';
    firefox.stderr.on('data', (d) => {
      said += d;
      const found = /WebDriver BiDi listening on (ws:\S+)/.exec(said);
      if (found) ok(found[1]);
    });
    firefox.once('exit', () => fail(new Error(`Firefox stopped: ${said}`)));
  });

  const socket = new WebSocket(`${address}/session`);
  await new Promise((ok, fail) => ((socket.onopen = ok), (socket.onerror = fail)));
  let count = 0;
  const waiting = new Map<number, { ok: (v: any) => void; fail: (e: Error) => void }>();
  const log: string[] = []; // what the page writes to its console, and its errors
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'log.entryAdded') return void log.push(`${m.params.level}: ${m.params.text}`);
    const w = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.type === 'error') w?.fail(new Error(`${m.error}: ${m.message}`));
    else w?.ok(m.result);
  };
  const ask = (method: string, params: object = {}) =>
    new Promise<any>((ok, fail) => {
      waiting.set(++count, { ok, fail });
      socket.send(JSON.stringify({ id: count, method, params }));
    });
  await ask('session.new', { capabilities: {} });
  await ask('session.subscribe', { events: ['log.entryAdded'] });
  const { context } = await ask('browsingContext.create', { type: 'tab' }); // the first tab belongs to Firefox itself
  const size = (w: number, h: number) => ask('browsingContext.setViewport', { context, viewport: { width: w, height: h } });
  await size(width, height);

  return {
    log,
    size,
    open: (url: string) => ask('browsingContext.navigate', { context, url, wait: 'complete' }),
    /** Runs code in the page; what it returns has to survive JSON. */
    async run(code: string): Promise<any> {
      const r = await ask('script.evaluate', { expression: `(async () => JSON.stringify(await (async () => { ${code} })()) ?? 'null')()`, target: { context }, awaitPromise: true, userActivation: true });
      if (r.type === 'exception') throw new Error(r.exceptionDetails.text);
      return JSON.parse(r.result.value);
    },
    async picture(file: string) {
      const { data } = await ask('browsingContext.captureScreenshot', { context });
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
    },
    /** Presses at the first point, goes along the others, and lets go at the last. More than one track: more fingers. */
    drag: (tracks: Move[][], kind: 'mouse' | 'touch' = 'mouse') =>
      ask('input.performActions', {
        context,
        actions: tracks.map((track, i) => ({
          type: 'pointer',
          id: `finger-${i}`,
          parameters: { pointerType: kind },
          actions: [
            { type: 'pointerMove', x: Math.round(track[0].x), y: Math.round(track[0].y) },
            { type: 'pointerDown', button: 0 },
            ...track.slice(1).flatMap((p) => [{ type: 'pointerMove', x: Math.round(p.x), y: Math.round(p.y), duration: p.wait ?? 100 }]),
            { type: 'pointerUp', button: 0 },
          ],
        })),
      }),
    wheel: (x: number, y: number, by: number) =>
      ask('input.performActions', { context, actions: [{ type: 'wheel', id: 'wheel', actions: [{ type: 'scroll', x, y, deltaX: 0, deltaY: by }] }] }),
    close: stop,
  };
}
export const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
