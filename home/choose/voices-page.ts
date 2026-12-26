// The listening page, round 5: a burst in a made-up language (burst.ts), four takes of it beside today's voice. The words
// of the line are never heard. At the top: who talks, what the line is, the feeling, how long a burst may be, and how fast.
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import type { Feel } from '../../shared/verbs.ts';
import { babble } from '../babble.ts';
import type { Sound, Voice } from '../babble.ts';
import { element } from '../settings-form.ts';
import { speak } from '../voices.ts';
import { burst, forToday, PACES, SIZES, TAKES, written } from './burst.ts';
import type { Pace, Size } from './burst.ts';
import { sayGrown, timbreOf } from './grown.ts';
import { lengthOf, sentences, wayOf } from './way.ts';
import { marksOf } from './marks.ts';
import { levelled } from './samples.ts';

const FEELINGS: Feel[] = ['calm', 'happy', 'curious', 'love', 'sad', 'sleepy', 'cross', 'joy'];
const LINES: [label: string, words: string][] = [
  ['Rock', 'me find rock! is good rock? me keep it for you.'],
  ['Hello', 'oh, hello you... where you go? me wait and wait. now you here!'],
  ['Story', 'today me go to pond. big frog say hello. me say hello too! frog jump. splash!'],
  ['Short', 'ooh, shiny!'],
];

/** Today's voice saying the whole line, a sentence at a time, so that it is not squeezed into the few seconds one bubble lasts. */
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

let audio: AudioContext | null = null;
let guarded: AudioNode; // as in the game: through its guard against many voices at once
let now: GainNode | null = null; // what is being said, so that the next one can cut it off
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
/** Today's kind of voice (voices.ts), through the game's guard, as in the game. */
async function playGame(voice: Voice, sounds: Sound[], louder = 1): Promise<void> {
  const { audio, into } = await ready();
  into.gain.value = louder;
  into.connect(guarded);
  speak(audio, into, voice, sounds, audio.currentTime + 0.05);
}
/** Numbers that were worked out here. They go straight to the speaker: they never reach the top, so nothing has to hold them down. */
async function playSamples(make: (rate: number) => Float32Array): Promise<void> {
  const { audio, into } = await ready();
  const samples = levelled(make(audio.sampleRate), audio.sampleRate);
  const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
  buffer.getChannelData(0).set(samples);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  into.connect(audio.destination);
  source.connect(into);
  source.start(audio.currentTime + 0.03);
}

const voices: [name: string, voice: Voice, who: string][] = [];
for (const id of ['steepwell', 'selvedge', 'beware', 'thunderpuff']) {
  const { record } = must(CreatureFile, await (await fetch(`/shared/examples/creatures/${id}.json`)).json(), id);
  voices.push([record.name, record.voice, id]);
}
for (const kind of ['chirp', 'coo', 'squeak', 'hum', 'growl', 'chime'] as const) voices.push([kind, { kind, pitch: 0.5, speed: 0.5, wobble: 0.3 }, 'pim']);

// ---- what is chosen at the top ----
let feel: Feel = 'happy', size: Size = 'longer', pace: Pace = 'middle', talker = 0;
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
      show();
    });
  }
}
const shown: (() => void)[] = []; // what each card writes anew when something at the top changes
const show = () => shown.forEach((write) => write());
choose(document.getElementById('talkers')!, voices.map(([name], i) => [name, String(i)]), '0', (i) => (talker = Number(i)));
choose(document.getElementById('ready-lines')!, LINES, words.value, (line) => (words.value = line));
choose(document.getElementById('feelings')!, FEELINGS.map((f) => [f, f]), feel, (f) => (feel = f as Feel));
choose(document.getElementById('sizes')!, [['Fuller', 'fuller'], ['Longer', 'longer'], ['Longest', 'longest']], size, (s) => (size = s as Size));
choose(document.getElementById('paces')!, [['Easy pace', 'easy'], ['Middle', 'middle'], ['Brisk', 'brisk']], pace, (p) => (pace = p as Pace));
words.addEventListener('input', show);

const names = { ...Object.fromEntries(TAKES.map((take) => [take.id, take.name])), L: 'How long a burst', P: 'How fast' };
const marks = marksOf('voices', names, 5);
const today = () => {
  const [, voice, who] = voices[talker];
  return playGame(voice, plain(words.value, voice, feel, who));
};
for (const take of TAKES) {
  const box = element('section', 'card');
  const title = element('h2', '', '');
  title.append(element('span', 'number', take.id), take.name);
  const row = element('div', 'choices'), says = element('p', 'says');
  /** What this take makes of the line now, for whoever talks. */
  const made = () => {
    const [, voice, who] = voices[talker], way = wayOf(voice, who);
    return { voice, who, way, said: burst(words.value, way, feel, who, take, SIZES[size], PACES[pace]) };
  };
  row.appendChild(element('button', '', 'Today, whole line')).addEventListener('click', () => void today());
  row.appendChild(element('button', 'new', 'This take')).addEventListener('click', () => {
    const { voice, who, way, said } = made();
    if (take.engine === 'today') void playGame(voice, forToday(said, voice, who, way), 1.8); // short syllables never get as loud as long ones (measured: under half)
    else void playSamples((rate) => sayGrown(said, way, timbreOf(voice, who, way), rate));
  });
  shown.push(() => {
    const { who, way, said } = made();
    says.textContent = `“${written(words.value, way, who, take, SIZES[size])}” · ${lengthOf(said).toFixed(1)} seconds, ${(said.length / lengthOf(said)).toFixed(1)} syllables a second, around ${Math.round(way.hz)} Hz`;
  });
  box.append(title, element('p', '', take.about), element('p', '', 'Hear:'), row, says);
  marks.into(box, take.id, [['like', 'Like'], ['close', 'Close'], ['no', 'No']], 'What about it?');
  document.getElementById('voices')!.append(box);
}
{
  const box = element('section', 'card');
  const title = element('h2', '', '');
  title.append(element('span', 'number', 'L'), names.L);
  box.append(title, element('p', '', 'Fuller is at most 12 syllables (as in the last round), Longer 16, Longest 22, whatever the line. A short line stays short.'));
  marks.into(box, 'L', [['shorter', 'Shorter'], ['fuller', 'Fuller'], ['longer', 'Longer'], ['longest', 'Longest'], ['more', 'Longer still']], 'What about it?');
  const fast = element('section', 'card'), heading = element('h2', '', '');
  heading.append(element('span', 'number', 'P'), names.P);
  fast.append(heading, element('p', '', 'Middle is about three to four syllables a second with the pauses, which is half the speed of the last round. Easy is slower, Brisk quicker.'));
  marks.into(fast, 'P', [['slower', 'Slower still'], ['easy', 'Easy'], ['middle', 'Middle'], ['brisk', 'Brisk'], ['faster', 'Faster']], 'What about it?');
  document.getElementById('voices')!.append(box, fast);
}
show();
