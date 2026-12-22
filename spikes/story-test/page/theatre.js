// Shows a stage: the visual test's corner, a camera that keeps everybody in the picture, and the bubbles.
import * as THREE from 'three';
import { World, setHour } from '../../visual-test/src/world.js';
import { Post } from '../../visual-test/src/post.js';
import { Bake } from '../../visual-test/src/world.js';
import { Fx } from '../../visual-test/src/fx.js';
import { LIGHT } from '../../visual-test/src/shader.js';
import { Creature, OPTIONS } from '../../visual-test/src/creature.js';
import { Egg } from '../../visual-test/src/items.js';
import { clamp } from '../../visual-test/src/geom.js';
import { Stage } from '../play/stage.js';
import { EGG, PLACES } from '../play/verbs.js';
import { EGG_RECORD, bubbleHTML, makeIcons } from './icons.js';

export class Theatre {
  constructor(canvas, layer, records, things) {
    this.canvas = canvas;
    this.layer = layer; // the bubbles are page elements on top of the canvas
    this.records = records;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.post = new Post(this.renderer);
    this.icons = makeIcons(this.renderer, this.post, records, things);
    this.world = new World();
    this.scene = this.world.scene;
    this.bush = this.plantBush();
    this.fx = new Fx();
    this.scene.add(this.fx.mesh);
    this.egg = new Egg(new Creature(EGG_RECORD));
    Object.assign(this.egg, { x: EGG.x, y: 0.07, z: EGG.z });
    this.scene.add(this.egg.group);
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 80);
    this.view = { x: 0, d: 8 };
    this.shown = new Map();
    this.sharp = Math.min(devicePixelRatio || 1, 2);
    this.fps = 60;
    this.slow = 0;
    Object.assign(this.post.look, { bloom: 0.5, vignette: 0.25, grain: 0.012 });
    this.resize();
  }
  plantBush() {
    // something to hide behind; it is there in every scene
    const p = PLACES.bush,
      kit = this.world.kit,
      b = new Bake();
    b.add(kit.bush[0], p.x, -0.06, p.z + 0.2, 0.62, { loose: 0.012 });
    b.add(kit.tuft[3], p.x - 0.36, -0.012, p.z + 0.24, 1, { loose: 0.14 });
    b.add(kit.tuft[1], p.x + 0.34, -0.012, p.z + 0.25, 1, { flip: true, loose: 0.14 });
    const m = b.mesh();
    this.scene.add(m);
    return m;
  }
  open(situation, beats) {
    this.close();
    this.stage = new Stage(situation, this.records, { scene: this.scene, fx: this.fx });
    this.stage.play(beats);
    setHour(situation.hour, this.world, this.post);
    LIGHT.uShadowOn.value = 1;
    this.aim(1);
    this.draw();
    return this.stage;
  }
  close() {
    this.stage?.dispose();
    this.stage = null;
    this.fx.list = [];
    this.layer.replaceChildren();
    this.shown.clear();
  }
  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    this.w = Math.max(1, box.width);
    this.h = Math.max(1, box.height);
    const k = Math.min(this.sharp, Math.sqrt(2.6e6 / (this.w * this.h)));
    this.renderer.setPixelRatio(k);
    this.renderer.setSize(this.w, this.h, false);
    this.post.setSize(Math.round(this.w * k), Math.round(this.h * k));
    this.camera.aspect = this.w / this.h;
    this.camera.fov = this.camera.aspect > 1.1 ? 24 : 32;
    this.camera.updateProjectionMatrix();
    if (this.stage) {
      this.aim(1);
      this.draw(); // a new size empties the canvas; fill it at once, or it flashes
    }
  }
  aim(k) {
    // wide enough for everybody, no wider; on a narrow screen it leans towards whoever is acting
    const a = this.stage.actors,
      xs = a.map((c) => c.x),
      lo = Math.min(...xs),
      hi = Math.max(...xs),
      t = Math.tan((this.camera.fov * Math.PI) / 360),
      wide = (hi - lo) / 2 + 0.85,
      d = clamp(wide / (t * this.camera.aspect) + 0.6, 5.5, this.camera.aspect > 1.1 ? 8.6 : 11.5),
      seen = (d - 0.6) * t * this.camera.aspect,
      f = this.stage.focus;
    let x = (lo + hi) / 2;
    if (f && seen < wide) x = clamp(f.x, lo + seen - 0.85, hi - seen + 0.85);
    x = clamp(x, -1.1, 1.1);
    this.view.x += (x - this.view.x) * k;
    this.view.d += (d - this.view.d) * k;
    const C = this.camera,
      v = this.view;
    C.position.set(v.x, 1.6, v.d);
    C.lookAt(v.x, 0.78, 0);
    C.updateMatrixWorld();
    this.world.fit(C);
    this.post.look.focus = v.d - 0.4;
    this.post.look.blur = 0.8;
  }
  step(dt) {
    const s = Math.min(dt, 0.1) * OPTIONS.tempo;
    LIGHT.uTime.value += s;
    LIGHT.uWind.value = 1;
    this.stage.update(dt);
    this.egg.update(s);
    this.egg.present();
    this.world.update(s, this.stage.t, this.stage.actors);
    this.aim(1 - Math.exp(-dt * 1.3));
  }
  draw() {
    const r = this.renderer;
    this.world.renderShadow(r, [...this.stage.actors.map((c) => c.rig.mesh), ...Object.values(this.stage.things).map((t) => t.mesh), ...[this.egg.whole.mesh]]);
    r.setRenderTarget(this.post.main);
    r.setClearColor(0xdfeae0, 1);
    r.clear();
    r.render(this.scene, this.camera);
    this.post.finish(this.camera, true);
    this.placeBubbles();
  }
  placeBubbles() {
    const live = new Set(this.stage.bubbles);
    for (const [b, el] of this.shown)
      if (!live.has(b)) {
        el.remove();
        this.shown.delete(b);
      }
    for (const b of live) {
      let el = this.shown.get(b);
      if (!el) {
        el = document.createElement('div');
        el.className = 'bubble ' + b.kind;
        el.innerHTML = bubbleHTML(b, this.icons);
        this.layer.append(el);
        this.shown.set(b, el);
      }
      const p = b.c.topPoint();
      p.y += 0.1;
      p.project(this.camera);
      const half = el.offsetWidth / 2 + 6,
        x = clamp(((p.x + 1) / 2) * this.w, half, this.w - half),
        y = Math.max(((1 - p.y) / 2) * this.h, el.offsetHeight + 16);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
  watchSpeed(dt) {
    // a slow machine draws fewer pixels rather than fewer frames
    this.fps += (1 / dt - this.fps) * 0.05;
    this.slow = this.fps < 40 ? this.slow + dt : 0;
    if (this.slow > 2.5 && this.sharp > 0.7) {
      this.sharp = Math.max(0.7, this.sharp * 0.8);
      this.slow = 0;
      this.fps = 60;
      this.resize();
    }
  }
}
