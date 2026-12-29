// The door of the old tree, on the glade's side: planks that swing on their hinge into the tree, warm light behind them,
// and a small round window up the trunk for each room, lit in the room's colour while its creature is at home (as on the
// look page, hollow/outside.ts). It hangs in the glade's scene; the glade's own tree and hollow are drawn by its scenery.
// The door is the far wall of the hollow, not its mouth: the hollow stays a lit nook to rest in, and whoever rests there
// sits in front of the door (home/scenery/landmarks.ts `doorWall` has the hole it hangs in).
import * as THREE from 'three';
import type { RoomNow } from '../../shared/tree.ts';
import { DOOR_SIZE } from '../scenery/landmarks.ts';
import { SPOTS, door, window } from './hollow/outside.ts';

/**
 * Where the old tree stands in the glade (home/scenery/glade.ts puts it there) and how large it is drawn; `back`: how far
 * back the hollow's far wall is, the door's place.
 */
const AT = { x: -2.8, z: -2.05, back: -3.05, size: 1.02 };
/** The door's own size: as large as its hole in the far wall. */
const DOOR = AT.size * DOOR_SIZE;

export class TreeDoor {
  readonly group = new THREE.Group();
  #hinge = new THREE.Group();
  #light: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #windows = new THREE.Group();
  #key = '';
  /** 0 shut to 1 wide open. */
  open = 0;
  #knock = 0;

  constructor() {
    const d = door(), m = new THREE.Mesh(d.mesh.geometry, d.mesh.material);
    m.scale.setScalar(DOOR);
    this.#hinge.position.set(AT.x - 0.54 * DOOR, 0, AT.back + 0.01); // drawn with its hinge at x = 0; 0.54 is half its width
    this.#hinge.add(m);
    this.#light = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'precision highp float; varying vec2 v; uniform float s; void main(){ float a=pow(max(0.,1.-length(v*2.-1.)),2.); gl_FragColor=vec4(vec3(1.,.7,.35)*a*s,1.); }',
      uniforms: { s: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.#light.position.set(AT.x, 0.65, AT.back + 0.15); // just in front of the door: it lights the nook as the door opens
    this.#light.scale.set(1.5, 1.8, 1);
    this.group.add(this.#hinge, this.#light, this.#windows);
  }
  /** A short tap: it rattles, and does not open. */
  knock(): void {
    this.#knock = 1;
  }
  /** The windows: lit in the room's colour while its creature is at home, dark while it is out, none while it is being built. */
  rooms(rooms: readonly RoomNow[]): void {
    const want = rooms.filter((r) => r.built).map((r) => (r.home ? r.wall : '#6a5a50'));
    const key = want.join();
    if (key === this.#key) return;
    this.#key = key;
    this.#windows.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
    this.#windows.clear();
    want.forEach((lit, i) => {
      const d = window(lit === '#6a5a50' ? null : lit), m = new THREE.Mesh(d.mesh.geometry, d.mesh.material);
      const [x, y] = SPOTS[i % SPOTS.length];
      m.position.set(AT.x + x * AT.size, y * AT.size, AT.z + 0.06);
      m.scale.setScalar(i % 3 === 1 ? 0.85 : 1);
      this.#windows.add(m);
    });
  }
  update(seconds: number, time: number): void {
    this.#knock = Math.max(0, this.#knock - seconds * 2.5);
    this.#hinge.rotation.y = this.open * 1.75 + Math.sin(time * 40) * 0.025 * this.#knock;
    this.#light.material.uniforms.s.value = 1.4 * this.open;
  }
  /** Where the door is in the world: the middle of it, and how wide and tall. */
  static readonly middle = new THREE.Vector3(AT.x, 0.7 * DOOR, AT.back);
  static readonly size = { wide: 1.2 * DOOR, tall: 1.55 * DOOR };
}
