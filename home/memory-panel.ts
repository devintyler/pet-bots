// `&memory` in the address: a small note over the home that says what the page holds (memory.ts), how long building took, and
// whether the page lived through a trip to another app. With &keep=all the page does as it did before, to compare. What it
// finds goes to the test server (tools/speed-server.ts), on this port or the one named with &report=8810.
import { graphicsHeld, soundMade } from './memory.ts';
import type { Scenery } from './scenery/scenery.ts';

export type MemoryPanel = { built(area: string, ms: number): void };

const AWAY = 'memory-away'; // what was held when the page went out of sight
type Away = { run: string; at: number; numbers: object };

export function memoryPanel({ canvas, scenery, lean }: { canvas: HTMLCanvasElement; scenery: Scenery; lean: boolean }): MemoryPanel {
  const run = `memory-${lean ? 'lean' : 'all'}-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}`;
  const port = new URLSearchParams(location.search).get('report');
  const where = port && /^\d+$/.test(port) ? `${location.protocol}//${location.hostname}:${port}/speed-result` : '/speed-result';
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:8px;top:35%;margin:0;padding:8px 10px;z-index:99;pointer-events:none;background:rgb(0 0 0/.65);color:#fff;font:12px/1.45 ui-monospace,monospace;border-radius:8px;white-space:pre-wrap;max-width:min(92vw,360px)';
  document.body.append(box);

  const builds: { area: string; seconds: number }[] = [], returns: { after: number; drawn: number }[] = [], notes: string[] = [];
  let sent = '';
  const mb = (bytes: number) => Math.round(bytes / 1e5) / 10;
  const numbers = () => {
    const graphics = Object.fromEntries(Object.entries(graphicsHeld(canvas)).map(([what, bytes]) => [what, mb(bytes)]));
    // What the page still holds itself of the shapes of the scenery. Those of the far cards are not reached from here.
    const shapes = Object.fromEntries(Object.entries(scenery.shapeBytes()).map(([area, parts]) => [area, mb(Object.values(parts).reduce((a, b) => a + b, 0))]));
    const all = Math.round(Object.values(graphics).reduce((a, b) => a + b, 0));
    return { all, graphics, shapesInPage: shapes, sound: mb(soundMade()) };
  };
  function show(): void {
    const now = numbers(), parts = Object.entries(now.graphics).sort((a, b) => b[1] - a[1]).map(([what, size]) => `  ${what} ${size}`);
    box.textContent = [
      lean ? 'ONE AREA AT A TIME (new)' : 'EVERYTHING KEPT (as before)',
      `graphics ${now.all} MB`, ...parts,
      `built: ${Object.keys(now.shapesInPage).join(', ')}`,
      `page's own shapes ${Object.values(now.shapesInPage).reduce((a, b) => a + b, 0).toFixed(1)} MB`,
      ...builds.map((b) => `${b.area} ready after ${b.seconds} s`).slice(-3),
      ...notes,
    ].join('\n');
    const record = [{ id: run, agent: navigator.userAgent, lean, screen: [canvas.width, canvas.height], builds, returns, notes, ...now }];
    const body = JSON.stringify(record);
    if (body === sent) return;
    sent = body;
    void fetch(where, { method: 'POST', body }).catch(() => {});
  }

  // Did the page before this one go out of sight and never come back?
  const before = localStorage.getItem(AWAY);
  if (before) {
    localStorage.removeItem(AWAY);
    const { run: id, at, numbers } = JSON.parse(before) as Away;
    const minutes = Math.round((Date.now() - at) / 6000) / 10;
    notes.push(`THROWN AWAY behind another app (${id.includes('-lean-') ? 'new' : 'as before'}, ${minutes} min ago)`);
    void fetch(where, { method: 'POST', body: JSON.stringify([{ id: `${id}-gone`, agent: navigator.userAgent, survived: false, minutes, held: numbers }]) }).catch(() => {});
  }
  // Leaving by hand (reload, another address) is not being thrown away. The page goes out of sight then too, after `pagehide`.
  let left = 0, leaving = false;
  addEventListener('pagehide', () => {
    leaving = true;
    localStorage.removeItem(AWAY);
  });
  addEventListener('pageshow', () => (leaving = false));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (leaving) return;
      left = Date.now();
      // Told after the page has given back what it gives back (page.ts listens first).
      return localStorage.setItem(AWAY, JSON.stringify({ run, at: left, numbers: numbers() } satisfies Away));
    }
    if (!left) return;
    const after = Math.round((Date.now() - left) / 100) / 10, back = performance.now();
    localStorage.removeItem(AWAY);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      returns.push({ after, drawn: Math.round(performance.now() - back) });
      notes.push(`survived ${after} s away, drawn again in ${returns.at(-1)!.drawn} ms`);
      if (notes.length > 4) notes.shift();
      show();
    }));
  });
  setInterval(() => !document.hidden && show(), 2000);
  return {
    built(area, ms) {
      builds.push({ area, seconds: Math.round(ms / 100) / 10 });
      show();
    },
  };
}
