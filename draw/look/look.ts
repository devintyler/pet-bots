// The page for the owner: two creatures, a button for every feeling and verb, and sliders for how it all feels.
// Only creatures that were looked at first are here: the examples, and the owner's own favourites.
import { Color, PerspectiveCamera, Plane, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { ItemRecord } from '../../shared/item.ts';
import { EggNow, CreatureNow } from '../../shared/messages.ts';
import { FeelSettings, startingSettings } from '../../shared/settings.ts';
import { FEELS, VERB_NAMES, rulesOf } from '../../shared/verbs.ts';
import { Finish, Sharpness, hourLook } from '../ink/index.ts';
import { createStage } from '../stage.ts';
import { Director } from './director.ts';
import { LANTERN, meadow, prepareMeadow, relightMeadow } from './meadow.ts';
import { report, reportMistakes } from './report.ts';

const ask = new URLSearchParams(location.search);
const testing = ask.has('test'); // opened by firefox.ts: measures, and sends back what it found
if (testing) reportMistakes();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const get = async (path: string) => (await fetch(path)).json();
const files = [
  ...(await Promise.all(['beware', 'selvedge', 'steepwell', 'thunderpuff'].map((n) => get(`/shared/examples/creatures/${n}.json`)))),
  ...(await get('favourites.json')),
].map((f: { id: string }) => must(CreatureFile, f, f.id));
const creatures = new Map(files.map((f) => [f.id, f.record]));
const plum = must(ItemRecord, await get('/shared/examples/items/bouncing-plum.json'), 'the plum');

// ---- the picture ----
const canvas = $<HTMLCanvasElement>('canvas'),
  renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance', preserveDrawingBuffer: testing });
renderer.autoClear = false;
const finish = new Finish(),
  stage = createStage({ renderer }),
  scene = new Scene().add(...meadow, stage.group),
  camera = new PerspectiveCamera(26, 1, 0.1, 60),
  sharpness = new Sharpness(Math.min(devicePixelRatio || 1, 2));
let settings: FeelSettings = startingSettings().feel,
  hour = Number(ask.get('hour') ?? 15);
const director = new Director(stage, plum, settings);
stage.feel(settings);

function resize() {
  const { width, height } = $('view').getBoundingClientRect();
  if (!width || !height) return;
  renderer.setPixelRatio(sharpness.now);
  renderer.setSize(width, height, false);
  finish.resize(canvas.width, canvas.height);
  camera.aspect = width / height;
  const far = Math.max(6.2, 5.2 / camera.aspect + 2.4); // a narrow phone has to stand further back
  camera.position.set(0, 1.35, far);
  camera.lookAt(0, 0.62, 0);
  camera.updateProjectionMatrix();
}
function relight() {
  const look = hourLook(hour);
  stage.light(hour, [{ at: LANTERN.at, color: LANTERN.color, strength: look.lamps }]);
  renderer.setClearColor(new Color().fromArray(look.skyLow), 1);
  relightMeadow();
}
function draw() {
  const now = Date.now();
  director.update(now);
  stage.update(now);
  prepareMeadow(renderer);
  renderer.setRenderTarget(finish.target);
  renderer.clear();
  renderer.render(scene, camera);
  finish.show(renderer);
}

// ---- the panel ----
const option = (id: string, name: string) => Object.assign(document.createElement('option'), { value: id, textContent: name });
for (const [slot, start] of [['first', ask.get('first') ?? 'beware'], ['second', ask.get('second') ?? 'selvedge']] as const) {
  const list = $<HTMLSelectElement>(slot);
  list.append(...files.map((f) => option(f.id, f.record.name)));
  list.value = start;
  const enter = () => {
    director.enter(slot, creatures.get(list.value)!);
    $('note').textContent = creatures.get($<HTMLSelectElement>('first').value)!.note;
  };
  list.addEventListener('change', enter);
  enter();
}
const chip = (box: string, text: string, press: () => void) => {
  const b = document.createElement('button');
  b.textContent = text;
  b.addEventListener('click', press);
  $(box).append(b);
};
for (const f of FEELS) chip('feelings', f, () => director.tell('first', f));
for (const v of VERB_NAMES) {
  chip('verbs', v, () => director.act(v, undefined, Date.now()));
  for (const h of rulesOf(v).how ?? []) chip('verbs', `${v}, ${h}`, () => director.act(v, h, Date.now()));
}
chip('moments', 'turn round', () => {
  const m = stage.parts().actors.find((a) => a.id === 'first')!.mover;
  director.single('first', 'wait', Date.now(), 1200, { faces: m.turn.towards > 0 ? 'left' : 'right' });
});
chip('moments', 'wake up', () => director.single('first', 'wake', Date.now()));
chip('moments', 'both fall asleep', () => (['first', 'second'] as const).forEach((id) => director.single(id, 'nap', Date.now())));
chip('moments', 'hatch the first one', hatchFirst);
function hatchFirst() {
  const { record, x, z } = director.actors.first,
    at = { patch: 'path', x, z };
  if (director.holder === 'first') director.thing(null);
  stage.gone('first');
  stage.egg(must(EggNow, { id: 'egg', at: { ...at, z: z - 0.25 }, main: record.colors.main, accent: record.colors.accent, ready: true }, 'the egg'));
  stage.hatch('egg', must(CreatureNow, { id: 'first', record, at }, 'first'), Date.now() + 900);
}
const slider = (text: string, least: number, most: number, start: number, set: (v: number) => void) => {
  const row = document.createElement('label'),
    name = Object.assign(document.createElement('span'), { textContent: text }),
    input = Object.assign(document.createElement('input'), { type: 'range', min: String(least), max: String(most), step: '0.05', value: String(start) }),
    shown = Object.assign(document.createElement('output'), { textContent: start.toFixed(2) });
  row.className = 'slider';
  input.addEventListener('input', () => {
    shown.textContent = Number(input.value).toFixed(2);
    set(Number(input.value));
  });
  row.append(name, input, shown);
  $('sliders').append(row);
};
const change = (part: Partial<FeelSettings>) => {
  settings = must(FeelSettings, { ...settings, ...part }, 'the settings');
  director.settings = settings;
  stage.feel(settings);
};
slider('Speed of everything', 0.4, 1.3, settings.speed, (speed) => change({ speed }));
slider('Springiness of ears and tails', 0, 1, settings.springiness, (springiness) => change({ springiness }));
slider('Softness of bodies', 0, 1.6, settings.softness, (softness) => change({ softness }));
slider('Hour of the day', 0, 24, hour, (h) => ((hour = h), relight()));
const choice = (text: string, options: [string, string][], set: (v: string) => void) => {
  const row = Object.assign(document.createElement('label'), { textContent: text }),
    list = document.createElement('select');
  list.append(...options.map(([v, t]) => option(v, t)));
  list.addEventListener('change', () => set(list.value));
  row.append(list);
  $('sliders').append(row);
};
choice('Turning round', [['card', 'card flip'], ['round', 'the face rolls round']], (turn) => change({ turn: turn as FeelSettings['turn'] }));
choice('What follows what they look at', [['record', 'as each was made'], ['face', 'the whole face'], ['pupils', 'only the pupils'], ['nothing', 'nothing']], (follow) => change({ follow: follow as FeelSettings['follow'] }));

// ---- the finger ----
const finger = new Raycaster(),
  sheet = new Plane(new Vector3(0, 0, 1), -0.75); // what is carried moves in this plane, in front of everybody
let held: { id: string; moved: boolean; x: number; y: number } | null = null,
  lastTap = 0;
const point = (e: PointerEvent): Vector3 | null => {
  const b = canvas.getBoundingClientRect();
  finger.setFromCamera(new Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
  return finger.ray.intersectPlane(sheet, new Vector3());
};
canvas.addEventListener('pointerdown', (e) => {
  point(e);
  const id = stage.under(finger);
  if (!id) return;
  held = { id, moved: false, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!held) return;
  held.moved ||= Math.hypot(e.clientX - held.x, e.clientY - held.y) > 8;
  const p = point(e);
  if (held.moved && p) stage.carry(held.id, p);
});
const letGo = (e: PointerEvent) => {
  if (!held) return;
  const { id, moved } = held,
    p = point(e);
  held = null;
  if (moved) {
    stage.carry(id, null);
    if (p && (id === 'first' || id === 'second')) director.land(id, p.x, 0.4, Date.now());
    else if (p && id === 'plum') director.thing(null, Math.min(1.7, Math.max(-1.7, p.x)), 0.6);
    return;
  }
  const twice = Date.now() - lastTap < 350;
  lastTap = Date.now();
  if (p) stage.touch(id, twice ? 'poke' : 'pet', stage.where(id)?.middle ?? p);
};
canvas.addEventListener('pointerup', letGo);
canvas.addEventListener('pointercancel', letGo);

// ---- every picture ----
new ResizeObserver(() => {
  resize();
  draw(); // at once: a new size empties the canvas
}).observe($('view'));
resize();
relight();
let last = performance.now(),
  count = 0,
  busy = 0,
  since = last;
function loop(time: number) {
  if (sharpness.watch((time - last) / 1000)) resize();
  last = time;
  const before = performance.now();
  draw();
  busy += performance.now() - before;
  count++;
  if (time - since > 1000) {
    $('speed').textContent = `${Math.round((count * 1000) / (time - since))} pictures a second, ${(busy / count).toFixed(1)} ms each to work out, sharpness ${sharpness.now.toFixed(2)}`;
    [count, busy, since] = [0, 0, time];
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if (testing) {
  const wait = (s: number) => new Promise((ok) => setTimeout(ok, s * 1000));
  await wait(3);
  const doing = ask.get('do');
  if (doing === 'hatch') hatchFirst();
  else if (doing) director.act(doing as Parameters<Director['act']>[0], undefined, Date.now());
  await wait(Number(ask.get('wait') ?? 5));
  if (ask.has('portraits')) {
    const box = document.createElement('div');
    for (const id of ['first', 'second', 'plum']) box.append(Object.assign(new Image(), { src: stage.portrait(id, 128)! }));
  }
  draw();
  report({ text: $('speed').textContent!, png: ask.has('portrait') ? stage.portrait(ask.get('portrait')!, 256)! : canvas.toDataURL() });
}
