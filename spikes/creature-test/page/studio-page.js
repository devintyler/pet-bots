// Draws one creature as a contact sheet: standing (large), then eleven small pictures.
import * as THREE from 'three';
import * as C from '../src/creature.js';
import { TILE_LIGHT } from '../src/world.js';
import { Post } from '../src/post.js';
import { Fx } from '../src/fx.js';
import { Item, ITEMS } from '../src/items.js';

const S = 336, // one small tile; a multiple of 28, the patch size the model pays for
  COLS = 5,
  ROWS = 3,
  VIEW = 1.8, // how much of the world a tile shows
  STEP = 1 / 120;
C.OPTIONS.turn = 'card'; // the owner's choice

const feel = (m) => (c, run) => (run(0.5), c.setMood(m), run(2.4));
const TILES = [
  ['standing', (c, run) => run(1)],
  ['facing the other way', (c, run) => (c.run(C.turnTo(c, -1)), run(1.4))],
  ['walking', (c, run) => (c.run(C.pace(c, 0.6)), run(0.75))],
  ['sitting', (c, run) => (c.run(C.sit(c)), run(1.8))],
  ['asleep', (c, run) => (c.run(C.nap(c)), run(4.5))],
  [
    'holding something',
    (c, run) => {
      run(0.4);
      const it = new Item(ITEMS[1]),
        p = c.holdPoint();
      Object.assign(it, { x: c.x + p.x, y: c.y + c.hoverY + p.y, z: c.z });
      it.hold(c);
      run(1);
      return it;
    },
  ],
  ['happy', feel('happy')],
  ['sad', feel('sad')],
  ['surprised', feel('surprised')],
  ['cross', feel('cross')],
  ['shy', feel('shy')],
  ['in love', feel('love')],
];

const gl = document.getElementById('gl'),
  rn = new THREE.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true }),
  post = new Post(rn),
  paper = new THREE.Color(0xdbe6dc);
rn.autoClear = false;
TILE_LIGHT();
Object.assign(post.look, { vignette: 0, grain: 0, bloom: 0.32 });

// The furthest any point of the body is from where the creature stands; NaN if the numbers broke.
const reach = (c) => {
  let m = 0;
  for (const v of c.rig.pos) {
    if (!Number.isFinite(v)) return NaN;
    m = Math.max(m, Math.abs(v));
  }
  return m;
};

function tile(record, act, size, problems, label) {
  const fx = new Fx(),
    scene = new THREE.Scene(),
    c = new C.Creature(record, { fx });
  c.auto = false;
  scene.add(c.group, fx.mesh);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(VIEW, 0.012), new THREE.MeshBasicMaterial({ color: 0x6f8f7a }));
  ground.position.set(0, -0.008, -1);
  scene.add(ground);
  let far = 0,
    it;
  const run = (seconds) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      c.update(STEP);
      fx.update(STEP);
      it?.update(STEP);
      if (i % 6 === 0) far = Math.max(far, reach(c));
    }
  };
  it = act(c, run);
  it?.present();
  if (!Number.isFinite(far)) problems.push(`${label}: the drawing broke`);
  else if (far > 3.2) problems.push(`${label}: a part stretched far away from the body`);
  // the picture follows the creature, and leaves room for the head of one that stands on four legs
  const mid = c.x + (c.quad ? 0.17 * c.facing : 0),
    cam = new THREE.OrthographicCamera(mid - VIEW / 2, mid + VIEW / 2, VIEW - 0.14, -0.14, -10, 10);
  ground.position.x = mid;
  rn.setSize(size, size, false);
  post.setSize(size, size);
  rn.setRenderTarget(post.main);
  rn.setClearColor(paper, 1);
  rn.clear();
  rn.render(scene, cam);
  post.finish(cam, false);
  it?.dispose();
  c.dispose();
  ground.geometry.dispose();
  ground.material.dispose();
}

export function sheet(record) {
  const cv = document.createElement('canvas'),
    g = cv.getContext('2d'),
    problems = [];
  cv.width = COLS * S;
  cv.height = ROWS * S;
  // cells left over once the large picture has taken two by two
  const cells = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (x > 1 || y > 1) cells.push([x, y]);
  TILES.forEach(([label, act], i) => {
    const size = i ? S : 2 * S,
      [x, y] = i ? cells[i - 1] : [0, 0];
    tile(record, act, size, problems, label);
    g.drawImage(gl, x * S, y * S);
    g.strokeStyle = '#b9cbbd';
    g.strokeRect(x * S + 0.5, y * S + 0.5, size - 1, size - 1);
    g.fillStyle = '#1e3b3a';
    g.font = '600 19px sans-serif';
    g.fillText(label, x * S + 11, y * S + 25);
  });
  return { png: cv.toDataURL('image/png'), problems };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (;;) {
  let job;
  try {
    job = await (await fetch('/job')).json();
  } catch {
    await sleep(300);
    continue;
  }
  let out;
  try {
    out = sheet(job.record);
  } catch (e) {
    out = { error: String(e?.message || e) };
  }
  await fetch('/done', { method: 'POST', body: JSON.stringify({ id: job.id, ...out }) }).catch(() => {});
}
