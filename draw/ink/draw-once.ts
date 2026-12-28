// Scenery that is drawn once and then reused as a flat picture on a card. For what is far behind or close in front: hills,
// the back row of trees, a bunch of leaves at the edge. Such a card costs next to nothing, however rich it is.
// What it cannot do: sway, or take the light of a lamp that flickers.
import { BufferGeometry, Camera, CustomBlending, Float32BufferAttribute, HalfFloatType, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget } from 'three';
import type { Object3D, WebGLRenderer } from 'three';
import { LIGHT } from './light.ts';
import { THRIFT } from './thrift.ts';
import { LIGHT_CODE } from './shader/light.ts';

// Point for point. One triangle that covers the whole target.
const copy = new Mesh(
  new BufferGeometry().setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
  new ShaderMaterial({
    uniforms: { uFrom: { value: null } }, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'precision highp float; uniform sampler2D uFrom; void main(){ gl_FragColor=texelFetch(uFrom,ivec2(gl_FragCoord.xy),0); }',
  }),
);
copy.frustumCulled = false;

export class DrawnOnce {
  /** Put this in the scene. It stands at `z` and covers the box that was given. */
  readonly card: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #target: WebGLRenderTarget;
  readonly #camera: OrthographicCamera;
  readonly #scene = new Scene();
  #isDrawn = false;

  /** `sharp` is pixels for every 1 of the place. A card far away needs fewer. */
  constructor(things: Object3D[], { left, right, low, high, z, sharp = 160 }: { left: number; right: number; low: number; high: number; z: number; sharp?: number }) {
    this.#scene.add(...things);
    this.#camera = new OrthographicCamera(left, right, high, low, 0.1, 100);
    this.#camera.position.z = 50;
    // Smoothing the edges takes four colours and four depths for every point, several times what the picture itself takes,
    // and the graphics keeps them as long as the target lives. With THRIFT they live only while the card is drawn: it is
    // drawn into a target of its own, which is copied over to the card's plain one and thrown away.
    this.#target = new WebGLRenderTarget(Math.ceil((right - left) * sharp), Math.ceil((high - low) * sharp), {
      type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, ...(THRIFT.on ? { depthBuffer: false } : { samples: 4 }),
    });
    const plane = new PlaneGeometry(right - left, high - low).translate((left + right) / 2, (low + high) / 2, 0);
    this.card = new Mesh(
      plane,
      new ShaderMaterial({
        uniforms: { ...LIGHT, uPicture: { value: this.#target.texture } },
        vertexShader: 'varying vec2 q; varying float far; void main(){ q=uv; vec4 p=modelViewMatrix*vec4(position,1.); far=-p.z; gl_Position=projectionMatrix*p; }',
        // the picture has its colours already multiplied by how solid it is, so its edges stay clean
        fragmentShader: `precision highp float; varying vec2 q; varying float far; uniform sampler2D uPicture; ${LIGHT_CODE}
          void main(){ vec4 c=texture2D(uPicture,q); if(c.a<.004) discard; gl_FragColor=vec4(misty(c.rgb/c.a,far)*c.a,c.a); }`,
        transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      }),
    );
    this.card.position.z = z;
  }
  /** The light has changed: draw it anew the next time. While the sun moves slowly, once every few seconds is enough. */
  changed(): void {
    this.#isDrawn = false;
  }
  /** Call this before the scene is drawn, every frame. */
  update(renderer: WebGLRenderer): void {
    if (this.#isDrawn) return;
    this.#isDrawn = true;
    const before = renderer.getRenderTarget(),
      alpha = renderer.getClearAlpha(),
      mist = LIGHT.uMist.value.clone(),
      shadow = LIGHT.uShadowOn.value;
    LIGHT.uMist.value.set(900, 1000); // the card adds the mist, for the distance it really has
    LIGHT.uShadowOn.value = 0;
    renderer.setClearAlpha(0);
    const smooth = this.#target.samples ? this.#target : new WebGLRenderTarget(this.#target.width, this.#target.height, { type: HalfFloatType, samples: 4 });
    renderer.setRenderTarget(smooth);
    renderer.clear();
    renderer.render(this.#scene, this.#camera);
    if (smooth !== this.#target) {
      copy.material.uniforms.uFrom.value = smooth.texture;
      renderer.setRenderTarget(this.#target); // its smaller copies are made when this is done
      renderer.render(copy, new Camera());
      smooth.dispose();
    }
    renderer.setRenderTarget(before);
    renderer.setClearAlpha(alpha);
    LIGHT.uMist.value.copy(mist);
    LIGHT.uShadowOn.value = shadow;
  }
  /** Gives the picture's memory back. It is drawn again when it is next needed. */
  release(): void {
    this.#target.dispose();
    this.#isDrawn = false;
  }
  /** The card and what was drawn on it, which is the card's own from the start. */
  dispose(): void {
    this.#target.dispose();
    this.#scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      (o.material as ShaderMaterial).dispose();
    });
    this.card.geometry.dispose();
    this.card.material.dispose();
  }
}
