// The old tree from the glade's side, for the 3D look: the glade's own drawing of the tree (home/scenery/landmarks.ts), its
// hollow behind the door, grass and plants from the glade's kit, a sky of the hour, and a door of planks that really swings
// on its hinge into the tree. A small round window up the trunk for each room, lit in the room's lamp colour.
import * as THREE from 'three';
import { LIGHT, bakeLamps, closedCurve, colourOf, hourLook, oval, randomFrom, shade, sketch, useLook } from '../../../draw/ink/index.ts';
import type { Drawing, Shape } from '../../../draw/ink/index.ts';
import * as big from '../../scenery/landmarks.ts';
import { plantsFor } from '../../scenery/glade.ts';
import { floorOf } from '../../scenery/grounds.ts';
import { WARM_INK } from '../../scenery/plants.ts';
import type { Hour } from '../paint.ts';
import type { RoomIn } from './inside.ts';

const HOURS: Record<Hour, number> = { day: 14, dusk: 19.4, night: 23 };
/** Where the windows of the rooms are cut, on the trunk and out on its low branch, the first rooms nearest the door. */
export const SPOTS: [number, number][] = [[-0.42, 1.95], [0.46, 2.05], [-0.5, 2.6], [0.4, 2.75], [-0.3, 3.25], [0.5, 3.35], [-0.55, 3.85], [0.12, 3.05], [0.32, 4.0], [-0.25, 4.45], [-1.35, 2.2], [1.45, 3.62]];
const TREE = { x: 0, z: -1 }; // where the tree stands; the door is at its foot, in the middle

/** The door: planks with a round top, two iron bands, a ring to pull. Drawn with its hinge at x = 0, so that it can turn. */
export function door(): Drawing {
  const plank = colourOf('#9a6a42'), iron = colourOf('#4a3a36');
  const by = 0.06, w = 0.6 - by;
  const arch = closedCurve([[-w, -0.03, 1], [-0.64 + by, 0.55], [-0.47 + by * 0.8, 1.2 - by * 0.6], [0, 1.52 - by], [0.47 - by * 0.8, 1.2 - by * 0.6], [0.64 - by, 0.55], [w, -0.03, 1]], 0.04).map(([x, y]) => [x + w, y] as [number, number]);
  const lines = [-0.36, -0.12, 0.12, 0.36].map((x) => ({ points: [[x + w, 0.02], [x + w, 1.4 - Math.abs(x) * 0.9]] as [number, number][], width: 1.1 }));
  const shapes: Shape[] = [
    { big: true, outline: arch, length: 1.5, color: shade(plank, -0.06), tip: shade(plank, 0.06), surface: 'wood', lines },
    ...[0.32, 1.02].map((y): Shape => ({ outline: closedCurve([[0.02, y - 0.04, 1], [w * 1.7, y - 0.04, 1], [w * 1.7, y + 0.04, 1], [0.02, y + 0.04, 1]], 0.03), color: iron, surface: 'metal' })),
    { outline: oval(w * 1.62, 0.68, 0.07, 0.07, 0.015), color: colourOf('#d8a84a'), surface: 'metal' },
    { outline: oval(w * 1.62, 0.68, 0.04, 0.04, 0.015), color: shade(plank, -0.15), surface: 'wood' },
  ];
  return sketch(shapes, { ink: WARM_INK, line: 1.3 });
}
/** A small round window in the bark, lit or dark, with a frame. */
export function window(lit: string | null): Drawing {
  const frame = colourOf('#8a6040');
  return sketch([
    { outline: oval(0, 0.12, 0.13, 0.14, 0.02), color: frame, surface: 'wood' },
    { outline: oval(0, 0.12, 0.095, 0.1, 0.02), color: lit ? colourOf(lit) : colourOf('#2a2230'), tip: lit ? shade(colourOf(lit), 0.1) : undefined, ...(lit && { surface: 'glow' as const }), lines: [{ points: [[0, 0.03], [0, 0.21]], width: 0.7 }, { points: [[-0.09, 0.12], [0.09, 0.12]], width: 0.7 }] },
  ], { ink: WARM_INK, line: 0.8 });
}
/** A glow plane: light that adds itself. */
function glow(colour: THREE.Color): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'precision highp float; varying vec2 v; uniform vec3 c; uniform float s; void main(){ float a=pow(max(0.,1.-length(v*2.-1.)),2.); gl_FragColor=vec4(c*a*s,1.); }',
    uniforms: { c: { value: colour }, s: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}

export class Outside {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(26, 1, 0.3, 120);
  #door: THREE.Mesh;
  #hinge = new THREE.Group();
  #light: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #sky: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #windows = new THREE.Group();
  #windowKey = '';
  #baked = '';

  constructor() {
    const s = this.scene, put = (d: Drawing, x: number, z: number, y = 0, size = 1, flip = false) => {
      const m = new THREE.Mesh(d.mesh.geometry, d.mesh.material);
      m.position.set(x, y, z);
      m.scale.set(flip ? -size : size, size, size);
      s.add(m);
      return m;
    };
    // the sky, far behind, in the colours of the hour
    this.#sky = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'precision highp float; varying vec2 v; uniform vec3 top, low, glow; void main(){ vec3 c=mix(low,top,smoothstep(.35,.95,v.y)); c+=glow*pow(max(0.,1.-abs(v.y-.42)*3.),2.)*.5; gl_FragColor=vec4(c,1.); }',
      uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() } }, depthWrite: false,
    }));
    this.#sky.position.set(0, 10, -24);
    s.add(this.#sky);
    // the ground: the glade's own grass
    const corners = [{ x: -16, z: -12 }, { x: 16, z: -12 }, { x: 16, z: 6 }, { x: -16, z: 6 }];
    s.add(floorOf(corners, 0, 'grass'));
    // the wood behind, far and soft
    const kit = plantsFor(randomFrom(17)), luck = randomFrom(5);
    for (const [x, z, size] of [[-6.5, -7, 1.3], [5.8, -8, 1.5], [-3.2, -9.5, 1.2], [8.5, -6, 1.1], [-9, -5.5, 1.2], [2.6, -10, 1.4]] as const) put(kit.trunk, x, z, 0, size, luck() < 0.5);
    for (const [x, z, size] of [[-4.6, -4.4, 1.2], [3.9, -4.8, 1.3], [-6.8, -3.2, 1.1], [6.4, -3, 1]] as const) put(kit.bush[Math.floor(luck() * 3)], x, z, 0, size, luck() < 0.5);
    // the tree, its hollow behind the door, and the door
    put(big.oldTree(), TREE.x, TREE.z, 0, 1.02);
    big.hollow().forEach((piece, i) => put(piece, TREE.x, TREE.z - [0.3, 0.63, 1.0][i], 0, 1.02));
    this.#light = glow(new THREE.Color(1, 0.7, 0.35));
    this.#light.position.set(TREE.x, 0.75, TREE.z - 0.2);
    this.#light.scale.set(1.6, 2, 1);
    s.add(this.#light);
    const d = door();
    this.#door = new THREE.Mesh(d.mesh.geometry, d.mesh.material);
    this.#door.scale.setScalar(1.02);
    this.#hinge.position.set(TREE.x - 0.55 * 1.02, 0, TREE.z + 0.02);
    this.#hinge.add(this.#door);
    s.add(this.#hinge);
    // a lantern over the door, and plants at the foot of the tree
    put(big.lanternPost(), TREE.x + 1.3, TREE.z + 0.5, 0, 0.9, true);
    put(big.lantern('#ffc766'), TREE.x + 1.3 - 0.42 * 0.9, TREE.z + 0.52, (1.62 - 0.82) * 0.9, 0.9);
    for (const [x, z, k] of [[-1.5, -0.4, 0], [1.7, -0.3, 1], [-2.2, 0.3, 0], [0.9, 0.5, 1], [-0.9, 0.7, 0], [2.4, 0.8, 1]] as const) put(kit.fern[k], TREE.x + x, TREE.z + z + 1, 0, 0.9 + luck() * 0.3, luck() < 0.5);
    for (let i = 0; i < 26; i++) {
      const x = (luck() - 0.5) * 9, z = TREE.z + 0.4 + luck() * 3.5;
      if (Math.abs(x) < 0.9 && z < TREE.z + 1.6) continue; // the way to the door stays free
      put(luck() < 0.65 ? kit.tuft[Math.floor(luck() * 7)] : kit.daisy[Math.floor(luck() * 3)], x, z, 0, 0.9 + luck() * 0.4, luck() < 0.5);
    }
    for (const [x, z] of [[-1.1, 0.2], [1.15, 0.25]] as const) put(kit.mushroom[Math.floor(luck() * 3)], TREE.x + x, TREE.z + z + 0.3, 0, 1);
    s.add(this.#windows);
  }

  /** The windows of the rooms, one each up the trunk: drawn again only when a room's light changes. */
  #setWindows(rooms: RoomIn[]): void {
    const live = rooms.filter((r) => r.leaving === null && r.grow > 0.5).sort((a, b) => a.k - b.k);
    const want = live.map((r) => (r.state === 'building' || r.lit < 1 ? null : r.state === 'out' ? '#6a5a50' : r.gold ? '#ffd36a' : `#${r.lamp.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`));
    const key = want.join();
    if (key === this.#windowKey) return;
    this.#windowKey = key;
    this.#windows.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
    this.#windows.clear();
    want.forEach((lit, i) => {
      const d = window(lit), m = new THREE.Mesh(d.mesh.geometry, d.mesh.material);
      // scattered up the trunk round the window the tree already has, as if each room had cut its own
      const [x, y] = SPOTS[i % SPOTS.length];
      m.position.set(TREE.x + x, y, TREE.z + 0.06);
      m.scale.setScalar(i % 3 === 1 ? 0.85 : 1);
      this.#windows.add(m);
    });
  }

  /** Every frame: `open` 0 to 1 is how far the door has swung, `knock` a short rattle, `into` how far the view goes in. */
  draw(gl: THREE.WebGLRenderer, lens: import('../../lens.ts').Lens, { width, height, usable, hour, rooms, open, knock, into, time }: { width: number; height: number; usable: number; hour: Hour; rooms: RoomIn[]; open: number; knock: number; into: number; time: number }): void {
    const look = useLook(hourLook(HOURS[hour]));
    this.#sky.material.uniforms.top.value.fromArray(look.skyTop);
    this.#sky.material.uniforms.low.value.fromArray(look.skyLow);
    this.#sky.material.uniforms.glow.value.fromArray(look.skyGlow);
    LIGHT.uGlow.value = Math.max(0.35, look.lamps);
    LIGHT.uMist.value.set(14, 40);
    // the light inside the hollow and the lantern by the door, worked out once
    const key = `${hour}`;
    if (key !== this.#baked) {
      this.#baked = key;
      bakeLamps([{ x: TREE.x, y: 0.8, z: TREE.z - 0.5, reach: 2.4, color: [1.4, 0.9, 0.45] }, { x: TREE.x + 0.92, y: 1.0, z: TREE.z + 0.9, reach: 2.6, color: [1.3, 0.95, 0.5] }], 0);
    }
    this.#setWindows(rooms);
    this.#hinge.rotation.y = open * 1.75 + Math.sin(time * 40) * 0.025 * knock;
    this.#light.material.uniforms.s.value = 0.25 + 1.4 * open;
    // the camera: the tree's foot and its windows fill the space between the hint and the buttons; going in, it moves into the door
    const aspect = width / height, tanY = Math.tan((26 * Math.PI) / 360);
    const wide = 4.2, tall = 5.8, far = Math.max(wide / (2 * tanY * aspect), (tall / (2 * tanY)) * (height / usable));
    const target = new THREE.Vector3(TREE.x, 2.1 - (1 - usable / height) * far * tanY, TREE.z);
    const e = into * into * (3 - 2 * into);
    const doorAt = new THREE.Vector3(TREE.x, 0.8, TREE.z);
    target.lerp(doorAt, e);
    const distance = far * (1 - e) + 0.9 * e;
    const cam = this.camera;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    cam.position.set(target.x, target.y + 0.55 + distance * 0.08, target.z + distance);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    lens.look.focus = distance;
    lens.look.range = 2.5;
    lens.look.blur = 0.6;
    lens.look.glow = 0.5;
    lens.look.vignette = 0.3;
    lens.look.warmth = look.warmth;
    lens.look.exposure = look.exposure * (hour === 'night' ? 0.8 : 1);
    LIGHT.uTime.value = performance.now() / 1000;
    lens.draw(this.scene, cam);
  }
  /** The door on the screen, in CSS pixels: where it is held. */
  doorRect(width: number, height: number): { x: number; y: number; w: number; h: number } {
    const a = new THREE.Vector3(TREE.x - 0.62, 0, TREE.z).project(this.camera), b = new THREE.Vector3(TREE.x + 0.62, 1.55, TREE.z).project(this.camera);
    const x0 = ((a.x + 1) / 2) * width, x1 = ((b.x + 1) / 2) * width, y0 = ((1 - a.y) / 2) * height, y1 = ((1 - b.y) / 2) * height;
    return { x: (x0 + x1) / 2, y: y0, w: x1 - x0, h: y0 - y1 };
  }
}
