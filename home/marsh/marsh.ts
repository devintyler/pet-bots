// Toasting a marshmallow: samples to judge by eye and ear, before anything of it is in the game (docs/notes/marshmallow.md).
// The inside of the old tree, its fire, the creatures, their moves, voices and bubbles are the game's own; the marshmallow,
// its stick and the creatures' marshmallow moves are made here (stick.ts, moves.ts, noises.ts). Nothing is saved on a
// server but the owner's picks, and only when they send them (choices.ts). No model is asked anything.
//
//   node home/tools/choose-server.ts PORT ADDRESS     then /home/marsh/ there (the server takes what is sent)
//   /home/marsh/?ending=lost&alone&hour=night&auto     straight into one play (for pictures and films)
import * as THREE from 'three';
import type { Act } from '../../shared/messages.ts';
import { Bubbles } from '../bubbles.ts';
import { Sounds } from '../sounds.ts';
import { TreeSound } from '../tree/sound.ts';
import { Marks, TOPICS } from './choices.ts';
import { install, wordsFor } from '../toasting/moves.ts';
import { Noises } from '../toasting/noises.ts';
import { Scene, TOASTER, TOASTERS } from './scene.ts';
import type { Who } from './scene.ts';
import { Stick } from '../toasting/stick.ts';
import { ENDINGS, lengthOf, plan, rescue } from '../../shared/toasting.ts';
import type { Ending, Pose, Step } from '../../shared/toasting.ts';

const ask = new URLSearchParams(location.search);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const phone = matchMedia('(pointer: coarse)').matches;
const canvas = $<HTMLCanvasElement>('view'), hint = $('hint');

const marks = new Marks();
const scene = new Scene(canvas, phone);
const stick = new Stick(marks.choices());
const sounds = new Sounds();
const fire = new TreeSound(() => sounds.forTree);
const noises = new Noises();
let soundOn = !ask.has('quiet');

// ---- the state of a play ----
let ending: Ending = ENDINGS.includes(ask.get('ending') as Ending) ? (ask.get('ending') as Ending) : 'golden';
let friend = !ask.has('alone');
let hour: 'day' | 'night' = ask.get('hour') === 'night' ? 'night' : 'day';
let toaster: (typeof TOASTERS)[number] = ask.get('toaster') === 'beware' ? 'beware' : 'steepwell';
let steps: Step[] = [];
let time = 0; // seconds since the play began
let playing = false;
let helping = false; // alone, the owner may tap the flame
let pose: Pose = 'rest';
let heat = 0;
let bites = 0;
let saidAct = 1e9; // numbers for the bubbles' acts, far from the stage's own

const bubbleLayer = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'bubbles' }));
const bubbles = new Bubbles(bubbleLayer, () => null, (act, words) => {
  const record = scene.records?.[act.who as Who];
  if (record && soundOn) sounds.say(words, record.voice, act.feel ?? 'happy', scene.from(act.who), act.who);
}, () => false);

install({
  choices: () => stick.choices,
  marsh: () => (stick.seen ? stick.point.clone() : null),
  tip: () => stick.point.clone(),
  toasted: () => stick.toasted,
  mouth: (m) => m.plan === 'quad',
  cue: (what, m, strength) => {
    if (!soundOn) return;
    const pitch = m === scene.mover('friend') ? 0.8 : 1.1;
    if (what === 'blow') noises.blow(strength, pitch);
    else if (what === 'big-blow') noises.bigBlow();
    else if (what === 'fan') (noises.fan(), sounds.noise({ what: 'flap', id: 'friend', strength: 0.6 }, scene.from('friend')));
    else if (what === 'gulp') noises.gulp();
    else if (what === 'hum') sounds.say('mmm', scene.records!.toaster.voice, 'happy', scene.from(TOASTER), TOASTER);
    else if (what === 'yuck') sounds.say('bleh!', scene.records!.toaster.voice, 'sad', scene.from(TOASTER), TOASTER);
  },
});
scene.onSound = (heard, from) => soundOn && sounds.noise(heard, from);
stick.onLand = () => soundOn && noises.splash();

/** A four-legged one carries what it holds on its back: it holds the stick in its mouth instead (stick.ts). */
const mouthHolds = () => scene.records?.toaster.body.plan === 'quad';
/** A small stick held in the toaster's hands by the stage, so that its hands close round it; stick.ts draws the long one. */
const GRIP = { name: 'Stick', note: 'For toasting.', size: 0.1, layers: [{ form: 'stick' as const, w: 0.3, h: 1, x: 0, y: 0, rot: 70, color: '#8a5a34', surface: 'wood' as const }], bounce: 0.2, rolls: false, floats: false, sound: 'none' as const };

function begin(which: Ending): void {
  ending = which;
  stick.choices = marks.choices();
  noises.kind = stick.choices.sound;
  scene.begin({ hour, friend, toaster });
  if (!mouthHolds()) scene.thing('grip', GRIP, TOASTER); // one with hands in front closes them round it; a four-legged one has it in its mouth
  stick.reset();
  bubbles.clear();
  steps = plan(which, friend, stick.choices);
  time = 0;
  bites = 0;
  helping = false;
  pose = 'rest';
  playing = true;
  say('');
  for (const b of document.querySelectorAll<HTMLElement>('[data-ending]')) b.classList.toggle('playing', b.dataset.ending === which);
  if (soundOn) wake();
}

function say(text: string, asking = false): void {
  hint.textContent = text;
  hint.classList.toggle('ask', asking);
}

/** Does what the story says, for every step that is due. */
function run(): void {
  while (steps.length && steps[0].at <= time) {
    const s = steps.shift()!;
    switch (s.do) {
      case 'appear':
        stick.appear();
        if (soundOn) noises.appear();
        sparkle(5, [1, 0.95, 0.8]);
        break;
      case 'pose':
        pose = s.pose;
        stick.pose(s.pose, s.seconds);
        break;
      case 'move':
        if (s.who === 'friend' && !friend) break;
        scene.act(s.who, { do: 'wait', words: wordsFor(s.move), long: s.seconds });
        break;
      case 'toast':
        stick.toast(s.to, s.seconds);
        break;
      case 'turn':
        stick.turn();
        if (soundOn) sounds.noise({ what: 'turn', id: TOASTER, strength: 0.5 }, scene.from(TOASTER));
        break;
      case 'golden':
        if (soundOn) noises.golden();
        sparkle(7, [1, 0.8, 0.3]);
        break;
      case 'catch':
        if (soundOn) noises.catch();
        break;
      case 'flame':
        stick.flameTo(s.to, s.seconds);
        break;
      case 'out':
        stick.out();
        if (soundOn) noises.out();
        break;
      case 'drop':
        stick.drop();
        break;
      case 'lick':
        stick.lick();
        break;
      case 'bite':
        stick.bite(s.left);
        if (bites++ === 0 && ending === 'golden') stick.faceBit(true);
        break;
      case 'say': {
        if (s.who === 'friend' && !friend) break;
        const now = scene.now;
        bubbles.act({ act: ++saidAct, who: s.who, do: 'say', words: s.words, feel: s.feel, path: [], starts: now, arrives: now, ends: now + 1600, works: true } as Act);
        break;
      }
      case 'tap-help':
        helping = s.on && !friend;
        say(helping ? 'Tap the flame to help!' : '', helping);
        break;
      case 'end':
        playing = false;
        stick.away(); // put away: it is there only while a marshmallow is being made
        say(friend ? '' : ending === 'lost' ? 'Alone, nobody helped. Try again and tap the flame?' : '');
        for (const b of document.querySelectorAll<HTMLElement>('[data-ending]')) b.classList.remove('playing');
        break;
    }
  }
}

function sparkle(n: number, color: [number, number, number]): void {
  const m = scene.mover(TOASTER);
  if (!m) return;
  const p = stick.point;
  for (let i = 0; i < n; i++) m.around.signs.add('star', { x: p.x + (Math.random() - 0.5) * 0.25, y: p.y + (Math.random() - 0.3) * 0.2, z: p.z + 0.12 }, { vx: (Math.random() - 0.5) * 0.5, vy: 0.2 + Math.random() * 0.4, size: 0.03 + Math.random() * 0.025, life: 0.8, delay: i * 0.05, color });
}

// ---- touch: only the flame and the marshmallow, as they are drawn ----
const ray = new THREE.Raycaster();
function onMarshmallow(x: number, y: number): boolean {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), scene.camera);
  const marsh = stick.marsh.mesh;
  if (marsh.visible && ray.intersectObject(marsh, false).length) return true;
  // the flame is drawn inside its sheet: only its middle counts, where the tongues are
  const hit = stick.flame.visible ? ray.intersectObject(stick.flame, false)[0] : undefined;
  return !!hit?.uv && Math.abs(hit.uv.x - 0.5) < 0.3 && hit.uv.y < 0.75;
}
canvas.addEventListener('pointerdown', (e) => {
  if (soundOn) wake();
  if (!helping || !playing || !onMarshmallow(e.clientX, e.clientY)) return;
  helping = false;
  say('');
  // a puff from the finger: little clouds fly from where it touched to the flame
  const m = scene.mover(TOASTER), p = stick.point;
  if (m) for (let i = 0; i < 8; i++) m.around.signs.add('puff', { x: p.x + 0.35, y: p.y - 0.25, z: p.z + 0.3 }, { vx: -0.7 + (Math.random() - 0.5) * 0.3, vy: 0.5 + (Math.random() - 0.5) * 0.3, size: 0.04 + 0.03 * Math.random(), life: 0.5, delay: i * 0.03, color: [0.97, 0.97, 1] });
  if (soundOn) noises.finger();
  steps = rescue(time);
});

// ---- sound: the game's own, woken by a touch ----
function wake(): void {
  void sounds.wake().then(() => {
    sounds.around({ hour: hour === 'day' ? 15.5 : 23, season: 'summer', weather: 'clear', cave: false, x: 175, tree: true });
    void fire.wake();
    fire.place('inside', hour === 'day' ? 'day' : 'night');
    fire.fire(0, 1);
    noises.wake(sounds.forTree);
  });
}
const soundButton = $('sound');
const showSound = () => {
  soundButton.textContent = soundOn ? '♪ on' : '♪ off';
  soundButton.setAttribute('aria-pressed', String(soundOn));
};
soundButton.addEventListener('click', () => {
  soundOn = !soundOn;
  showSound();
  if (soundOn) wake();
  else sounds.sleep();
});
document.addEventListener('visibilitychange', () => (document.hidden ? sounds.sleep() : soundOn && wake()));

// ---- the buttons ----
for (const b of document.querySelectorAll<HTMLElement>('[data-ending]')) b.addEventListener('click', () => begin(b.dataset.ending as Ending));
const friendButton = $('friend'), hourButton = $('hour');
const showFriend = () => ((friendButton.textContent = friend ? 'With friend' : 'Alone'), friendButton.setAttribute('aria-pressed', String(friend)));
const showHour = () => ((hourButton.textContent = hour === 'day' ? 'Afternoon' : 'Night'), hourButton.setAttribute('aria-pressed', String(hour === 'night')));
const toasterButton = $('toaster');
const showToaster = () => (toasterButton.textContent = toaster === 'steepwell' ? 'Hands' : 'Mouth');
toasterButton.addEventListener('click', () => ((toaster = toaster === 'steepwell' ? 'beware' : 'steepwell'), showToaster(), begin(ending)));
showToaster();
const closeButton = $('close');
closeButton.addEventListener('click', () => {
  scene.close = !scene.close;
  closeButton.textContent = scene.close ? 'Whole' : 'Close';
});
if (ask.has('close')) closeButton.click();
friendButton.addEventListener('click', () => ((friend = !friend), showFriend(), begin(ending)));
hourButton.addEventListener('click', () => {
  hour = hour === 'day' ? 'night' : 'day';
  showHour();
  if (soundOn) wake();
  begin(ending);
});

// ---- choosing ----
const panel = $('choices');
let changed = false;
function buildChoices(): void {
  const topics = $('topics');
  for (const t of TOPICS) {
    const card = topics.appendChild(Object.assign(document.createElement('section'), { className: 'topic' }));
    card.append(Object.assign(document.createElement('h3'), { textContent: t.title }));
    const buttons: HTMLButtonElement[] = [];
    const show = () => buttons.forEach((b) => b.setAttribute('aria-pressed', String(marks.marks[t.id]?.pick === b.dataset.value)));
    for (const v of t.versions) {
      const b = card.appendChild(Object.assign(document.createElement('button'), { className: 'version' }));
      b.dataset.value = v.id;
      b.append(Object.assign(document.createElement('i'), { className: 'letter', textContent: v.id }), Object.assign(document.createElement('b'), { textContent: v.name }), Object.assign(document.createElement('span'), { textContent: v.about }));
      b.addEventListener('click', () => {
        marks.pick(t.id, marks.marks[t.id]?.pick === v.id ? undefined : v.id);
        changed = true;
        show();
        sent('Not sent yet.');
      });
      buttons.push(b);
    }
    const text = card.appendChild(Object.assign(document.createElement('input'), { type: 'text', maxLength: 200, placeholder: 'Or say what you would rather see or hear', value: marks.marks[t.id]?.text ?? '' }));
    text.setAttribute('aria-label', `${t.title}: what you would rather`);
    text.addEventListener('input', () => (marks.text(t.id, text.value), sent('Not sent yet.')));
    show();
  }
  const overall = $<HTMLInputElement>('overall');
  overall.value = marks.marks.overall?.text ?? '';
  overall.addEventListener('input', () => (marks.text('overall', overall.value), sent('Not sent yet.')));
}
const sent = (text: string) => ($('send-state').textContent = text);
$('send').addEventListener('click', async () => {
  sent('Sending …');
  try {
    const n = await marks.send();
    sent(`Sent: ${n} marked. You can change them and send again.`);
  } catch {
    sent('It did not arrive. Your picks are still here; try again.');
  }
});
$('open-choices').addEventListener('click', () => ((panel.hidden = false), (changed = false)));
$('choices-close').addEventListener('click', () => {
  panel.hidden = true;
  if (changed) begin(ending); // the picks just made, seen at once
});
buildChoices();
showSound();
showFriend();
showHour();

// ---- every frame ----
const fit = () => scene.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio || 1, phone ? 2 : 1.5));
new ResizeObserver(fit).observe(canvas);
await scene.load();
fit();
begin(ending);
if (!ask.has('auto')) {
  // a calm start: everybody by the fire, nothing on the stick until an ending is chosen
  steps = [];
  playing = false;
  say(innerWidth < innerHeight ? 'Choose an ending to play. Sideways, both are seen whole' : 'Choose an ending to play');
}
let before = performance.now();
function frame(t: number): void {
  requestAnimationFrame(frame);
  const seconds = Math.min(0.1, Math.max(0, (t - before) / 1000));
  before = t;
  if (playing) time += seconds;
  run();
  heat += ((pose === 'over' && stick.on ? 1 : 0) - heat) * (1 - Math.exp(-seconds * 2.5));
  noises.update({ heat: soundOn ? heat : 0, toasted: stick.toasted, flame: soundOn && stick.on ? stick.burning : 0 });
  scene.draw(seconds, () => {
    const m = scene.mover(TOASTER), group = scene.stage.parts().actors.find((a) => a.id === TOASTER)?.view.group, grip = scene.propMesh('grip');
    if (m && group && (grip || mouthHolds())) stick.update(seconds, { m, group, grip, extra: scene.extra, fire: scene.fire, camera: scene.camera });
  });
  bubbles.update(scene.now, (who) => {
    const w = scene.stage.where(who);
    if (!w) return null;
    const p = scene.screen(w.middle.clone().setY(w.middle.y + w.height * 0.62));
    return { x: p.x, y: p.y, seen: true };
  }, canvas.clientWidth);
}
requestAnimationFrame(frame);
$('loading').hidden = true;

/** For scripts and pictures: play an ending, or tap the flame as the owner would. */
Object.assign(window, {
  marsh: {
    play: (e: Ending, o: { friend?: boolean; hour?: 'day' | 'night'; picks?: Record<string, string>; toaster?: (typeof TOASTERS)[number] } = {}) => {
      if (o.friend !== undefined) friend = o.friend;
      if (o.toaster) (toaster = o.toaster), showToaster();
      for (const [id, v] of Object.entries(o.picks ?? {})) marks.pick(id, v);
      if (o.hour) hour = o.hour;
      showFriend();
      showHour();
      begin(e);
      return lengthOf(steps);
    },
    tapFlame: () => {
      const p = scene.screen(stick.point.clone()), r = canvas.getBoundingClientRect();
      return { x: p.x + r.left, y: p.y + r.top, helping };
    },
    time: () => time,
  },
});
