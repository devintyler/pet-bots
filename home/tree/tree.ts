// The look of homes in the old tree, on a page of its own, to be judged on a phone before anything is built into the game
// (step 1 of docs/reviews/2026-12-28-tree-home.md). Made-up creatures, nothing saved, nothing sent to a server.
//
//   /home/tree/                    the glade side: hold the door
//   /home/tree/?start=ring&rooms=12   straight inside, with twelve rooms (also &room=3, &hour=night, &fire=2, &memory, &fires)
import { FIRES, drawFire, fireLight } from './fires.ts';
import type { FireKind } from './fires.ts';
import { dice, mix, pickLook } from './look.ts';
import type { Look } from './look.ts';
import { canvasBytes, note, report } from './memory.ts';
import { drawOutside, doorAt } from './outside.ts';
import { drawBark, drawDoorway, drawName, drawPillar, drawRoom, drawShaft, drawTrunk, roomWorld, sx, sy } from './paint.ts';
import type { Cam, Env, Hour, Room, State } from './paint.ts';
import { madeUp, pictures } from './people.ts';
import { LAMPS, PILLOWS, RUGS, WALLS } from './look.ts';
import { MOST_ROOMS, TILT, onFloor, ringRadius, scaleFor, slotAngle, wallHeight } from './ring.ts';
import { TreeSound } from './sound.ts';
import { Inside3D } from './hollow/inside.ts';
import { FIRE_STYLES } from './hollow/inside.ts';
import { PILLOW_KINDS } from './hollow/pieces.ts';
import type { PillowKind } from './hollow/pieces.ts';
import type { FireStyle, Frame } from './hollow/inside.ts';
import { LOOKS, lookNamed, namePill, pillWidth } from './looks.ts';
import { Book } from './book.ts';
import { Paper } from './paper.ts';
import type { LookId } from './looks.ts';

const ask = new URLSearchParams(location.search);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view'), g = canvas.getContext('2d')!;
const touch = matchMedia('(pointer: coarse)').matches;
const DPR = Math.min(Number(ask.get('dpr')) || devicePixelRatio || 1, 2);
/** A room's full size on the screen, in pixels to its radius: 60 is a floor 120 points across, as in the design. */
const FULL = touch ? 60 : 78;
/**
 * How long the door takes, in seconds: held, swinging open, and the walk in through it (going out is the same walk
 * backwards). Together about a third of what they were at first: the owner found it too slow, and then the holding
 * shorter still (0.6 s, then 0.45).
 */
const DOOR = { hold: 0.45, swing: 0.3, walk: 0.45 };

// ----------------------------------------------------------------------------------------------- the rooms
/** What each room is in the end. Two are still being built; one is golden; some sleep, some are out. */
const FINAL: State[] = ['awake', 'awake', 'asleep', 'building', 'out', 'awake', 'awake', 'asleep', 'awake', 'building', 'out', 'awake'];
const GOLD = 6;
type Live = Room & { k: number; leaving: number | null; born: number; change: { from: Look; to: Look; t: number } | null };

const rgbOf = (look: Look) => ({ wall: WALLS[look.wall], lamp: LAMPS[look.lamp], rug: RUGS[look.rug], pillow: PILLOWS[look.pillow] });
const looks: Look[] = [];
{
  const roll = dice(2024);
  for (let k = 0; k < MOST_ROOMS; k++) looks.push(pickLook(roll, k === 0 ? [] : k === MOST_ROOMS - 1 ? [looks[k - 1], looks[0]] : [looks[k - 1]]));
}
let rooms: Live[] = [];
let ringR = ringRadius(1), S = 40; // the ring's radius and the scale, both animated
let focus = -1, focusAmount = 0; // which room is close, and how close the view is
let mode: 'outside' | 'ring' | 'room' = 'outside';
let hour: Hour = (ask.get('hour') as Hour) || 'day';
let look: FireKind = (Number(ask.get('fire') ?? JSON.parse(localStorage.getItem('tree-fire') ?? '{}').look ?? 0) % 4) as FireKind;
let hearing: FireKind | null = null;
/** Which of the looks is shown (looks.ts): the address wins, then what this browser chose last. */
let lookId: LookId = lookNamed(ask.get('look') ?? localStorage.getItem('tree-look') ?? 'deep');
const deepCanvas = $<HTMLCanvasElement>('deep');
let deep: Inside3D | null = null;
/** How the flames of Deep move: four to choose from, kept in this browser. */
/** Which cushion the rooms have, to choose on the page in an opened room (round 4): `?pillow=` or the last one chosen. */
let pillowKind: PillowKind = (PILLOW_KINDS as readonly string[]).includes(ask.get('pillow') ?? localStorage.getItem('tree-pillow') ?? '') ? ((ask.get('pillow') ?? localStorage.getItem('tree-pillow')) as PillowKind) : 'round';
let fireStyle: FireStyle = (FIRE_STYLES as readonly string[]).includes(ask.get('flames') ?? localStorage.getItem('tree-flames') ?? '') ? ((ask.get('flames') ?? localStorage.getItem('tree-flames')) as FireStyle) : 'picture';
const pens = { book: new Book(), paper: new Paper() }; // the two looks drawn with a pen: they hold only small pictures
let records: Awaited<ReturnType<typeof madeUp>> = [];
let flare = 0, time = 0;
let pictureSet: Awaited<ReturnType<typeof pictures>> = [];
let names: string[] = [];

const nowSeconds = () => performance.now() / 1000;
const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);
const outBack = (v: number) => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;
const living = () => rooms.filter((r) => r.leaving === null);

function makeRoom(k: number): Live {
  const state = FINAL[k], look = looks[k];
  return {
    k, name: names[k], state, gold: k === GOLD, pics: pictureSet[k], seed: k + 1, angle: slotAngle(k, living().length + 1), radius: ringR, grow: 0, ...rgbOf(look), pattern: look.pattern, was: null, mixing: 1, look,
    lit: state === 'building' ? 0 : 1, leaving: null, born: nowSeconds(), change: null,
  };
}
function setCount(n: number): void {
  n = Math.max(1, Math.min(MOST_ROOMS, n));
  const have = living();
  if (n > have.length) for (let k = have.length; k < n; k++) rooms.push(makeRoom(k));
  else for (const r of have.slice(n)) r.leaving = nowSeconds();
  if (focus >= n) back();
  flare = Math.max(flare, 0.5);
  dockFor();
}

// ----------------------------------------------------------------------------------------------- sound
const sound = new TreeSound();
const wake = () => void sound.wake();
// iOS lets sound begin when a finger comes up, not when it goes down, and may stop it again at any time: every touch that
// ends, wherever it was, wakes it if it is not running (as home/page.ts does).
for (const kind of ['pointerup', 'touchend', 'click', 'keydown'] as const) addEventListener(kind, () => !sound.muted && !sound.awake && wake(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => sound.shown(!document.hidden));
const inside = () => mode !== 'outside' && door.phase !== 'entering';
function tellSound(): void {
  const places = rooms.filter((r) => r.leaving === null);
  sound.rooms(places.filter((r) => r.state === 'building' || r.lit < 1).length, places.filter((r) => r.state === 'asleep').length);
  sound.place(inside() ? 'inside' : 'outside', hour);
  sound.fire(hearing ?? soundKind(), 1 - focusAmount * 0.4);
}
const soundKind = (): FireKind => (JSON.parse(localStorage.getItem('tree-fire') ?? '{}').sound ?? look) as FireKind;

// ----------------------------------------------------------------------------------------------- the door
const door = { held: 0, holdStart: null as number | null, pointer: { x: 0, y: 0 }, phase: 'idle' as 'idle' | 'opening' | 'entering' | 'leaving' | 'closing', open: 0, t: 0, knock: 0, veil: 0 };
const bark = document.createElement('canvas');
bark.width = 512;
bark.height = 768;
drawBark(bark.getContext('2d')!, bark.width, bark.height, 11);
const BARK: [number, number] = [bark.width, bark.height];
note('bark', 'bark picture (512 x 768)', canvasBytes(bark));

function openDoor(): void {
  door.phase = 'opening';
  door.t = 0;
  deep?.whole(); // inside, the whole tree is seen first
  sound.creak(DOOR.swing + 0.25);
}
function goBackOut(): void {
  if (door.phase !== 'idle') return;
  door.phase = 'leaving';
  door.t = 0;
  focus = -1;
  focusAmount = 0;
  sound.creak(DOOR.swing + 0.25);
}

// ----------------------------------------------------------------------------------------------- the view
let W = 0, H = 0, usable = 0;
function resize(): void {
  W = innerWidth;
  H = innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  usable = H - $('dock').offsetHeight;
  note('view', `the screen (${canvas.width} x ${canvas.height})`, canvasBytes(canvas));
}
addEventListener('resize', resize);
document.fonts?.ready.then(resize); // the buttons may change size when the font arrives

/** The camera for the ring and for one room close, and how far the view has moved between the two. */
function camera(): Cam {
  const Sr = S, trunk = Math.max(5.4, ringR + 1.8);
  // the front lip of the trunk sits just above the buttons, so that what is above it is tall dark wood: you are inside
  const ringO = { x: W / 2, y: usable - 14 - (trunk * TILT + 0.2) * Sr };
  const room = rooms.find((r) => r.k === focus);
  if (!room || focusAmount <= 0) return { ox: ringO.x, oy: ringO.y, S: Sr };
  const Sf = Math.min(W * 0.43, usable * 0.3), w = roomWorld(room), e = ease(focusAmount);
  const closeO = { x: W / 2 - w.x * Sf, y: usable * 0.56 - w.y * Sf * TILT };
  return { ox: ringO.x + (closeO.x - ringO.x) * e, oy: ringO.y + (closeO.y - ringO.y) * e, S: Sr + (Sf - Sr) * e };
}

function update(dt: number): void {
  const t = nowSeconds(), n = living().length;
  ringR += (ringRadius(n) - ringR) * (1 - Math.exp(-dt * 3.2));
  S += (scaleFor(n, W, usable, FULL) - S) * (1 - Math.exp(-dt * 3.2));
  focusAmount += ((mode === 'room' ? 1 : 0) - focusAmount) * (1 - Math.exp(-dt * 6));
  if (Math.abs(focusAmount - (mode === 'room' ? 1 : 0)) < 0.002) focusAmount = mode === 'room' ? 1 : 0;
  for (const r of rooms) {
    if (r.leaving === null) {
      const k = living().indexOf(r);
      r.angle += (slotAngle(k, n) - r.angle) * (1 - Math.exp(-dt * 4));
      r.radius = ringR;
      r.grow = Math.min(1, Math.max(0, outBack(Math.min(1, (t - r.born) / 1.2))));
    } else r.grow = Math.max(0, 1 - ease(Math.min(1, (t - r.leaving) / 0.7)));
    if (r.change) {
      r.change.t = Math.min(1, r.change.t + dt / 1.4);
      const e = ease(r.change.t), from = rgbOf(r.change.from), to = rgbOf(r.change.to);
      r.wall = mix(from.wall, to.wall, e);
      r.lamp = mix(from.lamp, to.lamp, e);
      r.rug = mix(from.rug, to.rug, e);
      r.pillow = mix(from.pillow, to.pillow, e);
      r.pattern = r.change.to.pattern;
      r.was = r.change.from.pattern;
      r.mixing = e;
      if (r.change.t >= 1) {
        r.look = r.change.to;
        r.was = null;
        r.mixing = 1;
        r.change = null;
      }
    }
    if (r.state !== 'building' && r.lit < 1) r.lit = Math.min(1, r.lit + dt / 1.6);
  }
  rooms = rooms.filter((r) => r.leaving === null || r.grow > 0.01);
  flare = Math.max(0, flare - dt * 0.45);
  // the door
  if (door.holdStart !== null && door.phase === 'idle') {
    door.held = Math.min(1, (t - door.holdStart) / DOOR.hold);
    if (door.held >= 1) {
      door.holdStart = null;
      openDoor();
    }
  } else if (door.phase === 'idle') door.held = Math.max(0, door.held - dt * 2);
  door.knock = Math.max(0, door.knock - dt * 2.5);
  if (door.phase === 'idle') door.veil = Math.max(0, door.veil - dt * 3); // the warm light of the door fades from the eyes
  door.t += dt;
  const walked = Math.min(1, door.t / DOOR.walk), dazzle = Math.max(0, (walked - 0.45) / 0.55); // the light of the doorway fills the eyes at the end of the walk
  if (door.phase === 'opening') {
    door.open = Math.min(1, door.t / DOOR.swing);
    if (door.t > DOOR.swing) {
      door.phase = 'entering';
      door.t = 0;
      tellSound(); // the glade goes quiet as you step in
    }
  } else if (door.phase === 'entering') {
    door.veil = dazzle;
    if (door.t > DOOR.walk) {
      mode = 'ring';
      door.phase = 'idle';
      door.held = 0;
      door.open = 0;
      flare = 0.6; // it burns up a little when somebody comes in
      dockFor();
      tellSound();
    }
  } else if (door.phase === 'leaving') {
    // the way in, backwards: inside, the view goes to the door and into its light; outside it comes back out of the door
    door.veil = dazzle;
    if (door.t > DOOR.walk) {
      mode = 'outside';
      door.phase = 'closing';
      door.t = 0;
      door.open = 1;
      dockFor();
      tellSound();
    }
  } else if (door.phase === 'closing') {
    door.veil = Math.max(0, 1 - door.t / (DOOR.walk * 0.55));
    door.open = door.t < DOOR.walk ? 1 : Math.max(0, 1 - (door.t - DOOR.walk) / DOOR.swing);
    if (door.t > DOOR.walk + DOOR.swing) {
      door.phase = 'idle';
      door.open = 0;
      sound.thud();
    }
  }
  comeAndGo(t);
  time = t;
}

const envNow = (): Env => ({ hour, time, focus, zoom: focusAmount, fireLevel: ({ day: 1, dusk: 0.9, night: 0.72 }[hour] + flare) });

function drawInside(c: Cam, env: Env): void {
  const trunk = Math.max(5.4, ringR + 1.8);
  g.fillStyle = '#120a06';
  g.fillRect(0, 0, W, H);
  drawTrunk(g, c, trunk, bark, BARK, env);
  drawShaft(g, c, env, W, sy(c, -trunk * 0.4));
  const fireR = Math.min(1, Math.max(0.42, (ringR - 1) * 0.36)), fx = sx(c, 0), fy = sy(c, 0);
  const focused = rooms.find((r) => r.k === focus);
  const raiseOf = (r: Live) => (r === focused ? ease(focusAmount) : 0);
  // everything that stands on the floor, from the back to the front
  type Item = { y: number; draw: () => void };
  const items: Item[] = [];
  const ordered = [...rooms].sort((a, b) => a.k - b.k);
  for (const r of ordered) {
    const w = roomWorld(r);
    items.push({ y: w.y, draw: () => {
        // the rooms in front of the close one would cover it: they fade out; the others stay, dimmed, so that it is still one tree
        const infront = focused && r !== focused && w.y > roomWorld(focused).y + 0.3;
        g.globalAlpha = infront ? 1 - ease(focusAmount) : 1;
        drawRoom(g, c, r, env, raiseOf(r), c.S * r.grow > 36 ? 1 : 0, focused && r !== focused ? 0.6 * ease(focusAmount) : 0);
        g.globalAlpha = 1;
      } });
  }
  for (let i = 0; i + 1 < ordered.length; i++) {
    const a = roomWorld(ordered[i]), b = roomWorld(ordered[i + 1]), qx = (a.x + b.x) / 2, qy = (a.y + b.y) / 2;
    const h = Math.max(wallHeight(Math.atan2(qy, qx)), raiseOf(ordered[i]) * 1.12, raiseOf(ordered[i + 1]) * 1.12) * Math.min(ordered[i].grow, ordered[i + 1].grow);
    items.push({ y: focused && (ordered[i] === focused || ordered[i + 1] === focused) && focusAmount > 0.5 ? -99 : Math.max(a.y, b.y) + 0.01, draw: () => drawPillar(g, c, qx, qy, h, 0.34) });
  }
  // a pillar on each side of the door's gap in the ring joins the last room to the trunk's wall too
  if (ordered.length) {
    for (const edge of [ordered[0], ordered[ordered.length - 1]]) {
      const a = roomWorld(edge), door2 = onFloor(Math.PI / 2, ringR), qx = (a.x + door2.x) / 2 + (a.x < 0 ? 0.05 : -0.05), qy = (a.y + door2.y) / 2;
      if (ordered.length >= 2) items.push({ y: Math.max(a.y, door2.y) + 0.01, draw: () => drawPillar(g, c, qx, qy, wallHeight(Math.PI / 2) + 0.15, 0.3) });
    }
  }
  items.push({ y: 0, draw: () => drawFire(g, look, fx, fy, fireR * c.S, env.time, env.fireLevel) });
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();
  fireLight(g, fx, fy - c.S * 0.3, Math.max(trunk, ringR + 1) * c.S * 0.75, env.time, env.fireLevel, ease(focusAmount));
  drawDoorway(g, c, trunk, env, Math.sin(env.time * 1.3));
  for (const r of ordered) if (!focused || r === focused || focusAmount < 0.3) drawName(g, c, r);
}

const penFrame = () => ({ rooms, ringR, width: W, height: H, usable, top: Math.max(($('hint').textContent ? $('hint').offsetHeight + 12 : 10), 40), phone: touch });
const penEnv = (env: Env) => ({ hour, time, fireLevel: env.fireLevel, fire: look, zoom: focusAmount, focus });
/** What the 3D look needs to know this frame. */
function frameFor(env: Env): Frame {
  const top = ($('hint').textContent ? $('hint').offsetHeight + 12 : 10);
  return { rooms, ringR, count: living().length, hour, time, fireLevel: env.fireLevel, fire: 0, fireStyle, pillow: pillowKind, focus, zoom: focusAmount, width: W, height: H, usable, top: Math.max(top, 40) };
}
/** The 3D look: the scene is drawn on its own canvas under this one; here only the names go on top. */
/**
 * What the name layer shows just now, as a line: it is drawn again only when this changes (round 5: on a phone, clearing the
 * whole layer and writing twelve names every frame took a good part of the page's own time). Emptied whenever anything
 * else draws on that layer.
 */
let namesShown = '';
function drawDeep(env: Env): void {
  const f = frameFor(env);
  deep!.draw(f, door.phase === 'leaving' ? Math.min(1, door.t / DOOR.walk) : 0);
  const pills: [number, number, string, Parameters<typeof namePill>[4]][] = [];
  const focused = rooms.find((r) => r.k === focus);
  // the names, the front rooms first; one that would lie over another moves down (or up, above a wall) until it is free
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const size = touch ? 12 : 13.5;
  const order = [...rooms].filter((r) => r.grow >= 0.6 && !(focused && r !== focused && focusAmount > 0.3)).sort((a, b) => Math.sin(b.angle) - Math.sin(a.angle));
  for (const r of order) {
    const at = deep!.nameAt(r, W, H, r === focused ? focusAmount : 0), state = r.lit < 1 && r.state !== 'building' ? 'building' : r.state;
    const w = pillWidth(g, r.name, state, size), h = size * 1.75;
    let y = at.y + (at.above ? -h / 2 - 2 : h / 2 + 2);
    for (let tries = 0; tries < 6 && placed.some((p) => Math.abs(p.x - Math.min(W - w / 2 - 4, Math.max(w / 2 + 4, at.x))) < (p.w + w) / 2 + 3 && Math.abs(p.y - y) < h + 2); tries++) y += at.above ? -(h + 3) / 2 : (h + 3) / 2;
    const x = Math.min(W - w / 2 - 4, Math.max(w / 2 + 4, at.x)); // never cut off at the edge of the screen
    placed.push({ x, y, w, h });
    pills.push([x, y, r.name, { lamp: r.wall, state, gold: r.gold, size }]); // the room's own colour: there is no lamp in Deep
  }
  const key = `${W} ${H} ${DPR} ` + pills.map(([x, y, name, o]) => `${Math.round(x * 2)} ${Math.round(y * 2)} ${name} ${o.state} ${o.gold} ${o.lamp}`).join('|');
  if (key === namesShown) return;
  namesShown = key;
  g.clearRect(0, 0, W, H);
  for (const [x, y, name, o] of pills) namePill(g, x, y, name, o);
}

function frame(): void {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000);
  if (touch && t - last < 30) return; // 30 pictures a second on a phone: the fire does not need more
  last = t;
  const began = performance.now();
  update(dt);
  if (!$('fires').hidden) return drawGallery();
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (mode === 'outside' || door.phase === 'entering' || lookId !== 'deep' || !deep) namesShown = ''; // the layer is drawn by others
  const c = camera(), env = envNow();
  const entering = door.phase === 'entering', leaving = door.phase === 'leaving', closing = door.phase === 'closing';
  // outside is the glade, drawn by the game's own engine whatever the look inside
  const outsideNow = mode === 'outside' || entering;
  if (outsideNow && deep) {
    const into = entering ? Math.min(1, door.t / DOOR.walk) : closing ? Math.max(0, 1 - door.t / DOOR.walk) : 0;
    deep!.drawOutside({ width: W, height: H, usable, hour, rooms, open: door.open, knock: door.knock, into, time });
    g.clearRect(0, 0, W, H);
    if (door.holdStart !== null || (door.held > 0 && door.phase === 'idle')) drawRing(door.pointer.x, door.pointer.y, door.held);
  } else if (mode === 'outside' || entering) {
    // while going in, the view moves in at the door; the glade is in front of it
    const d = doorAt(W, usable), zoom = entering ? 1 + 5 * ease(Math.min(1, door.t)) : closing ? 1 + 3 * (1 - ease(Math.min(1, door.t / 1.3))) : 1;
    g.save();
    g.translate(d.x, d.y - d.h / 2);
    g.scale(zoom, zoom);
    g.translate(-d.x, -(d.y - d.h / 2));
    drawOutside(g, W, usable + 0, hour, living(), door.open, door.held, time, bark, BARK, door.knock);
    g.restore();
    if (door.holdStart !== null || (door.held > 0 && door.phase === 'idle')) drawRing(door.pointer.x, door.pointer.y, door.held);
  } else if (lookId === 'deep' && deep) drawDeep(env);
  else if (lookId === 'book' || lookId === 'paper') pens[lookId].draw(g, penFrame(), penEnv(env));
  else drawInside(c, env);
  const deepShown = !!deep && (outsideNow || lookId === 'deep');
  if (deepCanvas.hidden === deepShown) {
    deepCanvas.hidden = !deepShown;
    if (!deepShown) deep?.rest();
  }
  if (door.veil > 0.001) {
    namesShown = '';
    g.fillStyle = `rgba(255,214,150,${door.veil})`;
    g.fillRect(0, 0, W, H);
  }
  if (!sound.awake && !sound.muted) $('hint').dataset.sound = 'wait';
  else delete $('hint').dataset.sound;
  hintFor();
  soundLabel();
  frameMs += (performance.now() - began - frameMs) * 0.05;
}
let last = 0, frameMs = 0;

/** The ring that fills round the finger while the door is held. */
function drawRing(x: number, y: number, amount: number): void {
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(30,15,6,.55)';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(x, y, 34, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = '#ffd24a';
  g.beginPath();
  g.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * amount);
  g.stroke();
}

// ----------------------------------------------------------------------------------------------- touches
/** Which room is at this point of the screen, the one in front first. */
function roomAt(x: number, y: number): Live | null {
  if ((lookId === 'deep' && deep) || lookId === 'book' || lookId === 'paper') {
    const k = lookId === 'deep' ? deep!.roomAt(x, y, frameFor(envNow())) : pens[lookId as 'book' | 'paper'].roomAt(x, y);
    return rooms.find((r) => r.k === k) ?? null;
  }
  const c = camera(), found = [...rooms].filter((r) => r.leaving === null && r.grow > 0.5).sort((a, b) => roomWorld(b).y - roomWorld(a).y);
  for (const r of found) {
    const w = roomWorld(r), cx = sx(c, w.x), cy = sy(c, w.y), u = c.S * r.grow;
    const onFloor = ((x - cx) / (u * 1.1)) ** 2 + ((y - cy) / (u * 1.1 * TILT)) ** 2 <= 1;
    const onCreature = Math.abs(x - cx) < u * 0.6 && y > cy - u * 1.3 && y < cy;
    if (onFloor || onCreature) return r;
  }
  return null;
}
function onDoorOutside(x: number, y: number): boolean {
  const d = deep?.doorRect(W, H) ?? doorAt(W, usable);
  return Math.abs(x - d.x) < d.w * 0.65 && y > d.y - d.h - 10 && y < d.y + 30;
}
function onDoorInside(x: number, y: number): boolean {
  if (lookId === 'deep' && deep) return deep.onDoor(x, y, frameFor(envNow()));
  if (lookId === 'book' || lookId === 'paper') return pens[lookId].onDoor(x, y);
  const c = camera(), trunk = Math.max(5.4, ringR + 1.8), px = sx(c, 0), py = sy(c, trunk + 0.3);
  return Math.abs(x - px) < c.S * 1.1 && y > py - c.S * 1.5 && y < py + c.S * 0.5;
}
let tap: { x: number; y: number; at: number; id: number } | null = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  wake();
  canvas.setPointerCapture(e.pointerId);
  tap = { x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId };
  if (mode === 'outside' && door.phase === 'idle' && onDoorOutside(e.clientX, e.clientY)) {
    door.holdStart = nowSeconds();
    door.pointer = { x: e.clientX, y: e.clientY };
  }
});
// Inside Deep the view moves as the glade's does (home/hand.ts): one finger or the mouse drags it, two fingers pinch it
// nearer and farther, the wheel too; let go in motion, it glides on a little.
const fingers = new Map<number, { x: number; y: number; trail: { x: number; y: number; at: number }[] }>();
let dragging = false;
const handMoves = () => lookId === 'deep' && !!deep && mode === 'ring' && door.phase === 'idle';
const SWIPE = 1.4; // as home/hand.ts: a swipe travels on this much faster than the finger was
canvas.addEventListener('pointerdown', (e) => {
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, trail: [{ x: e.clientX, y: e.clientY, at: performance.now() }] });
  deep?.stop();
  if (fingers.size > 1) tap = null; // two fingers are never a tap
});
canvas.addEventListener('pointermove', (e) => {
  if (door.holdStart !== null) door.pointer = { x: e.clientX, y: e.clientY };
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
  if (handMoves() && fingers.size === 2) {
    const [a, b] = [...fingers.values()], apart = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    [f.x, f.y] = [e.clientX, e.clientY];
    const now = Math.hypot(a.x - b.x, a.y - b.y), to = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    deep!.pan((to.x - mid.x) / H, (to.y - mid.y) / H, touch);
    if (apart > 10 && now > 10) deep!.zoom(apart / now, { x: to.x / W - 0.5, y: 0.5 - to.y / H });
    dragging = true;
    return;
  }
  [f.x, f.y] = [e.clientX, e.clientY];
  f.trail.push({ x: e.clientX, y: e.clientY, at: performance.now() });
  if (f.trail.length > 6) f.trail.shift();
  if (!handMoves() || fingers.size !== 1) return;
  if (!dragging && tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) dragging = true;
  if (dragging) deep!.pan(dx / H, dy / H, touch);
});
canvas.addEventListener('wheel', (e) => {
  if (!handMoves()) return;
  e.preventDefault();
  const by = Math.max(-150, Math.min(150, e.deltaY * (e.deltaMode === 1 ? 30 : 1))); // some mice count in lines, others in pixels
  deep!.zoom(Math.exp(by * (e.ctrlKey ? 0.008 : 0.0016)), { x: e.clientX / W - 0.5, y: 0.5 - e.clientY / H }); // ctrl: a pinch on a touchpad
}, { passive: false });
/** Let go in motion: the view glides on, as fast as the finger was in its last moment. */
function letGo(id: number): void {
  const f = fingers.get(id);
  fingers.delete(id);
  if (!f || !dragging || !handMoves() || fingers.size) return;
  const first = f.trail[0], last = f.trail[f.trail.length - 1], seconds = (last.at - first.at) / 1000;
  if (seconds > 0.01 && performance.now() - last.at < 90) deep!.fling((((last.x - first.x) / seconds) * SWIPE) / H, (((last.y - first.y) / seconds) * SWIPE) / H, touch);
}
const release = (e: PointerEvent, cancelled: boolean) => {
  letGo(e.pointerId);
  if (!fingers.size && dragging) {
    dragging = false;
    tap = null; // a drag is not a tap
  }
  if (door.holdStart !== null) {
    // let go before the time is up: a short touch only knocks
    door.holdStart = null;
    door.knock = 1;
    sound.knock();
    if (!cancelled) toast('Hold the door a moment longer.');
  }
  const start = tap;
  tap = null;
  if (cancelled || !start || start.id !== e.pointerId || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 14 || performance.now() - start.at > 600) return;
  if (mode === 'ring') {
    if (onDoorInside(e.clientX, e.clientY)) return goBackOut();
    const r = roomAt(e.clientX, e.clientY);
    if (r) {
      if (r.lit < 1 || r.state === 'building') toast(`${r.name}'s room is not ready yet.`);
      focus = r.k;
      mode = 'room';
      sound.turn(true);
      dockFor();
      tellSound();
    }
  } else if (mode === 'room') {
    // a tap anywhere on the opened room keeps it open; only one outside it leaves
    if (lookId === 'deep' && deep) {
      if (!deep.onOpenRoom(e.clientX, e.clientY, frameFor(envNow()))) back();
      return;
    }
    const r = roomAt(e.clientX, e.clientY);
    if (r?.k !== focus) back();
  }
};
canvas.addEventListener('pointerup', (e) => release(e, false));
canvas.addEventListener('pointercancel', (e) => release(e, true));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') back();
  else if (e.key === '+' || e.key === '=') setCount(living().length + 1);
  else if (e.key === '-') setCount(living().length - 1);
});
function back(): void {
  if (mode !== 'room') return;
  mode = 'ring';
  sound.turn(false);
  dockFor();
  tellSound();
}

// ----------------------------------------------------------------------------------------------- buttons
const dock = $('dock');
function button(text: string, onTap: () => void, options: { strong?: boolean; pressed?: boolean; label?: string } = {}): HTMLButtonElement {
  const b = Object.assign(document.createElement('button'), { textContent: text, type: 'button' });
  if (options.strong) b.className = 'strong';
  if (options.pressed !== undefined) b.setAttribute('aria-pressed', String(options.pressed));
  if (options.label) b.setAttribute('aria-label', options.label);
  b.addEventListener('click', () => (wake(), onTap()));
  return b;
}
/** "Tap for sound" until the browser lets it play: a phone starts it only from a touch, and an iPhone's silent switch mutes it. */
function soundLabel(): void {
  const b = document.getElementById('sound-button');
  if (!b) return;
  const text = sound.muted ? 'Sound off' : sound.awake ? 'Sound on' : 'Tap for sound';
  if (b.textContent !== text) b.textContent = text;
  const why = 'An iPhone’s silent switch mutes the sound of a page.';
  if (b.title !== why) b.title = why;
}
const HOURS: Hour[] = ['day', 'dusk', 'night'];
function dockFor(): void {
  dock.replaceChildren();
  const row = () => dock.appendChild(Object.assign(document.createElement('div'), { className: 'row' }));
  const first = row(), second = row();
  const count = Object.assign(document.createElement('span'), { className: 'count', textContent: `${living().length} ${living().length === 1 ? 'room' : 'rooms'}` });
  if (mode !== 'room') first.append(button('−', () => setCount(living().length - 1), { label: 'One room fewer' }), count, button('+', () => setCount(living().length + 1), { label: 'One room more' }));
  if (mode === 'ring') first.append(button('New look', changeSomeLook, { strong: true }));
  if (mode === 'room') {
    const room = rooms.find((r) => r.k === focus);
    first.append(button('← The ring', back));
    if (room && (room.lit < 1 || room.state === 'building')) first.append(button('Third heart: light it', () => lightUp(room!), { strong: true }));
    else first.append(button('Change its look', () => changeLook(room!), { strong: true }));
    // the kinds of cushion, to choose from (round 4): every room gets the one shown
    if (lookId === 'deep') first.append(button({ round: 'Round pillow', square: 'Square pillow', cloud: 'Cloud pillow' }[pillowKind], () => ((pillowKind = PILLOW_KINDS[(PILLOW_KINDS.indexOf(pillowKind) + 1) % PILLOW_KINDS.length]), localStorage.setItem('tree-pillow', pillowKind), dockFor()), { label: 'The cushion: the next kind' }));
  }
  if (mode !== 'outside' && lookId !== 'deep') first.append(button('Fires', openFires)); // Deep has the one fire the owner chose: the ring of stones
  if (mode === 'ring' && lookId === 'deep') first.append(button({ picture: 'Fire: picture', round: 'Fire: round', tall: 'Fire: tall', licking: 'Fire: licking' }[fireStyle], () => ((fireStyle = FIRE_STYLES[(FIRE_STYLES.indexOf(fireStyle) + 1) % FIRE_STYLES.length]), localStorage.setItem('tree-flames', fireStyle), dockFor()), { label: 'The fire: the next kind' }));
  second.append(button(hour[0].toUpperCase() + hour.slice(1), () => ((hour = HOURS[(HOURS.indexOf(hour) + 1) % 3]), dockFor(), tellSound())));
  second.append(Object.assign(button('', () => (sound.mute(!sound.muted), dockFor()), { pressed: !sound.muted }), { id: 'sound-button' }));
  soundLabel();
  second.append(button(`Look: ${LOOKS.find((l) => l.id === lookId)!.name}`, () => setLook(LOOKS[(LOOKS.findIndex((l) => l.id === lookId) + 1) % LOOKS.length].id), { label: 'Show the next look' }));
  second.append(button('Memory', openMemory));
  if (mode === 'ring') second.append(button('Out', goBackOut));
  usable = H - dock.offsetHeight;
}
async function setLook(id: LookId): Promise<void> {
  lookId = id;
  localStorage.setItem('tree-look', id);
  toast(LOOKS.find((l) => l.id === id)!.about);
  dockFor();
}
/** The 3D look is made only when it is first shown: it holds a graphics card and the lens's pictures. */
async function makeDeep(): Promise<void> {
  deep = new Inside3D(deepCanvas, { phone: touch });
  deep.creatures(records);
  deep.onSound = (heard, from) => sound.noise(heard, from);
  deep.onHome = (k, id) => sound.say(GREETINGS[Math.floor(Math.random() * GREETINGS.length)], records[k].voice, { side: 0, near: 0.8 }, id);
}
const GREETINGS = ['home!', 'mm, home', 'back again', 'my room!'];
/**
 * In Deep the made-up creatures come and go now and then, so that it can be judged: one goes out through the door, or one
 * who is out comes back in and walks home. Only one at a time, and never while the door is in use.
 */
let nextComing = nowSeconds() + 6;
function comeAndGo(t: number): void {
  if (lookId !== 'deep' || mode === 'outside' || door.phase !== 'idle' || t < nextComing) return;
  nextComing = t + 9 + Math.random() * 8;
  if (ask.has('still')) return; // for pictures: nobody moves by itself
  const here = living().filter((r) => r.lit >= 1 && r.k !== focus);
  const out = here.filter((r) => r.state === 'out'), awake = here.filter((r) => r.state === 'awake');
  const pick = <T>(all: T[]) => all[Math.floor(Math.random() * all.length)];
  if (out.length && (Math.random() < 0.55 || !awake.length)) pick(out).state = 'awake';
  else if (awake.length > 1) pick(awake).state = 'out';
  tellSound();
}
function changeLook(room: Live): void {
  if (room.change || room.state === 'building') return;
  const neighbours = rooms.filter((r) => r.leaving === null && Math.abs(r.k - room.k) === 1).map((r) => r.look);
  const to = pickLook(dice(Math.floor(performance.now())), neighbours, room.look);
  room.change = { from: room.look, to, t: 0 };
}
function changeSomeLook(): void {
  const candidates = living().filter((r) => r.state !== 'building' && !r.change);
  if (candidates.length) changeLook(candidates[Math.floor(Math.random() * candidates.length)]);
}
function lightUp(room: Live): void {
  room.state = 'awake';
  flare = 1.2; // the fire flares for a moment when a room is earned
  dockFor();
}

let toastTimer = 0;
function toast(text: string): void {
  $('hint').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($('hint').textContent = ''), 2600);
}
/** What to do now, said at the top, unless something was just said. */
function hintFor(): void {
  const hint = $('hint');
  if (toastTimer && hint.textContent) return;
  const text = mode === 'outside' ? 'Hold the door a moment.' : mode === 'ring' ? 'Tap a room to go close. Tap the door to go out.' : 'Tap outside the room to go back.';
  const sounding = '';
  if (hint.textContent !== text + sounding && !(door.phase !== 'idle' && !text)) hint.textContent = door.phase === 'idle' ? text + sounding : '';
}

// ----------------------------------------------------------------------------------------------- the four fires
const choice = (): { look?: number; sound?: number; note?: string } => JSON.parse(localStorage.getItem('tree-fire') ?? '{}');
const save = (patch: object) => localStorage.setItem('tree-fire', JSON.stringify({ ...choice(), ...patch }));
const galleries: { big: HTMLCanvasElement; small: HTMLCanvasElement }[] = [];
function buildFires(): void {
  const cards = $('fire-cards');
  FIRES.forEach((fire, i) => {
    const card = document.createElement('article'), pair = Object.assign(document.createElement('div'), { className: 'pair' });
    card.className = 'card';
    const big = document.createElement('canvas'), small = document.createElement('canvas'); // sized when the sheet opens, and let go when it closes
    big.style.width = '190px';
    big.style.height = '190px';
    small.style.width = '130px';
    small.style.height = '110px';
    galleries.push({ big, small });
    pair.append(big, small);
    const buttons = Object.assign(document.createElement('div'), { className: 'buttons' });
    const hear = button('Hear', () => ((hearing = hearing === i ? null : (i as FireKind)), (hear.textContent = hearing === i ? 'Stop' : 'Hear'), updateFires(), tellSound(), sound.place('inside', hour)));
    buttons.append(hear, button('Use this look', () => (save({ look: i }), (look = i as FireKind), updateFires())), button('Use this sound', () => (save({ sound: i }), updateFires(), tellSound())));
    card.append(Object.assign(document.createElement('h3'), { textContent: `${i + 1}. ${fire.name}` }), Object.assign(document.createElement('p'), { textContent: fire.about }), pair, buttons);
    card.dataset.fire = String(i);
    cards.append(card);
  });
  $<HTMLTextAreaElement>('fire-note').value = choice().note ?? '';
  $('fire-note').addEventListener('input', () => (save({ note: ($('fire-note') as HTMLTextAreaElement).value }), updateFires()));
  $('fire-copy').addEventListener('click', () => {
    const line = $('fire-line').textContent ?? '';
    navigator.clipboard?.writeText(line).then(() => ($('fire-copy').textContent = 'Copied'), () => ($('fire-copy').textContent = 'Copy by hand: the line is above'));
  });
  $('fires-close').addEventListener('click', closeFires);
}
function updateFires(): void {
  const c = choice();
  $('fire-line').textContent = `Tree fire: look ${(c.look ?? 0) + 1} (${FIRES[c.look ?? 0].name}), sound ${(c.sound ?? c.look ?? 0) + 1} (${FIRES[c.sound ?? c.look ?? 0].name}).${c.note ? ` Note: ${c.note}` : ''}`;
  $('fire-copy').textContent = 'Copy my choice';
  $('fire-cards').querySelectorAll<HTMLElement>('.card').forEach((card, i) => card.classList.toggle('mine', i === (c.look ?? 0) || i === (c.sound ?? c.look ?? 0)));
}
/** The little pictures hold memory only while the sheet is open: a canvas of no size holds none. */
function sizeGallery(open: boolean): void {
  for (const { big, small } of galleries) {
    big.width = open ? 190 * DPR : 0;
    big.height = open ? 190 * DPR : 0;
    small.width = open ? 130 * DPR : 0;
    small.height = open ? 110 * DPR : 0;
  }
}
function openFires(): void {
  sizeGallery(true);
  $('fires').hidden = false;
  updateFires();
}
function closeFires(): void {
  $('fires').hidden = true;
  sizeGallery(false);
  hearing = null;
  $('fire-cards').querySelectorAll<HTMLElement>('.buttons button:first-child').forEach((b) => (b.textContent = 'Hear'));
  look = (choice().look ?? look) as FireKind;
  tellSound();
}
function drawGallery(): void {
  galleries.forEach(({ big, small }, i) => {
    for (const [cv, r, level] of [[big, 56, 1], [small, 32, 1]] as const) {
      const p = cv.getContext('2d')!, w = cv.width / DPR, h = cv.height / DPR;
      p.setTransform(DPR, 0, 0, DPR, 0, 0);
      const floor = p.createRadialGradient(w / 2, h * 0.8, 0, w / 2, h * 0.8, w * 0.75);
      floor.addColorStop(0, '#9a6e40');
      floor.addColorStop(1, '#3b2415');
      p.fillStyle = floor;
      p.fillRect(0, 0, w, h);
      drawFire(p, i as FireKind, w / 2, h * (cv === big ? 0.8 : 0.76), r, time, level);
      fireLight(p, w / 2, h * 0.6, w * 0.5, time, level);
    }
  });
}

// ----------------------------------------------------------------------------------------------- memory
function openMemory(): void {
  note('audio', 'sound: noise buffers (there is none before the first touch)', sound.bytes);
  $('memory').hidden = false;
  if (lookId === 'deep' && deep) for (const [i, p] of deep.bytes().entries()) note(`deep${i}`, p.what, p.bytes);
  if (lookId === 'book' || lookId === 'paper') note('pen', `the ${lookId === 'book' ? 'storybook' : 'paper'} look's own pictures (paper grain, the hollow kept while still)`, pens[lookId].bytes());
  $('memory-text').textContent = report(living().length);
}
$('memory-close').addEventListener('click', () => ($('memory').hidden = true));

// ----------------------------------------------------------------------------------------------- start
async function start(): Promise<void> {
  records = await madeUp();
  names = records.map((r) => r.name);
  const say = $('loading-text');
  pictureSet = await pictures(records, 440, (done) => (say.textContent = `Waking the creatures… ${done} of ${records.length}`));
  note('creatures', `${pictureSet.length * 2} pictures of creatures (about ${pictureSet[0].stand.bitmap.width}² each)`, pictureSet.reduce((sum, p) => sum + canvasBytes(p.stand.bitmap) + canvasBytes(p.sleep.bitmap), 0));
  buildFires();
  await makeDeep(); // the glade's side is drawn by it for every look
  mode = ask.get('start') === 'ring' || ask.has('room') ? 'ring' : 'outside';
  hour = (ask.get('hour') as Hour) || 'day';
  resize();
  const n = Math.max(1, Math.min(MOST_ROOMS, Number(ask.get('rooms') ?? 7)));
  for (let k = 0; k < n; k++) {
    const r = makeRoom(k);
    r.born = nowSeconds() - 5; // they have been there
    rooms.push(r);
  }
  ringR = ringRadius(n);
  S = scaleFor(n, W, usable, FULL);
  for (const r of rooms) (r.grow = 1, (r.angle = slotAngle(r.k, n)), (r.radius = ringR));
  if (ask.has('room')) (focus = Number(ask.get('room')), (mode = 'room'), (focusAmount = 1));
  if (ask.get('door') === 'open') door.open = 1;
  dockFor();
  resize();
  tellSound();
  $('loading').hidden = true;
  if (ask.has('fires')) openFires();
  if (ask.has('memory')) openMemory();
  requestAnimationFrame(frame);
  // a few handles for the scripts that look at the page (home/tree/stills.ts); nothing in the page uses them
  (window as unknown as { tree: object }).tree = {
    setLook, get look() { return lookId; }, back, out: goBackOut, get deep() { return deep; },
    open: (k: number) => ((focus = k), (mode = 'room'), sound.turn(true), dockFor(), tellSound()),
    doorRect: () => (deep?.doorRect(W, H) ?? doorAt(W, usable)),
    /** The middle of a room's floor on the screen, found by trying points (for the scripts that tap it). */
    roomAtPoint: (x: number, y: number) => roomAt(x, y)?.k ?? -1,
    /** In an opened room: would a tap here keep it open? */
    keepsOpen: (x: number, y: number) => !!deep?.onOpenRoom(x, y, frameFor(envNow())),
    roomPoint: (k: number) => { for (let y = 60; y < usable; y += 6) for (let x = 6; x < W; x += 6) if (roomAt(x, y)?.k === k) return { x: x + 6, y: y + 12 }; return null; },
    sound, frameMs: () => frameMs, setCount, get mode() { return mode; }, report: () => report(living().length), doorAt, rooms: () => rooms };
}
start().catch((error) => {
  $('loading-text').textContent = `Something went wrong: ${error?.message ?? error}`;
  throw error;
});
