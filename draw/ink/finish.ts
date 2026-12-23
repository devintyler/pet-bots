// The last step to the screen: very bright light is bent back into what a screen can show, and light values become screen
// values. `home/` does this in its own way, together with blur and glow; it can use TONE_CODE. The pages in draw/look/ use
// this small one.
import { BufferGeometry, Camera, Float32BufferAttribute, HalfFloatType, Mesh, Scene, ShaderMaterial, WebGLRenderTarget } from 'three';
import type { WebGLRenderer } from 'three';

/** `onScreen(light)`: from a linear colour to the screen. Only what is too bright is changed; the rest keeps its colour. */
export const TONE_CODE = /* glsl */ `
vec3 onScreen(vec3 c){
  c=max(c,vec3(0.));
  float x=min(c.r,min(c.g,c.b)); c-=x<.08? x-6.25*x*x : .04;
  float p=max(c.r,max(c.g,c.b));
  if(p>.76){
    float d=.24, top=1.-d*d/(p+d-.76);
    c=mix(c*top/p, vec3(top), 1.-1./(.15*(p-top)+1.));
  }
  return mix(c*12.92, 1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055, step(.0031308,c));
}`;

export class Finish {
  /** Draw your scene into this, then call `show`. */
  readonly target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
  readonly #scene = new Scene();
  readonly #camera = new Camera();

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); // one triangle, larger than the screen
    const quad = new Mesh(
      g,
      new ShaderMaterial({
        uniforms: { uPicture: { value: this.target.texture } },
        vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D uPicture; ${TONE_CODE}
          void main(){ vec3 c=texture2D(uPicture,v).rgb+.012; float l=dot(c,vec3(.2126,.7152,.0722)); gl_FragColor=vec4(onScreen(mix(vec3(l),c,1.06)),1.); }`,
        depthTest: false, depthWrite: false,
      }),
    );
    quad.frustumCulled = false;
    this.#scene.add(quad);
  }
  /** In real pixels. */
  resize(width: number, height: number): void {
    this.target.setSize(Math.max(2, width), Math.max(2, height));
  }
  show(renderer: WebGLRenderer, to: WebGLRenderTarget | null = null): void {
    renderer.setRenderTarget(to);
    renderer.render(this.#scene, this.#camera);
  }
}
