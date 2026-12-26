// The listening page: every candidate voice beside today's, the same lines in the same feelings.
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import type { Feel } from '../../shared/verbs.ts';
import { babble } from '../babble.ts';
import type { Voice } from '../babble.ts';
import { element } from '../settings-form.ts';
import { speak } from '../voices.ts';
import { RECIPES, sing } from './engine.ts';
import { marksOf } from './marks.ts';

const FEELINGS: Feel[] = ['calm', 'happy', 'curious', 'love', 'sad', 'sleepy', 'cross', 'joy'];
const LINES = ['me find rock! is good rock?', 'hello you... me miss you.', 'hihihi! play with me!'];

type Card = { id: string; name: string; about: string; play: (audio: AudioContext, out: AudioNode, words: string, feel: Feel) => void };

let audio: AudioContext | null = null;
let out: AudioNode;
let now: GainNode | null = null; // what is being said, so that the next one can cut it off
/** Sound on a phone has to begin inside a tap. */
async function play(card: Card, feel: Feel): Promise<void> {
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
  card.play(audio, now, words.value, feel);
}

const fresh: Card[] = RECIPES.map((r) => ({
  id: r.id, name: r.name, about: r.about,
  play: (a, o, said, feel) => sing(a, o, r, babble(said, { kind: r.kind, pitch: r.pitch, speed: r.speed, wobble: 0.2 }, feel, r.name), a.currentTime + 0.05),
}));

const todays: [name: string, about: string, voice: Voice, who: string][] = [];
for (const id of ['steepwell', 'selvedge', 'beware', 'thunderpuff']) {
  const { record } = must(CreatureFile, await (await fetch(`/shared/examples/creatures/${id}.json`)).json(), id);
  todays.push([record.name, `Today: an example creature, voice “${record.voice.kind}”.`, record.voice, id]);
}
for (const kind of ['chirp', 'coo', 'squeak', 'hum', 'growl', 'chime'] as const) todays.push([`${kind}`, `Today: the kind “${kind}”, in the middle of its range.`, { kind, pitch: 0.5, speed: 0.5, wobble: 0.3 }, 'pim']);
const old: Card[] = todays.map(([name, about, voice, who], i) => ({
  id: `T${i + 1}`, name, about,
  play: (a, o, said, feel) => speak(a, o, voice, babble(said, voice, feel, who), a.currentTime + 0.05),
}));

const words = document.getElementById('words') as HTMLInputElement;
words.value = LINES[0];
for (const line of LINES) {
  const button = document.getElementById('ready-lines')!.appendChild(element('button', '', line));
  button.setAttribute('aria-pressed', String(line === words.value));
  button.addEventListener('click', () => {
    words.value = line;
    for (const b of button.parentElement!.children) b.setAttribute('aria-pressed', String(b === button));
  });
}

const marks = marksOf('voices', Object.fromEntries([...fresh, ...old].map((c) => [c.id, c.name])));
for (const [where, cards] of [['new', fresh], ['today', old]] as const)
  for (const card of cards) {
    const box = element('section', 'card');
    box.id = `voice-${card.id}`;
    const title = element('h2', '', '');
    title.append(element('span', 'number', card.id), card.name);
    const feelings = element('div', 'choices');
    for (const feel of FEELINGS) feelings.appendChild(element('button', '', feel)).addEventListener('click', () => void play(card, feel));
    box.append(title, element('p', '', card.about), feelings);
    marks.into(box, card.id, [['like', '♥ Like'], ['no', '✕ No']], 'What about it?');
    document.getElementById(where)!.append(box);
  }
