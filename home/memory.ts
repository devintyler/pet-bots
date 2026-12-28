// How much memory the page holds, as near as a page can tell. No browser says that for a phone, so this counts what is
// asked for: every buffer, picture and renderbuffer handed to the graphics, and every sound buffer. Loaded and used only
// with &memory in the address (memory-panel.ts). It must be watching before the renderer is made.

export type What = 'shapes' | 'far cards' | 'ground' | 'shadow' | 'screen' | 'portraits' | 'other pictures';
type Held = { bytes: number; what: What; levels?: number };

/** Bytes for one point of a picture, by the format the graphics is asked for. */
const BYTES: Record<number, number> = {
  0x8058: 4, 0x8c43: 4, 0x1908: 4, // RGBA8, SRGB8_ALPHA8, RGBA
  0x881a: 8, 0x8814: 16, // RGBA16F, RGBA32F
  0x81a5: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x84f9: 4, // depths, and depth with stencil
};

const held = new Map<object, Held>();
let sounds = 0;

/** By who is asking: the files the graphics calls come from. */
function asker(): What {
  const stack = new Error().stack ?? '';
  if (stack.includes('draw-once.ts')) return 'far cards';
  if (stack.includes('grounds.ts')) return 'ground';
  if (stack.includes('shadow.ts')) return 'shadow';
  if (stack.includes('portrait.ts')) return 'portraits';
  if (stack.includes('lens.ts')) return 'screen';
  return 'other pictures';
}

export function watchMemory(): void {
  const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...args: any[]) => any>;
  const wrap = (name: string, before: (context: WebGL2RenderingContext, args: any[]) => void) => {
    const real = gl[name];
    gl[name] = function (this: WebGL2RenderingContext, ...args: any[]) {
      before(this, args);
      return real.apply(this, args);
    };
  };
  /** What is bound to each target just now: that is what the next call is about. */
  const bound = new Map<number, object | null>();
  let unit = 0;
  const textures = new Map<string, object | null>();
  const sides = (target: number) => (target >= 0x8515 && target <= 0x851a ? 0x8513 : target); // the faces of a cube are one picture
  const texture = (target: number) => textures.get(`${unit} ${sides(target)}`);
  wrap('activeTexture', (_, [which]) => (unit = which));
  wrap('bindTexture', (_, [target, it]) => textures.set(`${unit} ${target}`, it));
  wrap('bindBuffer', (_, [target, it]) => bound.set(target, it));
  wrap('bindRenderbuffer', (_, [target, it]) => bound.set(target, it));
  const set = (it: object | null | undefined, bytes: number, what: What, levels?: number) => it && held.set(it, { bytes, what, levels });

  wrap('bufferData', (_, [target, data]) => set(bound.get(target), typeof data === 'number' ? data : (data?.byteLength ?? 0), 'shapes'));
  wrap('texStorage2D', (_, [target, levels, format, width, height]) => {
    let points = 0;
    for (let i = 0; i < levels; i++) points += Math.max(1, width >> i) * Math.max(1, height >> i);
    set(texture(target), points * (BYTES[format] ?? 4), asker(), levels);
  });
  wrap('texImage2D', (_, args) => {
    const [target, level, format] = args, it = texture(target);
    if (level || !it) return;
    const [width, height] = args.length >= 8 ? [args[3], args[4]] : [args[5]?.width ?? 1, args[5]?.height ?? 1];
    set(it, width * height * (BYTES[format] ?? 4), asker());
  });
  wrap('generateMipmap', (_, [target]) => {
    const it = texture(target), now = it && held.get(it);
    if (now && !((now.levels ?? 1) > 1)) held.set(it!, { ...now, bytes: now.bytes * 1.34, levels: 2 }); // room was not made for them before
  });
  wrap('renderbufferStorage', (_, [target, format, width, height]) => set(bound.get(target), width * height * (BYTES[format] ?? 4), asker()));
  wrap('renderbufferStorageMultisample', (_, [target, samples, format, width, height]) => set(bound.get(target), width * height * (BYTES[format] ?? 4) * Math.max(1, samples), asker()));
  for (const name of ['deleteBuffer', 'deleteTexture', 'deleteRenderbuffer']) wrap(name, (_, [it]) => it && held.delete(it));

  const audio = BaseAudioContext.prototype, create = audio.createBuffer;
  audio.createBuffer = function (channels, length, rate) {
    sounds += channels * length * 4; // kept or not is not known: this is what was ever made
    return create.call(this, channels, length, rate);
  };
}

/** What the graphics holds now, in bytes by what it is for. The picture on the screen itself (the canvas) is added. */
export function graphicsHeld(canvas: HTMLCanvasElement): Record<string, number> {
  const all: Record<string, number> = { canvas: canvas.width * canvas.height * 12 }; // two pictures and a depth
  for (const { bytes, what } of held.values()) all[what] = (all[what] ?? 0) + bytes;
  return all;
}
export const soundMade = (): number => sounds;
