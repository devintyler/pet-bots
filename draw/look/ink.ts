// The example of what one can do with the ink: only scenery, no stage. The drawing itself is in meadow.ts.
//   /draw/look/ink.html?hour=20
import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Finish, LIGHT, colourOf, lightHour, lightLamps } from '../ink/index.ts';
import { LANTERN, meadow, prepareMeadow } from './meadow.ts';
import { report, reportMistakes } from './report.ts';

const ask = new URLSearchParams(location.search);
const once = ask.has('once'); // one picture, sent back to firefox.ts
if (once) reportMistakes();

const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, preserveDrawingBuffer: once });
renderer.autoClear = false;
const finish = new Finish(),
  scene = new Scene().add(...meadow),
  camera = new PerspectiveCamera(26, 1, 0.1, 60);
const size = once ? { w: 1200, h: 700 } : { w: innerWidth * devicePixelRatio, h: innerHeight * devicePixelRatio };
renderer.setSize(size.w, size.h, false);
finish.resize(size.w, size.h);
camera.aspect = size.w / size.h;
camera.position.set(0, 1.5, 7);
camera.lookAt(0, 0.6, 0);
camera.updateProjectionMatrix();

const look = lightHour(Number(ask.get('hour') ?? 14));
lightLamps([{ ...LANTERN.at, reach: 4, color: colourOf(LANTERN.color).map((c) => c * 1.5 * look.lamps) }]);

function draw(time: number) {
  LIGHT.uTime.value = time / 1000;
  prepareMeadow(renderer);
  renderer.setRenderTarget(finish.target);
  renderer.setClearColor(new Color().fromArray(look.skyLow), 1);
  renderer.clear();
  renderer.render(scene, camera);
  finish.show(renderer);
  if (once) report({ png: canvas.toDataURL('image/png') });
  else requestAnimationFrame(draw);
}
draw(0);
