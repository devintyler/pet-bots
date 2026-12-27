// Jealousy, to watch and to choose from: one creature is jealous, another has your hand on it. Buttons change the faces, the
// sign, who it is and how far away. The one with a star is what the game wears (CHOSEN in draw/acts/jealous.ts).
//   /draw/look/jealous.html            &moves=seek&face=teary&sulk=gloom&mark=vein&far=1&who=beware begin with these
import { Color, Group, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { CreatureNow } from '../../shared/messages.ts';
import type { Jealousy } from '../../shared/messages.ts';
import { FeelSettings } from '../../shared/settings.ts';
import { CHOSEN, JEALOUS_FACES, MARKS, SULK_FACES } from '../acts/jealous.ts';
import { Finish } from '../ink/index.ts';
import { createStage } from '../stage.ts';
import { reportMistakes } from './report.ts';

reportMistakes();
const ask = new URLSearchParams(location.search);
const WHO = ['beware', 'selvedge', 'steepwell', 'thunderpuff'];
type Choice = { moves: string; face: string; sulk: string; mark: string; who: string; far: string };
const choice: Choice = { moves: 'sulk', face: CHOSEN.face, sulk: CHOSEN.sulk, mark: CHOSEN.mark, who: 'beware', far: 'near' };
const ROWS: { key: keyof Choice; title: string; options: [value: string, label: string][] }[] = [
  { key: 'moves', title: 'What it does', options: [['sulk', 'Sulks'], ['seek', 'Wants your attention'], ['none', 'Not jealous']] },
  { key: 'face', title: 'Its face when it looks at you', options: Object.keys(JEALOUS_FACES).map((k) => [k, { pout: 'Puffed pout', sideeye: 'Side eye', teary: 'Teary', glare: 'Glare' }[k]!]) },
  { key: 'sulk', title: 'Its face while sulking', options: Object.keys(SULK_FACES).map((k) => [k, { hmph: 'Hmph', gloom: 'Gloomy', squeeze: 'Squeezed' }[k]!]) },
  { key: 'mark', title: 'The sign over its head', options: MARKS.map((k) => [k, { envy: 'Cracked green heart', scribble: 'Knot', vein: 'Anger mark' }[k]]) },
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
function show(): void {
  stage.afresh();
  const rival = WHO.find((n) => n !== choice.who && n === (choice.who === 'selvedge' ? 'beware' : 'selvedge'))!;
  const now = Date.now();
  const kind: Jealousy = choice.moves === 'sulk' ? 'sulks' : 'pushes';
  const one = (id: string, x: number, facing: string, more = {}) => must(CreatureNow, { id, record: records.get(id), at: { patch: 'path', x, z: 0 }, facing, feel: 'calm', ...more }, id);
  stage.creature(one(rival, -0.9, 'right'));
  stage.creature(one(choice.who, 0.6, 'left', choice.moves === 'none' ? {} : { jealous: { kind, of: rival, since: now } }));
}
function choose(): void {
  stage.jealousy = { face: choice.face, sulk: choice.sulk, mark: choice.mark } as typeof stage.jealousy;
  const same = (k: 'face' | 'sulk' | 'mark') => choice[k] === CHOSEN[k];
  document.querySelector('#chosen')!.textContent = same('face') && same('sulk') && same('mark') ? 'As the game wears it now.' : `Your mix: face ${choice.face}, sulking ${choice.sulk}, sign ${choice.mark}. Tell me these three words.`;
  for (const b of document.querySelectorAll('button')) b.setAttribute('aria-pressed', String(choice[b.dataset.key as keyof Choice] === b.value));
}
for (const { key, title, options } of ROWS) {
  const row = document.querySelector('#choices')!.appendChild(document.createElement('fieldset'));
  row.appendChild(document.createElement('legend')).textContent = title;
  for (const [value, label] of options) {
    const b = row.appendChild(Object.assign(document.createElement('button'), { type: 'button', value, textContent: (CHOSEN as Record<string, string>)[key] === value ? `★ ${label}` : label }));
    b.dataset.key = key;
    b.addEventListener('click', () => {
      choice[key] = value;
      if (key === 'who' || key === 'moves' || key === 'sulk') show(); // from the beginning, so that the change is seen at once
      choose();
    });
  }
}
show();
choose();

let petted = 0;
function frame(): void {
  requestAnimationFrame(frame);
  const now = Date.now();
  // your hand stays on the other one
  if (now - petted > 1100 && choice.moves !== 'none') {
    petted = now;
    const rival = choice.who === 'selvedge' ? 'beware' : 'selvedge', at = stage.where(rival)?.middle;
    if (at) stage.touch(rival, 'pet', at.clone().setX(at.x + 0.1));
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
