// Runs in a Firefox without a window, like sheet.ts. Films one or more creatures side by side: they stand there, wave, hop
// and turn round. All pictures of the film lie on one large sheet, row by row, which ffmpeg cuts apart again.
//
// Behind the # of the address: { records, fit, width, height, frames, columns, every }. `fit` are records that are measured
// too, so that films which will stand next to each other have the same scale. `every`: ms between two pictures.
import { Color, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { Finish } from '../../draw/ink/index.ts';
import { report, reportMistakes } from '../../draw/look/report.ts';
import { LivingStage } from '../../draw/stage.ts';
import { must } from '../../shared/check.ts';
import { CreatureRecord } from '../../shared/creature.ts';
import { Act, CreatureNow } from '../../shared/messages.ts';
import { FeelSettings } from '../../shared/settings.ts';
import type { Verb } from '../../shared/verbs.ts';

export type Film = { records: CreatureRecord[]; fit?: CreatureRecord[]; width: number; height: number; frames: number; columns: number; every: number };

reportMistakes();
const film: Film = JSON.parse(decodeURIComponent(location.hash.slice(1)));
const { width, height, frames, columns, every } = film;
const NOON = 1_800_000_000_000,
  APART = 1.5,
  FLOOR = 0.24;
const at = (x: number) => ({ patch: 'path', x, z: 0 });
const read = (r: unknown) => must(CreatureRecord, r, 'a record');
const cast = film.records.map(read);
const xs = cast.map((_, i) => (i - (cast.length - 1) / 2) * APART);

function begin(records: readonly CreatureRecord[], where: readonly number[]): LivingStage {
  const stage = new LivingStage();
  stage.feel(must(FeelSettings, {}, 'feel')); // as in the home, the speed too
  stage.light(14, []);
  records.forEach((record, i) => stage.creature(must(CreatureNow, { id: `c${i}`, record, at: at(where[i]), facing: where[i] > 0 ? 'left' : 'right' }, 'a creature')));
  for (let t = NOON - 1500; t <= NOON; t += 16) stage.update(t);
  return stage;
}

// ---- everybody fits, also at the top of a hop ----
let wide = 0.7,
  high = 1.3;
for (const record of [...cast, ...(film.fit ?? []).map(read)]) {
  const stage = begin([record], [0]),
    { positions } = stage.parts().actors[0].view.drawing;
  for (let i = 0; i < positions.length; i += 3) {
    wide = Math.max(wide, Math.abs(positions[i]));
    high = Math.max(high, positions[i + 1]);
  }
  stage.dispose();
}
const VIEW = Math.max(high + FLOOR + 0.3, (2 * wide + 0.4 + (cast.length - 1) * APART) * (height / width)); // height of the picture, in the measure of the home

const canvas = document.createElement('canvas'),
  renderer = new WebGLRenderer({ canvas, preserveDrawingBuffer: true }),
  finish = new Finish();
renderer.autoClear = false;
renderer.setSize(width, height, false);
finish.resize(width, height);
const half = (VIEW * width) / height / 2,
  camera = new OrthographicCamera(-half, half, VIEW - FLOOR, -FLOOR, -10, 10);
camera.position.set(0, 0.4, 3);
camera.rotation.x = -0.13;
const sheet = document.createElement('canvas'),
  pen = sheet.getContext('2d')!;
sheet.width = columns * width;
sheet.height = Math.ceil(frames / columns) * height;

const stage = begin(cast, xs),
  scene = new Scene().add(stage.group);
let number = 0;
// [who does what, when it starts and how long it takes], in ms; everybody is standing still again at the end, so the film can loop
const plays: [Verb, number, number, ('left' | 'right')?][] = [['wave', 300, 1500], ['hop', 2000, 1300], ['wait', 3500, 900, 'left'], ['wait', 4700, 900, 'right']];
for (const [verb, starts, long, faces] of plays)
  cast.forEach((_, i) => {
    if (faces && cast.length > 1) return; // two look at each other, and stay like that
    const from = NOON + starts + i * 220;
    stage.act(must(Act, { act: ++number, who: `c${i}`, do: verb, faces, path: [], starts: from, arrives: from, ends: from + long }, verb));
  });
let now = NOON;
for (let i = 0; i < frames; i++) {
  for (const until = NOON + i * every; now < until; ) stage.update((now = Math.min(until, now + 16)));
  renderer.setRenderTarget(finish.target);
  renderer.setClearColor(new Color(0.72, 0.8, 0.72), 1);
  renderer.clear();
  renderer.render(scene, camera);
  finish.show(renderer);
  pen.drawImage(canvas, (i % columns) * width, Math.floor(i / columns) * height);
}
await report({ png: sheet.toDataURL('image/png') });
