// The listening page: each of today's voices as it is, cleaned, and with more variation, saying the same in the same feeling.
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import type { Feel } from '../../shared/verbs.ts';
import { babble } from '../babble.ts';
import type { Sound, Voice } from '../babble.ts';
import { element } from '../settings-form.ts';
import { speak } from '../voices.ts';
import { speakClean } from './clean.ts';
import { marksOf } from './marks.ts';
import { sentences, varied, VERSIONS } from './vary.ts';

const FEELINGS: Feel[] = ['calm', 'happy', 'curious', 'love', 'sad', 'sleepy', 'cross', 'joy'];
const LINES: [label: string, words: string][] = [
  ['Rock', 'me find rock! is good rock? me keep it for you.'],
  ['Hello', 'oh, hello you... where you go? me wait and wait. now you here!'],
  ['Story', 'today me go to pond. big frog say hello. me say hello too! frog jump. splash!'],
];
const TODAY = { id: 'today', name: 'Today' };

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

let audio: AudioContext | null = null;
let out: AudioNode;
let now: GainNode | null = null; // what is being said, so that the next one can cut it off
let feel: Feel = 'happy';
/** Sound on a phone has to begin inside a tap. */
async function play(voice: Voice, who: string, version: string): Promise<void> {
  if (!audio) {
    // An iPhone on silent mutes web sound unless the page asks for this.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    audio = new AudioContext();
    // as loud as in the game, through the same compressor (sounds.ts)
    const level = audio.createGain();
    level.gain.value = 0.5;
    level.connect(audio.createDynamicsCompressor()).connect(audio.destination);
    out = level;
  }
  if (audio.state !== 'running') await audio.resume();
  now?.gain.setTargetAtTime(0, audio.currentTime, 0.02);
  now = audio.createGain();
  now.connect(out);
  const when = audio.currentTime + 0.05;
  const v = VERSIONS.find((x) => x.id === version);
  if (!v) speak(audio, now, voice, plain(words.value, voice, feel, who), when);
  else speakClean(audio, now, voice, varied(words.value, voice, feel, who, v), when);
}

const voices: [name: string, about: string, voice: Voice, who: string][] = [];
for (const id of ['steepwell', 'selvedge', 'beware', 'thunderpuff']) {
  const { record } = must(CreatureFile, await (await fetch(`/shared/examples/creatures/${id}.json`)).json(), id);
  voices.push([record.name, `An example creature, voice “${record.voice.kind}”.`, record.voice, id]);
}
for (const kind of ['chirp', 'coo', 'squeak', 'hum', 'growl', 'chime'] as const) voices.push([kind, `The kind “${kind}”, in the middle of its range.`, { kind, pitch: 0.5, speed: 0.5, wobble: 0.3 }, 'pim']);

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
for (const v of VERSIONS) document.getElementById('key')!.append(element('li', '', `${v.id === 'clean' ? v.name : `${v.id}, ${v.name}`}: ${v.about}`));

const names = Object.fromEntries(voices.map(([name], i) => [`T${i + 1}`, name]));
const marks = marksOf('voices', names);
const all = [TODAY, ...VERSIONS];
const short = (v: { id: string; name: string }) => (v.id.length === 1 ? v.id : v.name);
voices.forEach(([name, about, voice, who], i) => {
  const id = `T${i + 1}`;
  const box = element('section', 'card');
  const title = element('h2', '', '');
  title.append(element('span', 'number', id), name);
  const hear = element('div', 'choices');
  for (const v of all) hear.appendChild(element('button', '', short(v))).addEventListener('click', () => void play(voice, who, v.id));
  box.append(title, element('p', '', about), element('p', '', 'Hear:'), hear, element('p', '', 'Best:'));
  marks.into(box, id, all.map((v) => [v.id, short(v)]), 'What about it?');
  document.getElementById('voices')!.append(box);
});
