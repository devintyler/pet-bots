// The blind page. Plain files only: the choices stay in this browser, and the file that says who wrote what (key.json)
// is not opened before the last choice is made.
import { Theatre } from './theatre.js';
import { luck, oneIn, report, score, verdict } from './score.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const button = (textContent, onclick, className = '') => el('button', { textContent, onclick, className });
const words = (textContent) => el('div', { className: 'wide' }, el('p', { textContent }));
const load = async (file) => {
  const r = await fetch(file, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${file} is missing`);
  return r.json();
};
// what the checks had to do to the model's scene
const slips = (p) =>
  [p.tries > 1 && `It took ${p.tries} answers to get a scene that could be played.`, p.left_out && `Impossible beats left out: ${p.left_out}.`, p.cut && `Too long, so the last ${p.cut} beats were cut.`].filter(Boolean).join(' ');
const NTH = ['first', 'second'];

class Page {
  constructor(test) {
    this.test = test;
    this.name = 'story-test ' + test.id; // a new test never sees old choices
    this.saved = this.read();
    this.theatre = new Theatre($('canvas'), $('bubbles'), test.records, test.things);
    new ResizeObserver(() => this.theatre.resize()).observe($('stage'));
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
    if (this.saved.done) this.reveal();
    else this.welcome();
  }
  read() {
    try {
      const s = JSON.parse(localStorage.getItem(this.name));
      if (Array.isArray(s?.picks) && s.picks.length <= this.test.pairs.length) return s;
    } catch {}
    return { picks: [], done: false };
  }
  save() {
    try {
      localStorage.setItem(this.name, JSON.stringify(this.saved));
    } catch {
      this.unsaved = true;
    }
  }
  bar(...kids) {
    $('bar').replaceChildren(...kids);
    $('bar').querySelector('button')?.focus({ preventScroll: true });
  }
  curtain(text) {
    $('title').textContent = text;
    $('curtain').classList.remove('open');
  }

  // ---- choosing ----
  welcome() {
    const n = this.test.pairs.length,
      at = this.saved.picks.length,
      minutes = Math.round((this.test.pairs.slice(at).reduce((s, p) => s + p.seconds[0] + p.seconds[1], 0) / 60 + (n - at) * 0.35));
    this.curtain(at ? `${at} of ${n} pairs done` : this.test.practice ? 'Practice' : 'Which scene is better?');
    this.bar(
      words(`You see ${n} pairs of short scenes. Both scenes of a pair start from the same moment. Pick the one you would rather have watched, even if it is close. About ${minutes} minutes${at ? ' left' : ''}; you can stop after any pair and come back in this browser.`),
      button(at ? 'Go on' : 'Start', () => this.pair(at), 'main'),
    );
  }
  async pair(n) {
    if (n >= this.test.pairs.length) return this.ending();
    this.n = n;
    for (const side of [0, 1]) await this.watch(side);
    this.choose();
  }
  async watch(side) {
    const p = this.test.pairs[this.n];
    await this.show(p, side, `Pair ${this.n + 1}: the ${NTH[side]} scene`);
  }
  // one scene, from curtain to curtain
  async show(p, side, title) {
    this.playing = false;
    this.curtain(title);
    this.bar(words(title));
    await this.sleep(1300);
    this.theatre.open(p.situation, p.scenes[side]);
    $('curtain').classList.add('open');
    this.playing = true;
    const stage = this.theatre.stage;
    await new Promise((ok) => (this.ended = ok));
    if (this.theatre.stage !== stage) return;
    this.curtain('');
    await this.sleep(700);
    this.playing = false;
  }
  choose() {
    this.curtain('Which one was better?');
    this.bar(
      button('The first', () => this.pick(0), 'main'),
      button('The second', () => this.pick(1), 'main'),
      ...NTH.map((x, side) => button(`Watch the ${x} again`, () => this.watch(side).then(() => this.choose()), 'quiet')),
    );
  }
  pick(side) {
    this.saved.picks[this.n] = side;
    this.save();
    if (this.n + 1 >= this.test.pairs.length) return this.ending();
    this.curtain(`${this.n + 1} of ${this.test.pairs.length} pairs done`);
    this.bar(
      words(this.unsaved ? 'This browser does not keep your choices, so please finish without closing the page.' : `You picked the ${NTH[side]}.`),
      button('Next pair', () => this.pair(this.n + 1), 'main'),
      button('Change my pick', () => this.choose(), 'quiet'),
    );
  }
  ending() {
    this.n = this.test.pairs.length - 1;
    this.curtain('That was the last pair');
    this.bar(
      words('Next you see who wrote what. After that your picks can no longer change.'),
      button('Show me', () => this.finish(), 'main'),
      button('Change my last pick', () => this.choose(), 'quiet'),
    );
  }
  async finish() {
    this.saved.done = true;
    this.save();
    await this.reveal();
  }

  // ---- afterwards ----
  async reveal() {
    const key = await load('./key.json'),
      { picks } = this.saved,
      s = score(picks, key),
      text = report(this.test.id, picks, key);
    document.body.classList.add('after');
    const row = (name, g) => el('tr', {}, el('td', { textContent: name }), el('td', { textContent: `${g.won} of ${g.of}` }), el('td', { textContent: oneIn(luck(g.won, g.of)) }));
    const box = el('textarea', { readOnly: true, value: text, ariaLabel: 'Your result as text' }),
      copy = button('Copy the result', () => {
        // the modern way needs https, and this page has none
        box.select();
        copy.textContent = document.execCommand('copy') ? 'Copied' : 'Select the text and copy it by hand';
      }, 'main');
    $('after').hidden = false;
    $('after').replaceChildren(
      el('h1', { textContent: 'Who wrote what' }),
      el('p', { textContent: verdict(s.all) }),
      el('table', {}, el('tbody', {},
        el('tr', {}, el('th', { textContent: 'You picked' }), el('th', { textContent: 'over the dice' }), el('th', { textContent: 'Luck alone does this' })),
        row('Both models together', s.all), ...s.groups.map((g) => row(g.name, g)))),
      el('p', { textContent: this.test.practice ? '' : 'Six pairs per model are too few to say which of the two models is better.' }),
      copy, box,
      el('h2', { textContent: 'The pairs' }),
      ...key.pairs.map((p, i) => {
        const name = (side) => (side === p.side ? key.models[p.model] : 'Dice');
        return el('div', { className: 'pair' },
          el('p', {}, el('b', { textContent: `${i + 1}. You picked ${name(picks[i])}` })),
          el('p', { textContent: p.text }),
          el('p', { textContent: p.why ? `What ${key.models[p.model]} had in mind: ${p.why}` : '' }),
          el('p', { textContent: slips(p) }),
          el('div', { className: 'row' }, ...[0, 1].map((side) =>
            button(`Watch ${NTH[side]} (${name(side)})`, () => this.again(i, side), 'quiet'))));
      }),
    );
    this.curtain('Watch any of them again below');
  }
  async again(i, side) {
    scrollTo({ top: 0 });
    this.run = (this.run ?? 0) + 1;
    const mine = this.run;
    await this.show(this.test.pairs[i], side, `Pair ${i + 1}: the ${NTH[side]} scene`);
    if (mine === this.run) this.curtain('Watch any of them again below');
  }

  // ---- the clock ----
  sleep(ms) {
    return new Promise((ok) => setTimeout(ok, ms));
  }
  loop(now) {
    const dt = (now - this.last) / 1000,
      th = this.theatre;
    this.last = now;
    if (this.playing && th.stage && !document.hidden && dt > 0) {
      th.step(Math.min(dt, 0.1));
      th.draw();
      th.watchSpeed(dt);
      if (th.stage.over) {
        this.rest = (this.rest ?? 0) + dt;
        if (this.rest > 1.2) {
          this.rest = 0;
          this.ended?.();
          this.ended = null;
        }
      }
    }
    requestAnimationFrame((t) => this.loop(t));
  }
}
try {
  window.page = new Page(await load('./test.json'));
  window.ready = true;
} catch (e) {
  $('title').textContent = 'There is nothing to show yet.';
  $('bar').textContent = String(e.message);
  console.error(e);
}
