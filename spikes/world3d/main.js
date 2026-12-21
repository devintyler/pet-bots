// THROWAWAY SPIKE: the springy 2D creature (panel B of the motion test) as flat layers in a real 3D world.
// Judge motion and feel, not the drawing. Units: 1 unit = 1 creature unit (the bunny is ~80 tall). y up, z toward the camera.
import * as THREE from "./vendor/three.module.min.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- settings (live, from the panel)
const DEF = {
  earK: 140, earC: 7, armK: 120, armC: 7, tailK: 90, tailC: 5,
  squash: 1.0, anticip: 0.30, hopH: 36, gravity: 430, turnDur: 0.36, walkSpeed: 30, walkYaw: 0.55,
  turnStyle: "card", thick: 6, depth: 1, flipBend: 8, edgeShade: 0.9, flipLift: 3, freezeFlip: false,
  camTilt: 9, camLag: 0.6, dof: 1.0,
};
const S = { ...DEF };
const SLIDERS = [
  ["Springs", null],
  ["earK", "ears stiffness", 20, 400, 5], ["earC", "ears damping", 1, 30, 0.5],
  ["armK", "arms stiffness", 20, 400, 5], ["armC", "arms damping", 1, 30, 0.5],
  ["tailK", "tail stiffness", 20, 400, 5], ["tailC", "tail damping", 1, 30, 0.5],
  ["Body", null],
  ["squash", "squash amount", 0, 2, 0.05], ["anticip", "anticipation (s)", 0.05, 0.7, 0.01],
  ["hopH", "hop height", 10, 90, 1], ["gravity", "gravity", 150, 900, 10],
  ["Walk and turn", null],
  ["walkSpeed", "walk speed", 10, 60, 1], ["turnDur", "flip / turn duration (s)", 0.12, 0.8, 0.01], ["walkYaw", "walk angle (rad)", 0, 1, 0.01],
  ["Paper slab (card flip)", null],
  ["thick", "slab thickness", 1, 16, 0.5], ["depth", "layer depth (x)", 0, 3, 0.05], ["flipBend", "flip bend (deg)", 0, 25, 0.5], ["edgeShade", "edge shade", 0.35, 1, 0.01], ["flipLift", "flip lift", 0, 10, 0.5],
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

const easeInOutBack = (x, c1 = 2.2) => { const  c2 = c1 * 1.525;
  return x < 0.5 ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2 : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (2 * x - 2) + c2) + 2) / 2; };

class Sim {
  constructor() {
    this.time = 0; this.pi = 0; this.pt = 0; this.x = 0; this.vx = 0; this.dir = 1; this.h = 0; this.vh = 0;
    this.sq = new Spring(230, 15);
    this.earL = new Jig(); this.earR = new Jig(); this.armL = new Jig(); this.armR = new Jig(); this.tail = new Jig();
    this.tailLean = new Spring(70, 7); this.tailLean.x = -1; this.tailLean.t = -1;
    this.tip = new Spring(80, 5); this.prevTail = 0;
    this.hop = 0; this.hopT = 0; this.cool = 0; this.blinkIn = 2; this.blink = 0; this.surprise = 0;
    this.parts = []; this.emit = 0; this.rng = 1234567;
    this.flips = 0; this.forceYaw = null; this.yaw = 0; this.turnT = -1; this.turnA = 0; this.turnB = 0; this.midTurned = false; this.headLead = 0.07; this.turns = 0;
  }
  rand() { this.rng = (this.rng * 1664525 + 1013904223) >>> 0; return this.rng / 4294967296; }
  get mood() { return PHASES[this.pi][0]; }
  next() { this.pi = (this.pi + 1) % PHASES.length; this.pt = 0; this.midTurned = false;
    if (this.hop === 1) { this.hop = 0; this.sq.t = 0; }
    if (this.mood === "walk") { const d = this.x > 0 ? -1 : 1; if (d !== this.dir) { if (S.turnStyle === "card") this.startTurn(d); else this.dir = d; } } }
  poke() { if (this.h > 0) return; this.vh = Math.sqrt(2 * S.gravity * S.hopH * 0.55); this.hop = 2; this.sq.x = 0.3 * S.squash; this.sq.v = 0; this.surprise = 0.8;
    for (let i = 0; i < 5; i++) this.parts.push({ type: "spark", x: this.x + (this.rand() - .5) * 20, y: 56 + this.rand() * 16, vx: (this.rand() - .5) * 30, vy: 20 + this.rand() * 20, age: 0, life: .7 }); }
  startTurn(newDir) { this.turnA = this.yaw;
    if (S.turnStyle === "card") { this.flips++; this.turnB = Math.PI * this.flips + (this.flips % 2 ? -1 : 1) * S.walkYaw; }   // always flip the same way round
    else this.turnB = newDir * S.walkYaw;
    this.turnT = 0; this.dir = newDir; this.turns++; this.sq.x = 0.12 * S.squash; this.sq.v = 0; }
  // The turn: wind up a little the wrong way, swing through the front with a back-ease overshoot, settle.
  turnCurve(t) {
    const card = S.turnStyle === "card", T = S.turnDur, a = this.turnA, b = this.turnB, wf = card ? 0.22 : 0.2, pre = a - Math.sign(b - a) * (card ? 0.22 : 0.2);
    if (t < wf * T) return a + (pre - a) * Math.sin((t / (wf * T)) * Math.PI / 2);          // anticipation: a quick counter-twist
    const v = clamp((t - wf * T) / ((1 - wf) * T), 0, 1);
    if (!card) return pre + (b - pre) * easeInOutBack(v, 2.2);
    const sine = (u) => (1 - Math.cos(Math.PI * u)) / 2, ov = 1.06;                          // card: eased swing past the mark by ~6%, then settle
    return pre + (b - pre) * (v < 0.75 ? ov * sine(v / 0.75) : ov - (ov - 1) * sine((v - 0.75) / 0.25));
  }
  headYaw() { return this.turnT >= 0 ? this.turnCurve(Math.min(this.turnT + this.headLead, S.turnDur)) : this.yaw; }
  update(dt) {
    this.time += dt; this.pt += dt; if (this.pt >= PHASES[this.pi][1]) this.next();
    const m = this.mood, pvx = this.vx, pvh = this.vh, pyaw = this.yaw;
    for (const j of [this.earL, this.earR]) j.tune(S.earK, S.earC);
    for (const j of [this.armL, this.armR]) j.tune(S.armK, S.armC);
    this.tail.tune(S.tailK, S.tailC);
    // turning (walk only): at the edge, or once in the middle of each walk so a turn is easy to find
    if (m === "walk" && this.turnT < 0) {
      if (this.midTurned === false && this.pt > 1.7) { this.midTurned = true; this.startTurn(-this.dir); }
      else if (this.x > BOUND - 2 && this.dir > 0) this.startTurn(-1);
      else if (this.x < -BOUND + 2 && this.dir < 0) this.startTurn(1);
    }
    // yaw: keyframed during a turn, otherwise eased toward the mood's angle (walk = three-quarter view, idle = a lazy look-around)
    const card = S.turnStyle === "card";
    if (card && this.turnT < 0 && (this.flips % 2 === 0) !== (this.dir > 0)) this.flips++;     // keep faces and direction in step if the style was switched
    if (!card && this.turnT < 0 && Math.abs(this.yaw) > 1.3) { this.yaw -= Math.round(this.yaw / (2 * Math.PI)) * 2 * Math.PI; this.flips = 0; }
    if (this.forceYaw !== null) { this.yaw = this.forceYaw; this.turnT = -1; }
    else if (this.turnT >= 0) { this.turnT += dt; this.yaw = this.turnCurve(this.turnT); if (this.turnT >= S.turnDur) { this.turnT = -1; this.yaw = this.turnB; } }
    else { const tgt = card ? Math.PI * this.flips + (this.flips % 2 ? -1 : 1) * (m === "walk" ? S.walkYaw : m === "idle" ? 0.2 * Math.sin(this.time * 0.55) : m === "happy" ? 0.12 * Math.sin(this.time * 2) : 0)
      : m === "walk" ? this.dir * S.walkYaw : m === "idle" ? 0.2 * Math.sin(this.time * 0.55) : m === "happy" ? 0.12 * Math.sin(this.time * 2) : 0;
      this.yaw += (tgt - this.yaw) * Math.min(1, dt * 7); }
    // horizontal: stand still while turning
    const tvx = (m === "walk" && this.turnT < 0) ? this.dir * S.walkSpeed : 0;
    this.vx += (tvx - this.vx) * Math.min(1, dt * (this.turnT >= 0 ? 14 : 6)); this.x = clamp(this.x + this.vx * dt, -BOUND - 6, BOUND + 6);
    // hops: crouch (anticipation), launch, fly, land (squash)
    this.cool -= dt;
    if ((m === "hop" || m === "happy") && this.hop === 0 && this.h === 0 && this.cool <= 0) { this.hop = 1; this.hopT = S.anticip; this.sq.t = 0.3 * S.squash; }
    if (this.hop === 1) { this.hopT -= dt; if (this.hopT <= 0) { this.vh = Math.sqrt(2 * S.gravity * S.hopH * (m === "hop" ? 1 : 0.36)); this.hop = 2; this.sq.t = 0; this.sq.x = -0.22 * S.squash; this.sq.v = 0; } }
    if (this.hop === 2 || this.h > 0) { this.vh -= S.gravity * dt; this.h += this.vh * dt;
      if (this.h <= 0) { const imp = -this.vh; this.h = 0; this.vh = 0; this.hop = 0; this.cool = m === "hop" ? 0.35 : 0.2;
        this.sq.x = clamp(imp / 520, 0.05, 0.38) * S.squash; this.sq.v = 0; } }
    if (this.hop !== 1) this.sq.t = (m === "sleepy" ? 0.1 : m === "asleep" ? 0.16 : m === "wake" && this.pt < 0.7 ? -0.16 : 0) * S.squash;
    // secondary motion: changes of velocity (and of facing) kick the loose parts
    const dvx = this.vx - pvx, dvh = this.vh - pvh, dyaw = this.yaw - pyaw;
    const sgn = Math.cos(this.yaw) >= 0 ? 1 : -1, ky = card ? 0.12 : 1;      // springs live in the slab's frame; flip the sign when its back faces the camera
    const kick = (j, g, gy) => { j.lag.v += -dvx * 0.05 * g * sgn - dyaw * gy * ky * sgn; j.flare.v += dvh * 0.032 * g; };
    kick(this.earL, 1.0, 3.0); kick(this.earR, 0.85, 3.4); kick(this.armL, 1.0, 2.2); kick(this.armR, 0.9, 2.6); kick(this.tail, 1.2, 5.0);
    this.sq.step(dt); this.earL.step(dt); this.earR.step(dt); this.armL.step(dt); this.armR.step(dt); this.tail.step(dt);
    this.tailLean.t = card ? -1 : -this.dir; this.tailLean.k = 70; this.tailLean.c = 6; this.tailLean.step(dt);
    // the tail tip lags behind the base (a second segment)
    const base = this.tailAngle(); this.tip.x -= (base - this.prevTail) * 0.7; this.prevTail = base; this.tip.k = S.tailK * 0.8; this.tip.c = S.tailC * 0.9; this.tip.step(dt);
    this.blinkIn -= dt; if (this.blinkIn <= 0) { this.blink = 0.14; this.blinkIn = 2 + this.rand() * 3; } this.blink = Math.max(0, this.blink - dt);
    this.surprise = Math.max(0, this.surprise - dt);
    this.emit -= dt;
    if (m === "happy" && this.emit <= 0) { this.emit = 0.4; this.parts.push({ type: "heart", x: this.x + (this.rand() < .5 ? -1 : 1) * (14 + this.rand() * 8), y: 70, vx: (this.rand() - .5) * 6, vy: 20, age: 0, life: 1.4 }); }
    if (m === "asleep" && this.emit <= 0) { this.emit = 1.0; this.parts.push({ type: "z", x: this.x + 16, y: 66, vx: 6, vy: 10, age: 0, life: 2.2 }); }
    for (const p of this.parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter(p => p.age < p.life);
  }
  wagVal() { const m = this.mood, t = this.time; return m === "happy" ? Math.sin(t * 16) * 0.55 : Math.sin(t * 2.5) * 0.12; }
  tailAngle() { return clamp(this.tailLean.x * (0.5 + this.wagVal() * 0.7) + this.tail.lag.x * -0.9, -1.15, 1.15); }   // canvas convention (cw positive)
  pose() {
    const m = this.mood, t = this.time;
    const breath = m === "asleep" ? Math.sin(t * 1.6) * 0.035 : Math.sin(t * 2.3) * 0.018;
    let eyes = "open";
    if (this.surprise > 0) eyes = "wide"; else if (m === "happy") eyes = "happy"; else if (m === "sleepy") eyes = "half";
    else if (m === "asleep") eyes = "closed"; else if (m === "wake") eyes = this.pt < 0.6 ? "half" : "open"; else if (this.blink > 0) eyes = "closed";
    let mouth = "smile";
    if (this.surprise > 0) mouth = "o"; else if (m === "happy") mouth = "big"; else if (m === "hop") mouth = "open";
    else if (m === "sleepy" || m === "asleep") mouth = "flat"; else if (m === "wake" && this.pt < 1) mouth = "o";
    const walking = m === "walk", step = walking ? Math.sin(t * 11) : 0;
    const sqv = this.sq.x - breath, sy = 1 - sqv + (walking ? Math.sin(t * 22) * 0.02 : 0), sx = 1 + sqv * 0.8;
    const cardM = S.turnStyle === "card", sk = Math.abs(Math.sin(this.yaw)), bend = S.flipBend * Math.PI / 180;
    return { x: this.x, h: this.h + (walking ? Math.abs(step) * 1.4 : 0) + (cardM ? S.flipLift * sk : 0), sx, sy, step, eyes, mouth, moving: walking, card: cardM, sk,
      yaw: this.yaw, headExtra: cardM ? bend * sk : this.headYaw() - this.yaw, feetExtra: cardM ? -bend * 0.6 * sk : 0,
      lean: -this.vx * 0.0028 + (walking ? step * 0.03 : 0) + (cardM ? bend * 0.5 * sk : 0),
      headTilt: (this.earL.lag.x + this.earR.lag.x) * 0.25 + (m === "sleepy" ? 0.18 : m === "asleep" ? 0.3 : 0),
      headDy: m === "asleep" ? 5 : m === "sleepy" ? 3 : 0, blush: m === "happy" || this.surprise > 0, mood: m };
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

// ---- the creature: a thick paper slab. Two mirrored faces back to back (A faces right, B faces left),
// with a coloured paper edge (an extruded rim, real geometry) filling the gap between them.
// Everything is depth-tested here, so thin glued-on pieces (arms, head, ears) hide the edge behind them correctly.
const creature = new THREE.Group();
const lean = new THREE.Group(), yawG = new THREE.Group(), squash = new THREE.Group();
creature.add(lean); lean.add(yawG); yawG.add(squash);        // position -> roll (world) -> yaw about the vertical axis -> squash (in the slab's plane)
const rigs = [], walls = [];
let ORD = 100; const nextOrd = () => ORD++;
const FX = 3.2;                                                // card faces look a little toward their facing side

// body and head get a soft rim shading so they read as rounded paper, not a flat sticker
function shadedEll(g, rx, ry, base, shade) {
  const gr = g.createRadialGradient(-rx * 0.3, -ry * 0.38, rx * 0.1, 0, 0, rx * 1.05);
  gr.addColorStop(0, mixHex(base, "#ffffff", 0.2)); gr.addColorStop(0.55, base); gr.addColorStop(1, shade);
  ell(g, 0, 0, rx, ry, 0, gr, PAL.line, LW);
  g.lineCap = "round"; g.lineWidth = 0.7; g.strokeStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(0, 0, rx * 0.88, ry * 0.88, 0, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
  g.lineWidth = 1.5; g.strokeStyle = "rgba(150,70,50,.22)"; g.beginPath(); g.ellipse(0, 0, rx * 0.9, ry * 0.9, 0, Math.PI * 0.05, Math.PI * 0.5); g.stroke();
}
const mixHex = (a, b, t) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const TEX = {
  tail1: canvasTex(14, 26, g => ell(g, 0, 0, 5.6, 11, 0, PAL.shade, PAL.line, LW)),
  tail2: canvasTex(16, 16, g => ell(g, 0, 0, 6.6, 6.6, 0, PAL.belly, PAL.line, LW)),
  body: canvasTex(44, 40, g => shadedEll(g, 19.5, 17, PAL.body, PAL.shade)),
  belly: canvasTex(26, 24, g => ell(g, 0, 0, 12, 11, 0, PAL.belly)),
  foot: canvasTex(16, 11, g => ell(g, 0, 0, 7, 4.5, 0, PAL.shade, PAL.line, LW)),
  armL: canvasTex(14, 22, g => ell(g, 0, 0, 4.2, 8.5, 0, PAL.body, PAL.line, LW)),
  ear: canvasTex(14, 26, g => { ell(g, 0, 0, 5.2, 11, 0, PAL.body, PAL.line, LW); ell(g, 0, 1, 2.6, 7, 0, PAL.ear); }),
  head: canvasTex(37, 33, g => shadedEll(g, 16.5, 14.5, PAL.body, PAL.shade)),
  blush: canvasTex(8, 6, g => ell(g, 0, 0, 2.8, 1.8, 0, PAL.blush), 20),
};
const eyeDraw = {
  open: g => { ell(g, 0, 0, 2.7, 3.5, 0, PAL.dark); ell(g, 0.9, -1.2, 0.9, 0.9, 0, PAL.white); },
  wide: g => { ell(g, 0, 0, 3.5, 4.55, 0, PAL.dark); ell(g, 1.1, -1.6, 1.2, 1.2, 0, PAL.white); },
  half: g => { ell(g, 0, 0.8, 2.7, 2, 0, PAL.dark); g.beginPath(); g.moveTo(-3.2, -0.4); g.lineTo(3.2, -0.4); g.lineWidth = LW * 1.2; g.strokeStyle = PAL.line; g.stroke(); },
  happy: g => { g.beginPath(); g.arc(0, 1.5, 3, Math.PI * 1.1, Math.PI * 1.9); g.lineWidth = LW * 1.4; g.lineCap = "round"; g.strokeStyle = PAL.dark; g.stroke(); },
  closed: g => { g.beginPath(); g.moveTo(-2.8, 0.6); g.quadraticCurveTo(0, 2.8, 2.8, 0.6); g.lineWidth = LW * 1.3; g.lineCap = "round"; g.strokeStyle = PAL.dark; g.stroke(); },
};
TEX.eye = {}; for (const k in eyeDraw) TEX.eye[k] = canvasTex(10, 11, g => eyeDraw[k](g), 20);
const mDraw = {
  smile: g => { g.beginPath(); g.moveTo(-3, -0.4); g.quadraticCurveTo(-1.5, 1.8, 0, 0); g.quadraticCurveTo(1.5, 1.8, 3, -0.4); g.lineWidth = LW * 1.2; g.lineCap = "round"; g.strokeStyle = PAL.dark; g.stroke(); },
  big: g => { g.beginPath(); g.moveTo(-3.6, -1); g.quadraticCurveTo(0, 5, 3.6, -1); g.closePath(); g.fillStyle = PAL.mouth; g.fill(); g.lineWidth = LW * 1.2; g.lineJoin = "round"; g.strokeStyle = PAL.dark; g.stroke(); },
  open: g => ell(g, 0, 0.6, 2, 2.2, 0, PAL.mouth), o: g => ell(g, 0, 0.6, 2, 2.8, 0, PAL.mouth),
  flat: g => { g.beginPath(); g.moveTo(-2, 0.6); g.lineTo(2, 0.6); g.lineWidth = LW * 1.2; g.lineCap = "round"; g.strokeStyle = PAL.dark; g.stroke(); },
};
TEX.mouth = {}; for (const k in mDraw) TEX.mouth[k] = canvasTex(10, 9, g => mDraw[k](g), 20);

// the paper edge: a ring around an ellipse, unit length along -z, scaled to the slab thickness each frame
const ringCache = new Map();
function ringGeo(rx, ry) {
  const key = rx + "x" + ry; if (ringCache.has(key)) return ringCache.get(key);
  const N = 64, pos = [], nor = [], idx = [];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), nx = c / rx, ny = s / ry, l = Math.hypot(nx, ny);
    pos.push(rx * c, ry * s, 0, rx * c, ry * s, -1); nor.push(nx / l, ny / l, 0, nx / l, ny / l, 0);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  ringCache.set(key, g); return g;
}
// Layered like before: tail behind, body, feet/arms/head glued on in front, face features on top. Painter's algorithm (no depth test),
// so a far arm can drop behind the body and the near arm come in front as the creature turns. Z "relief" values are in units at depth = 1.
function buildRig(isB) {
  const R = { isB, tint: [], zl: [], root: new THREE.Group(), lastEyes: "", lastMouth: "", pieces: [] };
  R.root.scale.z = isB ? -1 : 1; squash.add(R.root);
  let c = 0;
  const Zs = (obj, z) => { obj.position.z = z; R.zl.push([obj, z]); };
  // one piece of paper: a textured face (single-sided) and, on face A, an edge ring that reaches back to face B (or a short ring for thin glued-on pieces)
  const piece = (parent, o) => {
    const base = 100 + c++;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshBasicMaterial({ map: o.map, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    m.position.set(o.x || 0, o.y || 0, 0); Zs(m, o.z || 0); m.renderOrder = base + (isB ? 0.01 : 0); m.frustumCulled = false; parent.add(m); R.tint.push(m.material);
    const p = { base, face: m, wall: null };
    if (!isB && o.rx) {
      const mat = new THREE.MeshLambertMaterial({ color: o.fill, side: THREE.FrontSide, transparent: true, depthTest: false, depthWrite: false });
      const w = new THREE.Mesh(ringGeo(o.rx + 0.45, o.ry + 0.45), mat); w.position.set(m.position.x, m.position.y, 0); Zs(w, o.z || 0); w.renderOrder = base - 0.3; w.frustumCulled = false; parent.add(w);
      p.wall = w; walls.push({ mesh: w, mat, zAbs: o.zAbs, short: o.short, base: new THREE.Color(o.fill) });
    }
    R.pieces.push(p); return p;
  };
  R.tail = new THREE.Group(); R.tail.position.set(-5, 14, 0); Zs(R.tail, -3); R.root.add(R.tail);
  piece(R.tail, { map: TEX.tail1, w: 14, h: 26, y: 9, zAbs: -3, rx: 5.6, ry: 11, fill: PAL.shade });
  R.tail2 = new THREE.Group(); R.tail2.position.set(0, 17, 0); Zs(R.tail2, -0.1); R.tail.add(R.tail2);
  piece(R.tail2, { map: TEX.tail2, w: 16, h: 16, y: 4, zAbs: -3.1, rx: 6.6, ry: 6.6, fill: PAL.belly });
  R.body = piece(R.root, { map: TEX.body, w: 44, h: 40, y: 23, zAbs: 0, rx: 19.5, ry: 17, fill: PAL.body });
  piece(R.root, { map: TEX.belly, w: 26, h: 24, y: 19, z: 0.3 });
  R.feet = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 9, 3, 0); Zs(g, 1.5); R.root.add(g); piece(g, { map: TEX.foot, w: 16, h: 11, zAbs: 1.5, rx: 7, ry: 4.5, fill: PAL.shade }); return g; });
  R.arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 18, 29, 0); Zs(g, 1.6); R.root.add(g);
    const p = piece(g, { map: TEX.armL, w: 14, h: 22, x: s * 2, y: -8, zAbs: 1.6, short: 1.6, rx: 4.2, ry: 8.5, fill: PAL.body }); return { g, s, p }; });
  R.head = new THREE.Group(); R.head.position.set(0, 48, 0); Zs(R.head, 2.5); R.root.add(R.head);
  R.ears = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 10, 11, 0); Zs(g, -1.8); R.head.add(g);
    piece(g, { map: TEX.ear, w: 14, h: 26, y: 8, zAbs: 0.7, rx: 5.2, ry: 11, fill: PAL.body }); return { g, s }; });
  piece(R.head, { map: TEX.head, w: 37, h: 33, zAbs: 2.5, rx: 16.5, ry: 14.5, fill: PAL.body });
  R.eyes = [-1, 1].map(s => piece(R.head, { map: TEX.eye.open, w: 10, h: 11, x: s * 6.6, y: 1.2, z: 2 }).face);
  R.blush = [-1, 1].map(s => piece(R.head, { map: TEX.blush, w: 8, h: 6, x: s * 10.5, y: -3.2, z: 1.0 }).face);
  R.mouth = piece(R.head, { map: TEX.mouth.smile, w: 10, h: 9, y: -5, z: 1.3 }).face;
  rigs.push(R); return R;
}
buildRig(false); buildRig(true);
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
scene.add(new THREE.AmbientLight(0xfff0e0, 2.3)); const key = new THREE.DirectionalLight(0xffd9a0, 1.8); key.position.set(55, 80, 100); scene.add(key);   // light only the paper edge (the faces are unlit)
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
      // warm sun-lit crests, cool shaded flanks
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
const LDIR = new THREE.Vector3(0.55, 0.5, 0.67).normalize();      // warm key light: from the right, above, in front
function applyPose(sim) {
  const P = sim.pose(), T = S.thick, card = P.card;
  creature.position.set(P.x, P.h, 0); lean.rotation.z = P.lean; yawG.rotation.y = P.yaw; squash.scale.set(P.sx, P.sy, 1);
  const dep = S.depth, fxw = card ? 5.5 * Math.sin(P.yaw) * Math.abs(Math.cos(P.yaw)) ** 0.5 : 0;      // face features wrap round the head toward the facing side
  for (const w of walls) { w.mesh.scale.z = w.short ?? (T + 2 * w.zAbs * dep); w.mat.color.copy(w.base).multiplyScalar(S.edgeShade); }
  for (const R of rigs) {
    const sg = R.isB ? -1 : 1;                                       // face B is face A mirrored through the slab's middle
    R.root.position.z = sg * T / 2;
    for (const [o, z] of R.zl) o.position.z = z * dep;
    const nl = Math.max(0, Math.sin(P.yaw) * sg * LDIR.x + Math.cos(P.yaw) * sg * LDIR.z), lit = 0.84 + 0.2 * nl;   // paper faces catch the light by angle
    for (const m of R.tint) m.color.setRGB(lit, lit * 0.97, lit * 0.92);
    R.head.position.y = 48 - P.headDy; R.head.rotation.y = sg * P.headExtra; R.head.rotation.z = -P.headTilt;
    [[sim.earL, R.ears[0]], [sim.earR, R.ears[1]]].forEach(([j, e]) => e.g.rotation.z = -(e.s * (0.28 + j.flare.x * 1.3) + j.lag.x * 1.3));
    [[sim.armL, R.arms[0]], [sim.armR, R.arms[1]]].forEach(([j, a]) => a.g.rotation.z = -(a.s * (0.35 + j.flare.x * 1.1) + j.lag.x * 0.9 + (P.moving ? a.s * P.step * 0.4 : 0)));
    R.tail.position.x = sim.tailLean.x * (card ? 5 : 3); R.tail.rotation.z = -sim.tailAngle(); R.tail2.rotation.z = -sim.tip.x * 1.2;
    R.feet[0].position.y = 3 + (P.moving ? Math.max(0, P.step) * 3 : 0); R.feet[1].position.y = 3 + (P.moving ? Math.max(0, -P.step) * 3 : 0);
    R.feet.forEach(f => f.rotation.y = sg * P.feetExtra);
    // the far arm drops behind the body, the near arm comes in front (flips as the creature turns)
    for (const a of R.arms) { const far = a.s * Math.sin(P.yaw) > 0.04, b = far ? R.body.base - 0.6 : a.p.base; a.p.face.renderOrder = b + (R.isB ? 0.01 : 0); if (a.p.wall) a.p.wall.renderOrder = b - 0.3; }
    if (P.eyes !== R.lastEyes) { R.lastEyes = P.eyes; for (const e of R.eyes) e.material.map = TEX.eye[P.eyes]; }
    if (P.mouth !== R.lastMouth) { R.lastMouth = P.mouth; R.mouth.material.map = TEX.mouth[P.mouth]; }
    const faceOn = !card || Math.abs(Math.cos(P.yaw)) > 0.12; R.eyes.forEach(e => e.visible = faceOn); R.mouth.visible = faceOn;
    R.eyes.forEach((e, i) => e.position.x = (i ? 1 : -1) * 6.6 + fxw); R.blush.forEach((b, i) => { b.position.x = (i ? 1 : -1) * 10.5 + fxw * 1.15; b.visible = P.blush && faceOn; }); R.mouth.position.x = fxw;
  }
  // soft shadow: responds to height, and thins to a line (stretching along the ground) when the slab is edge-on
  const hh = clamp(1 - P.h / 80, 0.3, 1), wFull = 46 * (0.9 + 0.1 * P.sx) * hh;
  shadow.position.x = P.x; shadow.material.opacity = 0.35 + 0.65 * hh;
  if (card) shadow.scale.set(Math.max(T + 3, wFull * Math.abs(Math.cos(P.yaw))), 22 * hh * (1 + 0.5 * P.sk), 1); else shadow.scale.set(wFull, 22 * hh, 1);
  backGlow.position.set(P.x, 46 + P.h * 0.5, -40);
  grassUniforms.uCre.value.set(P.x, P.h, 0);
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
let dofTimer = 0; body.appendChild(frzRow);
const mkBtn = (label, fn) => { const b = document.createElement("button"); b.textContent = label; b.onclick = fn; body.appendChild(b); return b; };
const box = document.createElement("textarea"); box.readOnly = true;
const settingsJSON = () => JSON.stringify(S);
mkBtn("Poke", () => sim.poke());
mkBtn("Next mood", () => sim.next());
mkBtn("Copy settings", () => { box.value = settingsJSON(); box.select();
  const done = () => { }; try { navigator.clipboard.writeText(box.value).then(done, () => document.execCommand("copy")); } catch (e) { document.execCommand("copy"); } });
mkBtn("Reset", () => { Object.assign(S, DEF); styleSel.value = S.turnStyle; frz.checked = S.freezeFlip; for (const k in inputs) { inputs[k][0].value = S[k]; inputs[k][1].textContent = S[k]; } buildHills(); buildTrees(); });
body.appendChild(box); box.value = settingsJSON();
document.getElementById("ph").onclick = () => document.getElementById("panel").classList.toggle("min");
canvas.addEventListener("pointerdown", e => {      // click on the creature (a generous box around it)
  const v = new THREE.Vector3(sim.x, 40 + sim.h, 0).project(camera), r = canvas.getBoundingClientRect();
  const px = (v.x * 0.5 + 0.5) * r.width, py = (-v.y * 0.5 + 0.5) * r.height, s = r.height / 3.2;
  if (Math.abs(e.clientX - r.left - px) < s * 0.55 && Math.abs(e.clientY - r.top - py) < s * 0.75) sim.poke(); });

// ---------------------------------------------------------------- start: #t= fast-forward, #poke= poke time, #film= turn filmstrip
const hash = new URLSearchParams(location.hash.slice(1));
if (hash.has("angle")) sim.forceYaw = parseFloat(hash.get("angle")) * Math.PI / 180;
const ff = parseFloat(hash.get("t") || "0"), pk = parseFloat(hash.get("poke") || "-1");
if (hash.has("hidepanel")) document.getElementById("panel").style.display = "none";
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
    const v = new THREE.Vector3(sim.x, 48 + sim.h, 0).project(camera), pr = renderer.getPixelRatio(), sx = (v.x * 0.5 + 0.5) * canvas.width, sy = (-v.y * 0.5 + 0.5) * canvas.height, sz = 330 * pr * canvas.height / 1100 * 2.1;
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
