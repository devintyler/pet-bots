// The place, ready to be shown: builds what belongs to it, lets the lanterns swing, and follows the hour of the day.
// Rich scenery is slow scenery, so: what is far away is drawn once on cards, the ground is painted once, shadows are drawn
// again only when the sun has moved, and strips outside the picture are skipped.
import * as THREE from 'three';
import { LIGHT, SceneryShadow, colourOf, hourLook, inkMaterial, smooth } from '../../draw/ink/index.ts';
import type { Place } from '../../shared/place.ts';
import type { Look } from '../lens.ts';
import { buildGlade } from './glade.ts';
import type { Built } from './glade.ts';
import { Ground } from './grounds.ts';
import * as big from './landmarks.ts';
import { buildMeadow } from './meadow.ts';
import { WARM_INK } from './plants.ts';

const BUILDERS: Record<string, (place: Place) => Built> = { glade: buildGlade, 'glade-deep': buildGlade };

export class Scenery {
  readonly group = new THREE.Group();
  /** Where light comes from, for the stage. Only those near the picture: the shader has room for six. */
  lamps: { at: THREE.Vector3; color: string; strength: number }[] = [];
  #gl: THREE.WebGLRenderer;
  #ground = new Ground();
  #shadow: SceneryShadow;
  #built: Built | null = null;
  #hanging: { hook: THREE.Group; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; color: string }[] = [];
  #front = new THREE.Group();
  #id = '';
  #lastHour = -9;

  constructor(gl: THREE.WebGLRenderer, { shadowPixels = 4096 } = {}) {
    this.#gl = gl;
    this.#shadow = new SceneryShadow({ middle: new THREE.Vector3(0, 0.9, -0.8), half: { x: 15.5, y: 4 }, pixels: Math.min(shadowPixels, gl.capabilities.maxTextureSize) });
    this.group.add(this.#ground.mesh);
  }
  /** Builds the scenery of this place. It takes a moment, but the same place is not built twice. */
  place(place: Place): void {
    const id = JSON.stringify(place);
    if (id === this.#id) return;
    this.#id = id;
    this.#clear();
    const b = (this.#built = (BUILDERS[place.id] ?? buildMeadow)(place));
    this.#front = new THREE.Group();
    for (const bunch of b.front) this.#front.add(bunch);
    this.group.add(...b.still, ...b.loose, ...b.cards.map((c) => c.card), this.#front, b.air.group);
    b.cards.forEach((c, i) => (c.card.renderOrder = i)); // the farthest first, so that they lie over each other
    this.#hanging = b.lanterns.map(({ x, y, z, size, paper }) => {
      const { geometry } = big.lantern(paper).mesh;
      const mesh = new THREE.Mesh(geometry, inkMaterial({ uniforms: { uInk: { value: new THREE.Vector3(...WARM_INK) }, uOwnGlow: { value: 0.5 } } }));
      mesh.position.y = -0.82 * size;
      mesh.scale.setScalar(size);
      const hook = new THREE.Group().add(mesh);
      hook.position.set(x, y, z);
      this.group.add(hook);
      return { hook, mesh, color: paper ?? '#ffb869' };
    });
    this.#shadow.changed();
    this.#lastHour = -9;
  }
  /** Every frame, after the stage has set the light and the time and before the scene is drawn. */
  update(hour: number, look: Look, eye: { x: number; far: number }): void {
    const b = this.#built;
    if (!b) return;
    const time = LIGHT.uTime.value; // the stage sets it, so that wind and water keep the pace of the creatures
    const h = hourLook(hour);
    LIGHT.uWind.value = 0.75 + 0.35 * Math.sin(time * 0.21) + 0.2 * Math.sin(time * 0.57); // it freshens and drops
    [look.warmth, look.exposure] = [h.warmth, h.exposure];
    b.air.update(h, eye.x);

    const flicker = 0.92 + 0.05 * Math.sin(time * 9.1) + 0.04 * Math.sin(time * 13.7);
    // The shader has room for six lamps. The seventh nearest says how far away a lamp may be, and whatever comes close to
    // that has already faded: so no lamp is ever switched off with a jump, however much of the place is in the picture.
    const lamps = [...this.#hanging.map(({ hook }) => hook.position.x), ...b.lamps.map((l) => l.x)].map((x) => Math.abs(x - eye.x)).sort((p, q) => p - q);
    const reach = Math.min(Math.max(7.6, eye.far * 0.6), Math.max(7.6, lamps[6] ?? Infinity));
    const near = (x: number) => 1 - smooth(reach - 2, reach, Math.abs(x - eye.x));
    // The mist begins behind the creatures, wherever the camera is: otherwise zooming out would put everything in fog.
    const mist = Math.max(0, eye.far - 8.2);
    LIGHT.uMist.value.set(9.5 + mist, 27 + mist);
    this.#hanging.forEach(({ hook, mesh }, i) => {
      hook.rotation.z = Math.sin(time * 1.1 + i * 1.7) * 0.045 * LIGHT.uWind.value + Math.sin(time * 2.3 + i * 2) * 0.012;
      mesh.material.uniforms.uOwnGlow.value = 0.15 + 0.9 * Math.min(h.lamps, 1.4) * flicker;
    });
    this.lamps = [
      ...this.#hanging.map(({ hook, mesh, color }) => ({ at: new THREE.Vector3(hook.position.x, hook.position.y - 0.6 * mesh.scale.x, hook.position.z + 0.35), color, strength: 0.95 })),
      ...b.lamps.map((l) => ({ at: new THREE.Vector3(l.x, l.y, l.z), color: l.color, strength: l.strength })),
    ]
      .map((l) => ({ ...l, strength: l.strength * h.lamps * flicker * near(l.at.x) }))
      .filter((l) => l.strength > 0.01)
      .sort((p, q) => Math.abs(p.at.x - eye.x) - Math.abs(q.at.x - eye.x));

    // Whatever stands right in front of the lens sinks away when the camera comes nearer, or it would fill the picture.
    this.#front.position.y = -1.6 * (1 - smooth(6.2, 8, eye.far));
    this.#front.visible = eye.far > 6.2;

    this.#ground.paint(this.#gl);
    this.#shadow.update(this.#gl, b.still);
    if (Math.abs(hour - this.#lastHour) > 0.03) {
      this.#lastHour = hour;
      for (const c of b.cards) c.changed();
    }
    for (const c of b.cards) c.update(this.#gl);
  }
  #clear(): void {
    const b = this.#built;
    if (!b) return;
    for (const c of b.cards) c.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o === this.#ground.mesh) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    this.group.clear().add(this.#ground.mesh);
  }
}
