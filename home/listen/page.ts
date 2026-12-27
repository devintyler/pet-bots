// The listening page: the takes of the tune, the sounds of the place and of moving, played by the code of the game, with
// marks that are sent to server.ts. Only for choosing; the game does not load it.
import { Ambience, SILENT, mixFor } from '../ambience.ts';
import type { Layer, Mix } from '../ambience.ts';
import { MOVEMENTS, playMove } from '../move-sounds.ts';
import { CHOSEN_TAKE, instruments, playNote, roundSeconds, tuneNotes } from '../tunes.ts';
import type { Daytime, Take } from '../tunes.ts';

const $ = (id: string) => document.getElementById(id)!;
/** How loud the game has them at the settings it starts with: music 0.4, and a creature near the middle of the screen. */
const MUSIC = 0.4 ** 2 * 1.6, MOVE = 0.25;

let audio: AudioContext | null = null, master: AudioNode;
function wake(): AudioContext {
  // so that an iPhone plays it also with the silent switch on, where it knows how
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  if (!audio) {
    audio = new AudioContext();
    const press = audio.createDynamicsCompressor();
    press.connect(audio.destination);
    master = press;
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

function tune(time: Daytime, take: Take): () => void {
  const out = bus(MUSIC), into = instruments(audio!, out), long = roundSeconds(time), from = audio!.currentTime + 0.1;
  const due = [0, 1].flatMap((round) => tuneNotes(time, take, round).map((note) => ({ note, when: from + round * long })));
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
function place(mixes: Mix, winter: boolean): () => void {
  const ambience = new Ambience(audio!, master);
  ambience.set(mixes, winter);
  return () => ambience.stop();
}

// ---- the marks ------------------------------------------------------------------------------------------------------------
type Saved = { take?: Take; marks: Record<string, { mark?: string; note?: string }>; all?: string };
const state: Saved = { marks: {} };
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
function card(into: string, key: string, name: string, play: () => (() => void) | void, marks: boolean): HTMLElement {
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
  if (marks) {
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

const TAKE_NAMES: [Take, string][] = [['piano', 'A. Soft piano'], ['flute', 'B. Pan flute'], ['both', 'C. Pan flute over soft piano'], ['turns', 'D. Piano, and the flute answers']];
for (const [take, name] of TAKE_NAMES) {
  const row = card('takes', `tune ${take}`, take === CHOSEN_TAKE ? `${name} (my pick)` : name, () => tune('afternoon', take), true);
  const label = make('label'), radio = make('input', { type: 'radio', name: 'take' });
  radio.addEventListener('change', () => {
    state.take = take;
    save();
  });
  label.append(radio, ' this one');
  row.append(label);
}
for (const time of ['morning', 'evening', 'night'] as const) card('days', `tune ${time}`, time, () => tune(time, CHOSEN_TAKE), true);

const only = (layer: Layer): Mix => ({ ...SILENT, [layer]: 1 });
const whole = (hour: number, cave = false) => mixFor({ hour, season: 'summer', weather: 'clear', cave, x: -5 });
const PLACES: [string, Mix, boolean?][] = [
  ['birds by day', only('birds')], ['birds in winter', { ...SILENT, birds: 0.5 }, true], ['crickets at night', only('crickets')], ['an owl (not in summer)', only('owl')],
  ['the water of the pond', only('water')], ['wind in the branches', only('wind')], ['bare branches in winter', only('wind'), true], ['leaves rustling', only('leaves')],
  ['drips and echo in the cave', only('drips')], ['all together: by the pond, a summer noon', whole(12)], ['all together: by the pond, a summer night', whole(23)],
];
for (const [name, mixes, winter] of PLACES) card('places', name, name, () => place(mixes, !!winter), true);

card('places', 'music and place together', 'the afternoon tune with the pond at noon', () => {
  const a = tune('afternoon', CHOSEN_TAKE), b = place(whole(14), false);
  return () => (a(), b());
}, true);

const MOVE_NAMES: Record<(typeof MOVEMENTS)[number], string> = {
  flap: 'flapping arms', flutter: 'flapping wings', dance: 'dancing (four beats)', shake: 'shaking off', stomp: 'stomping', tap: 'tapping a foot', tiptoe: 'sneaking (four steps)',
  thud: 'a heavy walk (four steps)', slide: 'sliding along', drift: 'floating along', sit: 'sitting down', flop: 'flopping down', roll: 'something rolling', huff: 'a sulking huff',
  sigh: 'a sigh', yawn: 'a yawn', sneeze: 'a sneeze', sniff: 'sniffing, when sad', giggle: 'giggling', clap: 'clapping (four)', purr: 'being petted', squish: 'being poked',
  bump: 'a shove', squeeze: 'a hug',
};
const REPEATS: Partial<Record<(typeof MOVEMENTS)[number], [number, number]>> = { dance: [4, 0.34], tiptoe: [4, 0.28], thud: [4, 0.42], clap: [4, 0.26], slide: [4, 0.4], drift: [3, 0.7], stomp: [3, 0.31], tap: [5, 0.23] };
// Who makes it is different every time, as different creatures are.
let who = 0;
for (const what of MOVEMENTS) {
  card('moves', what, MOVE_NAMES[what], () => {
    const out = bus(MOVE), id = ['star', 'beware', 'selvedge', 'steepwell'][who++ % 4], [times, apart] = REPEATS[what] ?? [1, 0];
    for (let i = 0; i < times; i++) playMove(audio!, out, what, id, audio!.currentTime + 0.02 + i * apart);
  }, true);
}
$('all').addEventListener('input', () => {
  state.all = ($('all') as HTMLTextAreaElement).value;
  save();
});
