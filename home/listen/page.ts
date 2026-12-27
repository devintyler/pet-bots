// The listening page: the blend, what was changed (with takes), the tunes and the rest, played by the code of the game
// through the same way out, with marks that are sent to server.ts. Only for choosing; the game does not load it.
import { Ambience, DRIPS, SILENT, mixFor } from '../ambience.ts';
import type { Layer, Mix } from '../ambience.ts';
import type { Voice } from '../babble.ts';
import { babble } from '../babble.ts';
import { MOVEMENTS, TAKES, playMove } from '../move-sounds.ts';
import { outputOf } from '../output.ts';
import { CHOSEN_TAKE, MUSIC_LEVEL, instruments, playNote, roundSeconds, tuneNotes } from '../tunes.ts';
import type { Daytime } from '../tunes.ts';
import { puff, speak } from '../voices.ts';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';

const $ = (id: string) => document.getElementById(id)!;
/** How loud the game has them: a voice and a move of somebody near the middle of the screen, and a step. */
const VOICE = 0.42, MOVE = 0.25, STEP = 0.19;

let audio: AudioContext | null = null, master: AudioNode;
function wake(): AudioContext {
  // so that an iPhone plays it also with the silent switch on, where it knows how
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  if (!audio) {
    audio = new AudioContext();
    master = outputOf(audio);
  }
  void audio.resume();
  return audio;
}
const bus = (loud: number): GainNode => {
  const g = audio!.createGain();
  g.gain.value = loud;
  g.connect(master);
  return g;
};

// ---- what is playing: long things, one of each button -----------------------------------------------------------------------
const playing = new Map<HTMLButtonElement, () => void>();
function stop(button: HTMLButtonElement): void {
  playing.get(button)?.();
  playing.delete(button);
  button.classList.remove('on');
}
const stopAll = () => [...playing.keys()].forEach(stop);
$('quiet').addEventListener('click', stopAll);

function tune(time: Daytime): () => void {
  const out = bus(MUSIC_LEVEL), into = instruments(audio!, out), long = roundSeconds(time), from = audio!.currentTime + 0.1;
  const due = [0, 1].flatMap((round) => tuneNotes(time, CHOSEN_TAKE, round).map((note) => ({ note, when: from + round * long })));
  const step = () => {
    while (due.length && due[0].when + due[0].note.at < audio!.currentTime + 1.5) {
      const { note, when } = due.shift()!;
      playNote(audio!, into, when, note);
    }
  };
  step();
  const timer = setInterval(step, 300);
  return () => {
    clearInterval(timer);
    out.gain.setTargetAtTime(0, audio!.currentTime, 0.2);
  };
}
function place(mix: Mix, winter = false, drip: (typeof DRIPS)[number] = DRIPS[0]): () => void {
  const out = bus(1), ambience = new Ambience(audio!, out);
  ambience.drip = drip;
  ambience.set(mix, winter);
  return () => {
    ambience.stop();
    out.disconnect();
  };
}
const together = (...all: (() => void)[]) => () => all.forEach((stop) => stop());

const voices: Voice[] = [], names = ['beware', 'selvedge', 'steepwell'];
for (const name of names) voices.push(must(CreatureFile, await (await fetch(`/shared/examples/creatures/${name}.json`)).json(), name).record.voice);
const SAID = ['oh! what is that?', 'mine mine mine', 'come and see the water', 'i am so sleepy'];
/** Somebody talks, somebody walks, and now and then something else: the busiest the home gets. */
function creatures(busy: boolean): () => void {
  const out = bus(1), talk = audio!.createGain(), moves = audio!.createGain(), feet = audio!.createGain();
  [talk.gain.value, moves.gain.value, feet.gain.value] = [VOICE, MOVE, STEP];
  for (const g of [talk, moves, feet]) g.connect(out);
  let n = 0;
  const timer = setInterval(() => {
    const now = audio!.currentTime + 0.05, i = n++, who = names[i % 3];
    for (let k = 0; k < (busy ? 3 : 1); k++) puff(audio!, feet, now + k * 0.14, { long: 0.05, hz: 420, loud: 0.22 });
    if (i % (busy ? 2 : 6) === 0) speak(audio!, talk, voices[i % 3], babble(SAID[i % 4], voices[i % 3], 'happy', who), now);
    if (busy || i % 5 === 3) playMove(audio!, moves, (['stomp', 'giggle', 'flutter', 'flop', 'tap', 'squish', 'dance'] as const)[i % 7], who, now + 0.2);
  }, busy ? 600 : 900);
  return () => {
    clearInterval(timer);
    out.disconnect();
  };
}

const MOVE_NAMES: Record<(typeof MOVEMENTS)[number], string> = {
  flap: 'flapping arms', flutter: 'flapping wings', dance: 'dancing (four beats)', shake: 'shaking off', stomp: 'stomping', tap: 'tapping a foot', tiptoe: 'sneaking (four steps)',
  thud: 'a heavy walk (four steps)', slide: 'sliding along', drift: 'floating along', sit: 'sitting down', flop: 'flopping down', roll: 'something rolling', huff: 'a sulking huff',
  sigh: 'a sigh', yawn: 'a yawn', sneeze: 'a sneeze', sniff: 'sniffing, when sad', giggle: 'giggling', clap: 'clapping (four)', purr: 'being petted', squish: 'being poked',
  bump: 'a shove', squeeze: 'a hug',
};
const REPEATS: Partial<Record<(typeof MOVEMENTS)[number], [number, number]>> = { dance: [4, 0.34], tiptoe: [4, 0.28], thud: [4, 0.42], clap: [4, 0.26], slide: [4, 0.4], drift: [3, 0.7], stomp: [3, 0.31], tap: [5, 0.23] };
// ---- the marks ------------------------------------------------------------------------------------------------------------
type Saved = { picks: Record<string, string>; marks: Record<string, { mark?: string; note?: string }>; all?: string };
const state: Saved = { picks: {}, marks: {} };
const visit = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
let waiting = 0, sending = false, again = false;
async function send(): Promise<void> {
  if (sending) return void (again = true); // one at a time, so that an older state can never arrive last
  sending = true;
  try {
    const answer = await fetch(`/sound-choices?visit=${visit}`, { method: 'POST', body: JSON.stringify(state), keepalive: true });
    if (!answer.ok) throw new Error(String(answer.status));
    $('state').textContent = 'Saved ✓';
  } catch {
    $('state').textContent = 'Not saved yet. Trying again…';
    waiting = window.setTimeout(send, 3000);
  }
  sending = false;
  if (again) (again = false), void send();
}
function save(): void {
  clearTimeout(waiting);
  waiting = window.setTimeout(send, 600);
}
addEventListener('pagehide', () => waiting && void send());

function make<K extends 'div' | 'button' | 'span' | 'select' | 'option' | 'input' | 'label'>(kind: K, set: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(kind), set);
}
/** A card: a button, the name, what you think of it, and a line for words. `play` gives what stops it, if it goes on. */
function card(into: string, key: string, name: string, play: () => (() => void) | void): HTMLElement {
  const box = make('div', { className: 'one' }), row = make('div', { className: 'row' }), button = make('button', { type: 'button', textContent: 'Play' });
  button.addEventListener('click', () => {
    wake();
    if (playing.has(button)) return stop(button);
    const ends = play();
    if (!ends) return;
    stopAll();
    playing.set(button, ends);
    button.classList.add('on');
  });
  row.append(button, make('span', { className: 'name', textContent: name }));
  box.append(row);
  {
    const pick = make('select'), note = make('input', { type: 'text', placeholder: 'a note' });
    for (const word of ['not marked', 'good', 'quieter', 'louder', 'change it', 'leave it out']) pick.append(make('option', { textContent: word, value: word === 'not marked' ? '' : word }));
    const keep = () => {
      state.marks[key] = { mark: pick.value, note: note.value };
      save();
    };
    pick.addEventListener('change', keep);
    note.addEventListener('input', keep);
    row.append(pick);
    box.append(note);
  }
  $(into).append(box);
  return row;
}

/** Several takes of one thing: a card for each, the first marked as in the game, and "this one". */
function takes(of: string, name: string, all: readonly string[], play: (take: number) => (() => void) | void): void {
  all.forEach((how, i) => {
    const row = card('changed', `${of}: ${how}`, `${name}: ${how}${i ? '' : ' (in the game)'}`, () => play(i));
    const label = make('label'), radio = make('input', { type: 'radio', name: of });
    radio.addEventListener('change', () => {
      state.picks[of] = how;
      save();
    });
    label.append(radio, ' this one');
    row.append(label);
  });
}
// Who makes it is different every time, as different creatures are.
let who = 0;
function move(what: (typeof MOVEMENTS)[number], take = 0): void {
  const out = bus(MOVE), id = ['star', 'beware', 'selvedge', 'steepwell'][who++ % 4], [times, apart] = REPEATS[what] ?? [1, 0];
  for (let i = 0; i < times; i++) playMove(audio!, out, what, id, audio!.currentTime + 0.02 + i * apart, take);
}

const only = (layer: Layer): Mix => ({ ...SILENT, [layer]: 1 });
const whole = (hour: number, cave = false) => mixFor({ hour, season: 'summer', weather: 'clear', cave, x: -5 });
card('blends', 'blend noon', 'a summer noon by the pond', () => together(tune('afternoon'), place(whole(13)), creatures(false)));
card('blends', 'blend night', 'a summer night by the pond', () => together(tune('night'), place(whole(23)), creatures(false)));
card('blends', 'blend cave', 'in the cave', () => together(tune('evening'), place(whole(18, true)), creatures(false)));
card('blends', 'blend busy', 'the busiest it gets', () => together(tune('afternoon'), place(whole(13)), creatures(true)));

const PLACES: [string, Mix, boolean?][] = [['the pond', only('water')], ['crickets', only('crickets')], ['birds by day', only('birds')], ['birds in winter', { ...SILENT, birds: 0.3 }, true]];
for (const [name, mix, winter] of PLACES) card('changed', name, name, () => place(mix, winter));
takes('drip', 'cave drips', DRIPS, (take) => place(only('drips'), false, DRIPS[take]));
takes('flutter', 'flapping wings', TAKES.flutter!, (take) => move('flutter', take));
takes('roll', 'something rolling', TAKES.roll!, (take) => move('roll', take));
takes('sniff', 'sniffing', TAKES.sniff!, (take) => move('sniff', take));
for (const what of ['tap', 'sit', 'flop', 'sigh', 'yawn'] as const) card('changed', what, MOVE_NAMES[what], () => move(what));

for (const time of ['morning', 'afternoon', 'evening', 'night'] as const) card('tunes', `tune ${time}`, time, () => tune(time));

for (const [name, mix, winter] of [['an owl', only('owl')], ['wind in the branches', only('wind')], ['bare branches in winter', only('wind'), true]] as const) card('rest', name, name, () => place(mix, winter));
for (const what of MOVEMENTS) if (!['flutter', 'roll', 'sniff', 'tap', 'sit', 'flop', 'sigh', 'yawn'].includes(what)) card('rest', what, MOVE_NAMES[what], () => move(what));
$('all').addEventListener('input', () => {
  state.all = ($('all') as HTMLTextAreaElement).value;
  save();
});
