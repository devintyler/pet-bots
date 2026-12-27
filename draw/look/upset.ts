// Being upset and wanting you, to watch: jealous, fallen out, left alone. In the game the world has it wait and sulk by turns
// (world/upset.ts); here the page does that in its place.
//   /draw/look/upset.html            &why=fell-out&does=sulk&far=far&who=selvedge begin with these
import { Color, Group, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { Act, CreatureNow } from '../../shared/messages.ts';
import type { Upset } from '../../shared/messages.ts';
import { FeelSettings } from '../../shared/settings.ts';
import { Finish } from '../ink/index.ts';
import { createStage } from '../stage.ts';
import { reportMistakes } from './report.ts';

reportMistakes();
const ask = new URLSearchParams(location.search);
const WHO = ['beware', 'selvedge', 'steepwell', 'thunderpuff'];
type Choice = { why: string; does: string; far: string; who: string };
const choice: Choice = { why: 'jealous', does: 'turns', far: 'near', who: 'beware' };
const ROWS: { key: keyof Choice; title: string; options: [value: string, label: string][] }[] = [
  { key: 'why', title: 'Why', options: [['jealous', 'Jealous'], ['fell-out', 'Just fell out'], ['left-alone', 'Alone for a day']] },
  { key: 'does', title: 'What it does', options: [['turns', 'By turns, as in the game'], ['seek', 'Only tries for you'], ['sulk', 'Only sulks']] },
  { key: 'far', title: 'Seen from', options: [['near', 'Near'], ['far', 'Across the screen']] },
  { key: 'who', title: 'Who', options: WHO.map((n) => [n, n[0].toUpperCase() + n.slice(1)]) },
];
for (const { key, options } of ROWS) {
  const wish = ask.get(key);
  if (wish && options.some(([v]) => v === wish)) choice[key] = wish;
}

const files = await Promise.all(WHO.map(async (n) => [n, must(CreatureFile, await (await fetch(`/shared/examples/creatures/${n}.json`)).json(), n).record] as const));
const records = new Map(files);
const canvas = document.querySelector('canvas')!,
  renderer = new WebGLRenderer({ canvas, preserveDrawingBuffer: true }),
  finish = new Finish();
renderer.autoClear = false;
const side = () => Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
function fit() {
  renderer.setSize(side(), side(), false);
  finish.resize(side(), side());
}
addEventListener('resize', fit);
fit();

const stage = createStage(),
  scene = new Scene().add(new Group().add(stage.group));
stage.feel(must(FeelSettings, {}, 'feel'));
stage.light(14, []);
const rivalOf = () => (choice.who === 'selvedge' ? 'beware' : 'selvedge');
/** When the next turn begins, and which it will be. */
let turn = { at: 0, sulks: false, number: 0 };
function show(): void {
  stage.afresh();
  const now = Date.now(), why = choice.why.replace('-', ' ') as Upset;
  const one = (id: string, x: number, facing: string, more = {}) => must(CreatureNow, { id, record: records.get(id), at: { patch: 'path', x, z: 0 }, facing, feel: 'calm', ...more }, id);
  stage.creature(one(rivalOf(), -0.9, 'right'));
  stage.creature(one(choice.who, 0.6, 'left', { upset: { why, ...(why !== 'left alone' && { of: rivalOf() }), since: now } }));
  turn = { at: now, sulks: choice.does === 'sulk', number: turn.number };
}
/** As long as the world has it at each (TRIES and SULKS in world/upset.ts). */
function turns(now: number): void {
  if (now < turn.at) return;
  const doing = turn.sulks ? 'sulk' : 'wait', ends = now + (turn.sulks ? 17_000 : 21_000);
  stage.act(must(Act, { act: ++turn.number, who: choice.who, do: doing, path: [], starts: now, arrives: now, ends }, doing));
  turn.at = ends;
  if (choice.does === 'turns') turn.sulks = !turn.sulks;
}
function press(): void {
  for (const b of document.querySelectorAll('button')) b.setAttribute('aria-pressed', String(choice[b.dataset.key as keyof Choice] === b.value));
}
for (const { key, title, options } of ROWS) {
  const row = document.querySelector('#choices')!.appendChild(document.createElement('fieldset'));
  row.appendChild(document.createElement('legend')).textContent = title;
  for (const [value, label] of options) {
    const b = row.appendChild(Object.assign(document.createElement('button'), { type: 'button', value, textContent: label }));
    b.dataset.key = key;
    b.addEventListener('click', () => {
      choice[key] = value;
      if (key !== 'far') show(); // from the beginning
      press();
    });
  }
}
show();
press();

let petted = 0;
function frame(): void {
  requestAnimationFrame(frame);
  const now = Date.now();
  turns(now);
  // your hand stays on the other one
  if (now - petted > 1100 && choice.why === 'jealous') {
    petted = now;
    const at = stage.where(rivalOf())?.middle;
    if (at) stage.touch(rivalOf(), 'pet', at.clone().setX(at.x + 0.1));
  }
  stage.update(now);
  const view = choice.far === 'far' ? 7 : 3.2;
  const camera = new OrthographicCamera(-view / 2, view / 2, view * 0.72, -view * 0.28, -10, 10);
  camera.position.set(0, 0.55, 3);
  camera.rotation.x = -0.18;
  renderer.setRenderTarget(finish.target);
  renderer.setClearColor(new Color(0.55, 0.68, 0.52), 1);
  renderer.clear();
  renderer.render(scene, camera);
  finish.show(renderer);
}
requestAnimationFrame(frame);
Object.assign(window, { stage, show });
