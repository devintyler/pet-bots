// The egg: it wears the two colours it was given, and gives nothing else away. It wobbles, cracks, glows from inside and
// falls into two shells.
import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from 'three';
import type { EggNow } from '../../shared/messages.ts';
import { Drawing, INK_WIDTH, KIND, Ribbon, SURFACE_LOOK, clamp, colourOf, house, inkMaterial, lch, mix, shade, smooth, toLch, towards, withPointsEvery } from '../ink/index.ts';
import type { Colour, Line, Outline, Point } from '../ink/index.ts';
import type { HungLine } from '../ink/drawing.ts';

export const EGG = { half: 0.31, tall: 0.31 * 2.45 };
/**
 * What one can tell about an egg from outside. `resting`: there is no room at home, so it sleeps. `growing`: something is
 * on its way in there, a new one or somebody changing in a second egg. `ready`: it can be opened. `called`: it has been tapped. Only the news decide: no
 * state shows anything of who is inside.
 */
export type EggState = 'resting' | 'growing' | 'ready' | 'called';
/** A new egg that has grown and still is not ready waits for room. A second egg has its place at home already. */
export const eggState = ({ ready, called, of, about }: EggNow, time: number): EggState => (called ? 'called' : ready ? 'ready' : of || (about !== undefined && time < about) ? 'growing' : 'resting');
/** How far along it is, 0 to 1. */
export function eggAlong(now: EggNow, time: number): number {
  const since = now.since ?? now.of?.since, about = now.about ?? now.of?.about;
  return since === undefined || about === undefined ? 0 : clamp((time - since) / Math.max(1, about - since), 0, 1);
}
/** How large it is in each state. A growing one goes from `from` to 1 with the share of its time that has passed. */
export const EGG_SIZE = { resting: 0.6, from: 0.55 };
export function eggSize(now: EggNow, time: number): number {
  const state = eggState(now, time);
  if (state === 'resting') return EGG_SIZE.resting;
  return state === 'growing' ? EGG_SIZE.from + (1 - EGG_SIZE.from) * eggAlong(now, time) : 1;
}
const { half: S, tall: H } = EGG,
  CUT = H * 0.56;
/** The crack that goes round: across from -1 to 1, up from the cut. */
const ZIGZAG: Point[] = [[-1, 0.05], [-0.72, 0.17], [-0.5, -0.02], [-0.22, 0.2], [0.04, 0], [0.28, 0.19], [0.52, 0], [0.76, 0.16], [1, 0.04]];

/** How far the shell is from the middle at a height. */
const widthAt = (y: number) => {
  const t = y / H,
    low = t < 0.42;
  return S * Math.sqrt(Math.max(0, 1 - ((t - 0.42) / (low ? 0.42 : 0.58)) ** 2)) * (low ? 1 : 1 - 0.1 * (t - 0.42));
};
const side = (from: number, to: number, n: number): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const y = from + (to - from) * (0.5 - 0.5 * Math.cos((Math.PI * i) / (n - 1)));
    return [widthAt(y), y];
  });
const mirrored = (p: Point[]): Point[] => p.map(([x, y]): Point => [-x, y]).reverse();
/** The same line with many points, so that it can be drawn bit by bit. */
function fine(points: Point[]): Point[] {
  return points.flatMap((b, i): Point[] => {
    if (!i) return [b];
    const a = points[i - 1],
      n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02));
    return Array.from({ length: n }, (_, k): Point => [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n]);
  });
}

/** A soft round shine around the egg, so that one finds it from across the glade. */
export function halo(light: Colour): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(
    new PlaneGeometry(H * 3, H * 3),
    new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uColor: { value: new Vector3(...light) }, uMuch: { value: 0 }, uRays: { value: 0 }, uTurn: { value: 0 } },
      vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'precision highp float; varying vec2 q; uniform vec3 uColor; uniform float uMuch,uRays,uTurn; void main(){ float r=length(q), a=atan(q.y,q.x); float rays=pow(.5+.5*sin(a*9.+uTurn),3.)*.6+pow(.5+.5*sin(a*5.-uTurn*.6+1.),4.)*.5; gl_FragColor=vec4(uColor*(uMuch*exp(-r*r*4.5)+uRays*rays*exp(-r*r*2.6))*smoothstep(1.,.5,r),1.); }',
    }),
  );
  mesh.position.set(0, H * 0.5, -0.05); // behind the shell
  mesh.visible = false;
  return mesh;
}

/** A column of light over an egg that is ready: it stands above the bushes, so that it is seen from far away. */
function beam(light: Colour): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(
    new PlaneGeometry(H * 0.95, H * 4.2),
    new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uColor: { value: new Vector3(...light) }, uMuch: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'precision highp float; varying vec2 q; uniform vec3 uColor; uniform float uMuch,uTime; void main(){ float x=(q.x-.5)*2.; float across=exp(-x*x*7.)*smoothstep(1.,.6,abs(x)); float up=pow(1.-q.y,1.3)*smoothstep(0.,.12,q.y); float run=.82+.18*sin(q.y*26.-uTime*5.); gl_FragColor=vec4(uColor*uMuch*across*up*run,1.); }',
    }),
  );
  mesh.position.set(0, H * 2.1, -0.06);
  mesh.visible = false;
  return mesh;
}

export class Egg {
  readonly group = new Group();
  readonly light: Colour;
  readonly shellColor: Colour;
  now: EggNow;
  /** 0 whole, 1 cracked all round. */
  crack = 0;
  glow = 0;
  /** 0 to 1: how much it shines while it waits, in slow breaths. A picture of the egg alone has none of it. */
  shine = 0;
  /** 1 when the shell breaks: a burst of light with rays in it, which fades within some seconds. */
  flash = 0;
  open = false;
  /** 1: the shells are gone. */
  faded = 0;
  /** Below 1 while it grows round somebody who wraps itself up. */
  size = 1;
  /** How large it is for what it is doing (`eggSize`). A picture of the egg alone is always whole. */
  grown = 1;
  /** What it shows by its movement; null: none of that (a picture of it, or it is opening). */
  state: EggState | null = null;
  /** 0 to 1: how far along somebody in there is. */
  along = 0;
  spot = { x: 0, z: 0, ground: 0 };
  #lean = 0;
  #leanSpeed = 0;
  #stretch = 1;
  #squash = 0;
  #time = 0;
  readonly #lid = { x: 0, y: 0, turn: 0, vx: 0, vy: 0, vturn: 0 };
  readonly #ribbon = new Ribbon(H, 2);
  readonly #whole: Drawing;
  readonly #low: Drawing;
  readonly #high: Drawing;
  readonly #cracks: { line: HungLine; full: Float32Array }[];
  readonly #halo: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #beam: Mesh<PlaneGeometry, ShaderMaterial>;
  #beats = 0;
  readonly #glow = { value: 0 };
  readonly #leak = { value: new Vector4() };

  constructor(now: EggNow) {
    this.now = now;
    const main = house(colourOf(now.main), { darkest: 0.36 }),
      accent = house(colourOf(now.accent), { strongest: 0.19 });
    const [L, , hue] = toLch(main);
    const ink = towards(lch(clamp(L - 0.42, 0.18, 0.335), 0.075, hue), 262, 0.55),
      top = (this.shellColor = shade(main, 0.06, 0.85)),
      foot = shade(main, -0.03);
    this.light = mix(accent, [1, 0.72, 0.3], 0.75);
    const zigzag = ZIGZAG.map(([x, y]): Point => [x * widthAt(CUT + y * S), CUT + y * S]),
      rim = zigzag[8][1],
      inner = zigzag.slice(1, -1);
    const lower = side(0.0001 * H, rim, 14),
      upper = side(rim, 0.9999 * H, 14),
      all = side(0.0001 * H, 0.9999 * H, 22);
    const [a, b, c] = [zigzag[2], zigzag[3], zigzag[5]];
    const cracks = [
      zigzag,
      [b, [b[0] + 0.05, b[1] + S * 0.3], [b[0] - 0.02, b[1] + S * 0.5]],
      [c, [c[0] + 0.04, c[1] - S * 0.42], [c[0] - 0.05, c[1] - S * 0.62]],
      [a, [a[0] - 0.06, a[1] - S * 0.36]],
    ] as Point[][];
    const uniforms = {
      uInk: { value: new Vector3(...ink) }, uShade: { value: new Vector3(0.66, 0.66, 0.8) }, uOwnGlow: this.#glow, uLeak: this.#leak,
      uPattern1: { value: new Vector4(1, 0.85, 7, 1) }, uPattern1Color: { value: new Vector3(...accent) },
      uPattern2: { value: new Vector4(0, 1, 0, 0) }, uPattern2Color: { value: new Vector3() },
      uBox: { value: new Vector4(S, H, S, H) }, uHeart: { value: new Vector4(0, 0, 1, 0) }, uHeartColor: { value: new Vector3() },
      uHeartOn: { value: 0 }, uHeartLine: { value: 0 }, uSeed: { value: hue / 9 }, uYawBody: { value: 0 },
    };
    const shell = (outline: Outline, lines: Line[] = []) =>
      new Drawing(
        [{ ribbon: this.#ribbon, layer: 0, kind: KIND.body, big: true, lines, fills: [{ outline: withPointsEvery(outline, 0.026), color: main, colorAt: (_, y) => mix(foot, top, clamp(y / H, 0, 1)), surface: SURFACE_LOOK.glaze }] }],
        inkMaterial({ creature: true, uniforms }),
        { ink, inkWidth: INK_WIDTH },
      );
    this.#whole = shell([...all, ...mirrored(all)], cracks.map((p) => ({ points: fine(p), width: 2.2, crack: true })));
    this.#low = shell([...lower, ...inner.toReversed(), ...mirrored(lower)]);
    this.#high = shell([...upper, ...mirrored(upper), ...inner]);
    this.#cracks = this.#whole.lines.filter((l) => !l.closed).map((line) => ({ line, full: line.width.slice() }));
    this.#halo = halo(this.light);
    this.#beam = beam(this.light);
    this.group.add(this.#whole.mesh, this.#low.mesh, this.#high.mesh, this.#halo, this.#beam);
    this.#low.mesh.position.z = 0.06; // in front of whoever comes out
    this.#low.mesh.visible = this.#high.mesh.visible = false;
  }

  /** How bright it shines at this moment: a breath takes about four seconds. */
  get breath(): number {
    return this.shine * (0.72 + 0.28 * Math.sin(this.#time * 1.6));
  }
  /** A heart in there: two soft thumps and a rest, 0 to 1. It beats faster the further along it is. */
  get beat(): number {
    if (this.state !== 'growing') return 0;
    const u = this.#beats % 1;
    return Math.exp(-(((u - 0.1) / 0.055) ** 2)) + 0.7 * Math.exp(-(((u - 0.32) / 0.06) ** 2));
  }
  /** Ready: a slow strong pulse, 0 to 1. */
  get pulse(): number {
    return this.state === 'ready' || this.state === 'called' ? 0.5 - 0.5 * Math.cos(this.#time * (this.state === 'called' ? 9 : 4)) : 0;
  }
  nudge(strength: number): void {
    this.#leanSpeed += strength;
    this.#squash -= Math.abs(strength) * 0.5;
  }
  burst(): void {
    this.open = true;
    this.crack = 1;
    this.flash = 1;
    this.#whole.mesh.visible = false;
    this.#low.mesh.visible = this.#high.mesh.visible = true;
    Object.assign(this.#lid, { vx: 0.9, vy: 3.4, vturn: -5 });
    this.#squash -= 5;
    this.show(); // place the halves now, or they are missing for one picture
  }
  tick(dt: number): void {
    this.#time += dt;
    this.#beats += dt * (0.45 + 0.5 * this.along);
    this.flash = Math.max(0, this.flash - dt / 3.2);
    this.#leanSpeed += (-this.#lean * 190 - this.#leanSpeed * 5.5) * dt;
    this.#lean += this.#leanSpeed * dt;
    this.#squash += ((1 - this.#stretch) * 420 - this.#squash * 11) * dt;
    this.#stretch = clamp(this.#stretch + this.#squash * dt, 0.75, 1.25);
    if (!this.open) return;
    const l = this.#lid;
    l.vy -= 9.5 * dt;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.turn += l.vturn * dt;
    if (l.y < -H * 0.52) {
      l.y = -H * 0.52;
      l.vy *= -0.35;
      l.vx *= 0.5;
      l.vturn *= 0.35;
    }
  }
  show(): void {
    this.group.position.set(this.spot.x, this.spot.ground, this.spot.z);
    this.group.visible = this.size > 0;
    const { beat, pulse } = this,
      size = Math.max(0.001, this.size * this.grown),
      // asleep it breathes very slowly; with somebody inside it swells with every beat
      swell = this.state === 'resting' ? 0.035 * Math.sin(this.#time * 1.3) : 0.1 * beat + 0.05 * pulse;
    this.group.scale.set(size * (1 + swell), size * (1 + swell * (this.state === 'resting' ? -0.7 : 0.7)), size);
    // a ready one hops now and then, one that is called cannot keep still
    const hop = this.open || this.crack || !(this.state === 'ready' || this.state === 'called') ? 0 : Math.max(0, Math.sin(this.#time * (this.state === 'called' ? 9 : 4))) * 0.07 * (this.state === 'called' || this.#time % 4.7 < 1.6 ? 1 : 0);
    this.group.position.y += hop;
    const breath = this.open ? 0 : this.breath;
    this.#glow.value = this.glow * (0.7 + 0.3 * Math.sin(this.#time * 9)) + breath * 0.3 + beat * 0.22 + pulse * 0.4;
    const { flash } = this,
      { uMuch, uRays, uTurn } = this.#halo.material.uniforms;
    const ready = !this.open && (this.state === 'ready' || this.state === 'called'),
      lights = ready ? this.shine : 0;
    this.#halo.visible = breath > 0.01 || flash > 0 || beat > 0.02;
    uMuch.value = breath * 1.15 + flash ** 2 * 2.4 + beat * 0.55 + lights * pulse * 1.3;
    uRays.value = Math.sin(Math.min(1, flash * 1.15) * Math.PI * 0.5) * 0.9 * Math.min(1, flash * 3) + lights * (0.25 + 0.4 * pulse);
    uTurn.value = this.#time * (ready ? 1.4 : 0.5);
    this.#halo.scale.setScalar(1 + (flash > 0 ? 1.1 + 0.5 * (1 - flash) : ready ? 0.35 + 0.3 * pulse : 0));
    this.#beam.visible = lights > 0.05 && this.crack === 0;
    this.#beam.material.uniforms.uMuch.value = lights * (0.32 + 0.6 * pulse);
    this.#beam.material.uniforms.uTime.value = this.#time;
    this.#leak.value.set(...this.light, this.open ? 0 : Math.min(1.4, this.glow * 2.2));
    const R = this.#ribbon,
      s = this.#stretch,
      // a sleeping egg lies a little to one side
      a = this.#lean + (this.state === 'resting' ? 0.17 : 0);
    R.px[1] = Math.sin(a * 0.7) * H * 0.5 * s;
    R.py[1] = H * 0.5 * s;
    R.px[2] = Math.sin(a) * H * s;
    R.py[2] = H * Math.cos(a) * s;
    R.smooth().wide.fill(s ** -0.7);
    if (this.open) {
      const size = Math.max(0.001, 1 - this.faded);
      for (const d of [this.#low, this.#high]) {
        d.mesh.scale.setScalar(size);
        d.redraw();
      }
      this.#high.mesh.position.set(this.#lid.x, this.#lid.y, 0.05);
      this.#high.mesh.rotation.z = this.#lid.turn;
      return;
    }
    // the cracks grow, one after the other, each from its beginning to its end
    this.#cracks.forEach(({ line, full }, n) => {
      for (let i = 0; i < full.length; i++) line.width[i] = full[i] * smooth(0, 0.12, this.crack * 1.15 - n * 0.17 - (i / full.length) * 0.45);
    });
    this.#whole.redraw();
  }
  dispose(): void {
    for (const d of [this.#whole, this.#low, this.#high]) d.dispose();
    for (const m of [this.#halo, this.#beam]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.group.removeFromParent();
  }
}
