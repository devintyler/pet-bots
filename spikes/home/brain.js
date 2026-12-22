// Behaviour (scripted, no model) on top of the rig spike's simulation. The springs, hop, card flip and pose() are the
// rig's code; what is new is WHERE the creature is (a walk-map route) and WHAT it feels like doing there.
import { route } from "./walkmap.js";
import { inPatch } from "./terrain.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Spring {
  constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; this.t = 0; }
  step(dt) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } }
}
class Jig { constructor() { this.lag = new Spring(100, 7); this.flare = new Spring(140, 8); }
  tune(k, c) { this.lag.k = k; this.lag.c = c; this.flare.k = k * 1.3; this.flare.c = c * 1.1; }
  step(dt) { this.lag.step(dt); this.flare.step(dt); } }
const easeInOutBack = (x) => { const c1 = 2.2, c2 = c1 * 1.525; return x < 0.5 ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2 : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (2 * x - 2) + c2) + 2) / 2; };

// how much each kind of place appeals
const WEIGHT = { play: 3, water: 3.4, look: 2.4, watch: 1.6, sleep: 0.45, roost: 1, shop: 1, shelf: 1, gift: 1, portal: 0.5, farewell: 0.6, roam: 6 };
const DOING = { look: "having a look", watch: "watching the motes", play: "playing", water: "splashing", sleep: "sleeping", roost: "sitting by the eggs", shop: "looking at the shop", shelf: "admiring the shelf", gift: "at the gift spot", portal: "off to the pocket", farewell: "waving goodbye" };

export class Creature {
  constructor(id, index, S, world, seed) {
    Object.assign(this, { id, index, S, world, rngState: seed >>> 0 });
    this.time = 0; this.pt = 0; this.mood = "idle"; this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.spd = 0; this.dir = 1; this.h = 0; this.vh = 0;
    this.sq = new Spring(230, 15); this.armL = new Jig(); this.armR = new Jig(); this.ax = 0; this.headLean = new Spring(55, 8);
    this.jsway = new Spring(110, 4.5); this.jbob = new Spring(110, 4.5); this.jbob2 = new Spring(70, 4);
    this.seat = new Spring(150, 13); this.sitting = false;          // 0 standing .. 1 sitting, with a soft bounce
    this.hop = 0; this.hopT = 0; this.cool = 0; this.blinkIn = 2; this.blink = 0; this.surprise = 0; this.parts = []; this.emit = 0;
    this.faceDir = 1; this.forceYaw = null; this.th = 0; this.flipF = 0; this.yaw = 0; this.turnT = -1; this.turnA = 0; this.turnB = 0; this.headLead = 0.07;
    // world state
    this.lie = 0; this.ignored = 0; this.settle = 0; this.node = null; this.steps = []; this.seg = null; this.goal = null; this.acts = []; this.act = null; this.sit = false; this.vanish = 0; this.moving = false; this.doing = "looking around"; this.meet = null; this.lastZone = null; this.zFar = 0;
    this.roam = null; this.strolls = 0; this.strolling = null;       // open patches: which one, moves left in it, the move under way
  }
  rand() { this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0; return this.rngState / 4294967296; }
  place(nodeId) { const n = this.world.nodes[nodeId]; this.node = nodeId; this.x = n.x; this.y = n.y; this.z = n.z; this.steps = []; this.seg = null; this.acts = []; this.act = null; this.goal = null; this.sitting = false; this.roam = null; this.strolls = 0; this.strolling = null; }
  setMood(m) { if (m !== this.mood) { this.mood = m; this.pt = 0; } }

  // ---- deciding
  choose() {
    const busy = new Set(this.world.creatures.filter(c => c !== this && c.goal).map(c => c.goal.id));
    if (this.ignored > this.world.ignoreAfter) return this.bedtime(busy);
    const other = this.world.creatures.find(c => c !== this);
    // sometimes just go and see what the other one is up to (this is what makes meetings happen)
    if (other && other.vanish === 0 && this.rand() < 0.05 + 0.45 * this.world.together) {
      // out in the open: go and stand beside it
      const p = other.goal?.patch || (other.roam && (other.node === null || other.strolls > 0) && inPatch(other.roam, other.x, other.z) ? other.roam : null);
      if (p) { this.goZone({ ...this.patchZone(p), beside: other }); return; }
      const n = other.seg ? other.seg.to : other.node; if (n && this.goTo(n)) { this.goal = null; this.strolls = 0; this.doing = "visiting the " + other.id; return; }
    }
    const zones = [...this.world.scene.zones, ...this.world.scene.patches.map(p => this.patchZone(p))].filter(z => !busy.has(z.id) && z.id !== this.lastZone);
    const w = zones.map(z => { const n = this.world.nodes[z.at]; return WEIGHT[z.type] / (1 + Math.abs(n.x - this.x) / 900); });   // nearer is a bit likelier
    let pick = this.rand() * w.reduce((a, b) => a + b, 0), i = 0; while (pick > w[i] && i < zones.length - 1) pick -= w[i++];
    this.goZone(zones[i]);
  }
  // nobody has looked at it for a while: find a free bed, or lie down right here
  bedtime(busy) {
    this.ignored = 0;
    const beds = this.world.scene.zones.filter(z => z.type === "sleep" && !busy.has(z.id));
    if (!beds.length) { this.goal = null; this.doing = "sleepy: no free bed, lying down here"; this.acts = this.sleepActs(); return; }
    const d = (z) => Math.abs(this.world.nodes[z.at].x - this.x);
    this.goZone(beds.sort((a, b) => d(a) - d(b))[0]);
  }
  sleepActs() { return [["sleepy", 2.5], ["asleep", 16 + this.rand() * 10, { lie: true }], ["wake", 1.8], ["idle", 1]]; }
  // the owner clicked it: it gets up
  wakeUp() {
    this.ignored = 0;
    if (this.act?.lie || this.mood === "sleepy" || this.mood === "asleep") { this.act = null; this.acts = [["wake", 1.6], ["happy", 1.6]]; this.doing = "getting up"; }
    else if (this.vanish === 0 && !this.seg) this.poke();
  }
  goZone(z) { if (this.goTo(z.at)) { this.goal = z; this.lastZone = z.id; this.strolls = 0; this.strolling = null; this.doing = "going to: " + z.label; if (this.steps.length === 0) this.arrive(); } }
  goTo(nodeId) {
    if (this.node) { const steps = route(this.world.nodes, this.node, nodeId); if (!steps) return false; this.steps = steps; return true; }
    // standing free in a patch: leave by whichever of its path points makes the whole trip shortest
    let best = null;
    for (const gate of this.roam.gates) {
      const steps = route(this.world.nodes, gate, nodeId); if (!steps) continue;
      const g = this.world.nodes[gate]; let cost = Math.hypot(g.x - this.x, g.z - this.z), last = g;
      for (const s of steps) { const n = this.world.nodes[s.to]; cost += Math.hypot(n.x - last.x, n.y - last.y, n.z - last.z); last = n; }
      if (!best || cost < best.cost) best = { cost, gate, g, steps };
    }
    if (!best) return false;
    const out = this.curve(this.roam, best.g); out[out.length - 1] = { ...out[out.length - 1], to: best.gate };      // the last bit lands on the path point
    this.steps = [...out, ...best.steps]; return true;
  }

  // ---- open patches
  // a patch as a destination: walk the paths to its nearest path point, then wander off them
  patchZone(p) {
    const d = (id) => Math.abs(this.world.nodes[id].x - this.x);
    return { id: "patch:" + p.id, type: "roam", label: p.label, patch: p, at: p.gates.reduce((a, b) => d(b) < d(a) ? b : a) };
  }
  // A gently bent line to a point in the patch, as short straight steps. The facing is decided once for the whole move, and
  // only if it goes clearly sideways: heading mostly toward or away from the camera keeps the last facing (no flicker).
  curve(p, to, opts = {}) {
    const a = { x: this.x, z: this.z }, dx = to.x - a.x, dz = to.z - a.z, bend = (this.rand() - 0.5) * 0.6;
    const cx = a.x + dx / 2 - dz * bend, cz = a.z + dz / 2 + dx * bend;
    const at = (u, qx, qz) => ({ x: (1 - u) * (1 - u) * a.x + 2 * u * (1 - u) * qx + u * u * to.x, z: (1 - u) * (1 - u) * a.z + 2 * u * (1 - u) * qz + u * u * to.z });
    let pts = Array.from({ length: 10 }, (_, i) => at((i + 1) / 10, cx, cz));
    if (!pts.every(q => inPatch(p, q.x, q.z))) pts = pts.map((_, i) => at((i + 1) / 10, a.x + dx / 2, a.z + dz / 2));       // too bendy for the patch: straight
    const dir = Math.abs(dx) > 30 && Math.abs(dx) > 0.5 * Math.abs(dz) ? Math.sign(dx) : 0;
    return pts.map(q => ({ to: null, type: "free", pt: { x: q.x, y: p.ground(q.x), z: q.z }, dir, ...opts }));
  }
  // personal space: far enough apart sideways, or one well behind the other
  crowds(x, z, o, gapX = 85, gapZ = 75) { return Math.abs(x - o.x) < gapX && Math.abs(z - o.z) < gapZ; }
  crowded() { return this.world.creatures.some(o => o !== this && o.vanish === 0 && !o.moving && this.crowds(this.x, this.z, o, o.lie > 0.5 ? 85 : 68, 60)); }
  canWait(o) { return o.node === null && !o.act?.lie && !["sleepy", "asleep", "wake"].includes(o.mood) && !o.meet; }
  stroll() {
    const p = this.roam, others = this.world.creatures.filter(c => c !== this && c.vanish === 0).flatMap(c => c.strolling ? [c, c.strolling.to] : [c]);
    const beside = this.goal?.beside;
    let to = null;
    if (beside && inPatch(p, beside.x, beside.z)) {       // next to the other one, on the side we come from if there is room
      const side = Math.sign(this.x - beside.x) || 1;
      to = [side, -side].map(s => ({ x: beside.x + s * 82, z: beside.z + 4 })).find(q => inPatch(p, q.x, q.z)) || null;
    }
    const meet = !!to;
    if (meet && this.canWait(beside)) { beside.steps = beside.steps.filter(s => s.type !== "free"); beside.strolling = null; beside.act = null; beside.acts = [["idle", 15, { sit: beside.sitting }]]; }   // it waits for us
    for (let i = 0; !to && i < 40; i++) {
      const q = { x: p.cx + (this.rand() * 2 - 1) * p.rx, z: p.cz + (this.rand() * 2 - 1) * p.rz };
      if (inPatch(p, q.x, q.z, 3) && Math.hypot(q.x - this.x, q.z - this.z) > 55 && !others.some(o => this.crowds(q.x, q.z, o))) to = q;
    }
    if (!to) { this.acts = [["idle", 2 + this.rand() * 3]]; return; }
    this.strolling = { to, meet: meet ? beside : null };
    this.steps = this.curve(p, to, { yields: !meet });
    this.doing = meet ? "coming over to the " + beside.id : "wandering: " + p.label;
    if (this.goal) this.goal.beside = null;
  }
  // at the end of a move: stand, sit, lie down or play a while
  rest() {
    const { meet } = this.strolling; this.strolling = null;
    const r = this.rand(), n = () => this.rand() * 3;
    if (!meet && this.crowded()) { this.strolls = Math.max(1, this.strolls); this.acts = [["idle", 0.7]]; return; }   // too close: a beat, then move on
    if (meet && this.crowds(this.x, this.z, meet, 130, 50) && !this.crowds(this.x, this.z, meet, 60, 50) && (!meet.seg || meet.seg.type === "free")) {
      this.face(Math.sign(meet.x - this.x) || this.dir); this.doing = "side by side with the " + meet.id;
      this.acts = [["idle", 5 + n(), { sit: !this.inWater }], ["happy", 1.5]];
      if (this.canWait(meet)) { meet.seg = null;                                                    // the other one turns to it and stays
        meet.doing = "side by side with the " + this.id; meet.face(Math.sign(this.x - meet.x) || meet.dir); meet.steps = []; meet.strolling = null; meet.act = null; meet.acts = [["idle", 5 + n(), { sit: !meet.inWater }], ["happy", 1.5]]; }
      return;
    }
    if (this.inWater) this.acts = r < 0.3 ? [["hop", 1.6], ["idle", 1 + n()]] : r < 0.45 ? [["happy", 1.8]] : [["idle", 0.6 + n()]];
    else if (r < 0.1) this.acts = [["sleepy", 2], ["asleep", 9 + n() * 2, { lie: true }], ["wake", 1.6]];
    else if (r < 0.42) this.acts = [["idle", 4 + n(), { sit: true }]];
    else if (r < 0.48) this.acts = [["idle", 3 + n(), { sit: true }], ["sleepy", 2.5], ...(this.rand() < 0.5 ? [["asleep", 8 + n(), { lie: true }], ["wake", 1.6]] : [["idle", 2, { sit: true }]])];
    else if (r < 0.58) this.acts = [["happy", 1.8], ["idle", 1]];
    else this.acts = [["idle", 0.8 + n()]];
  }

  // what to do on arrival: a short list of [mood, seconds, options]
  arrive() {
    const z = this.goal, r = () => this.rand();
    if (this.strolling) return this.rest();
    if (!z) { this.acts = [["idle", 1.5 + r() * 2]]; return; }
    // if this place is in an open patch, wander about it for a while afterwards
    const p = z.patch || this.world.scene.patches.find(p => inPatch(p, this.x, this.z) && Math.abs(this.y - p.ground(this.x)) < 8);
    if (p && z.type !== "sleep" && z.type !== "portal") { this.roam = p; this.strolls = z.type === "roam" ? 3 + Math.floor(r() * 4) : 1 + Math.floor(r() * 3); }
    if (p && this.strolls && this.crowded()) { this.acts = [["idle", 0.7]]; return; }          // the spot is taken: make room
    if (z.type === "roam") { this.acts = []; return; }
    this.doing = DOING[z.type];
    const A = {
      play: r() < 0.2 ? [["idle", 2], ["sleepy", 2.5], ["asleep", 5, {}], ["wake", 1.4]] : [["happy", 2.4], ["hop", 2 + r()], ["idle", 1.5]],     // sometimes it dozes off standing
      water: [["idle", 1], ["hop", 2.4], ["idle", 2 + r() * 2], ["happy", 2.2], ["hop", 1.6], ["idle", 2]],
      look: [["idle", 3 + r() * 3], ["hop", 0.9], ["idle", 2 + r() * 2, { sit: true }]],
      watch: [["idle", 7 + r() * 6, { sit: true }], ...(r() < 0.5 ? [["happy", 1.4]] : [["sleepy", 2], ["asleep", 5], ["wake", 1.4]])],
      sleep: this.sleepActs(),
      roost: [["idle", 6 + r() * 3, { sit: true }], ["happy", 1.5]],
      shop: [["idle", 4 + r() * 2], ["hop", 1.2]],
      shelf: [["idle", 4 + r() * 2], ["happy", 1.6]],
      gift: [["idle", 1.2], ["happy", 3]],
      portal: [["idle", 0.8], ["hop", 1], ["idle", 0.6, { vanish: 1 }], ["idle", 7 + r() * 8, { gone: true }], ["happy", 2, { vanish: -1 }]],
      farewell: [["idle", 1], ["happy", 3.5], ["idle", 2]],
    };
    this.acts = A[z.type];
  }

  // ---- turning and hopping (rig code, with the direction coming from the route)
  startTurn(newDir) {
    const S = this.S;
    if (S.turnStyle === "card") { this.turnA = this.dir > 0 ? this.yaw : this.yaw + Math.PI; this.turnB = newDir > 0 ? S.walkYaw : Math.PI - S.walkYaw; }
    else { this.turnA = this.yaw; this.turnB = newDir * S.walkYaw; }
    this.turnT = 0; this.dir = newDir; this.sq.x = 0.12 * S.squash; this.sq.v = 0; this.jsway.v += this.dir * 1.2;
  }
  turnCurve(t) {
    const card = this.S.turnStyle === "card", T = this.S.turnDur, a = this.turnA, b = this.turnB, wf = card ? 0.22 : 0.2, pre = a - Math.sign(b - a || 1) * (card ? 0.22 : 0.2);
    if (t < wf * T) return a + (pre - a) * Math.sin((t / (wf * T)) * Math.PI / 2);
    const v = clamp((t - wf * T) / ((1 - wf) * T), 0, 1);
    if (!card) return pre + (b - pre) * easeInOutBack(v);
    const sine = (u) => (1 - Math.cos(Math.PI * u)) / 2, ov = 1.06;
    return pre + (b - pre) * (v < 0.75 ? ov * sine(v / 0.75) : ov - (ov - 1) * sine((v - 0.75) / 0.25));
  }
  headExtra() { if (this.turnT < 0) return 0; const T = this.S.turnDur; return clamp(this.turnCurve(Math.min(this.turnT + this.headLead, T)) - this.turnCurve(Math.min(this.turnT, T)), -0.6, 0.6); }
  face(dir) { if (dir !== this.dir && this.turnT < 0 && this.seat.x < 0.15) this.startTurn(dir); }      // never turns while seated
  launch(height) { const S = this.S; this.vh = Math.sqrt(2 * S.gravity * height); this.hop = 2; this.sq.t = 0; this.sq.x = -0.22 * S.squash; this.sq.v = 0; this.jbob.v += 4.5; this.jbob2.v += 2.5; }
  poke() { if (this.h > 0 || this.hop) return; this.launch(this.S.hopH * 0.55); this.surprise = 0.8; this.sitting = false; if (this.act?.sit) this.act = null;
    for (let i = 0; i < 5; i++) this.spawn("spark", (this.rand() - .5) * 20, 56 + this.rand() * 16, (this.rand() - .5) * 30, 20 + this.rand() * 20, 0.7); }
  spawn(type, dx, dy, vx, vy, life) { this.parts.push({ type, x: this.x + dx, y: this.y + dy, z: this.z, vx, vy, age: 0, life }); }
  splash(n) { for (let i = 0; i < n; i++) this.spawn("drop", (this.rand() - .5) * 46, -this.y + 3, (this.rand() - .5) * 70, 40 + this.rand() * 50, 0.55); }
  get water() { return this.world.scene.waters.find(w => this.x > w.x0 && this.x < w.x1 && this.z > w.z0 && this.z < w.z1 && this.y < w.level - 1.5); }
  get inWater() { return !!this.water; }

  // where is the route heading horizontally? Look a little ahead so a kink in the path does not flip the card twice.
  aheadDir() {
    let dx = this.seg.b.x - this.x, last = this.seg.b;
    for (const s of this.steps) {
      const n = s.pt || this.world.nodes[s.to], step = n.x - last.x;
      if (Math.abs(dx) >= 40 || s.type === "hop" || step * dx < 0) break;
      dx += step; last = n;
    }
    return Math.abs(dx) < 14 ? this.dir : Math.sign(dx);
  }

  // ---- movement along the route. Returns true while there is somewhere to go.
  travel(dt) {
    if (this.settle > 0) { this.settle -= dt; this.setMood("idle"); return true; }         // stay put a moment after landing
    if (!this.seg) {
      if (!this.steps.length) return false;
      const s = this.steps.shift(), a = this.node ? this.world.nodes[this.node] : { x: this.x, y: this.y, z: this.z }, b = s.pt || this.world.nodes[s.to];
      this.seg = { to: s.to, type: s.type, dir: s.dir, yields: s.yields, a, b, len: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), d: 0 };
      if (s.type === "hop") { const H = this.S.hopH * 0.55 + Math.abs(b.y - a.y) * 0.45; this.seg.H = H; this.seg.wait = this.S.anticip; this.seg.air = false; }
    }
    const g = this.seg, a = g.a, b = g.b, S = this.S;
    if (g.type === "hop") {
      this.setMood("hop");
      if (!g.air) {
        if (Math.abs(b.x - a.x) > 8) this.face(Math.sign(b.x - a.x));
        if (this.turnT >= 0) return true;
        this.hop = 1; this.sq.t = 0.3 * S.squash; g.wait -= dt;
        if (g.wait <= 0) { g.air = true; g.t = 0; const vh = Math.sqrt(2 * S.gravity * g.H); g.T = 2 * vh / S.gravity; if (this.inWater) this.splash(10); this.launch(g.H); }
      } else {
        g.t += dt; const u = Math.min(1, g.t / g.T);
        this.x = a.x + (b.x - a.x) * u; this.y = a.y + (b.y - a.y) * u; this.z = a.z + (b.z - a.z) * u;
        if (u >= 1 && this.h <= 0) { this.node = g.to; this.seg = null; this.settle = 0.45; if (this.inWater) this.splash(16); }
      }
      return true;
    }
    this.setMood("walk");
    if (g.type !== "free") this.face(this.aheadDir()); else if (g.dir) this.face(g.dir);
    if (this.turnT >= 0) return true;                                                     // stand still while the card turns
    // about to walk into the other one: stop here instead
    if (g.yields && this.world.creatures.some(o => o !== this && o.vanish === 0 && this.crowds(g.b.x, g.b.z, o, 70, 55) && Math.hypot(o.x - g.b.x, o.z - g.b.z) < Math.hypot(o.x - this.x, o.z - this.z))) {
      this.node = null; this.seg = null; this.steps = []; return true; }
    g.d += this.spd * dt;
    const u = g.len ? Math.min(1, g.d / g.len) : 1;
    this.x = a.x + (b.x - a.x) * u; this.y = a.y + (b.y - a.y) * u; this.z = a.z + (b.z - a.z) * u; this.moving = true;
    if (u >= 1) { this.node = g.to; this.seg = null;
      if (g.type === "walk" && this.steps.length && !this.inWater && this.rand() < 0.05) this.acts = [["idle", 1 + this.rand() * 2]]; }   // stop to take in the view
    return true;
  }

  think(dt) {
    this.moving = false;
    if (this.meet) return;                                  // the meeting (below) is in charge
    // ignored for too long: drop what it was doing at the next point where it can, and go to bed
    if (this.ignored > this.world.ignoreAfter && !this.seg && this.settle <= 0 && this.vanish === 0 && !this.act?.lie && !this.acts.some(a => a[2]?.lie) && this.goal?.type !== "sleep" && this.goal?.type !== "portal") {
      this.steps = []; this.acts = []; this.act = null; this.goal = null; this.strolls = 0; this.strolling = null; this.bedtime(new Set(this.world.creatures.filter(c => c !== this && c.goal).map(c => c.goal.id))); }
    if (this.act) {
      this.act.left -= dt; if (this.act.left > 0) return;
      this.act = null;
    }
    if (this.acts.length && !(this.seg && this.seg.type === "hop")) {
      const [nextMood, , next = {}] = this.acts[0];
      // getting sleepy or lying down can happen from sitting; anything else stands up first, smoothly
      const stay = !!next.sit || (this.sitting && (nextMood === "sleepy" || nextMood === "asleep"));
      if (next.sit && this.turnT >= 0) return;                                         // finish turning, then sit
      this.sitting = stay;
      if (!stay && this.seat.x > 0.15 && this.lie < 0.5) { this.setMood("idle"); return; }
      const [mood, secs, o = {}] = this.acts.shift();
      this.act = { left: o.gone || o.vanish || o.lie || mood === "sleepy" || mood === "wake" ? secs : secs / this.world.tempo, ...o };       // the pace slider
      this.setMood(mood);
      return;
    }
    this.sitting = false;
    if (this.seat.x > 0.15) { this.setMood("idle"); return; }                            // stand up before walking off
    if (this.travel(dt)) { if (!this.steps.length && !this.seg && this.settle <= 0) this.arrive(); return; }      // after a last hop: arrive once, when settled
    if (this.strolls > 0) { this.strolls--; this.setMood("idle"); this.stroll(); return; }
    this.goal = null; this.setMood("idle"); this.choose();
  }

  update(dt) {
    const S = this.S;
    this.time += dt; this.dtLast = dt; this.pt += dt;
    const pvx = this.vx, pvh = this.vh, pyaw = this.yaw, px = this.x;
    const seatWas = this.seat.x; this.seat.t = this.sitting ? 1 : 0; this.seat.step(dt);
    if (seatWas < 0.85 && this.seat.x >= 0.85) { this.jbob.v -= 3; this.jbob2.v -= 2; this.jsway.v += (this.rand() - 0.5) * 2.5; this.sq.v += 0.7; }     // bottom hits the ground
    this.ignored += dt; this.lie = clamp(this.lie + (this.act?.lie ? dt : -dt) / 0.5, 0, 1);             // half a second to lie down or get up
    for (const j of [this.armL, this.armR]) j.tune(S.armK, S.armC);
    this.jsway.k = S.jellyK; this.jsway.c = S.jellyC; this.jbob.k = S.jellyK; this.jbob.c = S.jellyC; this.jbob2.k = S.jellyK * 0.6; this.jbob2.c = S.jellyC * 0.9;
    const wantSpeed = this.mood === "walk" && this.turnT < 0 ? S.walkSpeed * this.world.pace * (this.inWater ? 0.65 : 1) : 0;
    this.spd += (wantSpeed - this.spd) * Math.min(1, dt * (this.turnT >= 0 ? 14 : 6));
    this.think(dt);
    const m = this.mood;
    this.vanish = clamp(this.vanish + (this.act?.vanish || 0) * dt * 1.8, 0, 1); if (this.act?.gone) this.vanish = 1;
    if (this.act?.vanish && this.vanish > 0.05 && this.vanish < 0.95 && this.rand() < dt * 20) this.spawn("spark", (this.rand() - .5) * 50, 20 + this.rand() * 60, 0, 30, 0.7);
    // yaw
    if (this.turnT >= 0) { this.turnT += dt; const done = this.turnT >= S.turnDur;
      if (S.turnStyle === "card") { this.th = done ? this.turnB : this.turnCurve(this.turnT); this.yaw = this.th < Math.PI / 2 ? this.th : this.th - Math.PI; this.faceDir = this.th < Math.PI / 2 ? 1 : -1;
        this.flipF = done ? 0 : Math.sin(Math.PI * clamp((this.th - this.turnA) / (this.turnB - this.turnA), 0, 1)); }
      else this.yaw = done ? this.turnB : this.turnCurve(this.turnT);
      if (done) { this.turnT = -1; this.faceDir = this.dir; this.flipF = 0; this.yaw = this.dir * S.walkYaw; } }
    else { const tgt = m === "walk" ? this.dir * S.walkYaw : m === "idle" ? 0.2 * Math.sin(this.time * 0.55) * (1 - clamp(this.seat.x, 0, 0.8)) : m === "happy" ? 0.12 * Math.sin(this.time * 2) : 0;
      this.yaw += (tgt - this.yaw) * Math.min(1, dt * 7); }
    // The springs and the lean were tuned for walking. A long jump travels many times faster, and feeding that speed in
    // made the body rock wildly at take-off and landing, so what the springs feel is capped at about walking speed.
    const vmax = S.walkSpeed * this.world.pace * 1.15;
    this.vx += (clamp((this.x - px) / dt, -vmax, vmax) - this.vx) * Math.min(1, dt * 8);
    // hops in place, when the mood calls for it
    this.cool -= dt;
    const flying = this.seg && this.seg.type === "hop";
    if (!flying) {
      if ((m === "hop" || m === "happy") && this.hop === 0 && this.h === 0 && this.cool <= 0 && !this.meet) { this.hop = 1; this.hopT = S.anticip; this.sq.t = 0.3 * S.squash; }
      if (this.hop === 1) { this.hopT -= dt; if (this.hopT <= 0) { if (this.inWater) this.splash(7); this.launch(S.hopH * (m === "hop" ? 1 : 0.36)); } }
    }
    if (this.hop === 2 || this.h > 0) { this.vh -= S.gravity * dt; this.h += this.vh * dt;
      if (this.h <= 0) { const imp = -this.vh; this.h = 0; this.vh = 0; this.hop = 0; this.cool = m === "hop" ? 0.35 : 0.2; if (this.inWater) this.splash(8);
        this.sq.x = clamp(imp / 520, 0.05, 0.38) * S.squash; this.sq.v = 0; this.jbob.v -= imp * 0.028; this.jbob2.v -= imp * 0.018; this.jsway.v += (this.rand() - .5) * imp * 0.01; } }
    if (this.hop !== 1) this.sq.t = (m === "sleepy" ? 0.1 : m === "asleep" ? 0.16 : m === "wake" && this.pt < 0.7 ? -0.16 : 0) * S.squash;
    // secondary motion
    let dyaw = this.yaw - pyaw; if (Math.abs(dyaw) > 1) dyaw = 0;
    const dvx = this.vx - pvx, dvh = this.vh - pvh;
    const kick = (j, g, gy) => { j.lag.v += -dvx * 0.05 * g - dyaw * gy; j.flare.v += dvh * 0.032 * g; };
    kick(this.armL, 1.0, 2.2); kick(this.armR, 0.9, 2.6);
    this.ax += ((this.vx - pvx) / dt - this.ax) * Math.min(1, dt * 12);
    this.jsway.v += -dvx * 0.11 - dyaw * 1.5;
    if (this.moving) this.jbob.v += Math.sin(this.time * 22) * 0.35 * dt * 60;
    this.jbob2.t = this.jbob.x * 0.8;
    this.sq.step(dt); this.armL.step(dt); this.armR.step(dt); this.jsway.step(dt); this.jbob.step(dt); this.jbob2.step(dt);
    this.blinkIn -= dt; if (this.blinkIn <= 0) { this.blink = 0.14; this.blinkIn = 2 + this.rand() * 3; } this.blink = Math.max(0, this.blink - dt);
    this.surprise = Math.max(0, this.surprise - dt);
    this.emit -= dt;
    if (m === "happy" && this.emit <= 0 && this.vanish === 0) { this.emit = 0.4; this.spawn("heart", (this.rand() < .5 ? -1 : 1) * (14 + this.rand() * 8), 70, (this.rand() - .5) * 6, 20, 1.4); }
    if (m === "asleep" && this.emit <= 0) { this.emit = 1.0; this.spawn("z", 16, 66 - 6 * this.lie, 6, 10, 2.2); }
    for (const p of this.parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.type === "drop") p.vy -= 260 * dt; }
    this.parts = this.parts.filter(p => p.age < p.life);
  }
  pose() {
    const m = this.mood, t = this.time, S = this.S;
    const breath = m === "asleep" ? Math.sin(t * (1.6 - 0.5 * this.lie)) * (0.035 + 0.02 * this.lie) : Math.sin(t * 2.3) * 0.018;
    let face = "idle";
    if (this.surprise > 0) face = "surprised"; else if (m === "happy") face = "laughing"; else if (m === "hop") face = "happy";
    else if (m === "sleepy") face = "sleepy"; else if (m === "asleep") face = "asleep";
    else if (m === "wake") face = this.pt < 0.6 ? "sleepy" : this.pt < 1.0 ? "surprised" : "idle";
    else if (this.blink > 0) face = "asleep";
    const sit = Math.max(0, this.seat.x), walking = this.moving, step = walking ? Math.sin(t * 11) : 0;
    const sqv = this.sq.x - breath + 0.13 * this.seat.x * (S.sitSquash ?? 1), sy = 1 - sqv + (walking ? Math.sin(t * 22) * 0.02 : 0), sx = 1 + sqv * 0.8;
    const f = this.flipF, bob = this.inWater ? Math.sin(t * 2.4 + this.index * 2) * 2.2 : 0;
    return { sit, x: this.x, h: this.h + (walking ? Math.abs(step) * 0.5 : 0) + S.flipLift * f, bob, sx, sy, sz: (1 + sx) / 2, step, face, moving: walking, f,
      yaw: this.yaw, headYaw: this.yaw + (S.turnStyle === "card" ? this.headExtra() : 0), lean: -(this.vx / Math.max(1, S.walkSpeed)) * S.walkLean * Math.PI / 180 - this.ax * S.leanSpeed * 0.0006 + (walking ? step * 0.02 : 0),
      headTilt: this.jsway.x * 0.3 + (m === "sleepy" ? 0.18 : m === "asleep" ? 0.3 : 0), mood: m, lie: this.lie };
  }
}

// ---------------------------------------------------------------- the one interaction: meet, face each other, poke, carry on
export class Meetings {
  constructor(world) { this.world = world; this.cool = 4; this.near = false; this.cur = null; this.count = 0; this.chance = null; }
  update(dt) {
    const [a, b] = this.world.creatures; this.cool -= dt;
    if (!b) return;                                                                // one creature: nobody to meet
    if (this.cur) return this.run(dt, a, b);
    const free = (c) => c.vanish === 0 && c.h === 0 && c.hop === 0 && !(c.seg && c.seg.type === "hop") && c.mood !== "sleepy" && c.mood !== "asleep" && c.mood !== "wake" && c.lie < 0.05 && !c.inWater;
    const gap = Math.abs(a.x - b.x), near = gap > 50 && gap < 135 && Math.abs(a.z - b.z) < 70 && Math.abs(a.y - b.y) < 20;
    const entered = near && !this.near; this.near = near;
    if (entered && this.cool <= 0 && free(a) && free(b) && this.world.creatures[0].rand() < (this.chance ?? 0.4 + 0.6 * this.world.together)) this.start(a, b);
  }
  start(a, b) { this.cur = { t: 0, step: 0, was: [a.doing, b.doing] }; this.count++; for (const c of [a, b]) { c.meet = true; c.sitting = false; if (c.act?.sit) c.act = null; c.setMood("idle"); c.doing = "saying hello"; } }
  run(dt, a, b) {
    const m = this.cur; a.face(Math.sign(b.x - a.x) || 1); b.face(Math.sign(a.x - b.x) || -1);
    if (a.turnT >= 0 || b.turnT >= 0 || a.seat.x > 0.15 || b.seat.x > 0.15) return;      // stand up first
    m.t += dt;
    const at = (t, fn) => { if (m.t >= t && m.step < t) { m.step = t; fn(); } };
    at(0.35, () => a.poke()); at(0.95, () => b.poke()); at(1.7, () => { a.setMood("happy"); b.setMood("happy"); });
    if (m.t > 3.6) {
      const t = this.world.together, linger = this.world.creatures[0].rand() < t ? 3 + 14 * t : 0;       // the more together, the more they stay side by side
      [a, b].forEach((c, i) => { c.meet = null; c.doing = m.was[i]; c.setMood("idle"); if (linger) { c.act = null; c.acts = [["idle", linger, { sit: true }], ["happy", 1.5], ...c.acts]; } });
      this.cur = null; this.cool = 30 - 16 * t; }
  }
}
