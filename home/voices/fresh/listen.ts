// The listening page: the fresh voices beside today's, on six creatures from small to large, with marks that are sent
// to listen-server.ts at every tap. Nothing here is part of the game.
import { CAST, LINES } from './cast.ts';
import { level } from './engine.ts';
import { speak } from './speak.ts';
import type { Take } from './speak.ts';
import { FIRST } from './takes.ts';
import { SECOND } from './takes2.ts';
import { today } from './today.ts';

const PACES = { easy: 1.18, middle: 1, brisk: 0.86 } as const; // times as long
type Pace = keyof typeof PACES;
const TAGS = ['too fast', 'too slow', 'too high', 'too low', 'too bright', 'too dull', 'choppy', 'gritty', 'like a robot', 'like English', 'not cute'];
const PICKS = [['yes', 'This one'], ['close', 'Close'], ['no', 'No']] as const;

// ---- what is chosen, and what was marked: both survive a reload ----
const kept = JSON.parse(localStorage.getItem('fresh-voices') ?? '{}') as { visit?: string; marks?: Record<string, Record<string, string>> };
const visit = kept.visit ?? `visit-${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 8)}`;
const marks: Record<string, Record<string, string>> = kept.marks ?? {};
let who = 2; // Steepwell
let line = 0;
let pace: Pace = 'middle';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const status = make('p', 'status', 'Nothing marked yet.');
let waiting: ReturnType<typeof setTimeout> | undefined;
function mark(id: string, key: string, value: string): void {
  const m = (marks[id] ??= {});
  if (value) m[key] = value;
  else delete m[key];
  // What was on when it was marked: a "too fast" means little without the pace it was heard at.
  m.heard = `${CAST[who]!.name}, ${LINES[line]!.feel}, ${pace} pace`;
  localStorage.setItem('fresh-voices', JSON.stringify({ visit, marks }));
  status.textContent = 'Sending…';
  clearTimeout(waiting);
  waiting = setTimeout(async () => {
    try {
      const answer = await fetch('/voice-marks', { method: 'POST', body: JSON.stringify({ visit, marks }) });
      status.textContent = answer.ok ? 'Your marks are kept. Change anything, any time.' : 'Could not be kept: the test server said no.';
    } catch {
      status.textContent = 'Could not be sent: is the test server still running? Your marks are still on this page.';
    }
  }, 500);
}

// ---- sound ----
let audio: AudioContext | null = null;
let playing: AudioBufferSourceNode | null = null;
let turn = 0; // goes up with every tap on a play button, so that an older one stops lighting names
const made = new Map<string, Float32Array>();

/** Has to be called from a tap: phones allow sound only then. */
function wake(): AudioContext {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
  return audio;
}
async function samples(take: Take | null, member: number, rate: number): Promise<Float32Array> {
  const c = CAST[member]!;
  const l = LINES[line]!;
  const key = `${take?.id ?? 'today'} ${member} ${line} ${take ? pace : ''} ${rate}`;
  let x = made.get(key);
  if (!x) {
    // Today's voice says the line at its own pace: the pace buttons are for the fresh ones.
    // It is brought to the loudness of the fresh ones, so that louder is not mistaken for better.
    x = take ? speak(l.text, c, l.feel, take, rate, PACES[pace]) : level(await today(l.text, c.voice, l.feel, c.id || c.name.toLowerCase(), rate), rate);
    made.set(key, x);
  }
  return x;
}
/** Plays one take: on the chosen creature, or on all six from the smallest to the largest. */
async function play(take: Take | null, all: boolean, button: HTMLButtonElement): Promise<void> {
  const ctx = wake();
  const mine = ++turn;
  playing?.stop();
  const rate = ctx.sampleRate;
  const members = all ? CAST.map((_, i) => i) : [who];
  const parts: Float32Array[] = [];
  for (const m of members) parts.push(await samples(take, m, rate));
  if (mine !== turn) return;
  const gap = Math.round(rate * 0.28);
  const buffer = ctx.createBuffer(1, parts.reduce((n, p) => n + p.length + gap, 0), rate);
  const data = buffer.getChannelData(0);
  // Louder for a phone, by one multiplication, and never so much that the loudest moment would touch the top.
  let peak = 0;
  for (const p of parts) for (const v of p) peak = Math.max(peak, Math.abs(v));
  const gain = Math.min(1.5, 0.9 / (peak || 1));
  let at = 0;
  const starts: number[] = [];
  for (const p of parts) {
    starts.push(at / rate);
    for (let i = 0; i < p.length; i++) data[at + i] = p[i]! * gain;
    at += p.length + gap;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
  playing = source;
  button.classList.add('sounding');
  source.onended = () => button.classList.remove('sounding');
  if (all) {
    members.forEach((m, i) => setTimeout(() => mine === turn && light(m), starts[i]! * 1000));
    setTimeout(() => mine === turn && light(who), (at / rate) * 1000);
  }
}

// ---- the page ----
const page = document.getElementById('page')!;
const whoRow = make('div', 'choices');
const lineRow = make('div', 'choices');
const paceRow = make('div', 'choices');
const bubble = make('p', 'bubble');
function light(member: number): void {
  [...whoRow.children].forEach((b, i) => b.classList.toggle('talking', i === member));
}
function chips<T>(row: HTMLElement, all: readonly T[], label: (v: T) => string, chosen: () => T, choose: (v: T) => void): void {
  const draw = () => [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', String(all[i] === chosen())));
  for (const v of all) {
    const b = row.appendChild(make('button', '', label(v)));
    b.addEventListener('click', () => {
      choose(v);
      draw();
      bubble.textContent = `“${LINES[line]!.text}”`;
    });
  }
  draw();
}
const sizes = ['smallest', 'small', 'middle', 'middle', 'large', 'largest'];
chips(whoRow, CAST, (c) => `${c.name} · ${sizes[CAST.indexOf(c)]}`, () => CAST[who]!, (c) => (who = CAST.indexOf(c)));
chips(lineRow, LINES, (l) => l.feel, () => LINES[line]!, (l) => (line = LINES.indexOf(l)));
chips(paceRow, Object.keys(PACES) as Pace[], (p) => p, () => pace, (p) => (pace = p));
bubble.textContent = `“${LINES[line]!.text}”`;

function card(id: string, name: string, about: string, take: Take | null): HTMLElement {
  const box = make('section', 'group take');
  const plays = make('div', 'plays');
  const one = plays.appendChild(make('button', 'play', '▶ Play'));
  const six = plays.appendChild(make('button', '', '▶ All six, small to large'));
  one.addEventListener('click', () => void play(take, false, one));
  six.addEventListener('click', () => void play(take, true, six));
  const picks = make('div', 'choices');
  for (const [value, label] of PICKS) {
    const b = picks.appendChild(make('button', '', label));
    b.setAttribute('aria-pressed', String(marks[id]?.pick === value));
    b.addEventListener('click', () => {
      const now = marks[id]?.pick === value ? '' : value; // a second tap takes it back
      mark(id, 'pick', now);
      [...picks.children].forEach((x, i) => x.setAttribute('aria-pressed', String(PICKS[i]![0] === now)));
    });
  }
  const tags = make('div', 'choices tags');
  const has = new Set((marks[id]?.tags ?? '').split(', ').filter(Boolean));
  for (const tag of TAGS) {
    const b = tags.appendChild(make('button', '', tag));
    b.setAttribute('aria-pressed', String(has.has(tag)));
    b.addEventListener('click', () => {
      if (!has.delete(tag)) has.add(tag);
      b.setAttribute('aria-pressed', String(has.has(tag)));
      mark(id, 'tags', [...has].join(', '));
    });
  }
  const text = make('input');
  text.type = 'text';
  text.maxLength = 400;
  text.placeholder = 'Anything else about this one';
  text.value = marks[id]?.text ?? '';
  text.addEventListener('input', () => mark(id, 'text', text.value));
  box.append(make('h2', '', name), make('p', '', about), plays, picks, tags, text);
  return box;
}

const head = make('header');
head.append(make('h1', '', 'Fresh voices'));
const note = make('p', 'note');
note.textContent =
  'Choose who talks, what they say and how fast, then tap Play on each voice. “All six” says the same line from the smallest body to the largest. ' +
  'Every tap on a mark is sent at once; there is no Send button. On an iPhone the switch on the side must not be on silent.';
const pickers = make('div', 'pickers');
pickers.append(make('h3', '', 'Who'), whoRow, make('h3', '', 'What, and feeling how'), lineRow, bubble, make('h3', '', 'Pace of the fresh voices'), paceRow);
const now = make('div', 'groups');
now.append(card('today', 'Today’s voice', 'The voice in the game now, unchanged, at its own pace. To compare.', null));
for (const t of SECOND) now.append(card(t.id, t.name, t.about, t));
const before = make('details');
before.append(make('summary', '', 'The first version, as it was before I looked at the game’s voice'));
const old = before.appendChild(make('div', 'groups'));
for (const t of FIRST) old.append(card(`first-${t.id}`, `First: ${t.name}`, t.about, t));
const overall = make('section', 'group');
const all = make('textarea');
all.rows = 4;
all.maxLength = 2000;
all.placeholder = 'Which is nearest? What is still wrong with all of them?';
all.value = marks.overall?.text ?? '';
all.addEventListener('input', () => mark('overall', 'text', all.value));
overall.append(make('h2', '', 'All in all'), all, status);
page.append(head, note, pickers, now, before, overall);
