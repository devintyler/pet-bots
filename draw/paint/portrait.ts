// Small pictures for bubbles and lists. They are drawn once, in an even light, and handed out as a PNG in a text (a data
// URL). The PNG is put together here, byte by byte, because this must also work where there is no page and no canvas.
import { BufferGeometry, Float32BufferAttribute, HalfFloatType, Mesh, OrthographicCamera, Scene, ShaderMaterial, WebGLRenderTarget } from 'three';
import type { Object3D, WebGLRenderer } from 'three';
import { TONE_CODE } from '../ink/finish.ts';
import { inStudioLight } from '../ink/light.ts';

export type Frame = { x: number; y: number; half: number }; // the middle of the picture, and half its width

// The last step of every portrait. It stays: made and thrown away each time, its shader would be compiled anew for every
// portrait, which a phone feels as a stutter.
const screen = new Mesh(
  new BufferGeometry().setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
  new ShaderMaterial({
    uniforms: { uPicture: { value: null } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D uPicture; ${TONE_CODE}
      void main(){ vec4 c=texture2D(uPicture,v); gl_FragColor=c.a<.004?vec4(0.):vec4(onScreen(c.rgb/c.a),c.a); }`,
  }),
);
screen.frustumCulled = false;

export function drawPortrait(renderer: WebGLRenderer, thing: Object3D, { x, y, half }: Frame, pixels: number): string {
  const target = new WebGLRenderTarget(pixels, pixels, { type: HalfFloatType, samples: 4 }),
    last = new WebGLRenderTarget(pixels, pixels, { depthBuffer: false });
  const camera = new OrthographicCamera(x - half, x + half, y + half, y - half, -10, 10);
  const parent = thing.parent;
  screen.material.uniforms.uPicture.value = target.texture;
  const before = renderer.getRenderTarget(),
    alpha = renderer.getClearAlpha(),
    auto = renderer.autoClear;
  const bytes = new Uint8Array(pixels * pixels * 4);
  try {
    renderer.autoClear = true;
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(target);
    inStudioLight(() => renderer.render(new Scene().add(thing), camera));
    renderer.setRenderTarget(last);
    renderer.render(new Scene().add(screen), camera);
    renderer.readRenderTargetPixels(last, 0, 0, pixels, pixels, bytes);
  } finally {
    renderer.setRenderTarget(before);
    renderer.setClearAlpha(alpha);
    renderer.autoClear = auto;
    if (parent) parent.add(thing);
    else thing.removeFromParent();
    for (const x of [target, last]) x.dispose();
  }
  return `data:image/png;base64,${toBase64(png(bytes, pixels))}`;
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
/** Rows from below to above, as the graphics card gives them. Not compressed: these pictures are small. */
export function png(rgba: Uint8Array, size: number): Uint8Array {
  const row = size * 4 + 1,
    raw = new Uint8Array(row * size); // every row begins with a 0: "no filter"
  for (let y = 0; y < size; y++) raw.set(rgba.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * row + 1);

  const parts: number[] = [0x78, 1]; // zlib, holding blocks that are just copied
  for (let at = 0; at < raw.length; at += 65535) {
    const block = raw.subarray(at, at + 65535),
      n = block.length;
    parts.push(at + n >= raw.length ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255);
    for (const b of block) parts.push(b);
  }
  let a = 1,
    b = 0;
  for (const v of raw) {
    a = (a + v) % 65521;
    b = (b + a) % 65521;
  }
  parts.push(b >> 8, b & 255, a >> 8, a & 255);

  const four = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  const chunk = (name: string, data: ArrayLike<number>) => {
    const body = [...Array.from(name, (c) => c.charCodeAt(0)), ...Array.from(data)];
    let crc = 0xffffffff;
    for (const v of body) crc = TABLE[(crc ^ v) & 255] ^ (crc >>> 8);
    return [...four(data.length), ...body, ...four((crc ^ 0xffffffff) >>> 0)];
  };
  return Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', [...four(size), ...four(size), 8, 6, 0, 0, 0]), ...chunk('IDAT', parts), ...chunk('IEND', [])]);
}
function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
