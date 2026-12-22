// THROWAWAY SPIKE (home greybox): the two rigged creatures living in a flat-shaded home. Units are creature units.
// Everything is drawn without a depth buffer, back to front: each thing has a depth ("sort"), and a creature's sort is
// its z, so occluders and passing creatures need no special cases.
import * as THREE from "./vendor/three.module.min.js";
import jellyRig from "./creature_jelly.js";
import catRig from "./creature_cat.js";
import meadow from "./scenes/meadow.js";
import cave from "./scenes/cave.js";
import { buildGraph } from "./walkmap.js";
import { Creature, Meetings } from "./brain.js";

const hash = new URLSearchParams(location.hash.slice(1));
addEventListener("hashchange", () => location.reload());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SCENES = { meadow, cave };
const data = SCENES[hash.get("scene") || localStorage.getItem("homeScene")] || meadow;
localStorage.setItem("homeScene", data.id);

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById("gl");
// antialiasing is the costliest thing on a big canvas (the mini pc's graphics drop from 60 to ~42 fps at 1080p), so big ones go without
const bigCanvas = innerWidth * innerHeight * Math.min(window.devicePixelRatio || 1, 2) ** 2 > 1.6e6;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: hash.has("aa") ? hash.get("aa") === "1" : !bigCanvas, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.localClippingEnabled = true;                    // for wading: the creature is cut off at the water line
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 20, 14000);
scene.add(new THREE.AmbientLight(0xfff0e0, 2.3)); const keyL = new THREE.DirectionalLight(0xffd9a0, 1.8); keyL.position.set(55, 80, 100); scene.add(keyL);

const orderOf = (sort) => Math.floor((sort + 3000) * 10) * 1000;      // room for 1000 layers inside one depth step
const mat = (extra) => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide, ...extra });

// ---------------------------------------------------------------- the scene: every prop becomes one vertex-coloured mesh
function buildProp(p) {
  const pos = [], col = [], c = new THREE.Color();
  for (const s of p.shapes) {
    const v = s.pts.map(([a, b]) => new THREE.Vector2(a, b)); c.set(s.c);
    for (const tri of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of tri) { pos.push(v[i].x, p.flat ? 0 : v[i].y, p.flat ? v[i].y : 0); col.push(c.r, c.g, c.b, s.a); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  const m = new THREE.Mesh(g, mat({ vertexColors: true })); m.position.set(p.x, p.y, p.z); m.renderOrder = orderOf(p.sort ?? p.z); return m;
}
for (const p of data.props) scene.add(buildProp(p));

function canvasTex(wu, hu, draw, px = 10) {
  const c = document.createElement("canvas"); c.width = Math.ceil(wu * px); c.height = Math.ceil(hu * px);
  const g = c.getContext("2d"); g.translate(c.width / 2, c.height / 2); g.scale(px, px); draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const radial = (stops) => canvasTex(20, 20, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 10); for (const [o, c] of stops) r.addColorStop(o, c); g.fillStyle = r; g.fillRect(-10, -10, 20, 20); }, 8);
const ORDER_TINT = 9e7, ORDER_GLOW = 9.1e7, ORDER_FX = 9.2e7;

// lighting: one multiply wash over the world, then the light sources added on top
const tint = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, uniforms: { c: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }" }));
tint.renderOrder = ORDER_TINT; tint.frustumCulled = false; scene.add(tint);
const glowTex = radial([[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,.4)"], [1, "rgba(255,255,255,0)"]]);
const glows = data.glows.map(([x, y, z, r, c]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), mat({ map: glowTex, color: c, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.renderOrder = ORDER_GLOW; scene.add(m); return m; });
function setTime(v) {                                   // 0 day, 0.5 evening, 1 night
  const hex = (s) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  const [a, b, u] = v < 0.5 ? [data.tint.day, data.tint.evening, v * 2] : [data.tint.evening, data.tint.night, v * 2 - 1];
  const A = hex(a), B = hex(b); tint.material.uniforms.c.value.set(...A.map((x, i) => x + (B[i] - x) * u));
  tint.visible = A.some((x, i) => x + (B[i] - x) * u < 0.999);      // by day it multiplies by white: skip the full-screen pass
  const base = data.id === "cave" ? 0.3 : 0.06; for (const g of glows) g.material.opacity = base + (0.75 - base) * v;
}

// drifting motes / fireflies (rig spike's shader, spread over the whole world)
const flyUniforms = { uTime: { value: 0 }, uPx: { value: 1 }, uC: { value: new THREE.Color(data.motes.color) } };
{ const n = data.motes.n, P = new Float32Array(n * 3), A = new Float32Array(n * 4); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, M = data.motes;
  for (let i = 0; i < n; i++) { P.set([data.x0 + r() * (data.x1 - data.x0), M.y[0] + r() * (M.y[1] - M.y[0]), M.z[0] + r() * (M.z[1] - M.z[0])], i * 3); A.set([r() * 6.28, 0.3 + r() * 0.9, 2 + r() * 3, r()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aS", new THREE.BufferAttribute(A, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: flyUniforms,
    vertexShader: `attribute vec4 aS; uniform float uTime, uPx; varying float vA; void main(){ vec3 p = position; float t = uTime*aS.y;
      p.x += sin(t + aS.x)*14.0 + sin(t*0.37 + aS.x*3.0)*9.0; p.y += sin(t*0.8 + aS.x*2.0)*7.0; p.z += cos(t*0.6 + aS.x)*10.0;
      vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aS.z * uPx * 1400.0 / -mv.z; vA = 0.25 + 0.6 * pow(0.5 + 0.5*sin(uTime*(1.2+aS.w*1.5) + aS.x*5.0), 2.0); }`,
    fragmentShader: `uniform vec3 uC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5)*2.0; float a = pow(max(0.0, 1.0 - d), 2.0) * vA; gl_FragColor = vec4(uC*a, a); }` }));
  m.renderOrder = ORDER_GLOW; m.frustumCulled = false; scene.add(m); }

// ---------------------------------------------------------------- particles (hearts, z's, sparks, splash drops)
const ptex = {
  heart: canvasTex(16, 16, g => { g.fillStyle = "#ff6f91"; g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, -2, -4, -8, 0, -3.5); g.bezierCurveTo(4, -8, 8, -2, 0, 5); g.fill(); }, 16),
  z: canvasTex(12, 12, g => { g.fillStyle = "#e4edff"; g.font = "bold 10px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("z", 0, 0); }, 16),
  spark: radial([[0, "#fff"], [0.4, "#fff4a8"], [0.75, "rgba(255,244,168,0)"]]),
  drop: radial([[0, "#fff"], [0.55, "#cdf0ff"], [0.7, "rgba(205,240,255,0)"]]),
};
const sprites = Array.from({ length: 90 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex.heart, transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = ORDER_FX; s.visible = false; scene.add(s); return s; });

// ---------------------------------------------------------------- creatures: the rig spike's builders, one instance each
// rig/main.js's own baseline, then the creature's defaults, then the owner's tuned settings file
const DEF = { armK: 120, armC: 7, armRest: 0.37, armSwing: 1.5, shoulderY: 445, armInset: 0, walkLean: 1.5, leanSpeed: 1.0, jelly: 0.4, jellyK: 115, jellyC: 4.5, stepLift: 2.8, orbGlow: 1.0, orbSize: 0.7, orbShift: 14, orbY: 0,
  squash: 0.55, anticip: 0.30, hopH: 36, gravity: 430, turnDur: 0.30, walkSpeed: 45, walkYaw: 0.08, turnStyle: "card", flipThick: 3, flipLift: 3 };
const world = { scene: data, nodes: buildGraph(data), creatures: [], pace: 1 };
const shadowTex = radial([[0, "rgba(20,25,45,.62)"], [0.55, "rgba(20,25,45,.3)"], [1, "rgba(20,25,45,0)"]]);
const loader = new THREE.TextureLoader();

async function makeActor(RIG, settingsFile, index, seed) {
  const S = { ...DEF, ...RIG.defaults, ...await (await fetch(settingsFile)).json() };
  const MAN = await (await fetch(RIG.textures + "manifest.json")).json();
  const T = {};
  const load = (f) => new Promise((res, rej) => loader.load(RIG.textures + f, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; res(t); }, undefined, rej));
  await Promise.all([...Object.entries(MAN.parts).map(async ([k, v]) => T[k] = await load(v.file)), ...Object.entries(MAN.faces).map(async ([k, v]) => T["face_" + k] = await load(v.file))]);
  const root = new THREE.Group(), lean = new THREE.Group(), squash = new THREE.Group(), mir = new THREE.Group(), tintables = [];
  root.add(lean); lean.add(squash); squash.add(mir); scene.add(root);
  const reg = (mesh) => { tintables.push([mesh.material, new THREE.Color(mesh.material.color)]); return mesh; };
  function gridMesh(map, x0, y0, w, h, cols, rows, order) {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { pos.push(x0 + w * i / cols, y0 + h * j / rows, 0); uv.push(i / cols, j / rows); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = reg(new THREE.Mesh(g, mat({ map }))); m.renderOrder = order; m.frustumCulled = false; m.userData.rest = Float32Array.from(pos); mir.add(m); return m;
  }
  const rig = await RIG.build({ THREE, S, MAN, T, mir, reg, tintables, canvasTex, gridMesh, clamp });
  // one clip plane per creature; parked far below except while wading
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
  root.traverse(o => { if (o.material) o.material.clippingPlanes = [clip]; });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat({ map: shadowTex })); shadow.rotation.x = -Math.PI / 2; shadow.frustumCulled = false; scene.add(shadow);
  // water around a wader: a see-through lip and two spreading rings
  const water = new THREE.Group(); scene.add(water);
  const wm = (geo, color, opacity) => { const m = new THREE.Mesh(geo, mat({ color, opacity })); m.rotation.x = -Math.PI / 2; water.add(m); return m; };
  const lip = wm(new THREE.CircleGeometry(1, 32, Math.PI, Math.PI), data.water, 0.75), rings = [0, 1].map(() => wm(new THREE.RingGeometry(0.93, 1, 40), "#ffffff", 0.6));
  const sim = new Creature(RIG.id, index, S, world, seed);
  return { sim, S, rig, root, lean, squash, mir, tintables, clip, shadow, water, lip, rings };
}
const seed = parseInt(hash.get("seed") || (hash.has("t") || hash.has("film") ? "7" : String(Date.now() % 100000)), 10);
const actors = [await makeActor(jellyRig, "settings.json", 0, seed * 7919 + 17), await makeActor(catRig, "settings.cat.json", 1, seed * 104729 + 5)];
world.creatures = actors.map(a => a.sim);
const meetings = new Meetings(world);
if (hash.has("meet")) { meetings.chance = 1; meetings.cool = 0; }          // for stills
{ // where they start (#at=jelly:main@3,cat:pond@2 and #go=jelly:zoneid stage a still)
  const at = Object.fromEntries((hash.get("at") || "").split(",").filter(Boolean).map(s => s.split(":")));
  const go = Object.fromEntries((hash.get("go") || "").split(",").filter(Boolean).map(s => s.split(":")));
  const mid = data.id === "cave" ? ["low_w@3", "low_e@2"] : ["main@3", "main@6"];
  world.creatures.forEach((c, i) => { c.place(at[c.id] || mid[i]); c.dir = c.faceDir = i ? -1 : 1; c.yaw = c.dir * c.S.walkYaw; });
  world.creatures.forEach(c => { if (!go[c.id]) return; const z = data.zones.find(z => z.id === go[c.id]); if (z) c.goZone(z); else { c.goTo(go[c.id]); c.doing = "going"; } });
  if (hash.has("still")) world.creatures.forEach(c => c.acts = [["idle", 1e9]]); }

// ---------------------------------------------------------------- pose -> meshes (rig spike's applyPose, placed in the world)
function applyActor(a) {
  const { sim, rig, root, S } = a, P = sim.pose(), shown = 1 - sim.vanish;
  root.position.set(P.x, sim.y + P.h + P.bob, sim.z); root.rotation.y = P.yaw; root.scale.setScalar(Math.max(0.001, shown)); root.visible = shown > 0.01;
  a.lean.rotation.z = rig.leanZ(P);
  a.mir.scale.x = sim.faceDir;
  const zs = 1 + (S.flipThick / 28 - 1) * Math.min(1, P.f * 3), sz = P.sz * zs;
  a.squash.scale.set(P.sx, P.sy, sz);
  for (const m of rig.flipEdges) { m.visible = P.f > 0.02; const L = S.flipThick * Math.min(1, P.f * 4) / sz; m.position.z = -L * m.userData.k / 5; }
  rig.apply(sim, P, P.face);
  const lit = 0.9 + 0.1 * Math.cos(P.yaw - 0.7);
  for (const [m, base] of a.tintables) m.color.setRGB(base.r * lit, base.g * lit * 0.97, base.b * lit * 0.9);
  // draw order: move this creature's own layering up to its depth (the rig may reset a part's renderOrder each frame)
  const order = orderOf(sim.z) + sim.index * 300;
  root.traverse(o => { if (!o.isMesh) return; if (o.renderOrder < 1000) o.userData.base = o.renderOrder; o.renderOrder = order + o.userData.base; });
  const wet = sim.inWater;
  a.clip.constant = wet ? 0 : 1e6;                         // keep y >= 0 while wading
  a.water.visible = wet && shown > 0.5;
  if (a.water.visible) {
    a.water.position.set(P.x, 0.9, sim.z); const w = rig.shadowW * 0.72;
    a.lip.scale.set(w, 12, 1); a.lip.renderOrder = order + 200;
    a.rings.forEach((r, i) => { const u = (sim.time * 0.55 + i * 0.5) % 1; r.scale.set(w * (0.95 + u * 0.8), 13 * (0.95 + u * 0.8), 1); r.material.opacity = 0.7 * (1 - u); r.renderOrder = order + 201 + i; });
  }
  const airborne = sim.seg && sim.seg.type === "hop" && sim.seg.air;
  const h = clamp(1 - P.h / 80, 0.3, 1);
  a.shadow.visible = !wet && shown > 0.5;
  a.shadow.position.set(P.x, sim.y + 0.5, sim.z); a.shadow.scale.set(rig.shadowW * h * (0.9 + 0.1 * P.sx), 22 * h, 1);
  a.shadow.material.opacity = (0.35 + 0.65 * h) * (airborne ? 0.4 : 1); a.shadow.renderOrder = order - 1;
}
function applyParticles() {
  let k = 0;
  for (const c of world.creatures) for (const p of c.parts) {
    if (k >= sprites.length) break;
    const s = sprites[k++], a = 1 - p.age / p.life; s.visible = true; s.material.map = ptex[p.type]; s.material.opacity = clamp(a * 1.4, 0, 1);
    const sz = p.type === "heart" ? 9 + (1 - a) * 4 : p.type === "z" ? 9 + p.age * 4 : p.type === "drop" ? 7 : 5 * a + 2;
    s.scale.set(sz, sz, 1); s.position.set(p.x, p.y + (p.type === "drop" ? 0 : actors[c.index].rig.lift), p.z + 14);
  }
  for (; k < sprites.length; k++) sprites[k].visible = false;
}

// ---------------------------------------------------------------- camera: free (drag), follow one, or frame both
const cam = { x: parseFloat(hash.get("cx") || "0"), h: 0, cy: 0, mode: hash.get("follow") || (hash.has("both") ? "both" : "free") };
const TILT = 13.5 * Math.PI / 180, ZREF = -80, TAN = Math.tan(16 * Math.PI / 180);
const viewH = () => camera.aspect < 1 ? 540 : 450;                  // world units visible top to bottom at the reference depth
function camTarget() {
  let x = cam.x, h = viewH();
  const c = world.creatures.find(c => c.id === cam.mode);
  if (c) x = c.x + c.vx * 0.8;
  else if (cam.mode === "both") { const [a, b] = world.creatures.filter(c => c.vanish < 0.5).concat(world.creatures); x = (a.x + b.x) / 2; h = Math.max(h, (Math.abs(a.x - b.x) + 220) / camera.aspect); }
  if (hash.has("overview")) { x = 0; h = (data.x1 - data.x0 + 60) / camera.aspect; }
  if (hash.has("zoom")) h /= parseFloat(hash.get("zoom"));
  const half = h * camera.aspect / 2, lo = data.x0 + half, hi = data.x1 - half;
  return { x: lo > hi ? 0 : clamp(x, lo, hi), h };
}
function camStep(dt) {
  const t = camTarget();
  if (cam.mode === "free") { cam.x = t.x; cam.h = cam.h ? cam.h + (t.h - cam.h) * (1 - Math.exp(-dt / 0.4)) : t.h; }
  else { const k = 1 - Math.exp(-dt / 0.45); cam.x += (t.x - cam.x) * k; cam.h += (t.h - cam.h) * k; }
}
function applyCamera() {
  const d = cam.h / 2 / TAN, cy = viewH() * 0.19 + Math.max(0, cam.h - viewH()) * 0.16;                     // ground line sits about three quarters down
  camera.position.set(cam.x, cy + d * Math.sin(TILT), ZREF + d * Math.cos(TILT)); camera.lookAt(cam.x, cy, ZREF);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); flyUniforms.uPx.value = renderer.getPixelRatio() * Math.max(h, 500) / 800; }

// ---------------------------------------------------------------- debug overlays: walk map and zone labels
const mapLines = new THREE.Group(); scene.add(mapLines); mapLines.visible = hash.has("map");
{ const pts = { walk: [], hop: [] };
  for (const n of Object.values(world.nodes)) for (const e of n.out) { const m = world.nodes[e.to]; pts[e.type === "hop" ? "hop" : "walk"].push(n.x, n.y + 2, n.z, m.x, m.y + 2, m.z); }
  for (const [k, p] of Object.entries(pts)) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: k === "hop" ? "#ff3ea5" : "#1b1040", transparent: true, depthTest: false })); l.renderOrder = ORDER_FX + 1; l.frustumCulled = false; mapLines.add(l); } }
let showLabels = hash.has("labels");
const labels = data.zones.map(z => { const d = document.createElement("div"); d.className = "lbl"; d.textContent = z.label; document.getElementById("labels").appendChild(d); return { z, d }; });
const project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; };
function applyLabels() {
  for (const { z, d } of labels) { d.style.display = showLabels ? "" : "none"; if (!showLabels) continue;
    const n = world.nodes[z.at], [px, py] = project(n.x, n.y + 112, n.z); d.style.left = px + "px"; d.style.top = py + "px"; }
}

function renderFrame() {
  for (const a of actors) applyActor(a);
  applyParticles(); flyUniforms.uTime.value = world.creatures[0].time; applyCamera(); renderer.render(scene, camera); applyLabels();
}
const STEP = 1 / 120;
function advance(dt) {
  for (const a of actors) { a.sim.update(dt); a.rig.step(a.sim, dt); }
  meetings.update(dt); camStep(dt);
}

// ---------------------------------------------------------------- controls
const $ = (id) => document.getElementById(id);
function marks() { for (const b of document.querySelectorAll("[data-follow]")) b.classList.toggle("on", cam.mode === b.dataset.follow); $("both").classList.toggle("on", cam.mode === "both"); $("bLabels").classList.toggle("on", showLabels); $("bMap").classList.toggle("on", mapLines.visible); }
const setMode = (m) => { cam.mode = m; marks(); };
for (const b of document.querySelectorAll("[data-scene]")) { b.classList.toggle("on", b.dataset.scene === data.id); b.onclick = () => { localStorage.setItem("homeScene", b.dataset.scene); if (location.hash) location.hash = "scene=" + b.dataset.scene; else location.reload(); }; }
for (const b of document.querySelectorAll("[data-follow]")) b.onclick = () => setMode(cam.mode === b.dataset.follow ? "free" : b.dataset.follow);
$("both").onclick = () => setMode(cam.mode === "both" ? "free" : "both");
$("bLabels").onclick = () => { showLabels = !showLabels; marks(); };
$("bMap").onclick = () => { mapLines.visible = !mapLines.visible; marks(); };
$("tod").oninput = () => setTime(+$("tod").value);
$("pace").oninput = () => { world.pace = +$("pace").value; $("paceV").textContent = world.pace + "x"; };
let fast = 1; $("fast").oninput = () => { fast = +$("fast").value; $("fastV").textContent = fast + "x"; };
let drag = null;
canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, x0: e.clientX, y0: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", e => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return;
  if (!drag.moved) { drag.moved = true; if (cam.h !== viewH() && cam.mode === "both") cam.h = viewH(); setMode("free"); }
  cam.x -= (e.clientX - drag.x) * cam.h / innerHeight; drag.x = e.clientX;
});
canvas.addEventListener("pointerup", e => {
  if (drag && !drag.moved) {                                    // a click: follow the creature under it, or let go
    const hit = world.creatures.find(c => { const [x, y] = project(c.x, c.y + c.h + 40, c.z), r = 48 * innerHeight / cam.h; return Math.abs(e.clientX - x) < r && Math.abs(e.clientY - y) < r * 1.2; });
    if (hit) setMode(cam.mode === hit.id ? "free" : hit.id);
  }
  drag = null;
});
canvas.addEventListener("pointercancel", () => drag = null);

// ---------------------------------------------------------------- start (#t= still, #film=T0,SPAN,N[&track=], #bench)
addEventListener("resize", () => { resize(); renderFrame(); });
resize(); setTime(+(hash.get("tod") || 0)); $("tod").value = hash.get("tod") || 0; cam.h = 0; marks(); camStep(1);
{ const t = camTarget(); cam.x = t.x; cam.h = t.h; }
function runTo(T) { while (world.creatures[0].time < T - 1e-9) advance(STEP); }
const hud = $("hud");
const status = () => world.creatures.map(c => `${c.id.padEnd(5)} ${c.doing}`).join("\n");
function still2D() {   // headless Firefox screenshots leave out WebGL, so copy the frame into a 2D canvas on top
  const c2 = document.createElement("canvas"); c2.width = canvas.width; c2.height = canvas.height; c2.getContext("2d").drawImage(canvas, 0, 0);
  Object.assign(c2.style, { position: "fixed", inset: 0, width: "100%", height: "100%" }); canvas.after(c2);
}
if (hash.has("clean")) { $("bar").style.display = "none"; }
if (hash.has("bench")) {
  const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
  let sim = 0, draw = 0; const N = 240, px = new Uint8Array(4);
  for (let i = 0; i < N; i++) { let t = performance.now(); advance(STEP); advance(STEP); sim += performance.now() - t; t = performance.now(); renderFrame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); draw += performance.now() - t; }
  hud.textContent = `bench ${innerWidth}x${innerHeight}: sim ${(sim / N).toFixed(2)} ms, draw ${(draw / N).toFixed(2)} ms/frame\ndraw calls ${renderer.info.render.calls}, triangles ${renderer.info.render.triangles}\n${info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)}`;
  still2D();
} else if (hash.has("film")) {
  const [t0, span, n] = hash.get("film").split(",").map(parseFloat), track = hash.get("track");
  const cols = Math.min(n, parseInt(hash.get("cols") || "3", 10)), rows = Math.ceil(n / cols), cw = 520, ch = 360;
  const out = document.createElement("canvas"); out.width = cw * cols; out.height = ch * rows; Object.assign(out.style, { position: "fixed", left: 0, top: 0, zIndex: 20 }); document.body.appendChild(out);
  const o = out.getContext("2d"); $("bar").style.display = "none"; cam.mode = track || "both"; runTo(t0);
  for (let i = 0; i < n; i++) {
    runTo(t0 + span * i / (n - 1)); { const t = camTarget(); cam.x = t.x; cam.h = viewH(); } renderFrame();
    const [a, b] = world.creatures, c = world.creatures.find(c => c.id === track);
    const [px, py] = c ? project(c.x, c.y + 45, c.z) : project((a.x + b.x) / 2, (a.y + b.y) / 2 + 45, (a.z + b.z) / 2);
    const k = canvas.width / innerWidth, sw = innerHeight * 0.5 * k, sh = sw * ch / cw, dx = (i % cols) * cw, dy = Math.floor(i / cols) * ch;
    o.drawImage(canvas, px * k - sw / 2, py * k - sh / 2, sw, sh, dx, dy, cw, ch);
    o.fillStyle = "#000a"; o.fillRect(dx, dy, cw, 34); o.fillStyle = "#fff"; o.font = "12px monospace";
    o.fillText(`${a.time.toFixed(2)}s  jelly: ${a.doing}`, dx + 6, dy + 14); o.fillText(`cat: ${b.doing}`, dx + 6, dy + 28);
    o.strokeStyle = "#000"; o.strokeRect(dx, dy, cw, ch);
  }
} else if (hash.has("t") && !hash.has("live")) {
  runTo(parseFloat(hash.get("t"))); { const t = camTarget(); cam.x = t.x; cam.h = t.h; } renderFrame(); hud.textContent = status(); still2D();
} else {
  runTo(parseFloat(hash.get("t") || "0"));
  let acc = 0, last = performance.now(), frames = 0, fpsT = last, ms = 0, fps = "";
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt * fast; const t1 = performance.now();
    while (acc >= STEP) { advance(STEP); acc -= STEP; }
    renderFrame(); ms += performance.now() - t1; frames++;
    if (now - fpsT > 500) { fps = `${(frames * 1000 / (now - fpsT)).toFixed(0)} fps  cpu ${(ms / frames).toFixed(1)} ms`; frames = 0; ms = 0; fpsT = now; }
    hud.textContent = fps + "\n" + status();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
window.__home = { world, meetings, cam };
