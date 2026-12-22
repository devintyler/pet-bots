// The blind page: three shelves of twelve, mixed. Who made what is not on this page: the server only tells after Finish.
import * as THREE from 'three';
import { Post } from '../src/post.js';
import { LIGHT } from '../src/shader.js';
import { OPTIONS } from '../src/creature.js';
import { DO, FEEL } from './actions.js';
import { EggsView } from './shelf.js';

Object.assign(OPTIONS, { turn: 'card', follow: 'full', tempo: 0.7 }); // the owner's settings
const $ = (id) => document.getElementById(id),
  PAPER = new THREE.Color(0xdfeae0),
  SHELF = 12;
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const button = (text, onclick, main) => el('button', { textContent: text, onclick, className: main ? 'b main' : 'b' });

class Page {
  constructor(test) {
    this.test = test; // {creatures: [{id, record}], picks: [id], seen: [shelf], done, groups?}
    this.picks = new Set(test.picks);
    this.seen = new Set(test.seen);
    this.options = OPTIONS;
    this.canvas = $('canvas');
    this.pointer = { x: 0, y: 0, active: false, last: -99 };
    this.time = 0;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.post = new Post(this.renderer);
    this.sharp = Math.min(devicePixelRatio || 1, 2);
    this.fps = 60;
    this.slow = 0;
    this.view = new EggsView(this);
    this.view.onSelect = (cell) => this.card(cell);
    this.resize();
    this.view.enter();
    new ResizeObserver(() => this.resize()).observe($('stage'));
    this.listen();
    if (test.done) this.reveal();
    else this.shelf([0, 1, 2].find((n) => !this.seen.has(n)) ?? 0);
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  // ---- choosing ----
  shelf(n) {
    this.n = n;
    const fresh = !this.seen.has(n);
    this.seen.add(n);
    this.show(this.test.creatures.slice(n * SHELF, (n + 1) * SHELF), fresh);
    this.save();
    this.panel();
  }
  show(creatures, eggs) {
    this.shown = creatures;
    $('names').replaceChildren();
    this.view.hatch(creatures.map((c) => c.record), { eggs });
  }
  idOf(cell) {
    return this.shown[cell.i].id;
  }
  like(id) {
    if (this.test.done) return;
    if (!this.picks.delete(id)) this.picks.add(id);
    this.save();
    this.panel();
    this.card(this.view.selected);
  }
  async save(done = false) {
    const send = { picks: [...this.picks], seen: [...this.seen], done };
    // one after the other, so an old answer never overwrites a newer one
    this.saving = (this.saving ?? Promise.resolve()).then(async () => {
      try {
        const r = await fetch('/api/answers', { method: 'POST', body: JSON.stringify(send) });
        if (!r.ok) throw new Error(await r.text());
        return await r.json();
      } catch {
        this.say('Not saved: the server does not answer. Is it still running?');
        return null;
      }
    });
    return this.saving;
  }
  panel() {
    const last = this.seen.size === 3,
      c = $('controls');
    c.replaceChildren(
      el('h1', { textContent: 'Which ones do you like?' }),
      el('p', { textContent: 'Tap a name to give it a heart. Tap a creature to look closer. Choose as many or as few as you want, and go back whenever you like.' }),
      el('div', { className: 'row wrap' }, ...[0, 1, 2].map((n) => {
        const b = button(`Shelf ${n + 1}`, () => this.shelf(n));
        b.setAttribute('aria-pressed', n === this.n);
        return b;
      })),
      el('h2', { textContent: `${this.picks.size} with a heart` }),
      this.asking
        ? el('div', {},
            el('p', { textContent: 'After this you see who made which, and your hearts can no longer change.' }),
            el('div', { className: 'row wrap' }, button('Yes, show me', () => this.finish(), true), button('Not yet', () => { this.asking = false; this.panel(); })))
        : last
          ? el('div', { className: 'row' }, button('Finish', () => { this.asking = true; this.panel(); }, true))
          : el('p', { textContent: 'Finish appears once you have seen all three shelves.' }),
      el('h2', { textContent: 'Ask them to' }),
      this.actions(DO),
      el('h2', { textContent: 'Make them feel' }),
      this.actions(FEEL),
    );
  }
  actions(list) {
    return el('div', { className: 'row' }, ...Object.entries(list).map(([name, v]) =>
      button(name, () => this.view.each((c) => (typeof v === 'string' ? c.setMood(v) : v(c))))));
  }
  card(cell) {
    const box = $('card');
    box.hidden = !cell;
    if (!cell) return;
    const { id, record } = this.shown[cell.i],
      heart = button(this.picks.has(id) ? '♥ You like this one' : '♡ I like this one', () => this.like(id), !this.picks.has(id));
    heart.setAttribute('aria-pressed', this.picks.has(id));
    heart.disabled = !!this.test.done;
    box.replaceChildren(
      el('h2', { textContent: record.name }),
      el('p', { textContent: record.note }),
      el('div', { className: 'row wrap' }, heart, button('Back', () => this.view.select(null))),
    );
  }

  // ---- afterwards ----
  async finish() {
    const r = await this.save(true);
    if (!r?.done) return;
    this.test = r;
    this.view.select(null);
    this.reveal();
  }
  reveal(g = this.test.groups[0].key) {
    this.g = g;
    const { groups, creatures } = this.test,
      now = groups.find((x) => x.key === g);
    this.show(creatures.filter((c) => c.group === g), false);
    $('controls').replaceChildren(
      el('h1', { textContent: 'Who made them' }),
      el('table', { id: 'result' }, el('tbody', {}, ...groups.map((x) =>
        el('tr', {}, el('td', { textContent: x.title }), el('td', { textContent: `${x.liked} of ${x.count}` }))))),
      el('p', { textContent: 'With twelve in each group, a difference of up to four can easily be luck.' }),
      el('h2', { textContent: 'See each group' }),
      el('div', { className: 'row wrap' }, ...groups.map((x) => {
        const b = button(x.short, () => this.reveal(x.key));
        b.setAttribute('aria-pressed', x.key === g);
        return b;
      })),
      el('p', { textContent: now.about, style: 'margin-top: 12px' }),
      el('h2', { textContent: 'Ask them to' }),
      this.actions(DO),
      el('h2', { textContent: 'Make them feel' }),
      this.actions(FEEL),
    );
  }

  // ---- what the shelf needs from its page ----
  addLabel(text) {
    const cell = this.view.cells.find((c) => !c.label), // labels are made in the order of the cells
      b = el('button', { textContent: text, onclick: () => this.like(this.idOf(cell)) });
    $('names').append(b);
    return b;
  }
  gazePoint(cam) {
    const p = this.pointer;
    if (!p.active || this.time - p.last > 5) return null;
    return { x: ((p.x + 1) / 2) * (cam.right - cam.left) + cam.left, y: ((p.y + 1) / 2) * (cam.top - cam.bottom) + cam.bottom };
  }
  say(text) {
    const n = $('note');
    n.textContent = text;
    n.classList.add('on');
    clearTimeout(this.noteT);
    this.noteT = setTimeout(() => n.classList.remove('on'), 4000);
  }

  // ---- canvas, pointer and clock ----
  resize() {
    const box = $('stage').getBoundingClientRect();
    this.w = Math.max(1, box.width);
    this.h = Math.max(1, box.height);
    const k = Math.min(this.sharp, Math.sqrt(3.6e6 / (this.w * this.h)));
    this.renderer.setPixelRatio(k);
    this.renderer.setSize(this.w, this.h, false);
    this.post.setSize(Math.round(this.w * k), Math.round(this.h * k));
    this.view.layout();
    if (this.last) this.draw(); // a new size empties the canvas; fill it at once, or it flashes
  }
  listen() {
    const at = (e) => {
      const b = this.canvas.getBoundingClientRect();
      return { x: ((e.clientX - b.left) / b.width) * 2 - 1, y: 1 - ((e.clientY - b.top) / b.height) * 2 };
    };
    addEventListener('pointermove', (e) => Object.assign(this.pointer, at(e), { active: true, last: this.time }));
    this.canvas.addEventListener('click', (e) => this.view.tap(at(e)));
    addEventListener('keydown', (e) => e.key === 'Escape' && this.view.select(null));
  }
  loop(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (!document.hidden && dt > 0) {
      this.time += dt;
      LIGHT.uTime.value += dt * OPTIONS.tempo;
      this.view.update(dt);
      for (const c of this.view.cells) c.label?.classList.toggle('liked', this.picks.has(this.idOf(c)));
      this.draw();
      this.watchSpeed(dt);
    }
    requestAnimationFrame((t) => this.loop(t));
  }
  draw() {
    const r = this.renderer;
    r.setRenderTarget(this.post.main);
    r.setClearColor(PAPER, 1);
    r.clear();
    r.render(this.view.scene, this.view.camera);
    this.post.finish(this.view.camera, false);
  }
  watchSpeed(dt) {
    // a slow machine draws fewer pixels rather than fewer frames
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
try {
  const r = await fetch('/api/test');
  if (!r.ok) throw new Error(await r.text());
  window.page = new Page(await r.json());
  window.ready = true;
} catch (e) {
  $('controls').replaceChildren(el('h1', { textContent: 'Nothing to show yet' }), el('p', { textContent: String(e.message) }));
}
