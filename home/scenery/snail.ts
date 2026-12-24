// The keeper of the shop. It lies on the roof of its stall in its apron, fast asleep, and is alive all the same: it breathes, its
// head sinks and comes up again, a bubble grows at its nose and bursts. When something is bought, it opens one eye.
import * as THREE from 'three';
import { closedCurve, colourOf, openCurve, oval, shade, sketch, strip } from '../../draw/ink/index.ts';
import type { Point, Shape } from '../../draw/ink/index.ts';
import { WARM_INK } from './plants.ts';

export type Snail = { group: THREE.Group; move: (time: number) => void };

const SKIN = colourOf('#e6cfa2'), SHELL = colourOf('#b887b8'), CLOTH = colourOf('#fbf5e6'), RED = colourOf('#d9604f'), STAR = colourOf('#f6b93a'), INK = colourOf('#3a2a2c'), CHEEK = colourOf('#eea08c');
const piece = (shapes: Shape[], line = 1) => sketch(shapes, { ink: WARM_INK, line }).mesh;
const stroke = (width: number, ...points: Point[]) => ({ points: openCurve(points), width });

/** Something was bought: it wants to see who that was. */
let bought = false;
export const peek = (): void => void (bought = true);
const PEEKS = 2.6; // seconds, in the creatures' time

/** The foot, and in front of it the apron with a pocket. */
const body = () => piece([
  { big: true, outline: closedCurve([[-0.5, 0.02], [-0.34, 0.075], [-0.05, 0.1], [0.12, 0.2], [0.2, 0.34], [0.36, 0.34], [0.42, 0.2], [0.4, 0.06], [0.28, -0.015], [-0.2, -0.02]], 0.04), length: 0.35, color: shade(SKIN, -0.07), tip: SKIN },
  { outline: closedCurve([[0.17, 0.28, 1], [0.41, 0.28, 1], [0.45, 0.13], [0.43, -0.005, 1], [0.13, -0.005, 1], [0.13, 0.14]], 0.03), length: 0.3, color: shade(CLOTH, -0.05), tip: CLOTH, surface: 'petal', lines: [stroke(0.7, [0.2, 0.1], [0.21, 0.035], [0.36, 0.035], [0.37, 0.1], [0.2, 0.1])] },
  { outline: closedCurve([[0.165, 0.245, 1], [0.415, 0.245, 1], [0.415, 0.285, 1], [0.165, 0.285, 1]], 0.03), color: RED, layer: 2 },
  { outline: closedCurve(Array.from({ length: 10 }, (_, i): [number, number, 1] => { const a = (i * Math.PI) / 5, r = i % 2 ? 0.02 : 0.044; return [0.285 + Math.sin(a) * r, 0.165 + Math.cos(a) * r, 1]; }), 0.01), color: STAR, layer: 3 },
]);
const shell = () => {
  const spiral = Array.from({ length: 26 }, (_, i): Point => { const a = i * 0.5 + 0.4, r = 0.014 + i * 0.0083; return [Math.cos(a) * r, 0.25 + Math.sin(a) * r]; });
  return piece([{ big: true, outline: closedCurve([[-0.24, 0.12], [-0.26, 0.28], [-0.16, 0.45], [0.02, 0.5], [0.19, 0.42], [0.26, 0.25], [0.2, 0.08], [0, 0.01], [-0.16, 0.03]], 0.03), length: 0.5, color: shade(SHELL, -0.08), tip: shade(SHELL, 0.06), surface: 'glaze', lines: [stroke(1.2, ...spiral)] }]);
};
/** The head by itself, with its chin at 0. The two feelers stand at the back, and a paper hat between them, so that the face is free. */
const head = () => piece([
  ...[[-0.09, -20], [0.1, 20]].map(([x, lean]): Shape => ({ x, y: 0.27, lean, outline: strip([0.02, 0.015, 0.014], 0.17), length: 0.17, color: shade(SKIN, -0.06), tip: SKIN, layer: -2 })),
  ...[-0.15, 0.16].map((x): Shape => ({ outline: oval(x, 0.445, 0.036, 0.036, 0.012), color: shade(SKIN, 0.02), layer: -1 })),
  { big: true, outline: closedCurve([[-0.19, 0.14], [-0.16, 0.27], [0, 0.335], [0.16, 0.27], [0.19, 0.14], [0.13, 0.03], [0, 0], [-0.13, 0.03]], 0.025), length: 0.34, color: shade(SKIN, -0.03), tip: shade(SKIN, 0.03) },
  // a folded paper hat, well above the eyes
  { outline: closedCurve([[-0.105, 0.285, 1], [-0.085, 0.4, 1], [0.005, 0.43], [0.095, 0.4, 1], [0.115, 0.285, 1], [0.005, 0.315]], 0.02), length: 0.42, color: shade(CLOTH, -0.05), tip: CLOTH, layer: 7 },
  { outline: closedCurve([[-0.112, 0.27, 1], [-0.105, 0.315, 1], [0.005, 0.348], [0.115, 0.315, 1], [0.122, 0.27, 1], [0.005, 0.302]], 0.02), color: RED, layer: 8 },
  ...[-0.125, 0.125].map((x): Shape => ({ outline: oval(x, 0.105, 0.032, 0.02, 0.01), color: CHEEK, layer: 6 })),
  { outline: closedCurve([[-0.035, 0.088, 1], [-0.018, 0.07], [0, 0.064], [0.018, 0.07], [0.035, 0.088, 1], [0.018, 0.079], [0, 0.074], [-0.018, 0.079]], 0.008), color: INK, layer: 6.5 }, // it smiles in its sleep
]);
/** Shut in sleep: a bow that hangs down. */
const lid = (x: number) => piece([{ outline: closedCurve([[x - 0.048, 0.178, 1], [x - 0.026, 0.153], [x, 0.146], [x + 0.026, 0.153], [x + 0.048, 0.178, 1], [x + 0.028, 0.163], [x, 0.157], [x - 0.028, 0.163]], 0.01), color: INK }], 0.7);
/** Open, but only just: it is not quite awake. */
const open = (x: number) => piece([
  { outline: oval(x, 0.165, 0.045, 0.047, 0.012), color: colourOf('#fffdf5') },
  { outline: oval(x - 0.006, 0.16, 0.026, 0.031, 0.008), color: INK },
  { outline: oval(x + 0.003, 0.174, 0.009, 0.01, 0.004), color: colourOf('#ffffff') },
  { outline: closedCurve([[x - 0.052, 0.172, 1], [x - 0.04, 0.215], [x, 0.228], [x + 0.04, 0.215], [x + 0.052, 0.172, 1], [x, 0.19]], 0.01), color: shade(SKIN, -0.05) },
], 0.8);
function bubble(): THREE.Mesh {
  return new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `precision highp float; varying vec2 q; void main(){ float r=length(q), rim=smoothstep(.72,.93,r), light=1.-smoothstep(.13,.2,length(q-vec2(-.36,.38)));
      gl_FragColor=vec4(mix(mix(vec3(.72,.88,1.),vec3(.22,.36,.45),smoothstep(.86,.95,r)),vec3(1.05),light), max(.3+.55*rim,light)*(1.-smoothstep(.97,1.,r))); }`,
  }));
}

/** `y`: where it lies. */
export function snail(x: number, y: number, z: number): Snail {
  const group = new THREE.Group(), back = body(), house = shell(), face = new THREE.Group(), [left, right, eye] = [lid(-0.078), lid(0.082), open(0.082)], drop = bubble();
  house.position.set(-0.13, 0.05, 0.02);
  left.position.z = right.position.z = eye.position.z = 0.03;
  face.add(head(), left, right, eye);
  drop.renderOrder = 4;
  group.add(back, house, face, drop);
  group.position.set(x, y, z);
  let since = -99;
  const soft = (from: number, to: number, t: number) => { const k = Math.min(1, Math.max(0, (t - from) / (to - from))); return k * k * (3 - 2 * k); };
  function move(time: number): void {
    if (bought) [bought, since] = [false, time];
    const t = time - since, awake = t >= 0 && t < PEEKS ? soft(0, 0.18, t) * (1 - soft(PEEKS - 0.5, PEEKS, t)) : 0;
    const breath = Math.sin(time * 1.15);
    house.scale.set(1 + 0.012 * breath, 1 + 0.03 * breath, 1);
    back.scale.y = 1 + 0.018 * breath;
    // Its head sinks lower and lower, and then comes up with a start.
    const nod = (time / 9.5) % 1, sinks = nod < 0.86 ? soft(0, 0.86, nod) : 1 - soft(0.86, 0.91, nod), low = sinks * (1 - awake);
    face.position.set(0.3 + 0.012 * low, 0.255 + 0.012 * breath - 0.05 * low + 0.025 * awake, 0.07);
    face.rotation.z = -0.05 - 0.17 * low + 0.05 * awake;
    eye.visible = awake > 0.35;
    right.visible = !eye.visible;
    // The bubble grows with every breath, and bursts when the head comes up or somebody buys something.
    const air = nod < 0.86 ? 0.5 + 0.5 * Math.sin(time * 1.15 - 0.9) : 0, big = awake > 0 ? 0 : (0.018 + 0.05 * air) * soft(0.04, 0.16, nod);
    drop.visible = big > 0.004;
    drop.scale.setScalar(Math.max(0.001, big));
    drop.position.set(face.position.x + 0.025 + big * 0.75, face.position.y + 0.105 - big * 0.55, 0.13);
  }
  move(0);
  return { group, move };
}
