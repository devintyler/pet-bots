// Small visitors: butterfly, dragonfly, firefly, ladybird, frog. The news says along which line they go; here are the wings,
// the glow, the hops and the little detours.
import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { visitorAt, visitorKind } from '../../shared/visitor.ts';
import type { VisitorKind, VisitorNow } from '../../shared/visitor.ts';
import { closedCurve, colourOf, oval, shade, sketch, strip } from '../ink/index.ts';
import type { Drawing, Shape } from '../ink/index.ts';
import { closing } from '../ink/maths.ts';
import type { Vec } from '../motion/pose.ts';

/** Two colours of wings for each. Which one it gets depends on its number, so every page shows the same. */
const WINGS = [['#f0a23c', '#fff0c0'], ['#6f9fe0', '#e4f1ff'], ['#e983a8', '#fff1c4'], ['#f5e6b8', '#e8764f'], ['#9b86dc', '#ffd98a']];
/** In winter they are as white as the snow, with a little colour in it. */
const WINTER_WINGS = [['#e8f2ff', '#9cc4ee'], ['#f6f1ff', '#b9a6e8'], ['#ffffff', '#f2b8cf'], ['#dff3f4', '#7fc3cf'], ['#fdf6e6', '#c9d8f0']];
const DARK = colourOf('#3a2c3a');
/** Half of how large the picture in a bubble is. */
const HALF: Record<VisitorKind, number> = { butterfly: 0.17, dragonfly: 0.2, firefly: 0.12, ladybird: 0.075, frog: 0.17, bat: 0.2, leaf: 0.13, bubble: 0.14 };
const LOW: Record<VisitorKind, number> = { butterfly: 0, dragonfly: 0, firefly: 0, ladybird: -0.05, frog: -0.1, bat: 0, leaf: 0, bubble: 0 }; // the middle of that picture

export class VisitorDrawing {
  readonly group = new Group();
  readonly kind: VisitorKind;
  readonly #parts: Drawing[] = [];
  readonly #wings: { mesh: Drawing['mesh']; side: number; back: boolean }[] = [];
  readonly #glow: Mesh<PlaneGeometry, ShaderMaterial> | null = null;
  #hangs = 0; // a bat: 1 upside down
  readonly #own: number; // no two beat their wings together

  constructor(id: string, winter = false) {
    this.kind = visitorKind(id) ?? 'butterfly';
    const number = Number(id.split('-').at(-1)) || 0;
    this.#own = (number * 2.399) % 6.28;
    const add = (shapes: Shape[], line = 0.7) => {
      const d = sketch(shapes, { line });
      this.#parts.push(d);
      this.group.add(d.mesh);
      return d.mesh;
    };
    const wing = (shapes: Shape[], side: number, back = false, x = 0, y = 0) => {
      const mesh = add(shapes, 0.55);
      mesh.position.set(x, y, back ? -0.012 : -0.006);
      this.#wings.push({ mesh, side, back });
    };
    if (this.kind === 'butterfly') {
      const [a, b] = (winter ? WINTER_WINGS : WINGS)[number % WINGS.length].map((c) => colourOf(c));
      const shapes: Shape[] = [
        { outline: closedCurve([[0, 0.005], [0.055, 0], [0.095, -0.035], [0.075, -0.085], [0.035, -0.07]], 0.012), length: 0.1, color: shade(a, -0.06), tip: b, surface: 'petal' },
        { outline: closedCurve([[0, 0], [0.025, 0.065], [0.085, 0.12], [0.135, 0.1], [0.12, 0.045], [0.06, 0]], 0.012), length: 0.12, color: a, tip: shade(a, 0.06), surface: 'petal', over: [{ outline: oval(0.098, 0.078, 0.018, 0.016, 0.006), color: b }, { outline: oval(0.062, 0.045, 0.012, 0.01, 0.005), color: b }] },
      ];
      for (const side of [1, -1]) wing(shapes, side);
      add([
        { outline: strip([0.007, 0.011, 0.009, 0.004], 0.11, { step: 0.02 }), y: -0.055, length: 0.11, color: DARK, surface: 'fuzz' },
        ...[-1, 1].map((s): Shape => ({ outline: strip([0.0025, 0.0025, 0.006], 0.06, { step: 0.02 }), x: s * 0.004, y: 0.05, lean: s * 26, length: 0.06, color: DARK })),
      ], 0.4);
    } else if (this.kind === 'dragonfly') {
      const c = colourOf(['#3fa7a0', '#4a7fd0', '#c9573f'][number % 3]), clear = colourOf('#dcf0f4');
      for (const [side, back, lean] of [[1, true, 34], [-1, true, 34], [1, false, 12], [-1, false, 12]] as const)
        wing([{ outline: strip([0.006, 0.02, 0.022, 0.012], 0.16, { step: 0.03 }), lean: side * lean, length: 0.16, color: clear, tip: shade(clear, 0.03), surface: 'petal' }], side, back, 0.045, 0.012);
      add([
        { outline: strip([0.007, 0.008, 0.009, 0.013], 0.2, { step: 0.03 }), x: -0.15, y: -0.012, lean: 86, length: 0.2, color: shade(c, -0.05), tip: c },
        { outline: oval(0.055, 0, 0.026, 0.021, 0.008), color: c },
        { outline: oval(0.09, 0.004, 0.02, 0.019, 0.006), color: shade(c, 0.08), over: [{ outline: oval(0.096, 0.008, 0.009, 0.011, 0.004), color: DARK }] },
      ], 0.5);
    } else if (this.kind === 'firefly') {
      add([
        { outline: oval(0, 0.016, 0.017, 0.022, 0.006), color: DARK },
        { outline: oval(0, -0.018, 0.02, 0.024, 0.006), color: colourOf('#fff2a0'), surface: 'glow' },
      ], 0.4);
      this.#glow = new Mesh(
        new PlaneGeometry(0.62, 0.62),
        new ShaderMaterial({
          transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uOn: { value: 1 } },
          vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: 'varying vec2 q; uniform float uOn; void main(){ float r=dot(q,q); gl_FragColor=vec4(vec3(1.5,1.7,.42)*uOn*(1.1*exp(-r*90.)+.30*exp(-r*9.))*smoothstep(1.,.6,r),1.); }',
        }),
      );
      this.#glow.position.set(0, -0.018, 0.01);
      this.group.add(this.#glow);
    } else if (this.kind === 'bat') {
      // small, round and fuzzy, with ears that are too big for it
      const fur = colourOf(['#9a86bd', '#b08aa8', '#8294c4'][number % 3]), skin = shade(fur, 0.12, 1, 20), eye = (x: number): Shape => ({ outline: oval(x, 0.022, 0.016, 0.019, 0.005), color: DARK, over: [{ outline: oval(x + 0.005, 0.029, 0.005, 0.006, 0.003), color: colourOf('#ffffff') }], layer: 6 });
      for (const side of [1, -1])
        wing([{ outline: closedCurve([[0.03, 0.03], [0.08, 0.085], [0.13, 0.095, 1], [0.2, 0.03], [0.205, -0.035, 1], [0.165, -0.012], [0.135, -0.055, 1], [0.1, -0.02], [0.07, -0.06, 1], [0.035, -0.03]], 0.012), length: 0.1, color: shade(skin, -0.08), tip: skin, surface: 'petal', lines: [{ points: [[0.125, 0.085], [0.13, 0.02], [0.135, -0.045]], width: 0.5 }, { points: [[0.12, 0.085], [0.095, 0.03], [0.072, -0.05]], width: 0.5 }] }], side);
      add([
        ...[-1, 1].map((s): Shape => ({ x: s * 0.032, y: 0.045, lean: s * 20, length: 0.08, layer: 1, outline: closedCurve([[-0.026, 0], [-0.024, 0.045], [0, 0.08, 1], [0.024, 0.045], [0.026, 0]], 0.01), color: fur, tip: shade(fur, 0.05), surface: 'fuzz', over: [{ outline: closedCurve([[-0.012, 0.01], [0, 0.056, 1], [0.012, 0.01]], 0.008), color: colourOf('#e8a9b8') }] })),
        ...[-1, 1].map((s): Shape => ({ outline: oval(s * 0.02, -0.062, 0.01, 0.014, 0.005), color: shade(fur, -0.12), layer: 2 })),
        { outline: oval(0, 0, 0.062, 0.062, 0.012), length: 0.13, color: shade(fur, -0.04), tip: shade(fur, 0.06), surface: 'fuzz', layer: 3 },
        eye(-0.022), eye(0.024),
        { outline: closedCurve([[-0.008, 0.002], [0.01, 0.002], [0.001, -0.008]], 0.004), color: colourOf('#e8a9b8'), layer: 7 },
      ], 0.6);
    } else if (this.kind === 'leaf') {
      if (winter) add([{ outline: closedCurve([[-0.1, -0.02], [-0.085, 0.04], [-0.035, 0.035], [0.005, 0.075], [0.05, 0.045], [0.095, 0.035], [0.09, -0.025], [0, -0.045]], 0.012), length: 0.12, color: colourOf('#d5e4f4'), tip: colourOf('#ffffff'), surface: 'cloud' }], 0.6);
      else {
        const c = colourOf(['#dd8a35', '#c9553a', '#8fb95a', '#e3b04a'][number % 4]);
        add([
          { outline: strip([0.004, 0.004, 0.003], 0.06), x: -0.075, y: -0.012, lean: -96, length: 0.06, color: shade(c, -0.18) },
          { outline: closedCurve([[-0.09, 0, 1], [-0.04, 0.052], [0.04, 0.048], [0.105, 0.004, 1], [0.04, -0.044], [-0.04, -0.046]], 0.01), length: 0.1, color: shade(c, -0.05), tip: shade(c, 0.08), surface: 'leaf', lines: [{ points: [[-0.08, 0], [0, 0.004], [0.085, 0.002]], width: 0.6 }] },
        ], 0.6);
      }
    } else if (this.kind === 'bubble') {
      // nothing but its rim and two spots of light
      this.#glow = new Mesh(
        new PlaneGeometry(0.23, 0.23),
        new ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { uOn: { value: 1 } },
          vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: `varying vec2 q; void main(){ float r=length(q); if(r>1.) discard;
            vec3 c=.62+.38*cos(vec3(0.,2.1,4.2)+atan(q.y,q.x)*2.+r*5.);
            float rim=smoothstep(.62,.93,r)*smoothstep(1.,.95,r), shine=smoothstep(.2,.08,length(q-vec2(-.38,.42)))+smoothstep(.1,.03,length(q-vec2(.42,-.36)));
            gl_FragColor=vec4(mix(c,vec3(1.3),shine),max(max(rim*.95,shine),.1)); }`,
        }),
      );
      this.group.add(this.#glow);
    } else if (this.kind === 'ladybird') {
      const red = colourOf(number % 2 ? '#dd4536' : '#f0a23c');
      add([
        { outline: oval(0.045, 0.022, 0.02, 0.018, 0.006), color: DARK, over: [{ outline: oval(0.051, 0.028, 0.005, 0.005, 0.003), color: colourOf('#ffffff') }] },
        { outline: closedCurve([[-0.055, 0, 1], [-0.045, 0.045], [0, 0.066], [0.04, 0.042], [0.046, 0, 1]], 0.008), length: 0.07, color: shade(red, -0.05), tip: shade(red, 0.05), surface: 'glaze', over: [[-0.026, 0.03, 0.011], [0.004, 0.047, 0.009], [0.019, 0.02, 0.01], [-0.006, 0.014, 0.008]].map(([x, y, r]) => ({ outline: oval(x, y, r, r, 0.004), color: DARK })) },
      ], 0.55);
    } else {
      const green = colourOf(['#6faa4a', '#86b843', '#4f9c74'][number % 3]), pale = colourOf('#e9efbf');
      const eye = (x: number): Shape => ({ outline: oval(x, 0.15, 0.034, 0.034, 0.009), color: shade(green, 0.05), over: [{ outline: oval(x + 0.006, 0.154, 0.021, 0.023, 0.006), color: colourOf('#fff8dc') }, { outline: oval(x + 0.011, 0.154, 0.011, 0.015, 0.005), color: DARK }] });
      add([
        { outline: oval(-0.085, 0.036, 0.05, 0.04, 0.01), color: shade(green, -0.07) },
        { outline: oval(0.075, 0.03, 0.045, 0.034, 0.01), color: shade(green, -0.07) },
        eye(-0.022), eye(0.05),
        {
          outline: closedCurve([[-0.105, 0.02], [-0.09, 0.1], [-0.02, 0.145], [0.07, 0.135], [0.115, 0.08], [0.095, 0.015], [0, 0]], 0.012), length: 0.15, color: shade(green, -0.04), tip: shade(green, 0.05), surface: 'jelly',
          over: [{ outline: closedCurve([[-0.03, 0.006], [-0.02, 0.055], [0.04, 0.07], [0.095, 0.05], [0.088, 0.016]], 0.01), color: pale }],
          lines: [{ points: [[0.0, 0.09], [0.035, 0.078], [0.075, 0.082], [0.108, 0.1]], width: 0.8 }],
        },
        { outline: oval(-0.045, 0.008, 0.034, 0.012, 0.007), color: shade(green, -0.03) },
        { outline: oval(0.055, 0.008, 0.034, 0.012, 0.007), color: shade(green, -0.03) },
      ], 0.75);
    }
  }
  /** How it holds itself at this time. `busy`: it is on its way; `side`: to the left (-1) or right. */
  pose(time: number, busy: boolean, side: number, hop = 0): void {
    const t = time + this.#own;
    if (this.kind === 'butterfly') {
      // sitting, it opens and shuts them slowly
      const open = busy ? 0.28 + 0.72 * Math.abs(Math.sin(t * 13)) : 0.45 + 0.5 * Math.sin(t * 1.9);
      for (const w of this.#wings) w.mesh.scale.x = w.side * Math.max(0.12, open);
      this.group.rotation.z = -side * (busy ? 0.35 + 0.12 * Math.sin(t * 3) : 0.12);
      return;
    }
    if (this.kind === 'leaf') {
      // rocking as it comes down, and lying flat where it has got to
      this.group.rotation.z = busy ? 0.6 * Math.sin(t * 2.6) : 0.06;
      return;
    }
    if (this.kind === 'bubble') {
      this.group.scale.set(1 + 0.06 * Math.sin(t * 5.3), 1 - 0.06 * Math.sin(t * 5.3), 1);
      return;
    }
    if (this.kind === 'bat') {
      // on the wing it beats them; at rest it hangs by its feet, folded up, and now and then has a stretch
      const open = busy ? 0.62 + 0.38 * Math.sin(t * 17) : 0.3 + 0.35 * Math.max(0, Math.sin(t * 0.7) - 0.86) / 0.14;
      this.#hangs += ((busy ? 0 : 1) - this.#hangs) * 0.12;
      for (const w of this.#wings) {
        w.mesh.scale.set(w.side * open, 1, 1);
        w.mesh.rotation.z = w.side * (busy ? 0.5 * Math.sin(t * 17 + 0.8) : -0.55);
      }
      this.group.rotation.z = Math.PI * this.#hangs + (busy ? -side * 0.18 : 0.08 * Math.sin(t * 1.1));
      return;
    }
    if (this.kind === 'dragonfly') for (const w of this.#wings) w.mesh.scale.y = 0.55 + 0.45 * Math.sin(t * 41 + (w.back ? 2 : 0));
    if (this.#glow && this.kind === 'firefly') this.#glow.material.uniforms.uOn.value = blink(t);
    const breath = this.kind === 'frog' ? 1 + 0.025 * Math.sin(t * 5) : 1, long = 1 + hop * 0.18;
    this.group.scale.set(side / Math.sqrt(long), breath * long, 1);
  }
  dispose(): void {
    for (const d of this.#parts) d.dispose();
    this.#glow?.geometry.dispose();
    this.#glow?.material.dispose();
    this.group.removeFromParent();
  }
}
/** It swells and fades, with a dark pause in between; never quite out, or nobody could follow it. */
const blink = (t: number) => 0.12 + 0.88 * Math.max(0, Math.sin(t * 1.7)) ** 1.6;

const JUMP = 0.34; // one hop of a frog
/** How often it flutters off its line, and how far. */
const DETOUR: Record<VisitorKind, [far: number, often: number]> = { butterfly: [0.07, 1], dragonfly: [0.018, 2.2], firefly: [0.06, 0.45], ladybird: [0, 1], frog: [0, 1], bat: [0.035, 1.3], leaf: [0.09, 0.45], bubble: [0.05, 0.6] };

export class Visitor {
  now: VisitorNow;
  readonly view: VisitorDrawing;
  /** Where it is seen. */
  at: Vec;
  sound: (strength: number) => void = () => {};
  #side = 1;
  #time = 0;
  #hop = 0;
  #croaked = 0;
  #jumped = -9; // when a finger near it made it jump
  #flies = true;

  constructor(now: VisitorNow, time: number, winter = false) {
    this.now = now;
    this.view = new VisitorDrawing(now.id, winter);
    this.at = { ...visitorAt(now, time) };
  }
  point = (): Vec => this.at;
  /** A frog jumps when the water near it is touched. */
  startle(): void {
    if (this.view.kind !== 'frog' || this.#time - this.#jumped < 1) return;
    this.#jumped = this.#time;
    this.sound(0.8);
  }
  /** `head` is where the head is of whoever it sits on, or is about to. */
  tick(dt: number, now: number, head: Vec | null): void {
    this.#time += dt;
    const v = this.now, { kind } = this.view, t = this.#time, busy = now < v.arrives;
    this.#flies = now < v.arrives + 120;
    const to: Vec = { ...visitorAt(v, now) };
    if (head) {
      // the world only knows about where a head is: the closer it comes, the more it aims for the real one
      const end = v.path.at(-1)!, k = busy ? (now - v.starts) / Math.max(1, v.arrives - v.starts) : 1;
      for (const a of ['x', 'y', 'z'] as const) to[a] += (head[a] - end[a]) * k;
      if (!busy) to.y += 0.05;
    }
    const [far, often] = DETOUR[kind], own = this.now.id.length + Number(v.id.split('-').at(-1)) * 1.7;
    if (busy || (!head && kind !== 'bat')) {
      to.x += far * Math.sin(t * 2.1 * often + own);
      to.y += far * (Math.sin(t * 3.7 * often + own * 2) + 0.4 * Math.sin(t * 8.3 * often));
    }
    if (kind === 'frog') {
      let long = 0;
      for (let i = 1; i < v.path.length; i++) long += Math.hypot(v.path[i].x - v.path[i - 1].x, v.path[i].z - v.path[i - 1].z);
      const jumps = Math.max(1, Math.round(long / JUMP)), part = busy ? ((now - v.starts) / Math.max(1, v.arrives - v.starts)) * jumps : 0;
      this.#hop = busy ? Math.sin((part % 1) * Math.PI) : 0;
      const jumping = (this.#time - this.#jumped) / 0.7;
      if (jumping < 1) this.#hop = Math.sin(jumping * Math.PI);
      to.y += this.#hop * 0.2 + (jumping < 1 ? this.#hop * 0.25 : 0);
      // it croaks while it sits, about every six seconds
      const beat = Math.floor((t + own) / 6);
      if (!busy && beat !== this.#croaked) this.sound(0.6);
      this.#croaked = beat;
    }
    if (busy && v.path.length > 1 && Math.abs(to.x - this.at.x) > 0.0004) this.#side = to.x > this.at.x ? 1 : -1;
    const k = closing(dt, kind === 'frog' ? 40 : 14);
    for (const a of ['x', 'y', 'z'] as const) this.at[a] += (to[a] - this.at[a]) * k;
  }
  show(): void {
    const { group } = this.view;
    group.position.set(this.at.x, this.at.y, this.at.z + 0.03);
    this.view.pose(this.#time, this.view.kind === 'bat' ? this.#flies : !this.sits, this.#side, this.#hop);
  }
  /** Set by the stage: it has landed on somebody. */
  sits = false;
}
/** For a bubble: one that holds still, and what part of it to show. */
export function visitorPicture(id: string, winter = false): { view: VisitorDrawing; frame: { x: number; y: number; half: number } } {
  const view = new VisitorDrawing(id, winter);
  view.pose(0.12, true, 1);
  if (view.kind === 'butterfly') view.pose(0, false, 1);
  return { view, frame: { x: 0, y: -LOW[view.kind] * 0.7, half: HALF[view.kind] } };
}
