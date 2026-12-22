// Side by side: the painted jelly against the drawn one, and the choices the owner may want to make by eye.
import * as THREE from 'three';
import { Creature, turnTo, hop, nap } from '../creature.js';
import { Fx } from '../fx.js';
import { JELLY, HUSH, FIRST } from '../records.js';
import { roll } from '../dice.js';
import { TILE_LIGHT, Bake, draw, G } from '../world.js';
import { closedSpline, roughen, shift } from '../geom.js';
import { ellipse } from '../parts.js';

export const LOOKS = {
  // painted picture -> how the drawn one gets to the same feeling
  Happy: ['painted-happy.png', (c) => c.setMood('happy')],
  Surprised: ['painted-surprised.png', (c) => c.setMood('surprised')],
  Sleepy: ['painted-sleepy.png', (c) => c.setMood('sleepy')],
  Sad: ['painted-sad.png', (c) => c.setMood('sad')],
  Overjoyed: ['painted-joy.png', (c) => c.setMood('joy')],
  Asleep: [
    'painted-asleep.png',
    (c) => {
      c.mood = 'calm';
      c.run(nap(c));
    },
  ],
};
export const MODES = {
  painted: {
    title: 'Painted and drawn',
    about:
      'Left: the painted jelly, a still picture. Right: the same creature drawn live from a record of about 600 characters.',
  },
  hush: {
    title: 'Hush',
    about:
      'My own creature. It carries the night around in its ears, and wraps itself up in them to sleep. Drop it from a height in the corner and the ears catch the air.',
  },
  turn: {
    title: 'Three ways to turn',
    about:
      'The card flip you liked, the same flip with the eyes leading, and a turn with no card at all: the face rolls round the front, and the drawing mirrors at the one moment it is symmetrical.',
    names: ['Card flip', 'Eyes lead, then the card', 'Face rolls round'],
    own: [{ turn: 'card' }, { turn: 'lead' }, { turn: 'round' }],
  },
  eyes: {
    title: 'Eyes that follow',
    about: 'Move the pointer or drag a finger. Leave it alone and a firefly takes over.',
    names: ['Do not follow', 'Only the pupils', 'The whole face'],
    own: [{ follow: 'off' }, { follow: 'pupils' }, { follow: 'full' }],
  },
  weight: {
    title: 'Softness',
    about: 'The same hop with the soft body switched off, as tuned, and turned up.',
    names: ['Stiff', 'As tuned', 'Very soft'],
    own: [{ squash: 0 }, { squash: 1 }, { squash: 1.8 }],
  },
};
export const CAST = {
  Jelly: () => JELLY,
  Hush: () => HUSH,
  Miso: () => FIRST[3],
  'Old Pebblesworth': () => FIRST[2],
  'Someone new': () => roll(Math.floor(Math.random() * 1e6)),
};

export class CompareView {
  constructor(app) {
    this.app = app;
    this.scene = new THREE.Scene();
    this.dof = false;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -20, 20);
    this.mode = 'painted';
    this.record = JELLY;
    this.items = [];
    this.spots = [];
    this.look = 'Happy';
    this.returnHome = true;
    this.t = 0;
    this.fly = new THREE.Vector3();
    this.flyMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.3),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec2 q; void main(){ float d=length(q); gl_FragColor=vec4(mix(vec3(.95,.62,.12),vec3(1.,.95,.6),smoothstep(.35,.1,d)),smoothstep(1.,.0,d)*.55+smoothstep(.3,.2,d)); }',
      }),
    );
    this.scene.add(this.flyMesh);
  }
  get actors() {
    return this.spots.map((s) => s.creature);
  }
  set(mode = this.mode, record = this.record) {
    this.mode = mode;
    this.record = record;
    for (const s of this.spots) {
      s.group.removeFromParent();
      s.creature.dispose();
      s.label?.remove();
    }
    for (const it of this.items) {
      it.mesh.removeFromParent();
      it.dispose();
    }
    this.items = [];
    if (this.ground) this.scene.remove(this.ground);
    const M = MODES[mode],
      n = M.own ? 3 : 1,
      rec = mode === 'painted' ? JELLY : mode === 'hush' ? HUSH : record;
    this.spots = [];
    for (let i = 0; i < n; i++) {
      const fx = new Fx(),
        c = new Creature(rec, { fx }),
        group = new THREE.Group(),
        spot = { creature: c, fx, group, name: M.names?.[i], x: 0, y: 0 };
      c.own = M.own?.[i];
      c.gazeAt = () => {
        const p = this.gaze();
        return p && new THREE.Vector3(p.x, p.y - spot.y, p.z);
      };
      group.add(c.group, fx.mesh);
      this.scene.add(group);
      this.spots.push(spot);
    }
    this.layout();
    this.t = 0;
    this.beat = 0.8;
    if (mode === 'painted') this.show(this.look);
    this.onMode?.(mode);
  }
  show(look) {
    this.look = look;
    LOOKS[look][1](this.spots[0].creature);
    this.onLook?.(look, LOOKS[look][0]);
  }
  gaze() {
    const p = this.app.gazePoint(this.camera);
    return p ? new THREE.Vector3(p.x, p.y, 1.6) : this.mode === 'eyes' ? this.fly : null;
  }
  layout() {
    if (!this.spots.length) return;
    const a = this.app.w / this.app.h,
      n = this.spots.length,
      tall = a < 0.95 && n > 1;
    const W = 1.7;
    if (this.mode === 'painted') {
      this.h = Math.max(1.95, 3.5 / a);
      this.spots[0].x = Math.min(0.88, (this.h * a) / 4);
      this.spots[0].y = 0;
    } else if (n === 1) {
      this.h = Math.max(1.9, 2.4 / a);
      this.spots[0].x = 0;
      this.spots[0].y = 0;
    } else if (tall) {
      this.h = Math.max(1.72 * 3 + 0.3, 2 / a);
      this.spots.forEach((s, i) => {
        s.x = 0;
        s.y = (1 - i) * 1.72;
      });
    } else {
      this.h = Math.max(2.1, (W * 3.1) / a);
      this.spots.forEach((s, i) => {
        s.x = (i - 1) * W;
        s.y = 0;
      });
    }
    this.tall = tall;
    const bake = new Bake(),
      bare = this.mode === 'painted';
    for (const s of this.spots) {
      s.creature.x = s.creature.homeX = s.x;
      s.creature.paceWidth = 0.3;
      const r = 0.72;
      if (bare) {
        bake.add(
          draw([{ poly: ellipse(0, -0.005, 0.46, 0.065, 0.03), len: 0.2, col: [0.42, 0.42, 0.55], mat: 'light' }], {
            w: 0,
          }),
          s.x + 0.02,
          s.y,
          0,
        );
        continue;
      } // the painted one stands on a flat shadow, so give ours the same
      bake.add(
        draw(
          [
            {
              big: true,
              poly: roughen(
                closedSpline(
                  [
                    [-r, -0.05],
                    [-r * 0.6, 0.025],
                    [0, 0.045],
                    [r * 0.6, 0.025],
                    [r, -0.05],
                    [r * 0.5, -0.1],
                    [-r * 0.5, -0.1],
                  ],
                  0.03,
                ),
                'tuft',
                0.018,
                4,
              ),
              len: 0.15,
              col: shift(G.moss, -0.08),
              tip: shift(G.moss, 0.07),
              mat: 'fuzz',
            },
          ],
          { w: 0.8 },
        ),
        s.x,
        s.y,
        0,
      );
    }
    if (this.ground) this.scene.remove(this.ground);
    this.ground = bake.mesh({});
    this.ground.position.z = -0.4;
    this.scene.add(this.ground);
    for (const s of this.spots) s.group.position.y = s.y;
  }
  enter() {
    TILE_LIGHT();
    Object.assign(this.app.post.look, { bloom: 0.32, vignette: 0, grain: 0.006, warmth: 0, exposure: 1 });
    if (!this.spots.length) this.set();
  }
  leave() {
    for (const s of this.spots) {
      s.label?.remove();
      s.label = null;
    }
  }
  update(dt) {
    const s = dt * this.app.options.tempo;
    this.t += dt;
    this.beat -= s;
    const t = this.t;
    this.fly.set(
      Math.sin(t * 0.7) * this.h * 0.42 * Math.min(1.4, this.app.w / this.app.h),
      0.72 + Math.sin(t * 1.13) * 0.6,
      1.5,
    );
    this.flyMesh.visible = this.mode === 'eyes' && !this.app.gazePoint(this.camera);
    this.flyMesh.position.copy(this.fly);
    if (this.beat <= 0) {
      // the comparisons repeat by themselves, all together, so the eye can move between them
      if (this.mode === 'turn') {
        this.beat = 1.7;
        const dir = -this.spots[0].creature.facing;
        for (const k of this.spots) k.creature.run(turnTo(k.creature, dir));
      }
      if (this.mode === 'weight') {
        this.beat = 2.1;
        for (const k of this.spots) k.creature.run(hop(k.creature, 1, 1.15));
      }
    }
    for (const k of this.spots) {
      const c = k.creature;
      if (this.mode !== 'painted' && this.mode !== 'hush') c.auto = false;
      c.update(dt);
      k.fx.update(s);
    }
    for (const it of this.items) {
      it.update(s);
      it.present();
    }
    const a = this.app.w / this.app.h,
      C = this.camera,
      cy = this.tall ? 0.56 : this.mode === 'painted' ? 0.66 : 0.68;
    C.left = (-this.h * a) / 2;
    C.right = (this.h * a) / 2;
    C.top = cy + this.h / 2;
    C.bottom = cy - this.h / 2;
    C.updateProjectionMatrix();
    const u = this.app.h / this.h;
    for (const k of this.spots)
      if (k.name) {
        const el = (k.label ??= this.app.addLabel(k.name));
        el.style.transform = `translate(-50%,0) translate(${(k.x * u + this.app.w / 2).toFixed(1)}px, ${((cy - (k.y - 0.14)) * u + this.app.h / 2).toFixed(1)}px)`;
      }
    this.onFrame?.({ u, cy });
  }
  tap() {}
  each(fn) {
    this.spots.forEach((s, i) => fn(s.creature, { scene: s.group, items: this.items, bounds: () => 0.6 }, i));
  }
  neighbours() {
    return [];
  }
}
