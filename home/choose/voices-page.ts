// The listening page, round 3: talking in letters. First the method by itself, from the private recording, with two sliders;
// then every creature four ways: today's voice, the letters of the recording in its own way of talking, and the made voice
// (nothing recorded) in letters and in syllables.
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import type { Feel } from '../../shared/verbs.ts';
import { babble } from '../babble.ts';
import type { Sound, Voice } from '../babble.ts';
import { element } from '../settings-form.ts';
import { speak } from '../voices.ts';
import { bankOf } from './cut.ts';
import type { Bank } from './cut.ts';
import { sayGrown, timbreOf } from './grown.ts';
import { sayLetters, sayRoughly, sentences, spell, wayOf } from './letters.ts';
import type { Way } from './letters.ts';
import { marksOf } from './marks.ts';
import { atRate, levelled, readWav } from './samples.ts';

const FEELINGS: Feel[] = ['calm', 'happy', 'curious', 'love', 'sad', 'sleepy', 'cross', 'joy'];
const LINES: [label: string, words: string][] = [
  ['Rock', 'me find rock! is good rock? me keep it for you.'],
  ['Hello', 'oh, hello you... where you go? me wait and wait. now you here!'],
  ['Story', 'today me go to pond. big frog say hello. me say hello too! frog jump. splash!'],
];

/** Today's voice, a sentence at a time, so that a long line is not squeezed into the few seconds that one bubble lasts. */
function plain(words: string, voice: Voice, feel: Feel, who: string): Sound[] {
  const all: Sound[] = [];
  let start = 0;
  for (const sentence of sentences(words)) {
    const said = babble(sentence, voice, feel, who);
    all.push(...said.map((s) => ({ ...s, at: s.at + start })));
    start += Math.max(0, ...said.map((s) => s.at + s.long)) + 0.2;
  }
  return all;
}

// ---- the private recording: only there if the test server was started with --letters ----
type Recording = { samples: Float32Array; rate: number; hz: number; cuts: Record<string, [number, number]> };
let recording: Recording | null = null;
try {
  const [wav, where] = await Promise.all([fetch('/private/letters.wav'), fetch('/private/letters.json')]);
  if (wav.ok && where.ok) recording = { ...readWav(await wav.arrayBuffer()), ...((await where.json()) as { hz: number; cuts: Recording['cuts'] }) };
} catch {} // without it the page still shows today's and the made voices
let bank: Bank | null = null;

let audio: AudioContext | null = null;
let guarded: AudioNode; // as in the game: through its guard against many voices at once
let now: GainNode | null = null; // what is being said, so that the next one can cut it off
let feel: Feel = 'happy';
/** Sound on a phone has to begin inside a tap. Returns where to play into, and stops what was playing. */
async function ready(): Promise<{ audio: AudioContext; into: GainNode }> {
  if (!audio) {
    // An iPhone on silent mutes web sound unless the page asks for this.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    audio = new AudioContext();
    const level = audio.createGain();
    level.gain.value = 0.5;
    level.connect(audio.createDynamicsCompressor()).connect(audio.destination);
    guarded = level;
  }
  if (audio.state !== 'running') await audio.resume();
  now?.gain.setTargetAtTime(0, audio.currentTime, 0.02);
  now = audio.createGain();
  return { audio, into: now };
}
/** Plays numbers that were worked out here. They go straight to the speaker: they never reach the top, so nothing has to hold them down. */
async function playSamples(make: (rate: number, bank: Bank | null) => Float32Array): Promise<void> {
  const { audio, into } = await ready();
  // The recording once, at the speed this device plays at, so that the browser has nothing left to convert.
  if (recording && !bank) bank = bankOf(atRate(recording.samples, recording.rate, audio.sampleRate), audio.sampleRate, recording.cuts);
  const samples = levelled(make(audio.sampleRate, bank), audio.sampleRate);
  const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
  buffer.getChannelData(0).set(samples);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  into.connect(audio.destination);
  source.connect(into);
  source.start(audio.currentTime + 0.03);
}
async function playToday(voice: Voice, who: string): Promise<void> {
  const { audio, into } = await ready();
  into.connect(guarded);
  speak(audio, into, voice, plain(words.value, voice, feel, who), audio.currentTime + 0.05);
}

const words = document.getElementById('words') as HTMLInputElement;
words.value = LINES[0][1];
/** A row of which one is pressed. */
function choose(row: HTMLElement, all: [label: string, value: string][], first: string, then: (value: string) => void): void {
  for (const [label, value] of all) {
    const button = row.appendChild(element('button', '', label));
    button.setAttribute('aria-pressed', String(value === first));
    button.addEventListener('click', () => {
      for (const b of row.children) b.setAttribute('aria-pressed', String(b === button));
      then(value);
    });
  }
}
choose(document.getElementById('ready-lines')!, LINES, words.value, (line) => (words.value = line));
choose(document.getElementById('feelings')!, FEELINGS.map((f) => [f, f]), feel, (f) => (feel = f as Feel));
if (!recording) document.getElementById('no-recording')!.hidden = false;

const voices: [name: string, voice: Voice, who: string][] = [];
for (const id of ['steepwell', 'selvedge', 'beware', 'thunderpuff']) {
  const { record } = must(CreatureFile, await (await fetch(`/shared/examples/creatures/${id}.json`)).json(), id);
  voices.push([record.name, record.voice, id]);
}
for (const kind of ['chirp', 'coo', 'squeak', 'hum', 'growl', 'chime'] as const) voices.push([`${kind} (Pim)`, { kind, pitch: 0.5, speed: 0.5, wobble: 0.3 }, 'pim']);

const names = { M1: 'The letter sound itself', ...Object.fromEntries(voices.map(([name], i) => [`T${i + 1}`, name])) };
const marks = marksOf('voices', names, 3);
/** A button that plays; without the recording, those that need it cannot be pressed. */
function hear(row: HTMLElement, label: string, play: () => Promise<void>, needsRecording = false): void {
  const button = row.appendChild(element('button', '', label));
  button.disabled = needsRecording && !recording;
  button.addEventListener('click', () => void play());
}

// ---- the method by itself ----
{
  const box = element('section', 'card');
  const title = element('h2', '', '');
  title.append(element('span', 'number', 'M1'), names.M1);
  const sliders = element('div', 'sliders');
  const slider = (label: string, what: string, min: number, max: number, step: number, value: number, show: (x: number) => string) => {
    const input = element('input'), shown = element('span', '', show(value)), row = element('label', '', label);
    Object.assign(input, { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    input.addEventListener('input', () => ((shown.textContent = show(Number(input.value))), marks.also('M1', what, show(Number(input.value)))));
    row.append(input, shown);
    sliders.append(row);
    return () => Number(input.value);
  };
  const pitch = slider('Pitch', 'pitch', 0.7, 2.2, 0.05, 1.3, (x) => `${x.toFixed(2)} times the recording`);
  const long = slider('A letter lasts', 'letter', 50, 130, 5, 80, (x) => `${x} ms`);
  /** A plain way of talking at where the sliders stand: `tune` 0 keeps every letter on one note. */
  const way = (tune: number): Way => ({
    hz: (recording?.hz ?? 220) * pitch(), long: long() / 1000, tune: 'falls', range: 5 * tune, hop: 1.2 * tune, stress: 1.5 * tune, rhythm: tune ? [1, 0.85, 1.2] : [1], vowels: 1 + 0.3 * tune, gap: 1, crisp: 1,
  });
  const row = element('div', 'choices');
  hear(row, 'Rough: as animalese.js', () => playSamples((_, bank) => sayRoughly(words.value, bank!, pitch())), true);
  hear(row, 'Clean, one note', () => playSamples((_, bank) => sayLetters(spell(words.value, way(0), 'calm', 'm'), bank!, pitch())), true);
  hear(row, 'Clean, with a tune', () => playSamples((_, bank) => sayLetters(spell(words.value, way(1), feel, 'm'), bank!, pitch())), true);
  hear(row, 'Made, no recording', () => playSamples((rate) => sayGrown(spell(words.value, way(1), feel, 'm'), way(1), { size: 1.25 * pitch() ** 0.5, tilt: 1.05, even: 0.8 }, rate)));
  box.append(
    title,
    element('p', '', 'One short sound for every letter, from the recording you found. “Rough” is the method as animalese.js does it, for comparison; “Clean” is the same letters without what distorts. “Made” uses no recording at all. The sliders change all four.'),
    sliders, element('p', '', 'Hear:'), row, element('p', '', 'Is “Clean” the feel you want?'),
  );
  marks.into(box, 'M1', [['yes', 'Yes'], ['close', 'Close'], ['no', 'No']], 'What about it?');
  document.getElementById('method')!.append(box);
}

// ---- every creature, four ways ----
const VERSIONS: [id: string, label: string][] = [['today', 'Today'], ['recorded', 'Recording'], ['letters', 'Made: letters'], ['syllables', 'Made: syllables']];
voices.forEach(([name, voice, who], i) => {
  const id = `T${i + 1}`, way = wayOf(voice, who), timbre = timbreOf(voice, who, way);
  const box = element('section', 'card');
  const title = element('h2', '', '');
  title.append(element('span', 'number', id), name);
  const row = element('div', 'choices');
  hear(row, 'Today', () => playToday(voice, who));
  hear(row, 'Recording', () => playSamples((_, bank) => sayLetters(spell(words.value, way, feel, who), bank!, way.hz / recording!.hz)), true);
  hear(row, 'Made: letters', () => playSamples((rate) => sayGrown(spell(words.value, way, feel, who), way, timbre, rate)));
  hear(row, 'Made: syllables', () => playSamples((rate) => sayGrown(spell(words.value, way, feel, who, 'syllables'), way, timbre, rate, 'syllables')));
  const about = `Talks at ${Math.round(way.hz)} Hz, ${Math.round(way.long * 1000)} ms a letter. Its melody ${way.tune} over ${way.range.toFixed(0)} halftones; rhythm ${way.rhythm.length === 1 ? 'even' : way.rhythm.join(' · ')}; ${way.gap > 1.4 ? 'long' : way.gap < 1.1 ? 'short' : 'middling'} pauses between words.`;
  box.append(title, element('p', '', about), element('p', '', 'Hear:'), row, element('p', '', 'Best:'));
  marks.into(box, id, VERSIONS, 'What about it?');
  document.getElementById('voices')!.append(box);
});
