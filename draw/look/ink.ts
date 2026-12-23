// A small piece of scenery, as an example for whoever draws a place: grass and a bush that sway, a stone, a lantern that
// gives light, hills that are drawn once, and the shadow of it all on a ground with a shader of its own.
//   /draw/look/ink.html?hour=20
import { Color, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import { DrawnOnce, Finish, LIGHT, LIGHT_CODE, NOISE, SceneryShadow, Still, closedCurve, colourOf, lightHour, lightLamps, openCurve, oval, roughen, sketch, strip } from '../ink/index.ts';
import type { Colour } from '../ink/index.ts';
import { report, reportMistakes } from './report.ts';

const ask = new URLSearchParams(location.search);
const once = ask.has('once'); // one picture, sent back to firefox.ts
if (once) reportMistakes();

const LEAF = colourOf('#6f9a4e'),
  LIGHT_LEAF = colourOf('#a9c46a');

// ---- drawings, made once ----
const grass = sketch(
  [-22, -6, 8, 20].map((lean, i) => ({
    outline: strip([0.012, 0.018, 0.012, 0], 0.26 + 0.05 * (i % 2), { tip: 'point' }),
    x: (i - 1.5) * 0.03, lean, curl: lean, joints: 3, length: 0.28, color: LEAF, tip: LIGHT_LEAF, surface: 'leaf' as const,
  })),
  { line: 0.7 },
);
const bush = sketch([
  { outline: roughen(oval(0, 0.3, 0.42, 0.34), 'billows', 0.06, 4), color: LEAF, tip: LIGHT_LEAF, surface: 'leaf', big: true },
  { outline: roughen(oval(0.18, 0.2, 0.26, 0.2), 'billows', 0.05, 9), color: LEAF, tip: LIGHT_LEAF, surface: 'leaf', big: true },
]);
const stone = sketch([
  { outline: roughen(closedCurve([[-0.2, 0], [-0.17, 0.14], [0.02, 0.2], [0.18, 0.12], [0.2, 0]]), 'facets', 0.02, 2), color: colourOf('#8f8b92'), surface: 'stone' },
]);
const lantern = sketch([
  { outline: strip([0.022, 0.02, 0.02], 0.9), length: 0.9, color: colourOf('#6b4a35'), surface: 'wood' },
  { outline: strip([0.07, 0.11, 0.1, 0.06], 0.22, { base: 'round' }), y: 0.86, length: 0.22, color: colourOf('#ffcf70'), tip: colourOf('#ffe9a8'), surface: 'glow', lines: [{ points: openCurve([[-0.09, 0.1], [0.09, 0.1]]), width: 0.7 }] },
]);
const hill = (color: Colour, seed: number) => sketch([{ outline: roughen(closedCurve([[-4, -1], [-3.4, 0.5], [-1.2, 1.1], [0.8, 0.7], [2.6, 1.2], [4, 0.2], [4, -1]], 0.1), 'billows', 0.11, seed), color, tip: LIGHT_LEAF, surface: 'leaf', big: true }]);

// ---- the place ----
const plants = new Still();
for (let i = 0; i < 90; i++) {
  const x = Math.sin(i * 12.99) * 2.6,
    z = -0.5 + Math.sin(i * 78.2) * 0.55;
  plants.add(grass, { x, y: 0, z, size: 0.7 + 0.5 * Math.abs(Math.sin(i * 3.1)), flip: i % 2 > 0, loose: 0.5 });
}
plants.add(bush, { x: -1, y: 0, z: -0.2, loose: 0.03 }).add(bush, { x: 1.7, y: 0, z: -0.7, size: 1.3, flip: true, loose: 0.03, tint: [0.8, 1.05, 0.9] });
plants.add(stone, { x: 0.5, y: 0, z: 0.25 }).add(lantern, { x: 0.95, y: 0, z: -0.1 });
const scenery = plants.mesh();
const hills = new DrawnOnce([new Still().add(hill(colourOf('#7fa27a'), 3), { x: 0, y: 0, z: 0 }).mesh({ far: true })], { left: -5, right: 5, low: -0.6, high: 2, z: -4 });

// A shader of your own takes the same light if it uses LIGHT and LIGHT_CODE.
const ground = new Mesh(
  new PlaneGeometry(14, 9).rotateX(-Math.PI / 2),
  new ShaderMaterial({
    uniforms: { ...LIGHT },
    vertexShader: 'varying vec3 at; varying float far; void main(){ vec4 w=modelMatrix*vec4(position,1.); at=w.xyz; vec4 v=viewMatrix*w; far=-v.z; gl_Position=projectionMatrix*v; }',
    fragmentShader: `precision highp float; varying vec3 at; varying float far; ${LIGHT_CODE} ${NOISE}
      void main(){ vec3 c=mix(vec3(.14,.24,.07),vec3(.36,.42,.13),fbm(at.xz*1.6)); vec3 up=vec3(0.,1.,0.);
        vec3 lit=uSky*.86+uFill*.55+uSunColor*1.2*shadowAt(at,.0016)*max(uSun.y,0.)+lampLight(at,up,.25);
        gl_FragColor=vec4(misty(c*lit,far),1.); }`,
  }),
);
const scene = new Scene().add(ground, scenery, hills.card);

// ---- the picture ----
const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, preserveDrawingBuffer: once });
renderer.autoClear = false;
const finish = new Finish(),
  shadow = new SceneryShadow(),
  camera = new PerspectiveCamera(26, 1, 0.1, 60);
const size = once ? { w: 1200, h: 700 } : { w: innerWidth * devicePixelRatio, h: innerHeight * devicePixelRatio };
renderer.setSize(size.w, size.h, false);
finish.resize(size.w, size.h);
camera.aspect = size.w / size.h;
camera.position.set(0, 1.5, 7);
camera.lookAt(0, 0.6, 0);
camera.updateProjectionMatrix();

const look = lightHour(Number(ask.get('hour') ?? 14));
lightLamps([{ x: 0.95, y: 0.98, z: 0.2, reach: 4, color: [1.5, 0.82, 0.36].map((c) => c * look.lamps) }]);

function draw(time: number) {
  LIGHT.uTime.value = time / 1000;
  shadow.update(renderer, [scenery]);
  hills.update(renderer);
  renderer.setRenderTarget(finish.target);
  renderer.setClearColor(new Color().fromArray(look.skyLow), 1);
  renderer.clear();
  renderer.render(scene, camera);
  finish.show(renderer);
  if (once) report({ png: canvas.toDataURL('image/png') });
  else requestAnimationFrame(draw);
}
draw(0);
