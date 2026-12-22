// The test itself: who writes what, asking, checking, rolling the dice, and mixing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { MODELS, SCENE, TRIES } from './settings.js';
import { SYSTEM, moment } from './prompts.js';
import { costOf, isPeak, worstCase } from './money.js';
import { CallFailed } from './models.js';
import { check } from './play/check.js';
import { rehearse, ITEM } from './play/stage.js';
import { rollScene } from './dice.js';

export class Stopped extends Error {}
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// The lots, drawn once. Of the two moments of each kind one goes to each model; each model is shown first in half of
// its pairs; the order of the pairs is random.
export function draw(situations) {
  const kinds = [...new Set(situations.map((s) => s.kind))],
    ids = Object.keys(MODELS),
    pairs = [];
  for (const kind of kinds) {
    const two = situations.filter((s) => s.kind === kind),
      who = shuffle([...ids]);
    if (two.length !== 2) throw new Error(`${kind} needs two moments`);
    two.forEach((s, i) => pairs.push({ id: s.id, model: who[i], seed: crypto.randomInt(1e6) }));
  }
  for (const m of ids) {
    const sides = shuffle(kinds.map((_, i) => i % 2));
    pairs.filter((p) => p.model === m).forEach((p, i) => (p.side = sides[i]));
  }
  return shuffle(pairs);
}

// Finds the JSON in an answer. Returns null if there is none.
export function parse(text) {
  const a = text.indexOf('{'),
    b = text.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try {
    const o = JSON.parse(text.slice(a, b + 1));
    return Array.isArray(o.beats) ? o : null;
  } catch {
    return null;
  }
}
// Checks beats and plays them through. The same for the model and for the dice.
export function prepare(raw, situation, records) {
  const c = check(raw, situation, records);
  if (c.beats.length < SCENE.beats) return { problem: `only ${c.beats.length} beats can be played` };
  if (c.dropped.length > raw.length / 4) return { problem: `${c.dropped.length} of ${raw.length} beats are impossible` };
  const r = rehearse(situation, records, c.beats, { until: SCENE.most });
  if (r.wrong.length) return { problem: r.wrong[0] };
  if (r.seconds < SCENE.least) return { problem: `it lasts only ${r.seconds.toFixed(0)} seconds` };
  return { beats: c.beats.slice(0, r.played), cut: c.beats.length - r.played, seconds: r.seconds, dropped: c.dropped, repaired: c.repaired };
}

export class Writer {
  constructor({ dir, models, ledger, records, situations, wait = 20000, now = () => new Date(), say = console.log }) {
    Object.assign(this, { dir, models, ledger, records, situations, wait, now, say });
  }
  file(...p) {
    return path.join(this.dir, ...p);
  }
  keep(name, data) {
    fs.mkdirSync(path.dirname(this.file(name)), { recursive: true });
    fs.writeFileSync(this.file(name) + '.new', JSON.stringify(data, null, 1));
    fs.renameSync(this.file(name) + '.new', this.file(name)); // never half a file
    return data;
  }
  load(name) {
    return fs.existsSync(this.file(name)) ? JSON.parse(fs.readFileSync(this.file(name), 'utf8')) : null;
  }
  async call(who, what, user) {
    for (let busy = 0; ; busy++) {
      const line = this.ledger.reserve(what, worstCase(who, SYSTEM + user)),
        before = this.now();
      try {
        const a = await this.models[who].ask(SYSTEM, user),
          dollars = costOf(who, a.usage, isPeak(before) || isPeak(this.now()));
        this.ledger.settle(line, dollars, a.usage);
        return { ...a, dollars };
      } catch (e) {
        if (!(e instanceof CallFailed)) throw e;
        if (!e.billed) this.ledger.release(line, e.message);
        if (!e.retry || busy >= 3) throw new Stopped(e.message);
        this.say(`  ${e.message}; trying again`);
        await new Promise((ok) => setTimeout(ok, this.wait * (busy + 1)));
      }
    }
  }
  async scene(p, situation) {
    const name = `scenes/${p.id}.json`,
      old = this.load(name) ?? { id: p.id, model: p.model, answers: [] };
    if (old.beats) return old;
    const user = moment(situation, this.records);
    while (old.answers.length < TRIES) {
      const a = await this.call(p.model, `${p.id}, try ${old.answers.length + 1}`, user),
        o = a.ok ? parse(a.text) : null,
        r = o ? prepare(o.beats, situation, this.records) : { problem: a.ok ? 'the answer is not a scene' : 'the answer was cut off or refused' };
      old.answers.push({ ...a, problem: r.problem });
      if (!r.problem) Object.assign(old, r, { why: String(o.why ?? '').slice(0, 400) });
      this.keep(name, old);
      if (!r.problem) return old;
      this.say(`  ${p.id}: ${r.problem}; asking again`);
    }
    throw new Stopped(`${MODELS[p.model].name} gave ${TRIES} answers for "${p.id}" that cannot be played. They are in ${this.file(name)}.`);
  }
  // The dice get as much time as the model took, so that length does not tell the two apart.
  dice(p, situation, seconds) {
    for (let k = 0; k < 20; k++) {
      const r = prepare(rollScene(situation, this.records, p.seed + k * 1e6, seconds), situation, this.records);
      if (!r.problem && Math.abs(r.seconds - seconds) < 7) return r;
    }
    throw new Stopped(`the dice cannot make a scene for "${p.id}"`);
  }
  async run() {
    const plan = this.load('plan.json') ?? this.keep('plan.json', { id: crypto.randomBytes(4).toString('hex'), pairs: draw(this.situations) }),
      done = [];
    for (const [i, p] of plan.pairs.entries()) {
      const s = this.situations.find((x) => x.id === p.id),
        written = await this.scene(p, s),
        rolled = this.dice(p, s, written.seconds);
      done.push({ p, s, written, rolled });
      this.say(`${i + 1} of ${plan.pairs.length} ready`); // not who wrote it: the owner may be looking
    }
    const names = Object.fromEntries(Object.entries(MODELS).map(([k, m]) => [k, m.name]));
    return mix(plan.id, done, names, this.records, (name, data) => this.keep(name, data));
  }
}

// Two files for the page: test.json is all it needs to show the pairs and says nothing about who wrote what;
// key.json does, and the page opens it only after the last pick.
export function mix(id, done, models, records, keep, practice = false) {
  const cast = [...new Set(done.flatMap((d) => d.s.cast.map((c) => c.who)))].sort();
  const test = {
    id, practice, things: Object.keys(ITEM),
    records: Object.fromEntries(cast.map((c) => [c, records[c]])),
    pairs: done.map(({ p, s, written, rolled }) => {
      const both = p.side ? [rolled, written] : [written, rolled];
      return { situation: { hour: s.hour, cast: s.cast.map(({ who, x, z, feel, asleep }) => ({ who, x, z, feel, asleep })), things: s.things }, scenes: both.map((b) => b.beats), seconds: both.map((b) => Math.round(b.seconds)) };
    }),
  };
  const key = {
    models,
    pairs: done.map(({ p, s, written }) => ({ id: p.id, model: p.model, side: p.side, text: s.text, why: written.why, tries: written.answers?.length ?? 0, left_out: written.dropped.length, cut: written.cut })),
  };
  keep('test.json', test);
  keep('key.json', key);
  return { test, key };
}
