// The tuning page: today's voice beside the cleaned one, and sliders for each creature. Saved as they move.
import { must } from '../../../shared/check.ts';
import { CreatureFile } from '../../../shared/creature.ts';
import type { Voice } from '../../babble.ts';
import { element } from '../../settings-form.ts';
import { KNOBS, SLIDERS, middleOf, rest } from './knobs.ts';
import type { Knob, Knobs } from './knobs.ts';
import { compare } from './measure.ts';
import { say, wayOut } from './play.ts';
import type { How, Line } from './play.ts';
import type { Saved } from './saved.ts';
import { CLEANED, REMOVABLE, SMOOTH } from './voice.ts';
import type { Removed, Smooth } from './voice.ts';

const LINES: Line[] = [
  { words: 'Good morning! I found a shiny thing.', feel: 'happy' },
  { words: 'me find rock! is good rock?', feel: 'curious' },
  { words: 'where you go? me wait and wait...', feel: 'sad' },
  { words: 'look look, the sky is so big tonight!', feel: 'joy' },
  { words: 'no. that is my spot.', feel: 'cross' },
  { words: 'um... hello. you want sit here?', feel: 'shy' },
  { words: 'we make a little house for the snail.', feel: 'calm' },
  { words: 'WOW! did you see that?!', feel: 'surprised' },
  { words: 'so sleepy... one more story.', feel: 'sleepy' },
  { words: 'i like you very much~', feel: 'love' },
];
const $ = (id: string) => document.getElementById(id)!;

type One = { key: string; id: string; name: string; size: number; voice: Voice };
const got: { saved: Saved | null; creatures: Omit<One, 'key'>[] } = await (await fetch('/voice-tune')).json();
const mine: One[] = got.creatures.map((c) => ({ ...c, key: `game:${c.id}` }));
const examples: One[] = [];
for (const id of ['steepwell', 'selvedge', 'beware', 'thunderpuff']) {
  const { record } = must(CreatureFile, await (await fetch(`/shared/examples/creatures/${id}.json`)).json(), id);
  // One that lives in the game and sounds all but the same is not shown twice.
  if (mine.some((c) => c.id === id && c.voice.kind === record.voice.kind && c.voice.speed === record.voice.speed && Math.abs(c.voice.pitch - record.voice.pitch) < 0.02)) continue;
  examples.push({ key: `example:${id}`, id, name: record.name, size: record.body.size, voice: record.voice });
}
const all = [...mine, ...examples];

const state: Saved = { gone: { ...CLEANED, ...got.saved?.gone }, smooth: got.saved?.smooth ?? 0, creatures: {} };
for (const c of all) state.creatures[c.key] = { ...rest(), ...got.saved?.creatures[c.key] };

// ---- saving ----
const visit = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
let waiting = 0, sending = false, again = false;
async function send(): Promise<void> {
  if (sending) return void (again = true); // one at a time, so that an older state can never arrive last
  sending = true;
  try {
    const answer = await fetch(`/voice-tune?visit=${visit}`, { method: 'POST', body: JSON.stringify(state), keepalive: true });
    if (!answer.ok) throw new Error(String(answer.status));
    $('state').textContent = 'Saved ✓';
  } catch {
    $('state').textContent = 'Not saved yet: the server cannot be reached. Trying again…';
    waiting = window.setTimeout(send, 3000);
  }
  sending = false;
  if (again) (again = false), void send();
}
function save(): void {
  clearTimeout(waiting);
  waiting = window.setTimeout(send, 250);
}
addEventListener('pagehide', () => waiting && void send());

// ---- sound ----
let audio: AudioContext | null = null, playing: (() => void) | null = null, turn = 0;
let lastPlayed: { who: One; line: Line; how: () => How } | null = null; // to say again when the buzz switch is flipped
/** Has to begin from a tap: phones allow sound only then. */
function wake(): AudioContext {
  // so that an iPhone plays it also with the silent switch on, where it knows how
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  audio ??= new AudioContext();
  if (audio.state !== 'running') void audio.resume();
  return audio;
}
function play(who: One, line: Line, saying: () => How): number {
  lastPlayed = { who, line, how: saying };
  const how = saying();
  const a = wake();
  playing?.(); // one voice at a time
  const out = wayOut(a, 0.8);
  playing = out.off;
  return say(a, out.in, who, line, how, a.currentTime + 0.05);
}
const stop = () => turn++; // ends a round of everyone

// ---- the buzz switch, always within reach ----
for (const [level, soft] of SMOOTH.entries()) {
  const button = $('smooth').appendChild(element('button', '', soft?.name ?? 'Off'));
  button.setAttribute('aria-pressed', String(level === state.smooth));
  button.addEventListener('click', () => {
    state.smooth = level as Smooth;
    for (const other of $('smooth').children) other.setAttribute('aria-pressed', String(other === button));
    save();
    stop();
    if (lastPlayed) play(lastPlayed.who, lastPlayed.line, lastPlayed.how);
  });
}

// ---- part 1 ----
let compared = all[0]!, comparedLine = 0, last: 'today' | 'cleaned' = 'today';
const quoted = (line: Line) => `“${line.words}” (${line.feel})`;
function hear(side: 'today' | 'cleaned'): void {
  stop();
  last = side;
  for (const id of ['today', 'cleaned']) $(id).setAttribute('aria-pressed', String(id === side));
  play(compared, LINES[comparedLine]!, () => (side === 'today' ? null : { knobs: rest(), gone: state.gone, smooth: state.smooth }));
}
for (const c of all) {
  const chip = $('compare-who').appendChild(element('button', '', c.name));
  chip.setAttribute('aria-pressed', String(c === compared));
  chip.addEventListener('click', () => {
    compared = c;
    for (const other of $('compare-who').children) other.setAttribute('aria-pressed', String(other === chip));
    hear(last);
  });
}
$('compare-line').textContent = quoted(LINES[0]!);
$('today').addEventListener('click', () => hear('today'));
$('cleaned').addEventListener('click', () => hear('cleaned'));
$('compare-next').addEventListener('click', () => {
  comparedLine = (comparedLine + 1) % LINES.length;
  $('compare-line').textContent = quoted(LINES[comparedLine]!);
  hear(last);
});
for (const [key, name] of Object.entries(REMOVABLE) as [keyof Removed, string][]) {
  const label = $('gone').appendChild(element('label', 'switch'));
  const box = label.appendChild(element('input', ''));
  box.type = 'checkbox';
  box.checked = state.gone[key];
  label.append(name);
  box.addEventListener('change', () => {
    state.gone[key] = box.checked;
    $('measured').textContent = '';
    save();
    hear('cleaned');
  });
}
$('measure').addEventListener('click', async () => {
  $('measured').textContent = 'Measuring…';
  const m = await compare(compared, LINES, state.gone);
  const table = element('table', '');
  const row = (cells: string[], tag: 'td' | 'th' = 'td') => table.insertRow().append(...cells.map((c) => element(tag, '', c)));
  row([compared.name, 'today', 'cleaned'], 'th');
  row(['Loudness (dB)', m.today.loud.toFixed(1), m.cleaned.loud.toFixed(1)]);
  row(['Highest peak (1 = clips)', m.today.peak.toFixed(2), m.cleaned.peak.toFixed(2)]);
  row(['Brightness (Hz)', m.today.bright.toFixed(0), m.cleaned.bright.toFixed(0)]);
  row(['Length (s)', m.today.seconds.toFixed(2), m.cleaned.seconds.toFixed(2)]);
  $('measured').replaceChildren(table, element('p', 'note', `Average of ${LINES.length} lines. Pitch and timing come from the same sums in both.`));
});

// ---- part 2 ----
const cards = new Map<string, () => void>(); // shows the state of a card again
let before: Record<string, Knobs> | null = null; // for taking back "copy to all"
const shown = (k: Knob, n: number) => (k === 'pitch' || k === 'bright' ? `${n > 0 ? '+' : ''}${n}` : k === 'variety' ? `${Math.round(n * 100)}%` : k === 'punch' ? `${n > 0 ? '+' : ''}${Math.round(n * 100)}` : `×${n.toFixed(2)}`);
const tuned = (who: One) => (): How => ({ knobs: state.creatures[who.key]!, gone: state.gone, smooth: state.smooth });

function card(who: One): HTMLElement {
  const box = element('section', 'group creature');
  const about = element('p', 'note'), said = element('p', 'said');
  let line = 0, started = false;
  const playLine = () => {
    stop();
    started = true;
    said.textContent = quoted(LINES[line % LINES.length]!);
    play(who, LINES[line % LINES.length]!, tuned(who));
  };
  const pair = element('div', 'pair');
  const next = pair.appendChild(element('button', '', '▶ Play'));
  next.addEventListener('click', () => {
    if (started) line++;
    playLine();
    next.textContent = '▶ Next line';
  });
  pair.appendChild(element('button', '', '↻ Same again')).addEventListener('click', playLine);
  const inputs = KNOBS.map((k) => {
    const s = SLIDERS[k];
    const slider = element('div', 'slider'), top = element('div', 'top'), value = element('span', ''), ends = element('div', 'ends'), input = element('input', '');
    top.append(element('span', '', s.name), value);
    ends.append(element('span', '', s.low), element('span', '', s.high));
    Object.assign(input, { type: 'range', min: String(s.min), max: String(s.max), step: String(s.step) });
    input.setAttribute('aria-label', `${who.name}: ${s.name}`);
    const show = () => {
      const n = state.creatures[who.key]![k];
      input.value = String(n);
      const moved = n !== s.at;
      value.textContent = moved ? shown(k, n) : 'today';
      slider.classList.toggle('moved', moved);
      about.textContent = `Body size ${who.size.toFixed(2)} · speaks around ${Math.round(middleOf(who.voice, who.id, state.creatures[who.key]!))} Hz`;
    };
    input.addEventListener('input', () => {
      state.creatures[who.key]![k] = Number(input.value);
      show();
      save();
    });
    input.addEventListener('change', playLine);
    slider.append(top, input, ends);
    return { slider, show };
  });
  const show = () => inputs.forEach((i) => i.show());
  cards.set(who.key, show);
  const row = element('div', 'choices');
  row.appendChild(element('button', '', 'Reset to today')).addEventListener('click', () => {
    state.creatures[who.key] = rest();
    show();
    save();
    playLine();
  });
  const copy = row.appendChild(element('button', '', 'Copy this feel to all'));
  const undo = row.appendChild(element('button', 'undo', 'Undo copy'));
  undo.hidden = true;
  copy.addEventListener('click', () => {
    before = structuredClone(state.creatures);
    for (const c of all) state.creatures[c.key] = { ...state.creatures[who.key]! };
    cards.forEach((f) => f());
    save();
    for (const b of document.querySelectorAll<HTMLElement>('.undo')) b.hidden = b !== undo;
    $('state').textContent = 'Copied to all. Bigger ones are still lower.';
  });
  undo.addEventListener('click', () => {
    if (before) state.creatures = before;
    undo.hidden = true;
    cards.forEach((f) => f());
    save();
  });
  box.append(element('h3', '', who.name), about, pair, said, ...inputs.map((i) => i.slider), row);
  show();
  return box;
}
const shelf = $('creatures');
if (mine.length) shelf.append(element('h3', '', 'Yours, living in the game'), ...mine.map(card), element('h3', '', 'Example creatures'));
shelf.append(...examples.map(card));

$('everyone').addEventListener('click', async () => {
  const round = stop() + 1;
  wake();
  for (const who of [...all].sort((a, b) => b.size - a.size)) {
    if (round !== turn) return;
    $('state').textContent = `Now: ${who.name}`;
    const long = play(who, LINES[0]!, tuned(who));
    await new Promise((done) => setTimeout(done, (long + 0.5) * 1000));
  }
});
