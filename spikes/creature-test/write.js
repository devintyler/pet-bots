// The test itself: 24 eggs, half written blind and half with looking, one after the other.
// Every step is saved, so a stopped run goes on where it was and pays for nothing twice.
import fs from 'node:fs';
import path from 'node:path';
import { LOOKS, PER_GROUP } from './settings.js';
import { PLACES, draftTurn, lookTurn, request } from './prompts.js';
import { imageTokens, mostInput, worstCase, OverBudget } from './money.js';
import { CallFailed, pngSize } from './model.js';
import { clean } from './src/record.js';

export class Stopped extends Error {}

// The model's answer as an object, or null. Forgives a code fence and stray words around the JSON.
export function parseAnswer(message) {
  if (message.stop_reason !== 'end_turn') return null;
  const text = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try {
    const o = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    return o && typeof o === 'object' ? o : null;
  } catch {
    return null;
  }
}
// Good enough to draw: the four things the guide says are really needed. Everything else the drawing code repairs.
export const isRecord = (r) =>
  !!r && typeof r.name === 'string' && typeof r.note === 'string' && !!r.body && typeof r.body === 'object' &&
  !!r.colors && typeof r.colors.main === 'string';

export function plan() {
  // blind, looking, looking, blind, ... so neither group always writes with the longer list of residents
  return Array.from({ length: PER_GROUP * 2 }, (_, i) => ({
    id: i,
    group: (i + Math.floor(i / 2)) % 2 ? 'looking' : 'blind',
    place: PLACES[i],
  }));
}

export class Writer {
  constructor({ dir, model, studio, ledger, log = console.log, wait = 20000 }) {
    Object.assign(this, { dir, model, studio, ledger, log, wait });
    fs.mkdirSync(path.join(dir, 'creatures'), { recursive: true });
    this.eggs = plan().map((p) => {
      const file = this.file(p.id);
      return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { ...p, records: [], looks: [], messages: [], sentBack: 0 };
    });
  }
  file(id) {
    return path.join(this.dir, 'creatures', String(id).padStart(2, '0') + '.json');
  }
  save(egg) {
    const f = this.file(egg.id);
    fs.writeFileSync(f + '.new', JSON.stringify(egg, null, 1));
    fs.renameSync(f + '.new', f); // never half a file
  }

  async run() {
    for (const egg of this.eggs) {
      if (egg.done) continue;
      if (!egg.records.length) await this.draft(egg);
      if (egg.group === 'looking') await this.look(egg);
      egg.done = true;
      this.save(egg);
      this.log(`${egg.id + 1}/${this.eggs.length} ${egg.records.at(-1).name} (${egg.group}). Spent so far: $${this.ledger.spent.toFixed(2)}`);
    }
    return this.eggs;
  }

  async draft(egg) {
    // everybody finished so far, in the order they came: a creature's own list never changes later
    const residents = this.eggs.filter((e) => e.done).map((e) => e.records.at(-1)),
      turn = draftTurn(egg.place, residents);
    const got = await this.ask(egg, `egg ${egg.id + 1}, first record`, [turn], isRecord);
    if (!got) throw new Stopped(`egg ${egg.id + 1}: two answers in a row were no use`);
    egg.records.push(got.answer);
    egg.messages = [turn, { role: 'assistant', content: got.message.content }];
    this.save(egg);
  }

  async look(egg) {
    while (egg.looks.length < LOOKS) {
      const round = egg.looks.length + 1,
        record = egg.records.at(-1),
        { png, problems } = await this.studio.draw(record);
      fs.writeFileSync(path.join(this.dir, 'creatures', `${String(egg.id).padStart(2, '0')}-look${round}.png`), png);
      const turn = lookTurn(round, png.toString('base64'), { replaced: clean(record).fix, problems });
      let got;
      try {
        got = await this.ask(egg, `egg ${egg.id + 1}, look ${round}`, [...egg.messages, turn], (a) => a.done === true || isRecord(a.record), this.keep(egg));
      } catch (e) {
        if (!(e instanceof OverBudget)) throw e;
        egg.cut = e.message; // the creature stays as it is, and the money goes to the eggs still to come
        this.log(`  no more looks for this one: ${e.message}`);
        return;
      }
      if (!got) {
        egg.cut = 'two answers in a row were no use';
        return;
      }
      egg.messages.push(turn, { role: 'assistant', content: got.message.content });
      egg.looks.push({ round, said: String(got.answer.looks ?? ''), changed: !got.answer.done });
      if (!got.answer.done) egg.records.push(got.answer.record);
      this.save(egg);
      if (got.answer.done) return;
    }
  }
  // What must stay in the purse so that every egg still to come can have its first record.
  keep(egg) {
    const later = this.eggs.filter((e) => e.id > egg.id && !e.records.length).length;
    return later * worstCase(8000);
  }

  // One question, asked again once if the answer is no use.
  async ask(egg, what, messages, good, keep = 0) {
    for (let tries = 0; tries < 2; tries++) {
      const message = await this.pay(egg, what, request(messages), keep),
        answer = parseAnswer(message);
      if (answer && good(answer)) return { answer, message };
      this.log(`  ${what}: no use (${message.stop_reason})${tries ? '' : ', asking once more'}`);
    }
    return null;
  }

  async pay(egg, what, req, keep) {
    const images = req.messages
      .flatMap((m) => (Array.isArray(m.content) ? m.content : []))
      .filter((b) => b.type === 'image')
      .reduce((n, b) => n + imageTokens(...pngSize(b.source.data)), 0);
    const most = worstCase(mostInput(req, { images, sentBack: egg.sentBack }));
    let broken = 0;
    for (let tries = 0; ; tries++) {
      const call = this.ledger.reserve(what, most, keep);
      try {
        const message = await this.model.call(req);
        const dollars = this.ledger.settle(call, message.usage, { stop: message.stop_reason });
        egg.sentBack += message.usage.output_tokens;
        if (dollars > most) throw new Stopped(`${what} cost $${dollars.toFixed(3)}, more than its worst case of $${most.toFixed(3)}: the estimate is wrong`);
        return message;
      } catch (e) {
        if (!(e instanceof CallFailed)) throw e;
        if (!e.billed) this.ledger.release(call, e.message); // otherwise the worst case stays counted
        if (!e.retry || tries >= 5 || (e.billed && ++broken > 1)) throw new Stopped(`${what}: ${e.message}`);
        this.log(`  ${what}: ${e.message}, trying again`);
        await new Promise((r) => setTimeout(r, this.wait * (tries + 1)));
      }
    }
  }
}
