// One canvas, three views. This file owns the renderer, the clock and the pointer; the views own what is seen.
import * as THREE from 'three';
import { Post } from '../post.js';
import { LIGHT } from '../shader.js';
import { OPTIONS } from '../creature.js';
import { EggsView } from './view-eggs.js';
import { CompareView } from './view-compare.js';
import { CornerView } from './view-corner.js';
import { Panel } from './panel.js';

const PAPER = new THREE.Color(0xdfeae0);
const $ = (id) => document.getElementById(id);

class App {
  constructor() {
    this.canvas = $('canvas');
    this.names = $('names');
    this.options = OPTIONS;
    this.pointer = { x: 0, y: 0, active: false, last: -99 };
    this.time = 0;
    this.idle = 99;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.info.autoReset = false;
    this.post = new Post(this.renderer);
    this.views = {};
    this.make = {
      eggs: () => new EggsView(this),
      compare: () => new CompareView(this),
      corner: () => new CornerView(this),
    };
    this.sharp = Math.min(devicePixelRatio || 1, 2);
    this.slow = 0;
    this.fps = 60;
    this.resize();
    new ResizeObserver(() => this.resize()).observe($('stage'));
    this.listen();
    this.panel = new Panel(this);
    const start = location.hash.slice(1);
    this.show(this.make[start] ? start : 'eggs');
    addEventListener('hashchange', () => {
      const v = location.hash.slice(1);
      if (this.make[v] && v !== this.name) this.show(v);
    });
    this.last = performance.now();
    if (!new URLSearchParams(location.search).has('manual')) requestAnimationFrame((t) => this.loop(t));
    window.app = this;
    window.ready = true;
  }
  show(name) {
    this.view?.leave?.();
    this.names.replaceChildren();
    this.name = name;
    document.body.dataset.view = name;
    this.view = this.views[name] ??= this.make[name]();
    for (const c of this.view.cells || []) c.label = null;
    this.view.layout?.();
    this.view.enter();
    this.panel.show(name);
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  }
  resize() {
    const box = $('stage').getBoundingClientRect();
    this.w = Math.max(1, box.width);
    this.h = Math.max(1, box.height);
    const k = Math.min(this.sharp, Math.sqrt(3.6e6 / (this.w * this.h)));
    this.renderer.setPixelRatio(k);
    this.renderer.setSize(this.w, this.h, false);
    this.post.setSize(Math.round(this.w * k), Math.round(this.h * k));
    this.view?.layout?.();
  }
  addLabel(text, onClick) {
    const el = document.createElement(onClick ? 'button' : 'p');
    el.textContent = text;
    if (onClick) el.addEventListener('click', onClick);
    this.names.append(el);
    return el;
  }
  say(text) {
    const n = $('note');
    n.textContent = text;
    n.classList.add('on');
    clearTimeout(this.noteT);
    this.noteT = setTimeout(() => n.classList.remove('on'), 3200);
  }

  // Where the creatures look: the pointer, if it moved lately, as a point in the view's world.
  gazePoint(camera, z = 1.6) {
    const p = this.pointer;
    if (!p.active || this.time - p.last > 5) return null;
    if (camera.isOrthographicCamera)
      return new THREE.Vector3(
        ((p.x + 1) / 2) * (camera.right - camera.left) + camera.left,
        ((p.y + 1) / 2) * (camera.top - camera.bottom) + camera.bottom,
        z,
      );
    const v = new THREE.Vector3(p.x, p.y, 0.5).unproject(camera).sub(camera.position);
    return v.multiplyScalar((z - camera.position.z) / v.z).add(camera.position);
  }
  listen() {
    const at = (e) => {
        const b = this.canvas.getBoundingClientRect();
        return { x: ((e.clientX - b.left) / b.width) * 2 - 1, y: 1 - ((e.clientY - b.top) / b.height) * 2 };
      },
      c = this.canvas;
    const track = (e) => {
      Object.assign(this.pointer, at(e), { active: true, last: this.time });
      this.idle = 0;
    };
    addEventListener('pointermove', (e) => {
      track(e);
      if (this.held) this.view.move?.(at(e));
    });
    c.addEventListener('pointerdown', (e) => {
      track(e);
      c.setPointerCapture(e.pointerId);
      this.held = at(e);
      this.view.down?.(this.held);
    });
    const end = (e) => {
      if (!this.held) return;
      const p = at(e),
        still = Math.hypot(p.x - this.held.x, p.y - this.held.y) < 0.03;
      this.held = null;
      this.view.up?.(p);
      if (still) this.view.tap?.(p);
      if (e.pointerType === 'touch') this.pointer.last = this.time - 3.5;
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    document.addEventListener('mouseleave', () => {
      this.pointer.active = false;
    });
    c.addEventListener(
      'wheel',
      (e) => {
        if (this.view.zoomTo === undefined) return;
        e.preventDefault();
        this.view.zoomTo = Math.min(1.12, Math.max(0.5, this.view.zoomTo * (1 + e.deltaY * 0.0009)));
      },
      { passive: false },
    );
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.view.select?.(null);
    });
  }

  // ---- the clock ----
  loop(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (!document.hidden && dt > 0) {
      this.step(dt);
      this.draw();
      this.watchSpeed(dt);
    }
    requestAnimationFrame((t) => this.loop(t));
  }
  step(dt) {
    this.time += dt;
    this.idle += dt;
    LIGHT.uTime.value += dt * this.options.tempo;
    LIGHT.uWind.value = this.calm ? 0.25 : 1 + 0.5 * Math.sin(this.time * 0.37);
    this.view.update(dt);
  }
  draw() {
    const r = this.renderer,
      v = this.view;
    r.info.reset();
    v.before?.(r);
    r.setRenderTarget(this.post.main);
    r.setClearColor(PAPER, 1);
    r.clear();
    r.render(v.scene, v.camera);
    this.post.finish(v.camera, v.dof && this.post.look.blur > 0.01);
  }
  watchSpeed(dt) {
    // if the machine cannot keep up, draw fewer pixels rather than fewer frames
    this.fps += (1 / dt - this.fps) * 0.05;
    this.slow = this.fps < 42 ? this.slow + dt : 0;
    if (this.slow > 2.5 && this.sharp > 0.75) {
      this.sharp = Math.max(0.75, this.sharp * 0.8);
      this.slow = 0;
      this.fps = 60;
      this.resize();
    }
  }
}
new App();
