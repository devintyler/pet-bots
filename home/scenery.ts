import * as THREE from 'three';
import type { Place } from '../shared/place.ts';
import type { Lens } from './lens.ts';
// Bare ground for now: the real scenery is drawn with the ink from `draw/`.
export class Scenery {
  readonly group = new THREE.Group();
  lamps: { at: THREE.Vector3; color: string; strength: number }[] = [];
  constructor(_: THREE.WebGLRenderer) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7fa05a' }));
    this.group.add(m);
  }
  place(_: Place) {}
  update(_s: number, _n: number, _h: number, _l: Lens, _c: THREE.Camera) {}
}
