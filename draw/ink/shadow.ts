// The shadow that scenery throws: a picture of how far everything is from the sun. It is drawn again only when `changed`
// was called or the sun has moved, so on most frames it costs nothing. Creatures are not in it: they get soft
// shadows of their own (draw/stage/shadows.ts).
import { DepthTexture, LessEqualCompare, LinearFilter, OrthographicCamera, Scene, UnsignedIntType, Vector3, WebGLRenderTarget } from 'three';
import type { Mesh, WebGLRenderer } from 'three';
import { LIGHT } from './light.ts';
import { shadowMaterial } from './material.ts';

export class SceneryShadow {
  readonly #target: WebGLRenderTarget;
  readonly #sunCamera: OrthographicCamera;
  readonly #material = shadowMaterial(true);
  readonly #middle: Vector3;
  readonly #drawnFor = new Vector3(0, 0, 0);

  /** `middle` and `half` say which part of the place gets shadows: half as wide and half as high as seen from the sun. */
  constructor({ middle = new Vector3(0, 0.4, -0.3), half = { x: 4.6, y: 3.5 }, pixels = 2048 } = {}) {
    this.#middle = middle;
    this.#sunCamera = new OrthographicCamera(-half.x, half.x, half.y, -half.y, 0.1, 40);
    const depthTexture = new DepthTexture(pixels, Math.round((pixels * half.y) / half.x), UnsignedIntType);
    depthTexture.compareFunction = LessEqualCompare;
    depthTexture.magFilter = depthTexture.minFilter = LinearFilter;
    this.#target = new WebGLRenderTarget(depthTexture.image.width, depthTexture.image.height, { depthTexture });
  }
  /** From now on another part of the place gets the shadows. */
  aim(middle: Vector3): void {
    this.#middle.copy(middle);
    this.changed();
  }
  /** Something in the scenery is new or has moved. */
  changed(): void {
    this.#drawnFor.set(0, 0, 0);
  }
  /** Call this before the scene is drawn, every frame. `things` are the meshes from `Still`. */
  update(renderer: WebGLRenderer, things: Mesh[]): void {
    const sun = LIGHT.uSun.value;
    if (this.#drawnFor.distanceTo(sun) < 0.01) return;
    this.#drawnFor.copy(sun);
    const c = this.#sunCamera;
    c.position.copy(this.#middle).addScaledVector(sun, 18);
    c.lookAt(this.#middle);
    c.updateMatrixWorld();
    LIGHT.uShadowMatrix.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    LIGHT.uShadowMap.value = null;

    const scene = new Scene();
    scene.matrixWorldAutoUpdate = false;
    scene.overrideMaterial = this.#material;
    scene.children = things; // borrowed for one picture: they stay where they are in your own scene
    for (const t of things) t.updateWorldMatrix(true, false);
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.#target);
    renderer.clear();
    renderer.render(scene, c);
    renderer.setRenderTarget(before);
    scene.children = [];
    LIGHT.uShadowMap.value = this.#target.depthTexture;
    LIGHT.uShadowOn.value = 1;
  }
  /** Gives the picture's memory back. It is drawn again when it is next needed. */
  release(): void {
    LIGHT.uShadowOn.value = 0;
    LIGHT.uShadowMap.value = null;
    this.#target.dispose();
    this.changed();
  }
  dispose(): void {
    LIGHT.uShadowOn.value = 0;
    LIGHT.uShadowMap.value = null;
    this.#target.dispose();
    this.#material.dispose();
  }
}
