// The egg shelf: a batch of records hatches side by side, untouched. Tap one to look closer.
import * as THREE from 'three';
import { Creature } from '../src/creature.js';
import { Egg } from '../src/items.js';
import { hatch } from '../src/moments.js';
import { Fx } from '../src/fx.js';
import { rng, closedSpline, roughen, shift } from '../src/geom.js';
import { draw, plants, G, Bake, TILE_LIGHT } from '../src/world.js';

const CELL = { w: 1.62, h: 1.86 }; // room for one creature, in world units
const FLOOR = 0.36; // how far the ground sits above the bottom of its cell (names go below it)

export class EggsView {
  constructor(app) {
    this.app = app;
    this.scene = new THREE.Scene();
    this.dof = false;
    this.rows = [];
    this.cells = [];
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -20, 20);
    this.frame = { x: 0, y: 0, h: 4 };
    this.target = { ...this.frame }; // what the camera shows, and where it is heading
    this.selected = null;
    this.items = [];
  }
  get actors() {
    return this.cells.map((c) => c.creature);
  }

  // ---- a batch ----------------------------------------------------------------------------------------------
  hatch(records, { eggs = true, speed = 1.7 } = {}) {
    this.clear();
    this.records = records;
    records.forEach((record, i) => {
      const creature = new Creature(record, {}),
        cell = { creature, record, i, light: { v: 0 }, delay: 0.25 + i * 0.13 };
      creature.homeX = 0;
      creature.paceWidth = 0.22;
      this.cells.push(cell);
      if (eggs) {
        cell.egg = new Egg(creature);
        cell.speed = speed * (0.92 + rng(i + 3)() * 0.2);
        creature.group.visible = false;
        creature.auto = false;
      }
    });
    this.layout(true);
  }
  replace(cell, record) {
    // one creature makes way for another, in the same spot
    this.drop(cell);
    cell.blob = null;
    cell.creature = new Creature(record, {});
    cell.record = record;
    cell.egg = new Egg(cell.creature);
    cell.delay = 0.2;
    cell.speed = 1.2;
    cell.creature.group.visible = false;
    cell.creature.auto = false;
    cell.creature.paceWidth = 0.22;
    this.place(cell);
    this.records = this.cells.map((c) => c.record);
  }
  drop(cell) {
    cell.label?.remove();
    cell.label = null;
    const c = cell.creature;
    if (cell.blob) cell.blob.removeFromParent();
    if (c.item) {
      const it = c.item;
      it.release(this.scene);
      it.mesh.removeFromParent();
      it.dispose();
      it.row.items.splice(it.row.items.indexOf(it), 1);
    }
    c.group.removeFromParent();
    c.dispose();
    if (cell.egg) {
      cell.egg.group.removeFromParent();
      cell.egg.dispose();
      cell.egg = null;
    }
  }
  clear() {
    this.select(null);
    for (const c of this.cells) this.drop(c);
    this.cells = [];
    for (const r of this.rows) this.scene.remove(r.group);
    this.rows = [];
  }

  // ---- layout -----------------------------------------------------------------------------------------------
  layout(force = false) {
    const n = this.cells.length;
    if (!n) return;
    const aspect = this.app.w / this.app.h;
    let best = null;
    for (const cols of [2, 3, 4, 5, 6, 7]) {
      const rows = Math.ceil(n / cols),
        h = Math.max(rows * CELL.h + 0.1, (cols * CELL.w) / aspect);
      if (!best || h < best.h - 0.01) best = { cols, rows, h };
    }
    const same = this.grid && !force && best.cols === this.grid.cols;
    this.grid = best;
    this.home = { x: 0, y: 0, h: best.h };
    if (!same) {
      for (const r of this.rows) this.scene.remove(r.group);
      this.rows = [];
      for (let j = 0; j < best.rows; j++) {
        const group = new THREE.Group(),
          fx = new Fx(),
          bake = new Bake();
        group.position.y = ((best.rows - 1) / 2 - j) * CELL.h - CELL.h / 2 + FLOOR;
        group.add(fx.mesh);
        const count = Math.min(best.cols, n - j * best.cols);
        for (let i = 0; i < count; i++) mound(bake, (i - (count - 1) / 2) * CELL.w, j * 20 + i);
        const ground = bake.mesh({});
        ground.position.z = -0.4;
        group.add(ground);
        this.scene.add(group);
        this.rows.push({ group, fx, count, scene: group, items: [], returnHome: true, bounds: (c) => 0.6 });
      }
      for (const cell of this.cells) this.place(cell);
    }
    this.target = this.selected ? this.closeUp(this.selected) : { ...this.home };
    if (force) this.frame = { ...this.target };
  }
  place(cell) {
    const row = (cell.row = this.rows[Math.floor(cell.i / this.grid.cols)]),
      k = cell.i % this.grid.cols,
      x = (k - (row.count - 1) / 2) * CELL.w,
      c = cell.creature;
    cell.x = x;
    c.x = c.homeX = x;
    c.z = 0;
    c.fx = row.fx;
    row.group.add(c.group);
    if (!cell.blob) cell.blob = contactShadow();
    row.group.add(cell.blob);
    if (cell.egg) {
      Object.assign(cell.egg, { x, y: 0, z: -0.05 });
      row.group.add(cell.egg.group);
    }
    c.gazeAt = () => {
      const p = this.app.gazePoint(this.camera);
      return p && new THREE.Vector3(p.x, p.y - row.group.position.y, 1.6);
    };
  }
  closeUp(cell) {
    // the record card covers the right-hand side, so aim a little that way
    const card = innerWidth > 820 ? Math.min(350, innerWidth * 0.3) + 22 : 0,
      free = (this.app.w - card) / this.app.h,
      h = Math.max(1.75, 1.9 / free);
    return { x: cell.x + ((card / 2) * h) / this.app.h, y: cell.row.group.position.y + 0.55, h };
  }
  select(cell) {
    this.selected = cell;
    if (this.home) this.target = cell ? this.closeUp(cell) : { ...this.home };
    this.onSelect?.(cell);
  }

  // ---- every frame ------------------------------------------------------------------------------------------
  enter() {
    TILE_LIGHT();
    Object.assign(this.app.post.look, { bloom: 0.32, vignette: 0, grain: 0.006, warmth: 0, exposure: 1 });
  }
  update(dt) {
    const s = dt * this.app.options.tempo;
    for (const cell of this.cells) {
      const c = cell.creature,
        egg = cell.egg;
      if (egg && cell.delay > 0) {
        cell.delay -= dt;
        if (cell.delay <= 0) c.run(hatch(egg, c, { fx: cell.row.fx, light: cell.light, speed: cell.speed }));
      }
      if (egg) {
        egg.update(s);
        egg.present();
        if (egg.gone) {
          egg.group.removeFromParent();
          egg.dispose();
          cell.egg = null;
          c.z = 0;
        }
      }
      c.update(dt);
      const up = c.y + c.hoverY,
        w = egg && !c.group.visible ? egg.S : Math.max(c.rig.bw, (c.rig.hw || 0) * 0.8) * (1.15 + c.lie * 0.4);
      cell.blob.position.set(egg && !c.group.visible ? cell.x : c.x, 0.0, -0.2);
      cell.blob.scale.set(w * (1.25 + up * 0.6), 0.075, 1);
      cell.blob.material.uniforms.a.value = 0.42 / (1 + up * 3);
    }
    for (const r of this.rows) {
      for (const it of r.items) {
        it.row = r;
        it.update(s);
        it.present();
      }
      r.fx.update(s);
    }
    const k = 1 - Math.exp(-dt * 7),
      F = this.frame,
      T = this.target;
    F.x += (T.x - F.x) * k;
    F.y += (T.y - F.y) * k;
    F.h += (T.h - F.h) * k;
    const a = this.app.w / this.app.h,
      C = this.camera;
    C.left = F.x - (F.h * a) / 2;
    C.right = F.x + (F.h * a) / 2;
    C.top = F.y + F.h / 2;
    C.bottom = F.y - F.h / 2;
    C.updateProjectionMatrix();
    this.placeNames();
  }
  placeNames() {
    // names are ordinary page text, laid over the canvas
    const F = this.frame,
      { w, h } = this.app,
      u = h / F.h;
    for (const cell of this.cells) {
      const el = (cell.label ??= this.app.addLabel(cell.record.name, () =>
        this.select(this.selected === cell ? null : cell),
      ));
      if (el.textContent !== cell.record.name) el.textContent = cell.record.name;
      const x = (cell.x - F.x) * u + w / 2,
        y = (F.y - (cell.row.group.position.y - 0.13)) * u + h / 2 + (this.selected === cell ? 10 : 0);
      el.style.transform = `translate(-50%, 0) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.style.maxWidth = `${(CELL.w * u * 0.98).toFixed(0)}px`;
      el.classList.toggle('faded', !!this.selected && this.selected !== cell);
      el.hidden = !!cell.egg && !cell.creature.group.visible;
    }
  }
  tap(ndc) {
    const F = this.frame,
      a = this.app.w / this.app.h,
      x = F.x + (ndc.x * F.h * a) / 2,
      y = F.y + (ndc.y * F.h) / 2;
    const hit = this.cells.find(
      (c) =>
        Math.abs(x - c.x) < CELL.w * 0.46 &&
        y > c.row.group.position.y - FLOOR &&
        y < c.row.group.position.y + CELL.h - FLOOR,
    );
    if (this.selected && hit === this.selected) {
      const c = hit.creature;
      if (!hit.egg) c.setMood(['happy', 'surprised', 'love', 'curious'][Math.floor(Math.random() * 4)]);
      return;
    }
    this.select(this.selected ? null : hit || null);
  }
  // who the buttons talk to: the one in close-up, or everyone
  each(fn) {
    const list = (this.selected ? [this.selected] : this.cells).filter((c) => !c.egg);
    list.forEach((cell, i) => fn(cell.creature, cell.row, i));
  }
  neighbours() {
    // pairs for giving
    const pairs = [];
    if (this.selected) {
      const s = this.selected,
        n =
          this.cells.find((c) => c.row === s.row && c.i === s.i + 1) ||
          this.cells.find((c) => c.row === s.row && c.i === s.i - 1);
      if (n && !s.egg && !n.egg) pairs.push([s.creature, n.creature, s.row]);
      return pairs;
    }
    for (const row of this.rows) {
      const c = this.cells.filter((k) => k.row === row && !k.egg);
      for (let i = 0; i + 1 < c.length; i += 2) pairs.push([c[i].creature, c[i + 1].creature, row]);
    }
    return pairs;
  }
}

function contactShadow() {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { a: { value: 0.4 } },
      vertexShader:
        'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 q; uniform float a; void main(){ gl_FragColor=vec4(.05,.10,.10,a*smoothstep(1.,.25,length(q))); }',
    }),
  );
  m.renderOrder = 1;
  return m;
}
function mound(bake, x, seed) {
  // a small tuft of moss to stand on, each one different
  const r = rng(seed * 31 + 5),
    s = 0.68,
    c = shift(G.moss, (r() - 0.5) * 0.05);
  const hump = roughen(
    closedSpline(
      [
        [-s, -0.055],
        [-s * 0.7, 0.02],
        [0, 0.045],
        [s * 0.7, 0.02],
        [s, -0.055],
        [s * 0.55, -0.115],
        [0, -0.13],
        [-s * 0.55, -0.115],
      ],
      0.03,
    ),
    'tuft',
    0.018,
    seed + 2,
  );
  bake.add(
    draw([{ big: true, poly: hump, len: 0.16, col: shift(c, -0.09), tip: shift(c, 0.07), mat: 'fuzz' }], { w: 0.8 }),
    x,
    0,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    bake.add(plants.tuft(r, 0.13 + r() * 0.05, 4), x + side * s * (0.62 + r() * 0.3), -0.045, 0.02 + i * 0.02, 0.85, {
      flip: r() < 0.5,
    });
  }
  const extra = r();
  if (extra < 0.75)
    bake.add(
      extra < 0.3 ? plants.daisy(r) : extra < 0.5 ? plants.mushroom(r, '#d9694f', 0.14) : plants.clover(r),
      x + (r() < 0.5 ? -1 : 1) * s * 0.8,
      -0.05,
      -0.03,
      0.72,
      { flip: r() < 0.5 },
    );
}
