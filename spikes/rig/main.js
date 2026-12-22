// THROWAWAY SPIKE (rig): the first real creature, a jelly cut from AI concept art, in the world3d prototype: same springs, same behaviour
// script, same thin card flip, now with textured parts and a jelly-wobbling body mesh. Units: 1 unit = 1 creature unit (the bunny is ~80 tall). y up, z toward the camera.
import * as THREE from "./vendor/three.module.min.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- settings (live, from the panel)
const DEF = {
  armK: 120, armC: 7, armRest: 0.37, armSwing: 1.5, shoulderY: 445, armInset: 0, walkLean: 1.5, leanSpeed: 1.0, jelly: 0.4, jellyK: 115, jellyC: 4.5, stepLift: 2.8, orbGlow: 1.0, orbSize: 0.7, orbShift: 14, orbY: 0,
  squash: 0.55, anticip: 0.30, hopH: 36, gravity: 430, turnDur: 0.30, walkSpeed: 45, walkYaw: 0.08,
  turnStyle: "card", flipThick: 3, flipLift: 3, freezeFlip: false,
  camTilt: 13.5, camLag: 1.25, dof: 0.9,
};
const S = { ...DEF };
const SLIDERS = [
  ["Springs", null],
  ["armInset", "arm inset (px: + = arms in, - = arms out)", -20, 40, 1], ["shoulderY", "shoulder height (sheet px, down)", 400, 680, 5], ["armRest", "arm rest angle (rad, in)", 0, 0.8, 0.01], ["armSwing", "arm swing amount", 0, 1.5, 0.05], ["armK", "arms stiffness", 20, 400, 5], ["armC", "arms damping", 1, 30, 0.5],
  ["Jelly", null],
  ["jelly", "wobble amount", 0, 2.5, 0.05], ["jellyK", "wobble stiffness", 30, 400, 5], ["jellyC", "wobble damping", 0.5, 20, 0.25], ["stepLift", "leg lift (walk)", 0, 6, 0.1],
  ["Orb", null],
  ["orbShift", "orb shift toward facing (sheet px)", -20, 40, 1], ["orbY", "orb height (sheet px, + = up)", -30, 30, 1], ["orbGlow", "orb glow", 0, 2, 0.05], ["orbSize", "orb size", 0.5, 2, 0.05],
  ["Body", null],
  ["squash", "squash amount", 0, 2, 0.05], ["anticip", "anticipation (s)", 0.05, 0.7, 0.01],
  ["hopH", "hop height", 10, 90, 1], ["gravity", "gravity", 150, 900, 10],
  ["Walk and turn", null],
  ["walkSpeed", "walk speed", 10, 60, 1], ["turnDur", "flip / turn duration (s)", 0.12, 0.8, 0.01], ["walkYaw", "walk angle (rad)", 0, 1, 0.01], ["walkLean", "walk lean (deg toward direction)", 0, 15, 0.5], ["leanSpeed", "lean follows speed (accel)", 0, 4, 0.1],
  ["flipThick", "flip edge thickness", 1, 12, 0.5], ["flipLift", "flip lift", 0, 10, 0.5],
  ["Camera", null],
  ["camTilt", "tilt (deg)", 0, 25, 0.5], ["camLag", "follow lag (s)", 0.05, 1.8, 0.05], ["dof", "depth of field", 0, 2.5, 0.05],
];

// ---------------------------------------------------------------- the simulation (ported from the 2D prototype, plus turning)
const PHASES = [["idle", 3], ["walk", 3.4], ["hop", 2.6], ["happy", 3], ["sleepy", 3], ["asleep", 3.6], ["wake", 1.4]];
const BOUND = 70;

class Spring {
  constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; this.t = 0; }
  step(dt) { const n = Math.ceil(dt / 0.006), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } }
}
// A loose body part: one spring for sideways sloshing (lag), one for flaring on jumps (flare)
class Jig { constructor() { this.lag = new Spring(100, 7); this.flare = new Spring(140, 8); }
  tune(k, c) { this.lag.k = k; this.lag.c = c; this.flare.k = k * 1.3; this.flare.c = c * 1.1; }
  step(dt) { this.lag.step(dt); this.flare.step(dt); } }

const easeInOutBack = (x) => { const c1 = 2.2, c2 = c1 * 1.525;
  return x < 0.5 ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2 : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (2 * x - 2) + c2) + 2) / 2; };

class Sim {
  constructor() {
    this.time = 0; this.pi = 0; this.pt = 0; this.x = 0; this.vx = 0; this.dir = 1; this.h = 0; this.vh = 0;
    this.sq = new Spring(230, 15);
    this.armL = new Jig(); this.armR = new Jig();
    this.ax = 0; this.headLean = new Spring(55, 8);       // ax: smoothed acceleration; headLean: the head's lean, which follows the body's a little late
    this.jsway = new Spring(110, 4.5); this.jbob = new Spring(110, 4.5); this.jbob2 = new Spring(70, 4);     // the jelly: lagging top, stretch/squash, a belly that follows late
    this.hop = 0; this.hopT = 0; this.cool = 0; this.blinkIn = 2; this.blink = 0; this.surprise = 0;
    this.parts = []; this.emit = 0; this.rng = 1234567;
    this.faceDir = 1; this.forceYaw = null; this.th = 0; this.flipF = 0; this.yaw = 0; this.turnT = -1; this.turnA = 0; this.turnB = 0; this.midTurned = false; this.headLead = 0.07; this.turns = 0;
  }
  rand() { this.rng = (this.rng * 1664525 + 1013904223) >>> 0; return this.rng / 4294967296; }
  get mood() { return PHASES[this.pi][0]; }
  next() { this.pi = (this.pi + 1) % PHASES.length; this.pt = 0; this.midTurned = false;
    if (this.hop === 1) { this.hop = 0; this.sq.t = 0; }
    if (this.mood === "walk") { const d = this.x > 0 ? -1 : 1; if (d !== this.dir) { this.dir = d; this.faceDir = d; } } }
  poke() { if (this.h > 0) return; this.vh = Math.sqrt(2 * S.gravity * S.hopH * 0.55); this.hop = 2; this.sq.x = 0.3 * S.squash; this.sq.v = 0; this.surprise = 0.8; this.jbob.v += 5; this.jbob2.v += 3;
    for (let i = 0; i < 5; i++) this.parts.push({ type: "spark", x: this.x + (this.rand() - .5) * 20, y: 56 + this.rand() * 16, vx: (this.rand() - .5) * 30, vy: 20 + this.rand() * 20, age: 0, life: .7 }); }
  startTurn(newDir) {
    if (S.turnStyle === "card") { this.turnA = this.dir > 0 ? this.yaw : this.yaw + Math.PI; this.turnB = newDir > 0 ? S.walkYaw : Math.PI - S.walkYaw; }   // th: angle of the card, 0.55 = facing right, pi-0.55 = facing left, pi/2 = edge-on
    else { this.turnA = this.yaw; this.turnB = newDir * S.walkYaw; }
    this.turnT = 0; this.dir = newDir; this.turns++;
    this.sq.x = 0.12 * S.squash; this.sq.v = 0; this.jsway.v += this.dir * 1.2; }
  // The turn: wind up a little the wrong way, swing through the front with a back-ease overshoot, settle.
  turnCurve(t) {
    const card = S.turnStyle === "card", T = S.turnDur, a = this.turnA, b = this.turnB, wf = card ? 0.22 : 0.2, pre = a - Math.sign(b - a || 1) * (card ? 0.22 : 0.2);
    if (t < wf * T) return a + (pre - a) * Math.sin((t / (wf * T)) * Math.PI / 2);          // anticipation: a quick counter-twist
    const v = clamp((t - wf * T) / ((1 - wf) * T), 0, 1);
    if (!card) return pre + (b - pre) * easeInOutBack(v);
    const sine = (u) => (1 - Math.cos(Math.PI * u)) / 2, ov = 1.06;                          // card: eased swing past the mark by ~6%, then settle
    return pre + (b - pre) * (v < 0.75 ? ov * sine(v / 0.75) : ov - (ov - 1) * sine((v - 0.75) / 0.25));
  }
  // the head runs a little ahead of the body into a turn
  headExtra() { if (this.turnT < 0) return 0; const T = S.turnDur; return clamp(this.turnCurve(Math.min(this.turnT + this.headLead, T)) - this.turnCurve(Math.min(this.turnT, T)), -0.6, 0.6); }
  update(dt) {
    this.time += dt; this.dtLast = dt; this.pt += dt; if (this.pt >= PHASES[this.pi][1]) this.next();
    const m = this.mood, pvx = this.vx, pvh = this.vh, pyaw = this.yaw;
    for (const j of [this.armL, this.armR]) j.tune(S.armK, S.armC);
    this.jsway.k = S.jellyK; this.jsway.c = S.jellyC; this.jbob.k = S.jellyK; this.jbob.c = S.jellyC; this.jbob2.k = S.jellyK * 0.6; this.jbob2.c = S.jellyC * 0.9;
    // turning (walk only): at the edge, or once in the middle of each walk so a turn is easy to find
    if (m === "walk" && this.turnT < 0) {
      if (this.midTurned === false && this.pt > 1.7) { this.midTurned = true; this.startTurn(-this.dir); }
      else if (this.x > BOUND - 2 && this.dir > 0) this.startTurn(-1);
      else if (this.x < -BOUND + 2 && this.dir < 0) this.startTurn(1);
    }
    // yaw: keyframed during a turn, otherwise eased toward the mood's angle (walk = three-quarter view, idle = a lazy look-around)
    const card = S.turnStyle === "card";
    if (this.forceYaw !== null) { this.yaw = this.forceYaw; this.turnT = -1; }
    else if (this.turnT >= 0) { this.turnT += dt; const done = this.turnT >= S.turnDur;
      if (card) { this.th = done ? this.turnB : this.turnCurve(this.turnT); this.yaw = this.th < Math.PI / 2 ? this.th : this.th - Math.PI; this.faceDir = this.th < Math.PI / 2 ? 1 : -1;
        const span = this.turnB - this.turnA; this.flipF = done ? 0 : Math.sin(Math.PI * clamp((this.th - this.turnA) / span, 0, 1)); }
      else this.yaw = done ? this.turnB : this.turnCurve(this.turnT);
      if (done) { this.turnT = -1; this.faceDir = this.dir; this.flipF = 0; this.yaw = this.dir * S.walkYaw; } }
    else { const tgt = m === "walk" ? this.dir * S.walkYaw : m === "idle" ? 0.2 * Math.sin(this.time * 0.55) : m === "happy" ? 0.12 * Math.sin(this.time * 2) : 0;
      this.yaw += (tgt - this.yaw) * Math.min(1, dt * 7); }
    // horizontal: stand still while turning
    const tvx = (m === "walk" && this.turnT < 0) ? this.dir * S.walkSpeed : 0;
    this.vx += (tvx - this.vx) * Math.min(1, dt * (this.turnT >= 0 ? 14 : 6)); this.x = clamp(this.x + this.vx * dt, -BOUND - 6, BOUND + 6);
    // hops: crouch (anticipation), launch, fly, land (squash)
    this.cool -= dt;
    if ((m === "hop" || m === "happy") && this.hop === 0 && this.h === 0 && this.cool <= 0) { this.hop = 1; this.hopT = S.anticip; this.sq.t = 0.3 * S.squash; }
    if (this.hop === 1) { this.hopT -= dt; if (this.hopT <= 0) { this.vh = Math.sqrt(2 * S.gravity * S.hopH * (m === "hop" ? 1 : 0.36)); this.hop = 2; this.sq.t = 0; this.sq.x = -0.22 * S.squash; this.sq.v = 0; this.jbob.v += 4.5; this.jbob2.v += 2.5; } }
    if (this.hop === 2 || this.h > 0) { this.vh -= S.gravity * dt; this.h += this.vh * dt;
      if (this.h <= 0) { const imp = -this.vh; this.h = 0; this.vh = 0; this.hop = 0; this.cool = m === "hop" ? 0.35 : 0.2;
        this.sq.x = clamp(imp / 520, 0.05, 0.38) * S.squash; this.sq.v = 0; this.jbob.v -= imp * 0.028; this.jbob2.v -= imp * 0.018; this.jsway.v += (this.rand() - .5) * imp * 0.01; } }
    if (this.hop !== 1) this.sq.t = (m === "sleepy" ? 0.1 : m === "asleep" ? 0.16 : m === "wake" && this.pt < 0.7 ? -0.16 : 0) * S.squash;
    // secondary motion: changes of velocity (and of facing) kick the loose parts
    let dyaw = this.yaw - pyaw; if (Math.abs(dyaw) > 1) dyaw = 0;               // the wrap at edge-on is not a real swing
    const dvx = this.vx - pvx, dvh = this.vh - pvh;
    const kick = (j, g, gy) => { j.lag.v += -dvx * 0.05 * g - dyaw * gy; j.flare.v += dvh * 0.032 * g; };
    kick(this.armL, 1.0, 2.2); kick(this.armR, 0.9, 2.6);
    this.ax += ((this.vx - pvx) / dt - this.ax) * Math.min(1, dt * 12);
    this.jsway.v += -dvx * 0.11 - dyaw * 1.5; this.jbob2.v += (this.jbob.x - this.jbob2.x) * 0.0;       // speed changes slosh the top; turning twists it
    if (m === "walk" && this.turnT < 0) this.jbob.v += Math.sin(this.time * 22) * 0.35 * dt * 60;          // each footfall jiggles the body a little
    this.jbob2.t = this.jbob.x * 0.8;                                                                       // the belly follows the top with its own (softer) spring
    this.sq.step(dt); this.armL.step(dt); this.armR.step(dt); this.jsway.step(dt); this.jbob.step(dt); this.jbob2.step(dt);
    this.blinkIn -= dt; if (this.blinkIn <= 0) { this.blink = 0.14; this.blinkIn = 2 + this.rand() * 3; } this.blink = Math.max(0, this.blink - dt);
    this.surprise = Math.max(0, this.surprise - dt);
    this.emit -= dt;
    if (m === "happy" && this.emit <= 0) { this.emit = 0.4; this.parts.push({ type: "heart", x: this.x + (this.rand() < .5 ? -1 : 1) * (14 + this.rand() * 8), y: 70, vx: (this.rand() - .5) * 6, vy: 20, age: 0, life: 1.4 }); }
    if (m === "asleep" && this.emit <= 0) { this.emit = 1.0; this.parts.push({ type: "z", x: this.x + 16, y: 66, vx: 6, vy: 10, age: 0, life: 2.2 }); }
    for (const p of this.parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter(p => p.age < p.life);
  }
  pose() {
    const m = this.mood, t = this.time;
    const breath = m === "asleep" ? Math.sin(t * 1.6) * 0.035 : Math.sin(t * 2.3) * 0.018;
    // face (overlay swapped by mood): idle/walk = the plain face; the others use the six expression crops
    let face = "idle";
    if (this.surprise > 0) face = "surprised"; else if (m === "happy") face = "laughing"; else if (m === "hop") face = "happy";
    else if (m === "sleepy") face = "sleepy"; else if (m === "asleep") face = "asleep";
    else if (m === "wake") face = this.pt < 0.6 ? "sleepy" : this.pt < 1.0 ? "surprised" : "idle";
    else if (this.blink > 0) face = "asleep";                                                               // a blink is the closed-eyes face for a moment
    const walking = m === "walk", step = walking ? Math.sin(t * 11) : 0;
    const sqv = this.sq.x - breath, sy = 1 - sqv + (walking ? Math.sin(t * 22) * 0.02 : 0), sx = 1 + sqv * 0.8;
    const f = this.forceYaw !== null ? Math.abs(Math.sin(this.yaw)) : this.flipF;           // how far into a card flip (0 at rest and while walking)
    return { x: this.x, h: this.h + (walking ? Math.abs(step) * 0.5 : 0) + S.flipLift * f, sx, sy, sz: (1 + sx) / 2, step, face, moving: walking, f,
      yaw: this.yaw, headYaw: S.turnStyle === "card" ? this.yaw + this.headExtra() : this.headYaw(), lean: -(this.vx / Math.max(1, S.walkSpeed)) * S.walkLean * Math.PI / 180 - this.ax * S.leanSpeed * 0.0006 + (walking ? step * 0.02 : 0),
      headTilt: this.jsway.x * 0.3 + (m === "sleepy" ? 0.18 : m === "asleep" ? 0.3 : 0),
      mood: m };
  }
}

// ---------------------------------------------------------------- drawing: every part is a canvas texture on a plane
const PAL = { body: "#f2b48c", shade: "#d98f69", belly: "#ffe2c6", ear: "#f08fa0", dark: "#3b2a3e", blush: "#f27d8f", white: "#ffffff", line: "#5a3a44", mouth: "#7b3550" };
const LW = 1.1, PX = 10;       // outline width in units, texture pixels per unit
function ell(g, x, y, rx, ry, rot, fill, line, lw) {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = lw; g.strokeStyle = line; g.stroke(); } g.restore();
}
function canvasTex(wu, hu, draw, px = PX) {
  const c = document.createElement("canvas"); c.width = Math.ceil(wu * px); c.height = Math.ceil(hu * px);
  const g = c.getContext("2d"); g.translate(c.width / 2, c.height / 2); g.scale(px, px); draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const basicMat = (map, color) => new THREE.MeshBasicMaterial({ map, color: color ?? 0xffffff, transparent: true, depthTest: false, depthWrite: false, fog: false });
function plane(w, h, map, order, color) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basicMat(map, color)); m.renderOrder = order; m.frustumCulled = false; return m; }

const heartTex = canvasTex(16, 16, g => { g.fillStyle = "#ff6f91"; g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, -2, -4, -8, 0, -3.5); g.bezierCurveTo(4, -8, 8, -2, 0, 5); g.fill(); }, 16);
const zTex = canvasTex(12, 12, g => { g.fillStyle = "#bcd4ff"; g.font = "bold 10px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("z", 0, 0); }, 16);
const sparkTex = canvasTex(8, 8, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 3.6); r.addColorStop(0, "#fff"); r.addColorStop(.4, "#fff4a8"); r.addColorStop(1, "rgba(255,244,168,0)"); g.fillStyle = r; g.fillRect(-4, -4, 8, 8); }, 16);
const discTex = canvasTex(10, 10, g => { ell(g, 0, 0, 4.9, 4.9, 0, "#fff"); }, 32);   // plain white disc, tinted per layer

// ---- the creature rig: textured parts cut from the concept art (see cutout.py), no vector drawing
// Coordinates: 1 unit = 1/10.4 of a body-texture pixel row... in short: the body is BODY_H units tall, origin at the soles, x centred.
const MAN = await (await fetch("textures/manifest.json")).json();
const loader = new THREE.TextureLoader();
const loadTex = (f) => new Promise((res, rej) => loader.load("textures/" + f, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; res(t); }, undefined, rej));
const T = {};   // textures by part name / face name
await Promise.all([...Object.keys(MAN.parts), ...Object.keys(MAN.faces).map(k => "face_" + k)].map(async k => { T[k] = await loadTex(k.startsWith("face_") ? MAN.faces[k.slice(5)].file : MAN.parts[k].file); }));
const BP = MAN.parts.body, BODY_H = 70, U = BODY_H / BP.h;                 // units per sheet pixel
const BCX = BP.x + BP.w / 2, BBOT = BP.y + BP.h - 3;                            // sheet px of the body's centre line and its soles (3 px crop pad)
const sx2u = (sx) => (sx - BCX) * U, sy2u = (sy) => (BBOT - sy) * U;            // sheet px -> body-local units

const creature = new THREE.Group();
const lean = new THREE.Group(), squash = new THREE.Group(), mir = new THREE.Group();      // mir: mirrors the art when the creature faces left (the back of the card)
creature.add(lean); lean.add(squash); squash.add(mir);
const tintables = [];                       // [material, base colour] so a warm light can be applied per frame
function reg(mesh, hex) { const base = new THREE.Color(hex ?? 0xffffff); tintables.push([mesh.material, base]); return mesh; }
const rig = {};

// A subdivided plane whose vertices are pushed around by deform() every frame: this is the jelly.
// rect in body-local units: x0,y0 (bottom-left) w,h. cols x rows quads.
function gridMesh(map, x0, y0, w, h, cols, rows, order, deformed = true) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { pos.push(x0 + w * i / cols, y0 + h * j / rows, 0); uv.push(i / cols, j / rows); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = reg(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide })));
  m.renderOrder = order; m.frustumCulled = false; m.userData.rest = Float32Array.from(pos); m.userData.deformed = deformed; mir.add(m); return m;
}
const rectOf = (p) => ({ x0: sx2u(p.x), y0: sy2u(p.y + p.h), w: p.w * U, h: p.h * U });
const ORDER = { armFar: 99.8, body: 100, orb: 101, face: 102, armNear: 110 };

// body (with the legs: the sheet's separate feet are not used, see the note in README)
{ const r = rectOf(BP); rig.body = gridMesh(T.body, r.x0, r.y0, r.w, r.h, 26, 34, ORDER.body); }
// the paper edge, only while flipping: the body's silhouette, stacked a little behind the body (hidden and zero thickness the rest of the time)
const flipEdges = [];
{ const img = T.body.image, c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d");
  g.drawImage(img, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace; const r = rectOf(BP);
  for (let k = 0; k < 6; k++) { const m = gridMesh(st, r.x0, r.y0, r.w, r.h, 26, 34, ORDER.body - 0.5 - k * 0.01); m.material.color.set("#4f93a8"); tintables.pop(); m.visible = false; m.userData.k = k; flipEdges.push(m); } }
// glowing orb inside the belly: the disc from the sheet plus a soft additive halo
rig.orbCentre = { x: 0, y: sy2u(555) };
{ const OP = MAN.parts.orb, w = OP.w * U, h = OP.h * U;
  rig.orb = gridMesh(T.orb, -w / 2, -h / 2, w, h, 10, 10, ORDER.orb); rig.orb.userData.orbRect = [w, h];
  const halo = canvasTex(20, 20, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 10); r.addColorStop(0, "rgba(255,236,150,.95)"); r.addColorStop(.28, "rgba(255,214,120,.5)"); r.addColorStop(.6, "rgba(255,190,100,.14)"); r.addColorStop(1, "rgba(255,180,90,0)"); g.fillStyle = r; g.fillRect(-10, -10, 20, 20); }, 32);
  rig.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthTest: false, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  rig.halo.renderOrder = ORDER.orb + 0.5; rig.halo.frustumCulled = false; mir.add(rig.halo); }
// faces: overlays on the faceless body, one per expression, all the same size grid so they ride the same wobble
rig.faces = {};
for (const k of Object.keys(MAN.faces)) { const f = MAN.faces[k]; const w = f.w * U, h = f.h * U;
  const m = gridMesh(T["face_" + k], sx2u(f.x), sy2u(f.y + f.h), w, h, 12, 8, ORDER.face); m.visible = false; rig.faces[k] = m; }
// arms: pivot at the shoulder (the thick end of the arm), attached on the body's flank. Sheet-pixel positions, found by eye from the sheet.
const ARM = { L: { pivotArt: [236, 172], at: [296, 462], side: -1 }, R: { pivotArt: [786, 172], at: [716, 462], side: 1 } };
rig.arms = ["L", "R"].map(k => { const A = ARM[k], P_ = MAN.parts["arm_" + k];
  const g = new THREE.Group(); g.position.set(sx2u(A.at[0]), sy2u(A.at[1]), 5); mir.add(g);
  const m = reg(new THREE.Mesh(new THREE.PlaneGeometry(P_.w * U, P_.h * U), new THREE.MeshBasicMaterial({ map: T["arm_" + k], transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide })));
  m.position.set(((P_.x + P_.w / 2) - A.pivotArt[0]) * U, -((P_.y + P_.h / 2) - A.pivotArt[1]) * U, 0); m.renderOrder = ORDER.armNear; m.frustumCulled = false; g.add(m);
  return { g, m, side: A.side, rest: new THREE.Vector3(sx2u(A.at[0]), sy2u(A.at[1]), 5) }; });
// the legs' x positions (centres of the two legs in the body texture), for the stepping lift
rig.legX = [sx2u(415), sx2u(610)];

// soft shadow, back glow and particle sprites
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
  map: canvasTex(10, 10, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 5); r.addColorStop(0, "rgba(20,25,45,.62)"); r.addColorStop(.55, "rgba(20,25,45,.3)"); r.addColorStop(1, "rgba(20,25,45,0)"); g.fillStyle = r; g.fillRect(-5, -5, 10, 10); }, 32),
  transparent: true, depthTest: false, depthWrite: false, fog: false }));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.3; shadow.renderOrder = 70; shadow.frustumCulled = false;
const backGlow = plane(180, 180, canvasTex(20, 20, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 10); r.addColorStop(0, "rgba(255,215,160,.30)"); r.addColorStop(1, "rgba(255,200,140,0)"); g.fillStyle = r; g.fillRect(-10, -10, 20, 20); }, 16), 99);
backGlow.material.blending = THREE.AdditiveBlending;
const sprites = Array.from({ length: 24 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = 300; s.visible = false; return s; });

// ---------------------------------------------------------------- the world
const canvas = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 5, 4000);
const D = 270;
scene.add(creature, shadow, backGlow);
scene.add(new THREE.AmbientLight(0xfff0e0, 2.3)); const keyL = new THREE.DirectionalLight(0xffd9a0, 1.8); keyL.position.set(55, 80, 100); scene.add(keyL);   // light only the flip edge (the faces are unlit)
sprites.forEach(s => scene.add(s));

function blurred(w, h, pad, draw, blurPx) {         // draw into a padded canvas, then blit blurred (cheap depth of field, baked into the texture)
  const src = document.createElement("canvas"); src.width = w + pad * 2; src.height = h + pad * 2; const g = src.getContext("2d"); g.translate(pad, pad); draw(g);
  if (blurPx < 0.4) return src;
  const out = document.createElement("canvas"); out.width = src.width; out.height = src.height; const o = out.getContext("2d");
  o.filter = `blur(${blurPx.toFixed(1)}px)`; o.drawImage(src, 0, 0); return out;
}
const texOf = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function worldQuad(w, h, order, additive) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m;
}
function setTex(mesh, canvasEl) { if (mesh.material.map) mesh.material.map.dispose(); mesh.material.map = texOf(canvasEl); mesh.material.needsUpdate = true; }

let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// sky: peach to lavender, a sun glow top right
const sky = worldQuad(3200, 1900, 0); sky.position.set(0, 300, -1500);
{ const c = document.createElement("canvas"); c.width = 16; c.height = 512; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#a98fc4"); gr.addColorStop(.35, "#f0b3a2"); gr.addColorStop(.62, "#ffd9a8"); gr.addColorStop(1, "#ffe9c4"); g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; sky.material.map = t; }
const sun = worldQuad(620, 620, 0.5, true); sun.position.set(330, 250, -1400);
{ const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); const r = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  r.addColorStop(0, "rgba(255,248,210,1)"); r.addColorStop(.08, "rgba(255,238,190,.75)"); r.addColorStop(.3, "rgba(255,210,160,.12)"); r.addColorStop(1, "rgba(255,200,150,0)"); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; sun.material.map = t; }

// hills: three silhouette layers at different depths, hazier and more blurred the farther they are
const HILLS = [
  { z: -820, W: 2800, H: 380, y0: 0, base: 95, amp: 70, f: 0.0026, col: ["#8a76b8", "#d3a9c8"], blur: 5, order: 1, seed: 1 },
  { z: -520, W: 2000, H: 300, y0: 0, base: 70, amp: 48, f: 0.0042, col: ["#3b5688", "#86a0c0"], blur: 2.6, order: 2, seed: 4 },
  { z: -290, W: 1500, H: 220, y0: 0, base: 44, amp: 26, f: 0.0075, col: ["#1f4a44", "#5f9570"], blur: 1.0, order: 3, seed: 8 },
];
const hillMeshes = HILLS.map(h => { const m = worldQuad(h.W + 80, h.H + 40, h.order); m.position.set(0, h.y0 + h.H / 2 - 20, h.z); return m; });
function buildHills() {
  HILLS.forEach((h, i) => {
    const w = 2048, hh = 512, pad = 20;
    const c = blurred(w, hh, pad, g => {
      const sc = w / h.W, top = h.H;
      g.beginPath(); g.moveTo(0, hh);
      for (let x = 0; x <= w; x += 4) { const wx = x / sc;
        let y = h.base + Math.sin(wx * h.f + h.seed) * h.amp + Math.sin(wx * h.f * 2.3 + h.seed * 2) * h.amp * 0.4 + Math.sin(wx * h.f * 6.1 + h.seed * 3) * h.amp * 0.12;
        if (i === 2) y += Math.abs(Math.sin(wx * 0.05 + h.seed)) * 6;            // a bumpy tree line on the nearest ridge
        g.lineTo(x, hh - (y + 20) * (hh / (top + 40))); }
      g.lineTo(w, hh); g.closePath();
      const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, h.col[0]); gr.addColorStop(1, h.col[1]); g.fillStyle = gr; g.fill();
      g.globalCompositeOperation = "source-atop";
      if (i < 2) { const fg = g.createLinearGradient(0, hh * 0.45, 0, hh); fg.addColorStop(0, "rgba(255,225,190,0)"); fg.addColorStop(1, "rgba(255,215,170,.22)"); g.fillStyle = fg; g.fillRect(0, 0, w, hh); }
      const cr = g.createLinearGradient(0, 0, 0, hh * 0.5); cr.addColorStop(0, "rgba(255,196,120,.30)"); cr.addColorStop(1, "rgba(255,196,120,0)"); g.fillStyle = cr; g.fillRect(0, 0, w, hh);
      const cool = g.createLinearGradient(0, hh * 0.5, 0, hh); cool.addColorStop(0, "rgba(40,50,110,0)"); cool.addColorStop(1, "rgba(40,50,110,.16)"); g.fillStyle = cool; g.fillRect(0, 0, w, hh);
    }, h.blur * S.dof);
    setTex(hillMeshes[i], c);
  });
}

// ground: a big plane, hazy toward the far end, dappled with warm light
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 640), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }));
ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 60); ground.renderOrder = 15; ground.frustumCulled = false; scene.add(ground);
{
  const w = 2048, h = 600, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#5a8a76"); gr.addColorStop(.22, "#66a65a"); gr.addColorStop(.7, "#4a8a48"); gr.addColorStop(1, "#285f3c"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = rnd() * w, y = h * (0.15 + rnd() * 0.85), r = 40 + rnd() * 120; const rg = g.createRadialGradient(x, y, 0, x, y, r);
    const warm = rnd() < 0.6; rg.addColorStop(0, warm ? "rgba(255,226,140,.3)" : "rgba(20,50,80,.26)"); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.save(); g.translate(x, y); g.scale(1, 0.35); g.translate(-x, -y); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  g.lineCap = "round";
  for (let i = 0; i < 2600; i++) { const y = h * Math.pow(rnd(), 0.8), x = rnd() * w, s = 0.4 + y / h * 2.6, a = (rnd() - .5) * 0.8;
    g.strokeStyle = rnd() < .5 ? "rgba(40,100,60,.55)" : "rgba(180,225,130,.5)"; g.lineWidth = s * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + a * 6 * s, y - 6 * s); g.stroke(); }
  for (let i = 0; i < 90; i++) { const y = h * (0.3 + rnd() * 0.7), x = rnd() * w, s = 1 + y / h * 3; g.fillStyle = ["#fff4c2", "#ffb3c1", "#ffffff", "#ffd86b"][i % 4]; g.beginPath(); g.ellipse(x, y, s * 1.4, s, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ground.material.map = t;
}

// trees: a back row, and two big out-of-focus ones close to the camera
function drawTree(g, W, H, v) {
  const cx = W / 2, base = H - 4, tw = W * 0.065;
  g.fillStyle = "#3d2c40"; g.beginPath(); g.moveTo(cx - tw * 1.5, base); g.quadraticCurveTo(cx - tw * 0.9, H * 0.7, cx - tw + v * 5, H * 0.5); g.lineTo(cx + tw + v * 5, H * 0.5); g.quadraticCurveTo(cx + tw * 1.1, H * 0.7, cx + tw * 1.6, base); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,200,130,.35)"; g.beginPath(); g.moveTo(cx + tw * 0.2, base); g.quadraticCurveTo(cx + tw * 0.4, H * 0.7, cx + tw * 0.3 + v * 5, H * 0.5); g.lineTo(cx + tw + v * 5, H * 0.5); g.quadraticCurveTo(cx + tw * 1.1, H * 0.7, cx + tw * 1.6, base); g.closePath(); g.fill();
  const blobs = [[0, .02, .26], [-.24, .08, .2], [.24, .1, .2], [-.12, -.12, .2], [.14, -.13, .2], [0, -.26, .17], [-.3, -.06, .14], [.31, -.04, .14]];
  const mx = cx, my = H * 0.36;
  for (const [bx, by, br] of blobs) { const x = mx + bx * W + v * 6, y = my + by * H * 0.9, r = br * W;
    const gr = g.createRadialGradient(x + r * .3, y - r * .4, r * .1, x, y, r); gr.addColorStop(0, "#b4dc78"); gr.addColorStop(.5, "#468f56"); gr.addColorStop(1, "#173f48"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = "rgba(255,210,130,.32)"; g.beginPath(); g.arc(x + r * .3, y - r * .1, r * .66, -1.3, 1.1); g.fill(); }
}
const TPX = 4, TW = 90, TH = 130;
const TREES = [
  { x: -330, z: -190, s: 1.15, v: 0 }, { x: -150, z: -120, s: 1.0, v: 1 }, { x: 70, z: -230, s: 1.25, v: 2 }, { x: 250, z: -140, s: 1.05, v: 0 },
  { x: 420, z: -200, s: 1.2, v: 1 }, { x: -520, z: -140, s: 1.0, v: 2 }, { x: 560, z: -110, s: 0.95, v: 1 },
  { x: -125, z: 85, s: 1.5, v: 1, fg: true }, { x: 150, z: 90, s: 1.6, v: 0, fg: true },
].map(t => { const m = worldQuad(TW * t.s, TH * t.s, t.fg ? 200 + t.z / 2 : Math.floor((t.z + 800) / 20)); m.position.set(t.x, TH * t.s / 2 - 2, t.z); t.mesh = m; return t; });
for (const t of TREES) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadow.material.map, transparent: true, depthTest: false, depthWrite: false, opacity: 0.55, color: 0x16224a, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(t.x - 22 * t.s, 0.2, t.z + 8); m.scale.set(90 * t.s, 26 * t.s, 1); m.renderOrder = 16; m.frustumCulled = false; scene.add(m); }
function buildTrees() {
  for (const t of TREES) {
    const W = TW * TPX, H = TH * TPX, haze = clamp((-t.z - 110) / 420, 0, 0.36), blur = (Math.abs(t.z) / 100) * 1.4 * S.dof * (t.fg ? 2.5 : 1) * TPX / 3;
    const c = blurred(W, H, 0, g => {
      drawTree(g, W, H, t.v);
      g.globalCompositeOperation = "source-atop"; g.fillStyle = `rgba(190,165,215,${haze})`; g.fillRect(0, 0, W, H);
      if (t.fg) { g.fillStyle = "rgba(10,20,40,.45)"; g.fillRect(0, 0, W, H); }
    }, blur);
    setTex(t.mesh, c);
  }
}

// grass: instanced blades that sway in the wind and part around the creature
const grassUniforms = { uTime: { value: 0 }, uCre: { value: new THREE.Vector3() } };
function makeGrass(n, o) {
  const rows = 4, pos = [], idx = [];
  for (let r = 0; r <= rows; r++) { const y = r / rows; pos.push(-0.5, y, 0, 0.5, y, 0); if (r < rows) { const a = r * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const off = new Float32Array(n * 3), prm = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { let bx = o.x[0] + rnd() * (o.x[1] - o.x[0]); if (o.avoid && Math.abs(bx) < o.avoid) bx = Math.sign(bx || 1) * (o.avoid + rnd() * 30); off.set([bx, 0, o.z[0] + rnd() * (o.z[1] - o.z[0])], i * 3);
    prm.set([o.w[0] + rnd() * (o.w[1] - o.w[0]), o.h[0] + rnd() * (o.h[1] - o.h[0]), rnd() * 6.28, 0.75 + rnd() * 0.35], i * 4); }
  geo.setAttribute("iOff", new THREE.InstancedBufferAttribute(off, 3)); geo.setAttribute("iP", new THREE.InstancedBufferAttribute(prm, 4)); geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...grassUniforms, uBase: { value: new THREE.Color(o.base) }, uTip: { value: new THREE.Color(o.tip) }, uSoft: { value: o.soft } },
    vertexShader: `attribute vec3 iOff; attribute vec4 iP; uniform float uTime; uniform vec3 uCre; varying vec2 vUv; varying float vShade;
      void main(){ float y = position.y; float w = iP.x, h = iP.y, ph = iP.z; vShade = iP.w; vUv = vec2(position.x + 0.5, y);
        float sway = sin(uTime*1.7 + ph + iOff.x*0.03)*0.16 + sin(uTime*0.8 + ph*1.7)*0.09;
        float dx = iOff.x - uCre.x, dz = iOff.z - uCre.z;
        float push = sign(dx) * exp(-dx*dx/(26.0*26.0)) * exp(-dz*dz/(34.0*34.0)) * 0.55 * (1.0 - clamp(uCre.y/40.0, 0.0, 1.0));
        float bend = (sway + push) * y * y * h;
        vec3 p = iOff; p.x += position.x * w * (1.0 - y*0.85) + bend; p.y += y*h - abs(bend)*0.18;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uBase, uTip; uniform float uSoft; varying vec2 vUv; varying float vShade;
      void main(){ float e = abs(vUv.x*2.0 - 1.0); float a = (1.0 - smoothstep(1.0 - uSoft, 1.0, e)) * (1.0 - smoothstep(0.85, 1.0, vUv.y) * uSoft);
        vec3 col = mix(uBase, uTip, vUv.y) * vShade; gl_FragColor = vec4(col, a * 0.96);
 #include <colorspace_fragment>
 }`,
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = o.order; scene.add(m); return m;
}
makeGrass(300, { x: [-420, 420], z: [-60, -8], w: [2.0, 3.2], h: [8, 16], soft: 0.25, base: "#2f6a44", tip: "#8fcf6a", order: 58 });
makeGrass(46, { x: [-300, 300], z: [16, 46], w: [2.2, 3.4], h: [4, 8], soft: 0.3, base: "#2c6a46", tip: "#a8dc72", order: 205 });
makeGrass(26, { x: [-120, 120], z: [60, 84], w: [4, 6], h: [14, 30], soft: 0.85, base: "#1f4f38", tip: "#6fb860", order: 260, avoid: 38 });

// light shafts and fireflies (additive)
const shafts = [-260, -120, 40, 210, 350].map((x, i) => {
  const m = worldQuad(70 + (i % 3) * 25, 520, 320, true); m.position.set(x, 170, -120 + i * 24); m.rotation.z = 0.42; m.userData = { ph: i * 1.7, base: 0.26 + (i % 2) * 0.1 };
  const c = document.createElement("canvas"); c.width = 64; c.height = 256; const g = c.getContext("2d");
  const gx = g.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, "rgba(255,226,170,0)"); gx.addColorStop(.5, "rgba(255,226,170,1)"); gx.addColorStop(1, "rgba(255,226,170,0)"); g.fillStyle = gx; g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = "destination-in"; const gy = g.createLinearGradient(0, 0, 0, 256); gy.addColorStop(0, "rgba(0,0,0,0)"); gy.addColorStop(.25, "rgba(0,0,0,1)"); gy.addColorStop(.7, "rgba(0,0,0,.7)"); gy.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gy; g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; m.material.map = t; return m; });
const flyN = 60, flyGeo = new THREE.BufferGeometry(), flyP = new Float32Array(flyN * 3), flyS = new Float32Array(flyN * 4);
for (let i = 0; i < flyN; i++) { flyP.set([(rnd() - .5) * 380, 6 + rnd() * 80, -90 + rnd() * 190], i * 3); flyS.set([rnd() * 6.28, 0.3 + rnd() * 0.9, 2 + rnd() * 3, rnd()], i * 4); }
flyGeo.setAttribute("position", new THREE.BufferAttribute(flyP, 3)); flyGeo.setAttribute("aS", new THREE.BufferAttribute(flyS, 4));
const flyMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: grassUniforms.uTime, uPx: { value: 1 } },
  vertexShader: `attribute vec4 aS; uniform float uTime; uniform float uPx; varying float vA; void main(){ vec3 p = position; float t = uTime*aS.y;
      p.x += sin(t + aS.x)*14.0 + sin(t*0.37 + aS.x*3.0)*9.0; p.y += sin(t*0.8 + aS.x*2.0)*7.0; p.z += cos(t*0.6 + aS.x)*10.0;
      vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aS.z * uPx * 900.0 / -mv.z;
      vA = 0.35 + 0.65 * pow(0.5 + 0.5*sin(uTime*(1.2+aS.w*1.5) + aS.x*5.0), 2.0); }`,
  fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5)*2.0; float a = pow(max(0.0, 1.0 - d), 2.0) * vA; vec3 col = vec3(1.0, 0.93, 0.5); gl_FragColor = vec4(col*a, a);
 #include <colorspace_fragment>
 }` });
const flies = new THREE.Points(flyGeo, flyMat); flies.renderOrder = 330; flies.frustumCulled = false; scene.add(flies);

// screen-space vignette and warm grade, drawn last as one full-screen triangle pair
const vig = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `varying vec2 vP; void main(){ float d = length(vP * vec2(0.85, 1.0)); float v = smoothstep(0.55, 1.45, d);
    vec3 col = mix(vec3(0.07,0.02,0.16), vec3(0.2,0.04,0.1), vP.y*0.5+0.5); gl_FragColor = vec4(col, v * 0.62);
    #include <colorspace_fragment>
  }` }));
vig.renderOrder = 1000; vig.frustumCulled = false; scene.add(vig);

// ---------------------------------------------------------------- applying the pose to the rig
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
// The jelly: where does the body point (x,y) (body-local units, y up from the soles) end up?
// Layers: a top that lags sideways (sway), a stretch/squash (bob) that is strongest at the top, a belly that follows with a delay (bob2),
// a constant slow ripple, and the legs that lift in turn while walking.
const J = { headLag: 0, sway: 0, bob: 0, bob2: 0, t: 0, step: 0, moving: false, amt: 1, dir: 1 };
const LEG_W = 110 * U;
function deform(x, y, out) {
  const hn = clamp(y / BODY_H, 0, 1.2), a = J.amt, bell = Math.sin(Math.PI * clamp(hn, 0, 1));
  let dx = 0, dy = 0;
  dx += J.sway * J.dir * 9 * Math.pow(hn, 1.6) * a;
  dx += J.headLag * J.dir * 60 * Math.pow(hn, 2.2);                                  // the head's lean follows the body's: the top bends a little after it                                 // top lags behind (J.dir: the art may be mirrored)
  dy += y * hn * 0.30 * J.bob * a;                                                  // stretch up when bob > 0 (squash when < 0), most at the top
  const squeeze = 1 - 0.28 * J.bob * a * bell + 0.22 * (J.bob2 - J.bob) * a * bell;  // thinner when stretched; the belly lags the top
  const sxn = x * squeeze;
  dx += sxn - x;
  dx += Math.sin(J.t * 2.6 + hn * 6) * 0.45 * a * hn + Math.sin(J.t * 4.1 + hn * 9 + 1.3) * 0.2 * a * hn;   // always a little alive
  dy += Math.sin(J.t * 3.3 + x * 0.25) * 0.3 * a * hn * hn;
  if (J.moving && hn < 0.24) { const w = Math.pow(1 - hn / 0.24, 1.3);              // legs: lift one at a time
    for (let i = 0; i < 2; i++) { const g = Math.exp(-Math.pow((x - rig.legX[i]) / LEG_W, 2)), s = i === 0 ? J.step : -J.step; dy += Math.max(0, s) * S.stepLift * w * g; dx += Math.max(0, s) * 0.8 * J.dir * w * g; } }
  out[0] = x + dx; out[1] = y + dy;
}
const _p = [0, 0];
function deformMesh(m) {
  const pos = m.geometry.attributes.position, r = m.userData.rest, off = m.userData.off || [0, 0];
  for (let i = 0; i < pos.count; i++) { deform(r[i * 3] + off[0], r[i * 3 + 1] + off[1], _p); pos.setXYZ(i, _p[0] - off[0] * 0, _p[1], r[i * 3 + 2]); }
  pos.needsUpdate = true;
}
function deformPoint(x, y) { deform(x, y, _p); return [_p[0], _p[1]]; }
let lastFace = "", hashFace = "";
function applyPose(sim) {
  const P = sim.pose(), fd = sim.faceDir;
  creature.position.set(P.x, P.h, 0); creature.rotation.y = P.yaw;
  lean.rotation.z = P.lean + P.headTilt * 0.12;
  sim.headLean.t = P.lean; sim.headLean.step(Math.min(0.05, sim.dtLast || 0.016));
  mir.scale.x = sim.forceYaw !== null ? 1 : fd;                                     // facing left = the mirrored art (the back face of the card)
  // while flipping, the layer stack squeezes thin so the edge-on view is a thin card; at rest nothing changes
  const zs = 1 + (S.flipThick / 28 - 1) * Math.min(1, P.f * 3), sz = P.sz * zs;
  squash.scale.set(P.sx, P.sy, sz);
  for (const m of flipEdges) { m.visible = P.f > 0.02; const L = S.flipThick * Math.min(1, P.f * 4) / sz; m.position.z = -L * m.userData.k / 5; }
  // jelly state
  J.sway = sim.jsway.x; J.bob = sim.jbob.x; J.bob2 = sim.jbob2.x; J.t = sim.time; J.step = P.step; J.moving = P.moving; J.amt = S.jelly; J.dir = mir.scale.x; J.headLag = -(sim.headLean.x - P.lean);
  deformMesh(rig.body); for (const m of flipEdges) { if (m.visible) deformMesh(m); }
  // orb: sits in the belly, floats a little behind the body's motion (its own lag), pulses
  const pulse = 1 + 0.06 * Math.sin(sim.time * 2.2) + 0.03 * Math.sin(sim.time * 5.3), glow = S.orbGlow * (sim.mood === "asleep" ? 0.7 : 1) * (1 + 0.15 * P.f * 0) * (0.85 + 0.15 * Math.sin(sim.time * 2.2));
  const oc = deformPoint(rig.orbCentre.x + S.orbShift * U, rig.orbCentre.y + S.orbY * U - sim.jbob2.x * 2.0 * S.jelly);   // art space is mirrored by mir, so +x is always toward the facing; it flips with the mirror at the edge-on moment of the flip
  rig.orb.position.set(oc[0], oc[1], 0.5); rig.orb.scale.set(S.orbSize * pulse, S.orbSize * pulse, 1);
  rig.orb.material.opacity = 0.9; rig.orb.material.color.setScalar(1);
  const hs = 38 * S.orbSize * (0.9 + 0.1 * pulse) * (0.7 + 0.5 * S.orbGlow); rig.halo.scale.set(hs, hs, 1); rig.halo.position.set(oc[0], oc[1], 1); rig.halo.material.opacity = clamp(0.55 * glow, 0, 1);
  // face by mood (idle = the plain face from the parts sheet)
  const fk = hashFace || P.face; if (fk !== lastFace) { lastFace = fk; for (const k in rig.faces) rig.faces[k].visible = k === fk; }
  const fm = rig.faces[fk]; deformMesh(fm);
  const faceOn = P.f < 0.01 || Math.abs(Math.cos(P.yaw)) > 0.12; fm.visible = faceOn;
  fm.position.set((P.headYaw - P.yaw) * 7, 0, 1.5);                              // the face runs a little ahead of the body into a turn
  // arms: shoulder follows the wobbling flank; swing on springs; the far arm goes behind the body, the near arm in front
  [[sim.armL, rig.arms[0]], [sim.armR, rig.arms[1]]].forEach(([j, a]) => {
    const far = a.side > 0;   // (the layering rule is explained below)
    const sp = deformPoint(a.rest.x, sy2u(S.shoulderY)); a.g.position.x = sp[0] - a.side * S.armInset * U; a.g.position.y = sp[1];   // inset: each arm toward (+) or away from (-) the body's centre line, symmetric
    // rest: the art's arm is angled out, so it is rotated IN by armRest to hang along the body; swing terms are scaled by armSwing
    const swing = (j.flare.x * 1.1 + (P.moving ? a.side * P.step * 0.18 : 0) + (sim.mood === "happy" ? 0.12 + 0.1 * Math.sin(sim.time * 9 + (a.side > 0 ? 0 : 1.7)) : 0)) * S.armSwing;
    a.g.rotation.z = a.side * (swing - S.armRest) + j.lag.x * 0.9 * S.armSwing * mir.scale.x;
    // LAYERING RULE: always exactly one arm in front and one behind, decided by which way the creature FACES (not by the instantaneous yaw).
    // In the art's own space the left arm (side -1) is always the near arm and the right arm (side +1) the far one; the mirror group (mir)
    // puts them on the correct screen sides for each facing. The roles swap on screen only when the facing flips, at the edge-on moment of the card flip.
    a.dbg = far ? "far/behind" : "front";
    a.m.renderOrder = far ? ORDER.armFar : ORDER.armNear; a.g.position.z = far ? -5 : 5; });
  // warm key light from the right-front: faces turned toward it are a touch brighter
  const lit = 0.9 + 0.1 * Math.cos(P.yaw - 0.7);
  for (const [mat, base] of tintables) mat.color.setRGB(base.r * lit * 1.0, base.g * lit * 0.97, base.b * lit * 0.9);
  // shadow responds to height
  const hh = clamp(1 - P.h / 80, 0.3, 1); shadow.position.x = P.x; shadow.scale.set(46 * hh * (0.9 + 0.1 * P.sx) * (1 - P.f * (1 - Math.max(0.08, Math.abs(Math.cos(P.yaw))))), 22 * hh * (1 + 0.4 * P.f), 1); shadow.material.opacity = 0.35 + 0.65 * hh;
  backGlow.position.set(P.x, 46 + P.h * 0.5, -40);
  grassUniforms.uCre.value.set(P.x, P.h, 0);
  // particles
  let k = 0;
  for (const p of sim.parts) { if (k >= sprites.length) break; const s = sprites[k++], a = 1 - p.age / p.life; s.visible = true;
    s.material.map = p.type === "heart" ? heartTex : p.type === "z" ? zTex : sparkTex; s.material.opacity = clamp(a * 1.4, 0, 1);
    const sz = p.type === "heart" ? 7 + (1 - a) * 3 : p.type === "z" ? 6 + p.age * 3 : 4 * a + 1.5; s.scale.set(sz, sz, 1); s.position.set(p.x, p.y, 14); }
  for (; k < sprites.length; k++) sprites[k].visible = false;
  return P;
}

// camera: follows the creature with a lag, tilted a little from above
const cam = { x: 0, y: 40 };
function camStep(sim, dt) {
  const k = 1 - Math.exp(-dt / S.camLag);
  cam.x += (sim.x * 0.85 + sim.vx * 0.5 - cam.x) * k; cam.y += (40 + sim.h * 0.25 - cam.y) * (1 - Math.exp(-dt / 0.25));
}
function applyCamera(t) {
  const tilt = S.camTilt * Math.PI / 180, bx = Math.sin(t * 0.21) * 1.6, by = Math.sin(t * 0.17) * 0.8;
  camera.position.set(cam.x + bx, cam.y + D * Math.sin(tilt) + by, D * Math.cos(tilt)); camera.lookAt(cam.x + bx, cam.y, 0);
  sky.position.x = cam.x * 0.97; sun.position.x = 330 + cam.x * 0.97;
}

// ---------------------------------------------------------------- the loop
const sim = new Sim(); const STEP = 1 / 120;
function advance(dt) { if (S.freezeFlip && sim.turnT >= S.turnDur * 0.5) return; sim.update(dt); camStep(sim, dt); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); flyMat.uniforms.uPx.value = renderer.getPixelRatio() * h / 800; }
function renderFrame() {
  const P = applyPose(sim); grassUniforms.uTime.value = sim.time; applyCamera(sim.time);
  for (const s of shafts) s.material.opacity = s.userData.base * (0.65 + 0.35 * Math.sin(sim.time * 0.5 + s.userData.ph));
  renderer.render(scene, camera); return P;
}
addEventListener("resize", () => { resize(); renderFrame(); });
resize();
buildHills(); buildTrees();

// ---------------------------------------------------------------- panel
const body = document.getElementById("body");
const inputs = {};
const styleRow = document.createElement("div"); styleRow.className = "row";
styleRow.innerHTML = `<label>turn style</label><select><option value="card">card flip</option><option value="swing">swing</option></select><span></span>`;
const styleSel = styleRow.querySelector("select"); styleSel.value = S.turnStyle; styleSel.onchange = () => { S.turnStyle = styleSel.value; };
const hd0 = document.createElement("div"); hd0.className = "hd"; hd0.textContent = "Turn"; body.appendChild(hd0); body.appendChild(styleRow);
const frzRow = document.createElement("div"); frzRow.className = "row";
frzRow.innerHTML = `<label>freeze mid-flip</label><input type="checkbox"><span></span>`;
const frz = frzRow.querySelector("input"); frz.onchange = () => { S.freezeFlip = frz.checked; };
for (const row of SLIDERS) {
  if (row[1] === null) { const d = document.createElement("div"); d.className = "hd"; d.textContent = row[0]; body.appendChild(d); continue; }
  const [key, label, min, max, step] = row; const r = document.createElement("div"); r.className = "row";
  r.innerHTML = `<label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${S[key]}"><span>${S[key]}</span>`;
  const inp = r.querySelector("input"), out = r.querySelector("span"); inputs[key] = [inp, out];
  inp.oninput = () => { S[key] = parseFloat(inp.value); out.textContent = S[key]; if (key === "dof") { clearTimeout(dofTimer); dofTimer = setTimeout(() => { buildHills(); buildTrees(); }, 150); } };
  body.appendChild(r);
}
let faceT = 0, dofTimer = 0; body.appendChild(frzRow);
const mkBtn = (label, fn) => { const b = document.createElement("button"); b.textContent = label; b.onclick = fn; body.appendChild(b); return b; };
const box = document.createElement("textarea"); box.readOnly = true;
const settingsJSON = () => JSON.stringify(S);
mkBtn("Poke", () => sim.poke());
mkBtn("Next mood", () => sim.next());
for (const k of Object.keys(MAN.faces)) { if (["idle", "happy", "surprised", "sleepy", "asleep", "laughing"].includes(k) && k !== "sad") continue; mkBtn("show " + k, () => { hashFace = k; clearTimeout(faceT); faceT = setTimeout(() => hashFace = "", 3000); }); }

// ---- tweaking tools: copy (changes only / full), named presets (localStorage), link with settings in the hash, reset to baseline
const applySettings = (o, replaceAll) => { if (replaceAll) Object.assign(S, DEF);
  for (const k in o) if (k in DEF) S[k] = o[k];
  styleSel.value = S.turnStyle; frz.checked = !!S.freezeFlip;
  for (const k in inputs) { inputs[k][0].value = S[k]; inputs[k][1].textContent = S[k]; } buildHills(); buildTrees(); };
const diffSettings = () => { const o = {}; for (const k in DEF) if (S[k] !== DEF[k]) o[k] = S[k]; return o; };
const copyText = (t) => { box.value = t; box.select(); try { navigator.clipboard.writeText(t).catch(() => document.execCommand("copy")); } catch (e) { document.execCommand("copy"); } };
const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (t) => JSON.parse(atob(t.replace(/-/g, "+").replace(/_/g, "/")));
mkBtn("Copy changes", () => copyText(JSON.stringify(diffSettings())));
mkBtn("Copy all", () => copyText(settingsJSON()));
mkBtn("Copy link", () => copyText(location.origin + location.pathname + "#s=" + b64(diffSettings())));
mkBtn("Reset to baseline", () => applySettings({}, true));
const presetRow = document.createElement("div"); presetRow.className = "row"; presetRow.style.gridTemplateColumns = "1fr";
const presetSel = document.createElement("select"); presetRow.appendChild(presetSel); body.appendChild(presetRow);
const PKEY = "rigPresets"; const getPresets = () => { try { return JSON.parse(localStorage.getItem(PKEY) || "{}"); } catch (e) { return {}; } };
const refreshPresets = (sel) => { const p = getPresets(); presetSel.innerHTML = `<option value="">presets...</option>` + Object.keys(p).map(n => `<option>${n}</option>`).join(""); if (sel) presetSel.value = sel; };
const LKEY = "rigLastPreset";
presetSel.onchange = () => { const p = getPresets()[presetSel.value]; if (p) applySettings(p, true); localStorage.setItem(LKEY, presetSel.value); };
const saveTo = (n) => { const p = getPresets(); p[n] = diffSettings(); localStorage.setItem(PKEY, JSON.stringify(p)); localStorage.setItem(LKEY, n); refreshPresets(n); };
const saveBtn = mkBtn("Save", () => { saveTo(presetSel.value || "Default"); saveBtn.textContent = "saved \u2713"; setTimeout(() => saveBtn.textContent = "Save", 1200); });
mkBtn("Save as...", () => { const n = prompt("Preset name?"); if (!n) return; saveTo(n); });
mkBtn("Delete preset", () => { const n = presetSel.value; if (!n) return; const p = getPresets(); delete p[n]; localStorage.setItem(PKEY, JSON.stringify(p)); refreshPresets(); });
refreshPresets();
{ const last = localStorage.getItem(LKEY), p = getPresets();      // re-apply the last used preset, unless a #s= link says otherwise
  if (last && p[last] && !new URLSearchParams(location.hash.slice(1)).has("s")) { applySettings(p[last], true); presetSel.value = last; } }
const help = document.createElement("div"); help.className = "hd"; help.style.textTransform = "none"; help.style.letterSpacing = "0";
help.textContent = "Workflow: tune with the sliders, then Save as... (kept in this browser) or Copy link (the whole tuning in the URL, paste it anywhere). Copy changes gives only what differs from the baseline; Reset to baseline undoes everything.";
body.appendChild(help);
body.appendChild(box); box.value = settingsJSON();
document.getElementById("ph").onclick = () => document.getElementById("panel").classList.toggle("min");
canvas.addEventListener("pointerdown", e => {      // click on the creature (a generous box around it)
  const v = new THREE.Vector3(sim.x, 40 + sim.h, 0).project(camera), r = canvas.getBoundingClientRect();
  const px = (v.x * 0.5 + 0.5) * r.width, py = (-v.y * 0.5 + 0.5) * r.height, s = r.height / 3.2;
  if (Math.abs(e.clientX - r.left - px) < s * 0.55 && Math.abs(e.clientY - r.top - py) < s * 0.75) sim.poke(); });

// ---------------------------------------------------------------- start: #t= fast-forward, #poke= poke time, #film= turn filmstrip
const hash = new URLSearchParams(location.hash.slice(1));
if (hash.has("face")) hashFace = hash.get("face");        // #face=sad etc: force an expression (stills)
if (hash.has("angle")) sim.forceYaw = parseFloat(hash.get("angle")) * Math.PI / 180;
const ff = parseFloat(hash.get("t") || "0"), pk = parseFloat(hash.get("poke") || "-1");
if (hash.has("hidepanel")) document.getElementById("panel").style.display = "none";
if (hash.has("s")) { try { applySettings(unb64(hash.get("s")), true); } catch (e) { console.warn("bad #s=", e); } }
if (hash.has("set")) { try { Object.assign(S, JSON.parse(decodeURIComponent(hash.get("set")))); styleSel.value = S.turnStyle; frz.checked = !!S.freezeFlip; for (const k in inputs) if (k in S) { inputs[k][0].value = S[k]; inputs[k][1].textContent = S[k]; } buildHills(); buildTrees(); } catch (e) { console.warn(e); } }
function runTo(T) { while (sim.time < T - 1e-9) { if (pk >= 0 && sim.time <= pk && sim.time + STEP > pk) sim.poke(); const b = sim.time; advance(STEP); if (sim.time === b) break; } }
if (hash.has("bench")) {     // CPU-side cost of a frame (software GL here, so the GPU part is not representative)
  const gl = renderer.getContext(); const t0 = performance.now(); let n = 0; for (; n < 60; n++) { advance(1 / 60); renderFrame(); } gl.finish();
  document.getElementById("hud").textContent = `bench: ${((performance.now() - t0) / n).toFixed(1)} ms/frame (software GL) draw calls ${renderer.info.render.calls} tris ${renderer.info.render.triangles}`;
} else if (hash.has("film")) {
  // #film=START,SPAN,N : render N frames across SPAN seconds, crop around the creature, tile them
  const [t0, span, n] = hash.get("film").split(",").map(parseFloat); const cols = Math.min(n, 6), rows = Math.ceil(n / cols);
  const cw = 300, ch = 300, out = document.createElement("canvas"); out.width = cw * cols; out.height = ch * rows;
  Object.assign(out.style, { position: "fixed", left: 0, top: 0, zIndex: 9 }); document.body.appendChild(out); const o = out.getContext("2d");
  document.getElementById("panel").style.display = "none"; document.getElementById("hud").style.display = "none";
  runTo(t0);
  for (let i = 0; i < n; i++) { runTo(t0 + span * i / (n - 1)); renderFrame();
    const v = new THREE.Vector3(sim.x, 42 + sim.h, 0).project(camera), pr = renderer.getPixelRatio(), sx = (v.x * 0.5 + 0.5) * canvas.width, sy = (-v.y * 0.5 + 0.5) * canvas.height, sz = 330 * pr * canvas.height / 1100 * 1.6;
    o.drawImage(canvas, sx - sz / 2, sy - sz / 2, sz, sz, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch);
    o.fillStyle = "#fff"; o.font = "bold 14px monospace"; o.fillText((sim.time - t0).toFixed(2) + "s yaw " + sim.yaw.toFixed(2), (i % cols) * cw + 8, Math.floor(i / cols) * ch + 18); }
} else {
  runTo(ff); renderFrame();
  if (!hash.has("t") || hash.has("live")) {
    let acc = 0, last = performance.now(), frames = 0, fpsT = last, ms = 0; const hud = document.getElementById("hud");
    const loop = (now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt; const t1 = performance.now();
      while (acc >= STEP) { advance(STEP); acc -= STEP; } renderFrame(); ms += performance.now() - t1; frames++;
      if (now - fpsT > 500) { hud.textContent = `${(frames * 1000 / (now - fpsT)).toFixed(0)} fps   cpu ${(ms / frames).toFixed(1)} ms/frame   mood ${sim.mood}   turns ${sim.turns}   t ${sim.time.toFixed(1)}`; frames = 0; ms = 0; fpsT = now; }
      requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  } else { document.getElementById("hud").textContent = `still at t=${sim.time.toFixed(2)}s  mood ${sim.mood}`;
    // headless Firefox's screenshot does not include a WebGL canvas, so for stills copy the frame into a plain 2D canvas that sits on top
    const c2 = document.createElement("canvas"); c2.width = canvas.width; c2.height = canvas.height; c2.getContext("2d").drawImage(canvas, 0, 0);
    Object.assign(c2.style, { position: "fixed", inset: 0, width: "100%", height: "100%" }); canvas.after(c2); }
}
window.__sim = sim;
if (hash.has("debug")) { const gl = renderer.getContext(); const px = new Uint8Array(4); gl.readPixels(canvas.width/2|0, canvas.height/2|0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  document.getElementById("hud").textContent = `calls ${renderer.info.render.calls} tris ${renderer.info.render.triangles} glerr ${gl.getError()} px ${px} cam ${camera.position.toArray().map(v=>v.toFixed(0))} size ${canvas.width}x${canvas.height}`; }
