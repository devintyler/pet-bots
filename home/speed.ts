// How fast is this device? Loaded only with &speed in the address. It shows the frame rate on top of the page, and one button
// runs through variants of the picture by itself (without the blur, without the scenery, fewer pixels and so on), so that the
// slow part can be read off. Before that it records how the page runs while one drags around in it. What it finds goes to the
// test server (home/tools/speed-server.ts), on this port or the one named with &report=8810; the game server takes nothing.
//
// Two measures for every variant, because a phone never shows more than 60 pictures a second and so hides how much room
// is left:  `fps` as it really runs,  and `ms`: what one picture costs when several are drawn back to back and then waited for.
import * as THREE from 'three';
import { Drawing, LIGHT } from '../draw/ink/index.ts';
import { shadowMaterial } from '../draw/ink/material.ts';
import type { Lens } from './lens.ts';
import type { Pace } from './pace.ts';

type Parts = {
  gl: THREE.WebGLRenderer;
  lens: Lens;
  pace: Pace;
  scenery: { group: THREE.Object3D; show(area: string): void; prepare(): void; place(place: never): void; season(season: never): boolean };
  creatures: THREE.Object3D;
  room: { hear(news: never): void; update(now: number): void };
  stage: { update(now: number): void; portrait(id: string, pixels: number): string | null };
  other: string; // when the other side of the portal is built (page.ts)
  refit: () => void; // the sharpness was changed: set the size anew before the next picture
};
type Variant = {
  name: string;
  sharp?: number;
  draw?: boolean; // false: nothing is drawn, only the rate of the screen is seen
  lens?: boolean; // false: the scene goes straight to the screen
  blur?: boolean;
  glow?: boolean;
  scenery?: boolean;
  creatures?: boolean;
  shadows?: boolean;
  lamps?: boolean;
  plain?: boolean; // every surface plain white: what the shapes alone cost
  last?: boolean; // flat values are taken from the last corner of a triangle, as before (see page.ts)
  words?: boolean; // false: without bubbles and panels over the picture
};

const BURST = 8; // pictures drawn back to back for `ms`
const LOOK = 30_000; // ms of dragging around
const LONG = 25; // ms: a frame that took longer has been missed
const WARM = 900, WATCH = 2000; // ms of every variant: settling, then watching
const START = 90; // seconds: so long is the start of a visit recorded, and sent every `EACH` of them
const EACH = 10;

export function speed({ gl, lens, pace, scenery, creatures, room, stage, other, refit }: Parts): void {
  const wishes = new URLSearchParams(location.search);
  const context = gl.getContext() as WebGL2RenderingContext;
  // The page asks for `flat` values from the first corner of a triangle (page.ts). This switches back, to see what it is worth.
  const provoke = context.getExtension('WEBGL_provoking_vertex') as { provokingVertexWEBGL(mode: number): void; FIRST_VERTEX_CONVENTION_WEBGL: number; LAST_VERTEX_CONVENTION_WEBGL: number } | null;
  const atLoad = provoke ? context.getParameter(0x8e4f /* PROVOKING_VERTEX_WEBGL */) : 0;
  const seen = context.getExtension('WEBGL_debug_renderer_info');
  const sharpest = pace.sharpness;
  const variants: Variant[] = [
    { name: 'nothing drawn', draw: false },
    { name: 'as it is' },
    ...(provoke ? [{ name: 'last corner (as before)', last: true }] : []),
    { name: 'sharpness 2', sharp: 2 },
    { name: 'sharpness 3', sharp: 3 },
    { name: 'sharpness 1.25', sharp: 1.25 },
    { name: 'sharpness 0.75', sharp: 0.75 },
    { name: 'tiny canvas', sharp: 0.2 },
    { name: 'no lens', lens: false },
    { name: 'no blur, no glow', blur: false, glow: false },
    { name: 'no scenery', scenery: false },
    { name: 'no creatures', creatures: false },
    { name: 'no shadows', shadows: false },
    { name: 'no lamps', lamps: false },
    { name: 'plain white', plain: true },
    { name: 'no words and panels', words: false },
    { name: 'as it is, again' }, // a phone that has got warm is slower
  ];

  // ---- what is measured, all the time ----
  let variant: Variant | null = null;
  let frames: number[] = [], sent: number[] = [], moved: number[] = [];
  let burst: ((ms: number) => void) | null = null;
  let last = 0, hidden = false;
  const changes: [seconds: number, sharpness: number, fine: boolean][] = [[0, pace.sharpness, lens.fine]];
  document.addEventListener('visibilitychange', () => (hidden ||= document.hidden));

  // ---- what a frame's work is made of, on the processor ----
  const spent = { update: 0, draw: 0, portrait: 0 }; // since the last picture
  let jsStarted = 0, touching = false;
  const whole: number[] = [], long: object[] = [];
  let recording = 0, count = 0, total = { update: 0, draw: 0, portrait: 0, drawn: 0 };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (run) => raf((time) => {
    jsStarted = performance.now();
    const before = count;
    run(time);
    const js = performance.now() - jsStarted;
    const second = Math.floor(performance.now() / 1000), tally = starting && second < START ? (start.seconds[second] ??= [0, 0, 0]) : null;
    if (count === before) return void (tally && tally[1]++); // no picture was drawn in this one
    const ran = between, blocked = Math.round(stood), has = [gl.info.programs?.length ?? 0, gl.info.memory.textures, gl.info.memory.geometries], news = has.map((n, i) => n - made[i]);
    between = {};
    stood = 0;
    made = has;
    const gap = drawnAt ? performance.now() - drawnAt : 0;
    drawnAt = performance.now();
    const what = () => ({ gap: Math.round(gap), js: Math.round(js), ...Object.fromEntries(Object.entries(spent).map(([k, v]) => [k, Math.round(v)])), touching, blocked, ran: Object.fromEntries(Object.entries(ran).filter(([, v]) => v >= 5).map(([k, v]) => [k, Math.round(v)])), made: news.some(Boolean) ? news : undefined });
    if (tally) {
      tally[0]++;
      tally[2] = Math.max(tally[2], Math.round(gap));
      if (gap > LONG && start.long.length < 300) start.long.push({ at: +(drawnAt / 1000).toFixed(2), ...what() });
      if (touching && drawnAt - moved_at < 100) start.drag[Math.min(2, moves)]++;
    }
    moves = 0;
    if (!recording) {
      for (const k of ['update', 'draw', 'portrait'] as const) spent[k] = 0;
      return;
    }
    whole.push(js);
    if (gap > LONG && long.length < 80) long.push({ at: Math.round(performance.now() - recording), ...what() });
    for (const k of ['update', 'draw', 'portrait'] as const) total[k] += spent[k], (spent[k] = 0);
    total.drawn++;
  });
  addEventListener('pointerdown', (e) => (touching ||= (e.target as HTMLElement).id === 'picture'), { capture: true });
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => (touching = false), { capture: true });
  // What else runs, also between frames. A long frame says what ran since the one before it; what none of this explains is
  // the browser's own work: collecting garbage, compiling a shader, waiting for the graphics.
  const calls: [seconds: number, what: string, ms: number][] = []; // every slow one since the page was loaded
  let between: Record<string, number> = {}; // ms of each since the last picture
  const timed = <A extends unknown[], R>(what: string, run: (...a: A) => R) => (...a: A): R => {
    const t = performance.now();
    try {
      return run(...a);
    } finally {
      const ms = performance.now() - t;
      if (ms) between[what] = (between[what] ?? 0) + ms;
      if (ms >= 20 && calls.length < 200) calls.push([+(t / 1000).toFixed(1), what, Math.round(ms)]);
    }
  };
  for (const name of ['show', 'prepare', 'place', 'season'] as const) scenery[name] = timed(`scenery.${name}`, scenery[name].bind(scenery) as (...a: unknown[]) => never);
  room.hear = timed('news', room.hear.bind(room));
  room.update = timed('room', room.update.bind(room));
  gl.readRenderTargetPixels = timed('readback', gl.readRenderTargetPixels.bind(gl)); // the end of a portrait: waits for the graphics
  const portrait = timed('portrait', stage.portrait.bind(stage));
  stage.portrait = (id, pixels) => {
    const t = performance.now();
    const picture = portrait(id, pixels);
    spent.portrait += performance.now() - t;
    return picture;
  };
  // How much of the motion is writing out the drawings, and how many corners that is.
  let written = { ms: 0, corners: 0 };
  const redraw = Drawing.prototype.redraw;
  Drawing.prototype.redraw = function (this: Drawing, ...a: Parameters<typeof redraw>) {
    const t = performance.now();
    redraw.apply(this, a);
    written.ms += performance.now() - t;
    written.corners += this.positions.length / 3;
  };
  // A clock that should tick every 20 ms: if it stands still too, the page itself was busy; if not, the picture was waiting.
  let ticked = performance.now(), stood = 0;
  setInterval(() => {
    const now = performance.now();
    stood = Math.max(stood, now - ticked - 20);
    ticked = now;
  }, 20);
  let made = [0, 0, 0]; // shader programs, textures, shapes: whether something new was made for the graphics

  // ---- the start of a visit, from the first picture on ----
  const start = {
    long: [] as object[],
    seconds: [] as [drawn: number, skipped: number, longest: number][], // for each second since the page was asked for
    drag: [0, 0, 0], // pictures drawn under a moving finger, by how often the finger was heard from since the one before: 0, 1, more
  };
  let starting = !wishes.get('speed'), moves = 0, moved_at = 0, drawnAt = 0;
  addEventListener('pointermove', () => (moves++, (moved_at = performance.now())), { capture: true, passive: true });

  const own = lens.draw.bind(lens), update = stage.update.bind(stage);
  stage.update = (now) => {
    const t = performance.now();
    update(now);
    moved.push(performance.now() - t);
    spent.update += performance.now() - t;
  };
  const plain = shadowMaterial(true);
  const pixel = new Uint8Array(4);
  lens.draw = (scene, camera) => {
    const v = variant ?? { name: 'live' };
    const picture = () => {
      if (v.draw === false) return;
      if (v.lens === false) {
        gl.setRenderTarget(null);
        gl.render(scene, camera);
      } else own(scene, camera);
    };
    scenery.group.visible = v.scenery !== false;
    creatures.visible = v.creatures !== false;
    scene.overrideMaterial = v.plain ? plain : null;
    if (v.blur === false) lens.look.blur = 0;
    if (v.glow === false) lens.look.glow = 0;
    const kept = { shadow: LIGHT.uShadowOn.value, glow: LIGHT.uGlow.value };
    if (v.shadows === false) LIGHT.uShadowOn.value = 0;
    if (v.lamps === false) {
      LIGHT.uGlow.value = 0;
      for (const lamp of LIGHT.uLamp.value) lamp.w = 0.01;
    }
    provoke?.provokingVertexWEBGL(v.last ? provoke.LAST_VERTEX_CONVENTION_WEBGL : atLoad);
    const t = performance.now();
    picture();
    sent.push(performance.now() - t);
    spent.draw += performance.now() - t;
    count++;
    if (burst) {
      const wait = () => {
        gl.setRenderTarget(null);
        context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel); // comes back when everything is drawn
      };
      wait();
      const began = performance.now();
      for (let i = 0; i < BURST; i++) picture();
      wait();
      burst((performance.now() - began) / BURST);
      burst = null;
      last = 0; // this frame took long on purpose
    }
    LIGHT.uShadowOn.value = kept.shadow;
    LIGHT.uGlow.value = kept.glow;
    const now = performance.now();
    if (last) frames.push(now - last);
    last = now;
    const [at, sharpness, fine] = changes[changes.length - 1];
    if (!variant && (sharpness !== pace.sharpness || fine !== lens.fine) && now / 1000 > at) changes.push([now / 1000, pace.sharpness, lens.fine]);
  };

  // ---- the box on top ----
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:30;left:8px;top:calc(env(safe-area-inset-top) + 8px);max-width:min(330px,calc(100vw - 16px));background:#000c;color:#fff;font:12px/1.45 ui-monospace,monospace;padding:8px 10px;border-radius:8px;white-space:pre-wrap';
  const text = document.createElement('div');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Run the test (about 2 minutes)';
  const report = /^\d+$/.test(wishes.get('report') ?? '') ? `${location.protocol}//${location.hostname}:${wishes.get('report')}` : '';
  button.style.cssText = 'margin-top:6px;font:bold 15px system-ui;padding:9px 12px;border-radius:8px;border:0;background:#ffe48a;color:#222';
  box.append(text, button);
  document.body.append(box);

  const sorted = (list: number[]) => [...list].sort((a, b) => a - b);
  const part = (list: number[], p: number) => +(sorted(list)[Math.min(list.length - 1, Math.floor(list.length * p))] ?? 0).toFixed(2);
  const fps = () => +(frames.length ? (1000 * frames.length) / frames.reduce((a, b) => a + b, 0) : 0).toFixed(1);
  const canvas = () => `${gl.domElement.width}x${gl.domElement.height}`;
  const renderer = String((seen && context.getParameter(seen.UNMASKED_RENDERER_WEBGL)) || context.getParameter(context.RENDERER));

  setInterval(() => {
    if (variant || recording || starting) return;
    text.textContent = `${fps()} fps, frame ${part(frames, 0.5)} ms (slow ones ${part(frames, 0.95)})\ncanvas ${canvas()}, sharpness ${pace.sharpness.toFixed(2)} of ${devicePixelRatio}\n${renderer}`;
    frames = [];
    sent = [];
    moved = [];
  }, 1000);

  const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const nextPicture = () => new Promise<number>((ok) => (burst = ok));

  const device = () => ({
    agent: navigator.userAgent, renderer, ratio: devicePixelRatio, screen: `${screen.width}x${screen.height}`,
    window: `${innerWidth}x${innerHeight}`, offersFirstCorner: !!provoke, corner: atLoad,
  });
  const post = async (runs: unknown[]) => !!(await fetch(`${report}/speed-result`, { method: 'POST', body: JSON.stringify(runs) }).catch(() => null))?.ok;

  if (starting) {
    const id = `start-${new Date().toISOString().replace(/[:.]/g, '-')}`, asked = +(performance.now() / 1000).toFixed(2);
    let sent = 'not yet sent', seconds = 0;
    const tick = setInterval(async () => {
      if (!starting) return clearInterval(tick);
      seconds++;
      const last = seconds >= START;
      text.textContent = last ? `Done: ${sent}.\nThe long test below is not needed.` : `Recording the start: ${START - seconds} s left, ${sent}.\nUse the page as you like: drag around.`;
      if (seconds % EACH && !last) return;
      if (last) clearInterval(tick), (starting = false);
      // performance.now() counts from the moment the page was asked for, so loading is in it.
      sent = (await post([{ id, other, place: wishes.get('recording') ?? 'live', device: device(), firstFrameFrom: asked, loaded: loaded(), calls, ...start, canvas: canvas(), sharpness: pace.sharpness, changes, hidden }])) ? 'numbers sent' : 'sending failed';
      if (last) text.textContent = `Done: ${sent}.\nThe long test below is not needed.`;
    }, 1000);
  }

  async function run(id: string, before: unknown[]): Promise<void> {
    button.hidden = true;
    starting = false;
    const place = wishes.get('recording') ?? 'live';
    const used = await lookAround();
    const result = {
      id, place,
      device: { ...device(), extensions: context.getSupportedExtensions() },
      // How the page ran by itself before the test: what it had lowered, and when.
      before: { canvas: canvas(), sharpness: pace.sharpness, fine: lens.fine, seconds: +(performance.now() / 1000).toFixed(0), changes },
      loaded: loaded(),
      used,
      calls,
      variants: [] as object[],
      hidden: false,
    };
    const send = async () => {
      result.hidden = hidden;
      return post([...before, result]);
    };
    pace.frame = () => false; // from here on the sharpness is what the variant says
    let arrived = false;
    for (const [i, v] of variants.entries()) {
      text.textContent = `Testing ${place}: ${i + 1} of ${variants.length}\n${v.name}\nPlease do not leave the page.\nIf the screen dims, tap this box.`;
      variant = v;
      pace.sharpness = v.sharp ?? sharpest;
      const words = [...document.querySelectorAll<HTMLElement>('#bubbles, #who, #corner, #notices, #found')];
      for (const w of words) w.style.display = v.words === false ? 'none' : '';
      refit();
      await sleep(WARM);
      frames = [], sent = [], moved = [];
      written = { ms: 0, corners: 0 };
      await sleep(WATCH);
      const writing = { redraw: +(written.ms / Math.max(1, frames.length)).toFixed(2), corners: Math.round(written.corners / Math.max(1, frames.length)) };
      const seenAs = { name: v.name, canvas: canvas(), fps: fps(), frame: part(frames, 0.5), slow: part(frames, 0.95), worst: part(frames, 1), send: part(sent, 0.5), motion: part(moved, 0.5) };
      const ms: number[] = [];
      for (let k = 0; k < 5 && v.draw !== false; k++) {
        ms.push(await nextPicture());
        await sleep(120);
      }
      result.variants.push({ ...seenAs, ...writing, ms: part(ms, 0.5), triangles: gl.info.render.triangles });
      arrived = await send();
    }
    variant = null;
    pace.sharpness = sharpest;
    refit();
    // The cave is a recording of its own: the page goes there and carries on without another tap.
    if (place === 'deep') {
      sessionStorage.setItem('speed', JSON.stringify([...before, result]));
      location.search = `?recording=cave&area=cave&speed=${id}${report && `&report=${wishes.get('report')}`}`;
      return;
    }
    text.textContent = arrived ? 'Done, the numbers have arrived. Thank you!' : 'Done, but the numbers could not be sent.\nPlease take a screenshot of this:\n' + JSON.stringify(result.variants.map((x: any) => [x.name, x.fps, x.ms]));
  }

  /** The page runs as it does by itself, while its owner drags around in it. */
  async function lookAround(): Promise<object> {
    frames = [];
    whole.length = long.length = 0;
    total = { update: 0, draw: 0, portrait: 0, drawn: 0 };
    spent.update = spent.draw = spent.portrait = 0;
    written = { ms: 0, corners: 0 };
    recording = performance.now();
    for (let left = LOOK / 1000; left > 0; left--) {
      text.textContent = `Now drag and swipe around, as you like to look: ${left} s\nIf there is a Cave button: go there and back.\n${part(frames.slice(-60), 0.5)} ms a frame`;
      await sleep(1000);
    }
    recording = 0;
    const each = (ms: number) => +(ms / Math.max(1, total.drawn)).toFixed(2);
    return { fps: fps(), frame: part(frames, 0.5), slow: part(frames, 0.95), worst: part(frames, 1), longFrames: frames.filter((f) => f > LONG).length, frames: frames.length, js: part(whole, 0.5), jsSlow: part(whole, 0.95), update: each(total.update), draw: each(total.draw), portrait: each(total.portrait), redraw: each(written.ms), corners: Math.round(written.corners / Math.max(1, total.drawn)), long };
  }

  /** How much came over the line to show this page, and how long it took. */
  function loaded() {
    const all = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const sum = (of: (r: PerformanceResourceTiming) => number) => Math.round(all.reduce((a, r) => a + of(r), 0) / 1024);
    return { files: all.length, sentKB: sum((r) => r.transferSize), unpackedKB: sum((r) => r.decodedBodySize), lastAt: Math.round(Math.max(0, ...all.filter((r) => r.initiatorType !== 'fetch').map((r) => r.responseEnd))) };
  }

  const going = wishes.get('speed');
  if (going) {
    const before = JSON.parse(sessionStorage.getItem('speed') ?? '[]') as unknown[];
    sessionStorage.removeItem('speed');
    button.hidden = true;
    setTimeout(() => void run(going, before), 6000); // until it is loaded and calm
  } else button.addEventListener('click', () => void run(new Date().toISOString().replace(/[:.]/g, '-'), []));
}
