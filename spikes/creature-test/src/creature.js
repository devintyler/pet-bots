// Behaviour: decides poses and timing; the rig's springs turn them into motion with weight.
// Actions are written as little scripts (generators): `yield` waits one tick, `yield 0.4` waits 0.4 s.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from './geom.js';
import { Rig, defaultPose } from './rig.js';
import { clean } from './record.js';
import { MOODS, FACE0, BODY0 } from './moods.js';
import { ZS } from './drawing.js';

const DT = 1 / 120;
export const OPTIONS = { follow: 'full', turn: 'card', squash: 1, spring: 0.35, tempo: 0.7 }; // the owner's switches, shared by everyone

export class Creature {
  constructor(record, { fx = null, x = 0, z = 0 } = {}) {
    this.record = record;
    this.rec = clean(record);
    this.rig = new Rig(this.rec);
    this.fx = fx;
    this.r = rng(this.rec.seed + 7);
    this.group = new THREE.Group();
    this.group.add(this.rig.mesh);
    this.group.userData.creature = this;
    this.x = x;
    this.y = 0;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facing = 1;
    this.flip = 0;
    this.flipFrom = 1;
    this.air = false;
    this.acc = 0;
    this.t = this.r() * 10;
    this.gait = 0;
    this.phase = 0;
    this.sit = 0;
    this.lie = 0;
    this.stance = 'stand';
    this.mood = 'calm';
    this.face = { ...FACE0 };
    this.body = { ...BODY0 };
    this.over = {};
    this.faceOver = {};
    this.gazeAt = null;
    this.wander = { x: 0.6, y: 0, t: 1 };
    this.lookYaw = 0.42;
    this.lookPitch = 0;
    this.pupil = { x: 0, y: 0 };
    this.blinkT = 1 + this.r() * 3;
    this.blink = 0;
    this.script = null;
    this.item = null;
    this.auto = true;
    this.idleT = 0.6 + this.r() * 2;
    this.hang = 0;
    this.say = null;
    const m = this.rec.moves;
    this.g = lerp(8, 15, m.weight);
    this.hopH = lerp(0.44, 0.15, m.weight) * lerp(0.75, 1.2, m.bounce);
    this.pace = lerp(0.42, 0.95, m.tempo) * this.rec.size;
    this.beat = lerp(0.75, 1.35, m.tempo);
    this.floaty = this.rec.plan === 'float';
    this.quad = this.rec.plan === 'quad';
    this.hover = this.floaty ? 0.17 : 0;
    this.glide = this.rec.ears?.kind === 'blanket';
    this.holdV = { x: 0, y: 0 };
    this.lastA = 0;
    this.pose = this.rig.pose;
    this.squashKick = 0;
  }
  get height() {
    return this.rig.legL + this.rig.H + (this.rig.headS ? this.rig.headH * 0.92 : 0);
  }
  get busy() {
    return !!this.script;
  }
  opt(k) {
    return this.own?.[k] ?? OPTIONS[k];
  } // `own` lets one creature differ, for side-by-side comparisons
  // a point on the creature in world space (for gaze, particles and hand-overs)
  worldPoint(lx, ly) {
    return new THREE.Vector3(this.x + lx * this.facing, this.y + ly, this.z + 0.05);
  }
  headPoint() {
    const p =
      this.rig.hosted === 'head'
        ? this.rig.headS
        : { x: this.rig.body.cx[8], y: this.rig.body.cy[8] - this.rig.H * 0.1 };
    return this.worldPoint(p.x + 0.06, p.y + (this.rig.hosted === 'head' ? this.rig.headH * 0.45 : 0));
  }
  facePoint(fx, fy, out = {}) {
    // face units (as the shader uses) -> creature frame
    const [, cy, rx, ry] = this.rig.faceC,
      U = this.rig.faceU,
      a = Math.asin(clamp((fx * U) / rx, -0.95, 0.95)) + this.pose.yaw;
    return this.rig.head.at(Math.sin(a) * rx * 0.98, cy + fy * U + Math.sin(this.lookPitch) * ry * 0.75, out);
  }
  topPoint() {
    return this.worldPoint(0.02, this.rig.hosted === 'head' ? this.rig.headS.y + this.rig.headH : this.rig.body.cy[12]);
  }

  run(gen, interrupt = true) {
    if (this.script && !interrupt) return;
    this.stopScript();
    this.script = { gen, wait: 0 };
  }
  stopScript() {
    this.script = null;
    this.over = {};
    this.faceOver = {};
    this.vx = this.vz = 0;
    this.goal = null;
    this.onStop?.();
    this.onStop = null;
  }

  update(dt) {
    this.acc += Math.min(dt, 0.1) * this.opt('tempo');
    let n = 0;
    while (this.acc >= DT && n < 24) {
      this.tick(DT);
      this.acc -= DT;
      n++;
    }
    this.present();
  }

  tick(dt) {
    this.t += dt;
    const P = this.pose,
      m = this.rec.moves;
    // 1. script
    if (this.script) {
      const s = this.script;
      s.wait -= dt;
      let guard = 0;
      while (s === this.script && s.wait <= 0 && guard++ < 4) {
        const o = s.gen.next(dt);
        if (o.done) {
          if (s === this.script) {
            this.script = null;
            this.over = {};
            this.faceOver = {};
            this.idleT = 0.5 + this.r() * 1.5;
          }
          break;
        }
        if (typeof o.value === 'number') s.wait += o.value;
        else break;
      }
    } else if (this.auto && this.stance !== 'nap' && !this.dragging) {
      this.idleT -= dt;
      if (this.idleT <= 0) {
        this.idleT = lerp(3.2, 1.3, m.tempo) + this.r() * 2.2;
        this.fidget();
      }
    }
    // 2. root motion
    let ax = 0,
      ay = 0;
    const pvx = this.lastVx || 0;
    if (this.dragging) {
      const d = this.dragging,
        k = 160,
        c = 18,
        ox = this.vx,
        oy = this.vy;
      this.vx += ((d.x - this.x) * k - this.vx * c) * dt;
      this.vy += ((d.y - this.y) * k - this.vy * c) * dt;
      this.vz += ((d.z - this.z) * k - this.vz * c) * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      ay = ((this.vy - oy) / dt) * 0.5;
      this.air = true;
    } else {
      if (this.air) {
        const oy = this.vy;
        this.vy -= this.g * (this.floaty ? 0.55 : 1) * (this.glide && this.vy < 0 ? 0.45 : 1) * dt;
        this.y += this.vy * dt;
        ay = (this.vy - oy) / dt;
        if (this.y <= 0) {
          this.y = 0;
          ay = -this.vy / dt;
          this.land(-this.vy);
          this.vy = 0;
          this.air = false;
        } else ay *= 0.3;
      }
      this.x += this.vx * dt;
      this.z += this.vz * dt;
    }
    ax = ((this.vx - pvx) / dt) * this.facing;
    this.lastVx = this.vx;
    if (this.launch) {
      ay += (this.launch * 0.16) / dt;
      this.launch = 0;
    }
    // 3. turning round
    if (this.flip > 0) this.turnTick(dt);
    // 4. pose
    this.compose(dt);
    // 5. soft body
    P.rootY = this.y + this.hoverY;
    const q = this.opt('squash');
    this.rig.spring = this.opt('spring');
    this.rig.step(dt, clamp(ax, -60, 60) * q, clamp(ay, -900, 900) * q + (this.squashKick ? this.squashKick / dt : 0));
    this.squashKick = 0;
    this.faceTick(dt);
    if (this.item) this.itemTick(dt);
  }

  // ---- turning. Three ways, so the owner can compare -----------------------------------------------------
  //  card  - the plain thin card flip
  //  lead  - eyes go first, then the face slides round, then the card flips with the layers fanned apart
  //  round - no card at all: the face rolls round the front and the drawing mirrors while it is symmetrical
  turn(dir) {
    if (dir === this.wantFacing()) return false;
    this.flip = 1e-4;
    this.flipTo = dir;
    this.swapped = false;
    return true;
  }
  wantFacing() {
    return this.flip > 0 ? this.flipTo : this.facing;
  }
  turnTick(dt) {
    const dur =
      { card: 0.34, lead: 0.5, round: 0.46 }[this.opt('turn')] *
      lerp(1.35, 0.85, this.rec.moves.tempo) *
      lerp(0.9, 1.15, this.rec.moves.weight);
    this.flip += dt / dur;
    const at = { card: 0.5, lead: 0.62, round: 0.5 }[this.opt('turn')];
    if (!this.swapped && this.flip >= at) {
      this.swapped = true;
      this.facing = this.flipTo;
      this.mirrorState();
    }
    this.pose.turnC = this.opt('turn') === 'round' ? Math.abs(Math.cos(Math.PI * smooth(0, 1, this.flip))) : 1;
    if (this.flip >= 1) {
      this.flip = 0;
      this.pose.turnC = 1;
      this.squashKick += 0.5;
    }
  }
  mirrorState() {
    // the soft body lives in "forward = +x" space, so sideways speeds change sign with the mirror
    const R = this.rig;
    for (const c of [R.body, ...R.chains.map((p) => p.rb)]) for (let i = 0; i < c.vx.length; i++) c.vx[i] *= -0.5;
    this.lookYaw = this.opt('turn') === 'card' ? this.lookYaw : -this.lookYaw * 0.6;
    this.lastVx = this.vx;
  }
  flipAngle() {
    // rotation of the card about its vertical axis
    if (!this.flip || this.opt('turn') === 'round') return 0;
    const f = this.flip;
    if (this.opt('turn') === 'card') {
      const e = f * f * (3 - 2 * f);
      return (e < 0.5 ? e : e - 1) * Math.PI;
    }
    const a = smooth(0.34, 0.9, f);
    return f < 0.62
      ? smooth(0.3, 0.62, f) ** 1.4 * 0.5 * Math.PI
      : -((1 - smooth(0.62, 0.95, f)) ** 1.4) * 0.5 * Math.PI;
  }

  // ---- pose: stance + mood + gait + breathing + whatever the script asks for ------------------------------
  compose(dt) {
    const P = this.pose,
      R = this.rig,
      B = this.body,
      t = this.t,
      mb = { ...BODY0, ...MOODS[this.mood].body },
      k = 1 - Math.exp(-dt * 7),
      O = this.over;
    for (const key in BODY0) if (typeof BODY0[key] === 'number') B[key] += (mb[key] - B[key]) * k;
    const ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
    this.sit = ease(this.sit, this.stance === 'sit' ? 1 : 0, 9);
    this.lie = ease(this.lie, this.stance === 'nap' ? 1 : 0, 4.5);
    const s = this.sit,
      l = this.lie,
      up = (1 - s) * (1 - l),
      blob = R.hosted === 'body',
      w = this.rec.moves.weight;
    // breathing: deep and slow when asleep, and slower for heavy creatures
    this.br = (this.br || 0) + dt * 2 * Math.PI * lerp(0.42, 0.26, w) * lerp(B.breath, 0.55, l);
    const br = Math.sin(this.br) * (0.013 * B.depth * (1 - l) + 0.05 * l);
    const wag = Math.sin(t * 2 * Math.PI * B.wag) * B.wagA * (1 - l),
      sway = Math.sin(t * 2 * Math.PI * 0.75 * this.beat) * B.sway * up;
    let tgt = {
      leg: 1,
      hipX: 0,
      lean: B.lean + sway * 0.6,
      bend: B.bend,
      stretch: B.stretch,
      wide: B.wide,
      pear: B.pear,
      headX: 0.05 + B.headX,
      headY: B.headY,
      headA: B.headA + sway,
      armOut: B.armOut + (this.flip > 0 ? (1 - P.turnC) * 0.5 : 0),
      armSwing: 0,
    };
    // weight shifting from foot to foot, always
    const shiftW = Math.sin(t * 0.83 * this.beat + (this.rec.seed % 7)) * 0.012 * up * (1 - this.gait);
    tgt.hipX += shiftW;
    tgt.lean -= shiftW * 1.6;
    // sit
    if (s > 0.001) {
      const q = this.quad;
      tgt.leg = lerp(tgt.leg, q ? 0.62 : 0.22, s);
      tgt.lean += (q ? -0.34 : -0.05) * s;
      tgt.pear += 0.07 * s;
      tgt.stretch *= 1 - 0.05 * s;
      if (q) {
        tgt.headA += 0.06 * s;
        tgt.headY += 0.1 * s;
      }
    }
    // nap: melt down, chin on the ground
    if (l > 0.001) {
      const tall = R.H / (2 * R.bw);
      tgt.leg = lerp(tgt.leg, 0.1, l);
      tgt.lean = lerp(tgt.lean, 0.06, l);
      if (blob) {
        tgt.stretch = lerp(tgt.stretch, 0.6, l);
        tgt.bend = lerp(tgt.bend, clamp((tall - 0.85) * 1.1, 0.05, 0.55), l);
        tgt.pear = lerp(tgt.pear, 0.1, l);
        tgt.wide = lerp(tgt.wide, 0.98, l);
      } else {
        tgt.stretch = lerp(tgt.stretch, this.quad ? 0.76 : 0.8, l);
        tgt.bend = lerp(tgt.bend, this.quad ? 0.05 : 0.5, l);
        tgt.wide = lerp(tgt.wide, 1.05, l);
        const neck = R.legL * 0.1 + R.H * (this.quad ? 0.47 : 0.66);
        tgt.headX = lerp(tgt.headX, this.quad ? 0.42 : 0.5, l);
        tgt.headY = lerp(tgt.headY, (0.045 - neck) / R.headH, l);
        tgt.headA = lerp(tgt.headA, 0.2, l);
      }
    }
    // gait
    this.hoverY = this.floaty ? (this.hover + Math.sin(t * 1.9) * 0.026) * (1 - 0.8 * l) * (1 - 0.65 * s) : 0;
    this.gaitTick(dt, tgt, up);
    if (this.flip > 0 && this.opt('turn') === 'round')
      tgt.stretch *=
        1 +
        0.07 * Math.cos(this.flip * 2 * Math.PI) -
        0.1 * Math.sin(this.flip * Math.PI) +
        0.06 * (this.flip > 0.6 ? 1 : 0);
    // moods that shake
    if (B.shake > 0.02) tgt.hipX += Math.sin(t * 71) * 0.0065 * B.shake;
    if (this.dragging) {
      tgt.stretch = 1.16;
      tgt.leg = 1.25;
      tgt.armOut = 1.9;
      tgt.pear = 0.1;
      tgt.lean = clamp(-this.vx * 0.12 * this.facing, -0.5, 0.5);
    }
    for (const key in O)
      if (key in tgt)
        tgt[key] =
          typeof O[key] === 'function'
            ? O[key](tgt[key])
            : O[key] + (key === 'leg' || key === 'stretch' || key === 'wide' ? tgt[key] - 1 : tgt[key]);
    if (this.air && !this.dragging) {
      tgt.leg = Math.max(tgt.leg, 1.12);
      tgt.armOut += clamp(-this.vy * 0.35 + 0.4, 0, 1.6);
    }
    const r = 16;
    for (const key in tgt) P[key] = ease(P[key] ?? 0, tgt[key], key === 'leg' || key === 'stretch' ? 24 : r);
    P.t = t;
    P.breath = br;
    P.earUp = ease(P.earUp, B.ear + (this.air ? clamp(-this.vy * 0.14, -0.3, 0.5) : 0) - 0.45 * l + (O.earUp || 0), 12);
    P.earL = ease(P.earL, O.earL || 0, 22);
    P.earR = ease(P.earR, O.earR || 0, 22);
    P.wrap = ease(P.wrap, (this.air ? -0.3 : B.wrap * (1 - l) + 0.1 * l) + (O.wrap || 0), 6);
    P.tail = ease(P.tail, wag + B.tail * 0.55 + (O.tail || 0), 14);
    P.wing =
      Math.sin(t * 2 * Math.PI * (this.air || this.gait > 0.4 ? 5.5 : 0.55 * B.breath)) * (this.air ? 0.55 : 0.12) +
      0.05;
    // look: eyes lead, head follows
    this.gaze(dt);
    this.hands(dt);
    this.feetTick(dt, s, l);
  }

  gaitTick(dt, tgt, up) {
    const v = Math.hypot(this.vx, this.vz),
      moving = v > 0.03 && !this.air && !this.dragging,
      G = this.rec.moves.gait;
    this.gait += ((moving ? 1 : 0) - this.gait) * (1 - Math.exp(-dt * 10));
    const stride = (this.rig.legL * 1.25 + 0.05) * (this.quad ? 1.25 : 1),
      cad = v / Math.max(stride, 0.05);
    if (moving) this.phase = (this.phase + dt * cad * 0.5) % 1;
    const a = this.phase * 2 * Math.PI,
      g = this.gait,
      w = this.rec.moves.weight;
    this.stride = stride;
    if (G === 'step' || (this.quad && G !== 'hop')) {
      // two dips per cycle, a roll from foot to foot, head counters
      tgt.leg += (-0.16 + 0.24 * Math.abs(Math.sin(a + 0.4))) * g;
      tgt.lean += (0.06 + Math.sin(a) * (this.quad ? 0.02 : 0.085) * lerp(1.25, 0.7, this.rec.moves.tempo)) * g;
      tgt.stretch *= 1 + 0.045 * Math.cos(2 * a) * g;
      tgt.headA += -Math.sin(a - 0.5) * 0.075 * g;
      tgt.armSwing += Math.sin(a) * 0.55 * g;
      tgt.hipX += 0.012 * g;
    } else if (G === 'slide') {
      const q = Math.sin(a * 2);
      tgt.stretch *= 1 - 0.13 * q * g;
      tgt.lean += (0.1 + 0.12 * Math.cos(a * 2)) * g;
      tgt.leg -= 0.4 * g;
      tgt.pear += 0.08 * q * g;
    } else if (G === 'float') {
      tgt.lean += 0.2 * g * clamp(v * 1.5, 0, 1);
      tgt.stretch *= 1 + 0.03 * Math.sin(t2(this.t)) * g;
      tgt.armSwing -= 0.4 * g;
    }
  }
  feetTick(dt, s, l) {
    const R = this.rig,
      g = this.gait,
      G = this.rec.moves.gait,
      n = R.legs.length,
      step = G === 'step' || this.quad,
      still = 1 - Math.exp(-dt * 20),
      hang = this.air || this.dragging ? 1 : 0;
    this.hang += (hang - this.hang) * (1 - Math.exp(-dt * 18));
    for (const f of R.legs) {
      let x = f.x,
        y = f.far ? 0.018 : 0,
        a = 0;
      const kick = this.over.kick && f.i === 0 ? this.over.kick : 0;
      if (g > 0.01 && step && !this.air) {
        const p = (this.phase + f.phase) % 1,
          st = 0.58,
          S = this.stride * 0.95;
        const dirx = Math.abs(this.vx) / (Math.hypot(this.vx, this.vz) || 1);
        if (p < st) {
          x += S * (0.5 - p / st) * g * dirx;
          a = -0.12 * g;
        } else {
          const q = (p - st) / (1 - st),
            e = q * q * (3 - 2 * q);
          x += S * (e - 0.5) * g * dirx;
          y += Math.sin(Math.PI * q) * (0.075 + 0.05 * this.rec.moves.bounce) * R.scaleRef * g;
          a = lerp(-0.75, 0.45, q) * Math.sin(Math.PI * q) * g;
        }
      }
      if (this.over.stomp && f.i === 0) {
        y += this.over.stomp;
        a -= this.over.stomp * 2;
      }
      if (kick) {
        x += kick * 0.16;
        y += kick * 0.05;
        a += kick * 0.9;
      }
      if (this.over.kick2 && f.i === 1) {
        x += this.over.kick2 * 0.18;
        y += this.over.kick2 * 0.06;
        a += this.over.kick2 * 0.9;
      }
      if (s > 0.01) {
        const wig = Math.sin(this.t * 3.1 + f.i * 2.2) * 0.1 * (this.mood === 'happy' || this.mood === 'joy' ? 2 : 0.7);
        if (!this.quad) {
          x = lerp(x, f.x * 0.75 + R.bw * 0.25 + R.legL * 0.95, s);
          y = lerp(y, 0.078 * R.scaleRef + (f.far ? 0.014 : 0), s);
          a = lerp(a, 1.32 + wig, s);
        } else if (!f.front) {
          x = lerp(x, f.x + R.bw * 0.34, s);
        } else {
          x = lerp(x, f.x * 0.92, s);
        }
      }
      if (l > 0.01) {
        x = lerp(x, this.quad ? f.x + (f.front ? 0.16 : 0.1) : f.x * 1.15 - 0.05, l);
        a = lerp(a, this.quad ? 1.25 : 0.35, l);
        y = lerp(y, this.quad ? 0.055 : 0.02, l);
      }
      if (this.hang > 0.01) {
        const h = this.hang;
        y = lerp(
          y,
          -0.035 - R.legL * 0.1 + (f.far ? 0.03 : 0) + (this.dragging ? Math.sin(this.t * 6 + f.i * 3) * 0.02 : 0),
          h,
        );
        a = lerp(a, -0.55 + (this.vy < 0 ? 0.7 : 0), h);
        x = lerp(x, f.x * 0.9, h);
      }
      if (this.quad) x *= lerp(0.45, 1, this.pose.turnC);
      const F = f.foot,
        k = this.flip > 0 ? 1 : g > 0.3 && step && !this.air ? 1 : still;
      F.x += (x - F.x) * k;
      F.y += (y - F.y) * k;
      F.a += (a - F.a) * k;
      const front = s > 0.35 && !this.quad;
      if (front !== f.up) {
        f.up = front;
        R.layer(f.part, front ? (f.far ? 1.7 : 3) : f.far ? -3 : this.quad ? 1.2 : -0.5);
      }
    }
  }

  // ---- hands --------------------------------------------------------------------------------------------
  hands() {
    const R = this.rig,
      O = this.over,
      fb = R.faceBase,
      mp = this.facePoint(0, fb.my - 0.1),
      want = O.hands ?? (this.item ? 'hold' : this.dragging ? null : MOODS[this.mood].body.hands),
      f = R.faceC,
      mouthY = R.hosted === 'head' ? null : f[1];
    const head = R.hosted === 'head' ? R.headS : null,
      fx = head ? head.x : R.body.cx[7],
      fy = head ? head.y + R.headH * 0.16 : R.body.cy[6] + R.H * 0.06,
      w = R.bw;
    for (const a of R.arms) {
      const T = a.target,
        n = a.near ? -1 : 1;
      let x = 0,
        y = 0,
        k = 0;
      const by = R.body.cy[5],
        bx = R.body.cx[5];
      if (want === 'hold' && this.item) {
        const h = this.holdPoint();
        x = h.x + n * this.item.r * 0.62 + (a.near ? 0 : 0.01);
        y = h.y - this.item.r * 0.35;
        k = 1;
      } else if (want === 'reach') {
        x = bx + w + 0.16;
        y = by + 0.1 + n * 0.01;
        k = 1;
      } else if (want === 'up') {
        x = a.sx * 1.35;
        y = R.body.cy[9] + 0.3 + Math.sin(this.t * 13 + n) * 0.03;
        k = 1;
      } else if (want === 'wave') {
        if (a.near) k = 0;
        else {
          x = a.sx * 1.15 + Math.sin(this.t * 15) * 0.07;
          y = by + 0.33;
          k = 1;
        }
      } else if (want === 'mouth') {
        x = mp.x + n * 0.055;
        y = mp.y - 0.01;
        k = 1;
      } else if (want === 'heart') {
        x = bx + w * 0.34 + n * 0.055;
        y = by - (head ? -0.05 : 0.07) + Math.sin(this.t * 4) * 0.008;
        k = 1;
      } else if (want === 'hips') {
        x = a.sx * 1.14 + n * 0.02;
        y = by - 0.09;
        k = a.near ? 1 : 1;
      } else if (want === 'eyes') {
        const e = this.facePoint(n * fb.spread, fb.ey, {});
        x = e.x;
        y = e.y;
        k = 1;
      } else if (want === 'rub') {
        const e = this.facePoint(-fb.spread, fb.ey, {});
        x = e.x + Math.sin(this.t * 11) * 0.03;
        y = e.y;
        k = a.near ? 1 : 0;
      } else if (want === 'belly') {
        x = bx + w * 0.3 + n * 0.08;
        y = by - 0.03;
        k = 1;
      }
      if (this.lie > 0.4 && !this.item) {
        x = mp.x + n * 0.085 + 0.03;
        y = 0.045;
        k = this.lie;
      }
      T.x = x;
      T.y = y;
      T.w += (k - T.w) * 0.12;
      const hidden = want === 'mouth' || want === 'heart' || want === 'eyes' || want === 'belly' || this.lie > 0.5;
      if (!a.near && hidden !== a.fwd) {
        a.fwd = hidden;
        R.layer(a.part, hidden ? 9.2 : -4);
      }
    }
  }
  holdPoint() {
    // where a held thing sits, in the creature's own frame
    const R = this.rig,
      O = this.over;
    if (this.quad) {
      const h = R.headS,
        c = Math.cos(h.a),
        s = Math.sin(h.a),
        x = R.hw * 0.72,
        y = R.headH * 0.2;
      return { x: h.x + x * c + y * s + (O.offer || 0) * 0.12, y: h.y - x * s + y * c + (O.lift || 0) };
    }
    const b = R.body,
      i = 5;
    return {
      x: b.cx[i] + R.bw * 0.72 + (this.item?.r || 0) * 0.35 + (O.offer || 0) * 0.17,
      y: b.cy[i] + (R.hosted === 'body' ? -0.03 : 0.0) + (O.lift || 0),
    };
  }
  itemTick(dt) {
    const it = this.item,
      h = this.holdPoint(),
      hv = this.holdV;
    if (!it.held) return;
    const f = 2 * Math.PI * 7;
    it.lx ??= h.x;
    it.ly ??= h.y;
    hv.x += ((h.x - it.lx) * f * f - hv.x * f * 1.1) * dt;
    hv.y += ((h.y - it.ly) * f * f - hv.y * f * 1.1) * dt;
    it.lx += hv.x * dt;
    it.ly += hv.y * dt;
    it.tilt = -hv.x * 0.18;
  }

  // ---- eyes -----------------------------------------------------------------------------------------------
  gaze(dt) {
    const P = this.pose,
      R = this.rig,
      H = this.headPoint(),
      nap = this.lie;
    let yaw = 0.42,
      pitch = 0,
      tgt = this.over.look !== undefined ? this.over.look : this.gazeAt;
    const mode = this.opt('follow');
    const W = this.wander;
    W.t -= dt;
    if (W.t <= 0) {
      W.t = 0.7 + this.r() * 2.6;
      const big = this.r() < 0.35 + this.rec.mind.curious * 0.3;
      W.x = big ? -0.55 + this.r() * 1.5 : 0.25 + this.r() * 0.45;
      W.y = (this.r() - 0.45) * (big ? 0.55 : 0.2);
      if (big && this.r() < 0.6) this.blinkT = Math.min(this.blinkT, 0.02);
    }
    let ty = lerp(W.x, 0.72, this.gait),
      tp = W.y * (1 - this.gait),
      strong = false;
    if (tgt && (mode !== 'off' || this.over.look)) {
      const p = tgt.isVector3 ? tgt : typeof tgt === 'function' ? tgt() : tgt.headPoint();
      if (p) {
        const dx = (p.x - H.x) * this.facing,
          dy = p.y - H.y,
          dz = p.z - H.z + 1.15;
        const d = Math.max(0.35, Math.hypot(dx, dz));
        ty = clamp(Math.atan2(dx, Math.max(dz, 0.25)), -0.95, 1.2);
        tp = clamp(Math.atan2(dy, d), -0.75, 0.75);
        strong = true;
      }
    }
    const mb = this.body;
    if (!strong || this.mood === 'shy') {
      ty += mb.lookX;
      tp += mb.lookY;
    }
    const headShare = strong && mode === 'pupils' && !this.over.look ? 0.0 : 0.72;
    const hy = lerp(yaw, ty, headShare),
      hp = tp * headShare * 0.8;
    const e = (r) => 1 - Math.exp(-dt * r); // eyes snap, the head follows after
    this.eye ??= { x: 0.42, y: 0 };
    this.eye.x += (ty - this.eye.x) * e(34);
    this.eye.y += (tp - this.eye.y) * e(34);
    let lead = 0;
    if (this.flip > 0 && this.opt('turn') !== 'card') {
      const f = this.flip,
        r = this.opt('turn') === 'round';
      lead = r ? 1 - this.pose.turnC : !this.swapped ? smooth(0, 0.55, f) : 1 - smooth(0.62, 1, f);
    }
    const slow = this.flip > 0 ? 40 : lerp(7, 11, this.rec.moves.tempo);
    this.lookYaw +=
      (lerp(hy, this.opt('turn') === 'round' ? 0 : -0.25, lead) * (1 - nap * 0.3) - this.lookYaw) * e(slow);
    this.lookPitch += (hp - nap * 0.35 - this.lookPitch) * e(slow);
    P.yaw = this.lookYaw;
    P.yawB = lerp(
      P.yawB,
      lerp(lerp(0.42, this.lookYaw, R.hosted === 'body' ? 1 : 0.3), this.opt('turn') === 'round' ? 0 : 0.1, lead),
      e(slow * 0.8),
    );
    const px = clamp((this.eye.x - this.lookYaw) * 0.62 - lead * 0.5, -1, 1),
      py = clamp((this.eye.y - this.lookPitch) * 0.7, -1, 1);
    this.pupil.x = px;
    this.pupil.y = py;
    // blinking
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blinkT = this.r() < 0.16 ? 0.24 : lerp(4.6, 2, this.rec.moves.tempo) * (0.5 + this.r());
      this.blink = 1e-3;
    }
    if (this.blink > 0) {
      this.blink += dt / 0.19;
      if (this.blink >= 1) this.blink = 0;
    }
  }
  faceTick(dt) {
    const F = this.face,
      M = { ...FACE0, ...MOODS[this.mood].face },
      u = this.rig.u,
      k = 1 - Math.exp(-dt * 13),
      R = this.rec,
      b = this.rig.faceBase;
    if (this.lie > 0.5)
      Object.assign(M, { up: 0, low: 0, arc: -1, mouth: 0.6, open: 0.0, wide: 0.75, brow: 0, tear: 0, squeeze: 0 });
    if (R.eyes.sleepy) M.up = Math.min(M.up, 1 - 0.55 * R.eyes.sleepy);
    if (this.air && this.vy < -0.6 && !this.script?.brave) M.browUp += 0.1;
    if (this.dragging) Object.assign(M, { open: 0.7, wide: 0.9, pupil: 0.8, brow: 1, browUp: 0.25 });
    Object.assign(M, this.faceOver);
    for (const key in FACE0)
      if (key === 'squeeze' || key === 'heartEyes') F[key] = M[key];
      else F[key] += (M[key] - F[key]) * k;
    const bl = this.blink > 0 ? Math.sin(Math.min(1, this.blink * 1.25) * Math.PI) ** 0.6 : 0,
      up = F.up * (1 - bl),
      low = lerp(F.low, 0.55, bl * (up < 0.3 ? 1 : 0));
    u.uEyeA.value.set(up, low, lerp(F.arc, -0.35, bl), F.slope * (1 - bl));
    const lim = { iris: 0.27, glossy: 0.2, button: 0.55, glow: 0.4 }[R.eyes.kind];
    u.uEyeB.value.set(
      this.pupil.x * lim * 1.5,
      this.pupil.y * lim * 1.4,
      ({ iris: 0.72, glossy: 0.8 }[R.eyes.kind] || 0.7) * F.pupil,
      F.squeeze,
    );
    u.uEyeC.value.z = F.heartEyes ? 4 : (this.pupilShape ?? (this.pupilShape = u.uEyeC.value.z));
    u.uEyeC.value.w = F.shine;
    u.uEyeD.value.w = F.tear;
    u.uLook.value.set(this.pose.yaw, this.lookPitch, this.rig.faceU, 0);
    u.uYawB.value = this.pose.yawB * 0.75;
    u.uMouthA.value.set(
      clamp(F.open, 0, 1.2),
      b.my - F.open * 0.0 + (R.mouth === 'beak' ? 0.05 : 0),
      Math.max(b.mw, R.mouth === 'beak' ? 0 : Math.min(F.open, 1) * 0.15) * F.wide,
      F.mouth,
    );
    u.uBrow.value.set(F.brow, F.tilt, b.ey, u.uBrow.value.w);
    u.uBrow.value.x = F.brow * (Math.abs(F.brow) > 0.05 ? 1 : 0);
    u.uCheek.value.w = clamp(F.blush, 0, 1.6);
    const host = this.rig.hosted === 'head' ? this.rig.head : this.rig.body,
      wide = host.ws[7];
    const tall =
      this.rig.hosted === 'head'
        ? this.rig.headS.s
        : Math.hypot(this.rig.body.px[3] - this.rig.body.px[2], this.rig.body.py[3] - this.rig.body.py[2]) /
          (this.rig.H / 4);
    u.uSquish.value = lerp(1, clamp(tall / wide, 0.5, 1.6), 0.45);
    u.uEyeD.value.x = (this.rig.inkW * 0.82) / this.rig.faceU;
    if (this.rig.hosted === 'body') {
      this.heartY ??= u.uHeart.value.y;
      const low = clamp(this.lie + Math.max(0, this.pose.bend || 0) * 0.9, 0, 1);
      u.uHeart.value.y += (this.heartY * (1 - 0.36 * low) - u.uHeart.value.y) * k;
    } // folded over, the heart sinks out of the face's way
    u.uBrow.value.y = F.tilt;
    this.browUp = F.browUp;
    u.uHeartOn.value =
      this.mood === 'sad'
        ? lerp(u.uHeartOn.value, 0.5, 0.02)
        : lerp(
            u.uHeartOn.value,
            1 + 0.12 * Math.sin(this.t * 2.4) + (this.mood === 'joy' || this.mood === 'love' ? 0.35 : 0),
            0.04,
          );
    u.uHeartLift.value = F.browUp;
  }

  present() {
    const g = this.group,
      a = this.flipAngle();
    if (this.growTo !== undefined) {
      this.growV = (this.growV || 0) + ((this.growTo - this.grow) * 120 - (this.growV || 0) * 9) / 60;
      this.grow += this.growV / 60;
      if (Math.abs(this.growTo - this.grow) < 0.002 && Math.abs(this.growV) < 0.01) {
        this.grow = this.growTo;
        this.growTo = undefined;
      }
    }
    const k = this.grow ?? 1;
    this.raise = this.raise === undefined ? undefined : this.raise + (this.raiseTo - this.raise) * 0.11;
    g.position.set(this.x, this.y + 0.012 + (this.raise ?? this.hoverY * k), this.z); // the 0.012 keeps the ground from cutting the outline under the feet
    g.scale.set(this.facing * k, k, k);
    g.rotation.y = a * (this.flipFrom || 1);
    const fan = 1 + (this.opt('turn') === 'card' ? 4 : 7) * Math.abs(Math.sin(a));
    this.rig.write(fan, this.pose.turnC, this.rig.body.cx[4]);
    this.fan = fan;
    if (this.item && this.item.held) this.item.attach(this, fan);
  }

  // ---- landing and little helpers -----------------------------------------------------------------------------
  land(v) {
    const w = this.rec.moves.weight;
    if (v > 0.8 && this.fx) {
      const n = Math.round(lerp(2, 7, w) * clamp(v / 2.2, 0.4, 1.5));
      for (let i = 0; i < n; i++)
        this.fx.emit('puff', this.worldPoint((i / (n - 1 || 1) - 0.5) * this.rig.bw * 2.4, 0.03), {
          vx: (i / (n - 1 || 1) - 0.5) * 1.3,
          vy: 0.25,
          size: 0.05 + 0.05 * w,
        });
    }
    this.onLand?.(v);
  }
  puffs(kind, n = 3, o = {}) {
    if (!this.fx) return;
    for (let i = 0; i < n; i++) {
      const p = this.topPoint();
      p.x += (this.r() - 0.5) * (o.spread ?? 0.5);
      p.y += 0.06 + this.r() * 0.1;
      this.fx.emit(kind, p, {
        vx: (this.r() - 0.5) * 0.4,
        vy: 0.45 + this.r() * 0.3,
        size: 0.085,
        delay: i * 0.09,
        ...o,
      });
    }
  }

  fidget() {
    // never blank: small things picked by temperament
    const m = this.rec.mind,
      mv = this.rec.moves,
      bag = [];
    const add = (w, f) => bag.push([w, f]);
    const sitting = this.stance === 'sit';
    add(1, () => this.run(earFlick(this)));
    add(0.9 + m.curious, () => this.run(lookAbout(this)));
    add(0.6, () => this.run(bigBreath(this)));
    if (!sitting) {
      add(mv.bounce + m.cheer * 0.6, () => this.run(bob(this)));
      add(0.5 * mv.bounce, () => this.run(hop(this, 1, 0.55)));
      add(0.45, () => this.run(shakeOff(this)));
      add(0.35 * (1 - m.bold), () => this.run(rubEye(this)));
      add(0.3 + 0.4 * m.bold, () => this.run(stretchUp(this)));
      add(0.3, () => this.run(sneeze(this)));
      add(0.35 * mv.tempo + 0.1, () => this.run(tapFoot(this)));
    }
    if (m.cheer > 0.5) add(0.5, () => this.run(hum(this)));
    if (this.mood === 'sad' || this.mood === 'sleepy') {
      bag.length = 0;
      add(1, () => this.run(bigBreath(this)));
      if (this.mood === 'sleepy') add(1, () => this.run(yawn(this)));
    }
    let r = this.r() * bag.reduce((s, b) => s + b[0], 0);
    for (const [w, f] of bag) {
      r -= w;
      if (r <= 0) return f();
    }
  }
  setMood(name, burst = true) {
    this.mood = name;
    if (this.stance === 'nap') this.stance = 'stand';
    if (burst) this.run(feel(this, name));
  }
  dispose() {
    this.rig.dispose();
  }
}
const t2 = (t) => t * 6;

// ---- scripts ------------------------------------------------------------------------------------------------------
const over = (c, o) => Object.assign(c.over, o),
  clear = (c, ...k) => k.forEach((x) => delete c.over[x]);
export function* hop(c, n = 1, power = 1, dx = 0, dz = 0) {
  if (c.stance !== 'stand') {
    c.stance = 'stand';
    yield 0.35;
  }
  const w = c.rec.moves.weight,
    air = c.floaty ? 0.55 : 1;
  for (let i = 0; i < n; i++) {
    over(c, { stretch: lerp(0.82, 0.72, c.rec.moves.bounce), leg: 0.5, armOut: -0.2, earUp: -0.15 });
    yield lerp(0.15, 0.3, w) * (i ? 0.7 : 1); // wind up
    const v = Math.sqrt(2 * c.g * air * c.hopH * power);
    clear(c, 'stretch', 'leg', 'armOut', 'earUp');
    c.vy = v;
    c.y = 0.001;
    c.air = true;
    c.launch = v;
    const T = (2 * v) / (c.g * air);
    c.vx = dx / T;
    c.vz = dz / T;
    while (c.air) yield;
    c.vx = c.vz = 0;
    over(c, { stretch: 0.86, leg: 0.7 });
    yield 0.07;
    clear(c, 'stretch', 'leg');
    yield lerp(0.12, 0.26, w);
  }
}
export function* turnTo(c, dir) {
  if (c.stance !== 'stand') {
    c.stance = 'stand';
    yield 0.3;
  }
  if (dir === c.facing && !c.flip) return;
  over(c, { stretch: 0.94, leg: 0.85 });
  yield 0.07;
  clear(c, 'stretch', 'leg');
  if (c.turn(dir)) while (c.flip > 0) yield;
}
export function* walkTo(c, x, z = c.z, speed = 1) {
  if (c.stance !== 'stand') {
    c.stance = 'stand';
    yield 0.45;
  }
  const dx = x - c.x,
    dz = z - c.z,
    D = Math.hypot(dx, dz);
  if (D < 0.02) return;
  if (Math.abs(dx) > 0.05) yield* turnTo(c, Math.sign(dx));
  if (c.rec.moves.gait === 'hop') {
    const n = Math.max(1, Math.round(D / (0.42 * c.rec.size * speed)));
    for (let i = 0; i < n; i++) yield* hop(c, 1, 0.42, dx / n, dz / n);
    return;
  }
  over(c, { lean: -0.1, stretch: 0.95 });
  yield 0.1;
  clear(c, 'lean', 'stretch'); // rock back before setting off
  const top = c.pace * speed;
  let v = 0;
  c.onStop = () => {
    c.vx = c.vz = 0;
  };
  while (true) {
    const rx = x - c.x,
      rz = z - c.z,
      d = Math.hypot(rx, rz);
    if (d < 0.02) break;
    const want = Math.min(top, 0.12 + d * 2.6);
    v += clamp(want - v, -5 * DT, 2.6 * DT);
    c.vx = (rx / d) * v;
    c.vz = (rz / d) * v;
    if (d < v * DT * 1.5) break;
    yield;
  }
  c.vx = c.vz = 0;
  c.onStop = null;
  yield 0.12;
}
export function* pace(c, half = 0.42) {
  const x0 = c.homeX ?? c.x;
  yield* walkTo(c, x0 + half);
  yield 0.25;
  yield* walkTo(c, x0 - half);
  yield 0.25;
  yield* walkTo(c, x0);
  yield* turnTo(c, 1);
}
export function* sit(c) {
  if (c.stance === 'nap') {
    c.stance = 'stand';
    yield 0.5;
  }
  over(c, { stretch: 0.9 });
  yield 0.12;
  clear(c, 'stretch');
  c.stance = 'sit';
  yield 0.22;
  c.squashKick += 0.9;
  yield 0.4;
}
export function* stand(c) {
  if (c.stance === 'nap') {
    c.stance = 'stand';
    yield 0.5;
    yield* stretchUp(c);
    return;
  }
  over(c, { stretch: 0.84, lean: 0.1 });
  yield 0.14;
  clear(c, 'stretch', 'lean');
  c.stance = 'stand';
  yield 0.3;
}
export function* nap(c) {
  if (c.stance !== 'nap') {
    yield* yawn(c);
    c.stance = 'nap';
  }
  yield 1.2;
  let n = 0;
  while (c.stance === 'nap') {
    if (c.fx) {
      const p = c.topPoint();
      p.x += 0.12 * c.facing;
      c.fx.emit('z', p, { vx: 0.14 * c.facing, vy: 0.26, size: 0.07 + 0.02 * (n % 3), life: 2.2 });
    }
    n++;
    if (n % 4 === 3) {
      over(c, { earL: 0.5 });
      yield 0.12;
      clear(c, 'earL');
    }
    yield 1.5;
  }
}

function* earFlick(c) {
  const k = c.r() < 0.5 ? 'earL' : 'earR';
  for (let i = 0; i < 2; i++) {
    over(c, { [k]: 0.55 });
    yield 0.07;
    over(c, { [k]: -0.1 });
    yield 0.09;
  }
  clear(c, k);
}
function* lookAbout(c) {
  const s = c.r() < 0.5 ? 1 : -1;
  c.wander.x = 0.4 + 0.75 * s;
  c.wander.y = c.r() * 0.35;
  c.wander.t = 1.1;
  over(c, { headA: 0.12 * s, lean: 0.04 * s, headX: 0.05 * s });
  yield 0.8;
  c.wander.x = 0.4 - 0.7 * s;
  c.wander.y = c.r() * 0.3 - 0.1;
  c.wander.t = 1.1;
  c.blinkT = 0.01;
  over(c, { headA: -0.1 * s, lean: -0.04 * s, headX: -0.04 * s });
  yield 0.8;
  clear(c, 'headA', 'lean', 'headX');
  yield 0.2;
}
function* bigBreath(c) {
  over(c, { stretch: 1.09, headA: -0.08, earUp: 0.1 });
  yield 0.7;
  clear(c, 'headA', 'earUp');
  over(c, { stretch: 0.9 });
  c.faceOver.open = 0.22;
  c.faceOver.up = 0.35;
  if (c.fx) {
    const p = c.headPoint();
    p.x += 0.24 * c.facing;
    p.y -= 0.08;
    c.fx.emit('puff', p, { vx: 0.35 * c.facing, vy: 0.02, size: 0.04, life: 0.7 });
  }
  yield 0.6;
  clear(c, 'stretch');
  c.faceOver = {};
  yield 0.3;
}
function* bob(c) {
  const T = 0.21 / c.beat;
  for (let i = 0; i < 4; i++) {
    over(c, { stretch: 0.91, lean: i % 2 ? 0.05 : -0.05, headA: i % 2 ? -0.07 : 0.07 });
    yield T;
    over(c, { stretch: 1.05 });
    yield T;
  }
  clear(c, 'stretch', 'lean', 'headA');
}
function* shakeOff(c) {
  over(c, { stretch: 0.9 });
  yield 0.15;
  const t0 = c.t;
  while (c.t - t0 < 0.62) {
    const a = Math.sin((c.t - t0) * 46) * (1 - (c.t - t0) / 0.7);
    over(c, { lean: a * 0.16, headA: -a * 0.22, armOut: 0.5 });
    c.faceOver.squeeze = 1;
    yield;
  }
  c.faceOver = {};
  clear(c, 'stretch', 'lean', 'headA', 'armOut');
  yield 0.3;
}
function* rubEye(c) {
  over(c, { hands: 'rub', headA: 0.12 });
  c.faceOver.up = 0.15;
  yield 1.1;
  clear(c, 'hands', 'headA');
  c.faceOver = {};
  c.blinkT = 0.05;
  yield 0.3;
}
export function* stretchUp(c) {
  over(c, { stretch: 0.86 });
  yield 0.25;
  over(c, { stretch: 1.17, hands: 'up', earUp: 0.5, tail: 0.5, headA: -0.1 });
  Object.assign(c.faceOver, { up: 0, low: 0, arc: -1, open: 0.4 });
  yield 0.9;
  c.over = {};
  c.faceOver = {};
  c.squashKick += 0.6;
  yield 0.35;
}
export function* yawn(c) {
  over(c, { stretch: 1.1, headA: -0.16, earUp: -0.2, hands: 'mouth' });
  Object.assign(c.faceOver, { up: 0, low: 0, arc: -1, open: 1.1, wide: 1.1 });
  yield 0.95;
  Object.assign(c.faceOver, { open: 0.1, up: 0.25, low: 0.9 });
  over(c, { stretch: 0.92, headA: 0.1 });
  yield 0.45;
  c.over = {};
  c.faceOver = {};
}
export function* sneeze(c) {
  Object.assign(c.faceOver, { up: 0.35, slope: -0.3, open: 0.4 });
  over(c, { stretch: 1.06, lean: -0.08, headA: -0.12 });
  yield 0.28;
  over(c, { stretch: 1.12, lean: -0.14, headA: -0.2 });
  yield 0.3;
  Object.assign(c.faceOver, { squeeze: 1, open: 0.9 });
  over(c, { stretch: 0.78, lean: 0.22, headA: 0.3, earUp: 0.5 });
  c.squashKick += 1.4;
  if (c.fx)
    for (let i = 0; i < 4; i++) {
      const p = c.headPoint();
      p.x += 0.26 * c.facing;
      p.y -= 0.08;
      c.fx.emit('puff', p, { vx: (0.9 + c.r() * 0.7) * c.facing, vy: c.r() * 0.5 - 0.1, size: 0.045, life: 0.5 });
    }
  yield 0.22;
  c.over = {};
  c.faceOver = {};
  Object.assign(c.faceOver, { pupil: 0.7, browUp: 0.2, brow: 1 });
  yield 0.7;
  c.faceOver = {};
}
function* tapFoot(c) {
  for (let i = 0; i < 5; i++) {
    over(c, { stomp: 0.035 });
    yield 0.09;
    over(c, { stomp: 0 });
    yield 0.14;
  }
  clear(c, 'stomp');
}
function* hum(c) {
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    over(c, { lean: 0.06 * s, headA: 0.13 * s, stretch: 0.97 });
    Object.assign(c.faceOver, { up: 0, low: 0, arc: 1, open: i % 3 ? 0.25 : 0.05, wide: 0.6 });
    if (i % 2 === 0) c.puffs('note', 1, { size: 0.09 });
    yield 0.16;
    over(c, { stretch: 1.04 });
    yield 0.2;
  }
  c.over = {};
  c.faceOver = {};
}

// What a feeling looks like as it arrives. After this the mood itself keeps colouring the pose.
export function* feel(c, name) {
  if (c.stance !== 'stand' && ['joy', 'surprised', 'cross', 'scared'].includes(name)) {
    c.stance = 'stand';
    yield 0.25;
  }
  c.over = {};
  c.faceOver = {};
  if (name === 'happy') {
    yield* hop(c, 1, 0.6);
    Object.assign(c.faceOver, { up: 0, low: 0, arc: 1 });
    yield* bob(c);
    yield 0.8;
  } else if (name === 'joy') {
    over(c, { hands: 'up' });
    for (let i = 0; i < 3; i++) {
      yield* hop(c, 1, 1);
      over(c, { hands: 'up' });
      if (i < 2) c.puffs('star', 2, { spread: 0.9 });
    }
    yield 0.5;
    clear(c, 'hands');
  } else if (name === 'love') {
    yield* bob(c);
    for (let i = 0; i < 4; i++) {
      c.puffs('heart', 1, { size: 0.11 });
      yield 0.35;
    }
  } else if (name === 'curious') {
    c.wander = { x: 0.95, y: 0.15, t: 1.4 };
    c.puffs('ask', 1, { size: 0.12, spread: 0.1, vx: 0 });
    yield 1;
    c.wander = { x: -0.2, y: 0.1, t: 1.2 };
    over(c, { headA: -0.3 });
    yield 0.9;
  } else if (name === 'surprised') {
    c.puffs('bang', 1, { size: 0.13, spread: 0.05, vx: 0 });
    yield* hop(c, 1, 0.5, -0.1 * c.facing);
    yield 0.8;
  } else if (name === 'proud') {
    over(c, { stretch: 0.88 });
    yield 0.18;
    over(c, { stretch: 1.1, headA: -0.08 });
    c.puffs('star', 3, { spread: 0.8 });
    yield 1.1;
    c.over = {};
  } else if (name === 'shy') {
    over(c, { lean: -0.08, stretch: 0.93 });
    yield 0.7;
    Object.assign(c.faceOver, { up: 0, low: 0, arc: 1 });
    yield 0.5;
    c.faceOver = {};
    yield 0.6;
  } else if (name === 'sad') {
    over(c, { stretch: 1.08, headA: -0.05 });
    Object.assign(c.faceOver, { open: 0.15 });
    yield 0.55;
    c.over = {};
    c.faceOver = {};
    yield 0.8;
    while (c.mood === 'sad') {
      if (c.fx) {
        const e = c.facePoint(
            -c.rig.faceBase.spread * (c.r() < 0.5 ? 1 : -1),
            c.rig.faceBase.ey - c.rig.faceBase.size * 1.2,
          ),
          p = c.worldPoint(e.x, e.y);
        c.fx.emit('tear', p, { vx: 0.05 * c.facing, vy: 0.05, size: 0.045, g: 3.2, floor: c.y, life: 1.6 });
      }
      yield 1.3;
      over(c, { stretch: 1.045 });
      yield 0.16;
      over(c, { stretch: 0.95 });
      yield 0.18;
      c.over = {};
      yield 1.1;
    }
  } else if (name === 'scared') {
    yield* hop(c, 1, 0.35, -0.14 * c.facing);
    c.puffs('sweat', 3, { spread: 0.7, size: 0.06 });
    yield 1.4;
  } else if (name === 'cross') {
    for (let i = 0; i < 3; i++) {
      over(c, { stomp: 0.09, stretch: 1.05 });
      yield 0.13;
      over(c, { stomp: 0, stretch: 0.9 });
      c.squashKick += 0.7;
      if (c.fx) c.fx.emit('puff', c.worldPoint(-0.1, 0.03), { vx: -0.4, vy: 0.2, size: 0.05 });
      yield 0.16;
    }
    c.over = {};
    c.puffs('steam', 2, { spread: 0.5 });
    yield 0.6;
  } else if (name === 'sleepy') yield* yawn(c);
}
