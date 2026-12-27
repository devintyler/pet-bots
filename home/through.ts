// Who may be seen through the scenery, and where the window for it is on the screen. Where something large (a tree, the
// tree house, the stall) stands in front of them, only a grid of dots of it is drawn (draw/ink/through.ts has the shader).
// Bushes, reeds, leaf heaps, rocks, mushrooms and burrows stay solid: one can hide there. What is large is said where it
// is put into the place (`large` in scenery/glade.ts, cave.ts and stall.ts).
//
// A window is soft and round and lies on one of them, not over a whole tree: the scenery is drawn in strips, many things to
// a mesh, and a tree that fades as a whole would leave a hole in the picture.
//
// Who counts:
//  - every creature that is awake and in the picture, and every egg;
//  - somebody asleep only if followed, tapped or shown by the view: a napper in its burrow is left in peace;
//  - a thing that lies about only while its card is open;
//  - somebody who is hiding stays a secret, unless the owner follows it or taps it. The view going there by itself does
//    not give it away.
import * as THREE from 'three';
import { THROUGH, WINDOWS, throughTwin } from '../draw/ink/index.ts';

export type Body = {
  id: string;
  x: number; // its middle
  y: number;
  z: number;
  height: number;
  kind: 'creature' | 'egg' | 'thing';
  asleep?: boolean;
  hiding?: boolean;
  chosen?: boolean; // the owner follows it or has its card open
  shown?: boolean; // the view has gone to it by itself
};

/** 0: no window for it. Otherwise the higher, the sooner it gets one of the few there are. */
export function counts({ kind, asleep, hiding, chosen, shown }: Body): number {
  if (chosen) return 3;
  if (hiding) return 0;
  if (shown) return 2;
  return kind === 'thing' || asleep ? 0 : 1;
}

/** Only what is this much nearer than they are is opened: what they sit in, such as the tub or the basket, stays whole. */
const BEFORE = 0.24;
const OPENS = 6; // how quickly a window comes and goes, for every second
/** The radius of a window, for somebody so tall. */
const radius = (height: number): number => Math.max(0.35, height * 0.85);

type Window = { open: number; wanted: boolean; x: number; y: number; z: number; height: number };

export class SeeThrough {
  #windows = new Map<string, Window>();
  #point = new THREE.Vector3();

  /**
   * Call every frame, after the camera has been aimed and before the picture is drawn. `bodies` is everybody there is,
   * `meshes` the scenery that is shown; `width` and `height` of the picture in pixels, `ratio` of them to one of the page's.
   */
  update(seconds: number, bodies: Body[], meshes: THREE.Mesh[], camera: THREE.PerspectiveCamera, width: number, height: number, ratio: number): void {
    const inPicture = (b: Body) => {
      const p = this.#point.set(b.x, b.y, b.z).project(camera);
      return Math.abs(p.x) < 1.15 && Math.abs(p.y) < 1.15 ? Math.hypot(p.x, p.y) : null;
    };
    const wanted = bodies
      .flatMap((b) => {
        const rank = counts(b), off = rank ? inPicture(b) : null;
        return off === null ? [] : [{ b, rank, off }];
      })
      .sort((a, b) => b.rank - a.rank || a.off - b.off)
      .slice(0, WINDOWS);
    for (const w of this.#windows.values()) w.wanted = false;
    for (const { b: { id, x, y, z, height } } of wanted) {
      const w = this.#windows.get(id);
      this.#windows.set(id, { open: w?.open ?? 0, wanted: true, x, y, z, height });
    }
    // Whoever no longer counts, keeps its window where it now is while it closes.
    const now = new Map(bodies.map((b) => [b.id, b]));
    const part = 1 - Math.exp(-Math.min(seconds, 0.1) * OPENS);
    for (const [id, w] of this.#windows) {
      const b = now.get(id);
      if (b) [w.x, w.y, w.z, w.height] = [b.x, b.y, b.z, b.height];
      w.open += ((w.wanted ? 1 : 0) - w.open) * part;
      if (!w.wanted && w.open < 0.02) this.#windows.delete(id);
    }

    // more windows than the shader has: the ones that are closing go first
    const open = [...this.#windows.values()].sort((a, b) => Number(b.wanted) - Number(a.wanted)).slice(0, WINDOWS);
    const onScreen: { left: number; right: number; low: number; high: number; z: number }[] = [];
    THROUGH.uDot.value = Math.max(2, Math.round(ratio * 1.6));
    for (let i = 0; i < WINDOWS; i++) {
      const w = open[i], behind = THROUGH.uBehind.value[i];
      if (!w) {
        behind.z = 0;
        continue;
      }
      const at = this.#point.set(w.x, w.y, w.z).project(camera), x = (at.x * 0.5 + 0.5) * width, y = (at.y * 0.5 + 0.5) * height;
      const top = this.#point.set(w.x, w.y + radius(w.height), w.z).project(camera), r = Math.max(1, (top.y * 0.5 + 0.5) * height - y);
      THROUGH.uWindow.value[i].set(x, y, r, 0);
      behind.set(w.z + BEFORE, w.y - w.height / 2 + 0.05, w.open, 0);
      onScreen.push({ left: x - r, right: x + r, low: y - r, high: y + r, z: behind.x });
    }

    for (const mesh of meshes) {
      let over = false;
      // a strip of scenery without a tree or a house in it never has to change
      if (onScreen.length && mesh.userData.large !== null) {
        const box = boxOf(mesh);
        const seen = this.#rect(box, camera, width, height);
        over = onScreen.some((w) => box.max.z > w.z && seen.left < w.right && seen.right > w.left && seen.low < w.high && seen.high > w.low);
      }
      wear(mesh, over);
    }
  }
  /** Where on the screen a box of the world lies. */
  #rect({ min, max }: THREE.Box3, camera: THREE.PerspectiveCamera, width: number, height: number) {
    const rect = { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity };
    for (let i = 0; i < 8; i++) {
      const p = this.#point.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? Math.min(max.z, camera.position.z - 1) : min.z).project(camera);
      const x = (p.x * 0.5 + 0.5) * width, y = (p.y * 0.5 + 0.5) * height;
      [rect.left, rect.right] = [Math.min(rect.left, x), Math.max(rect.right, x)];
      [rect.low, rect.high] = [Math.min(rect.low, y), Math.max(rect.high, y)];
    }
    return rect;
  }
}

/** The room a mesh takes, with a little to spare for what sways in the wind. */
function boxOf(mesh: THREE.Mesh): THREE.Box3 {
  if (!mesh.userData.room) {
    mesh.updateWorldMatrix(true, false);
    let own: THREE.Box3 | undefined = mesh.userData.large; // only round what can be seen through, where that is known
    if (!own) {
      mesh.geometry.computeBoundingBox();
      own = mesh.geometry.boundingBox!;
    }
    mesh.userData.room = own.clone().applyMatrix4(mesh.matrixWorld).expandByScalar(0.2);
  }
  return mesh.userData.room;
}

/** Puts the see-through twin of its material on a piece of scenery, or its own back. */
export function wear(mesh: THREE.Mesh, through: boolean): void {
  const solid: THREE.ShaderMaterial = (mesh.userData.solid ??= mesh.material);
  mesh.material = through ? throughTwin(solid) : solid;
}
