// The stick and the marshmallow, in the game's own ink (draw/ink), held by the toaster. The stage holds a small stick of its
// own in the creature's hands, so that the hands close round something; it is hidden, and this long stick is drawn through
// that spot instead, from the hands to the marshmallow, so that it turns with the creature as a held thing does.
//
// The marshmallow is one ink drawing whose colours are rewritten every frame from how toasted it is (`aColor`, one colour
// for each corner of its little cells), so that it browns smoothly, patchily or from below, and glows with embers. Its flame
// is the tree fire's own flame (home/tree/hollow/surfaces.ts), small; smoke, sparks and breath are the stage's own signs.
import * as THREE from 'three';
import { closedCurve, colourOf, oval, openCurve, sketch, strip } from '../../draw/ink/index.ts';
import type { Colour, Drawing } from '../../draw/ink/index.ts';
import type { Mover } from '../../draw/motion/mover.ts';
import { FLAMES, flames } from '../tree/hollow/surfaces.ts';
import { WARM_INK } from '../scenery/plants.ts';
import type { Choices, Pose } from '../../shared/toasting.ts';

/** Its size: half its width and its height, in the world's measure (a middling creature is about 1 tall). */
const HALF = 0.095, TALL = 0.15;
/** How long the stick is, by how it is held (choices.ts). */
const STICK = { A: 1.12, B: 1.22, C: 1.0 } as const;
/** How long it takes to come out, pulled from behind the creature along its own length (I51: never stretched). */
const OUT = 0.4;
const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mixC = (a: Colour, b: Colour, k: number): Colour => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** From white through golden to black: the colours of a marshmallow as it toasts, at these levels. */
const STOPS: [number, Colour][] = [
  [0, colourOf('#fffaf2')], [0.3, colourOf('#fbecca')], [0.48, colourOf('#f1c776')], [0.6, colourOf('#e1a348')],
  [0.72, colourOf('#b8702c')], [0.84, colourOf('#6b3a1a')], [0.93, colourOf('#33201a')], [1, colourOf('#1f1714')],
];
export function toastColour(level: number): Colour {
  const t = clamp(level);
  for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) return mixC(STOPS[i - 1][1], STOPS[i][1], (t - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0]));
  return STOPS[STOPS.length - 1][1];
}
/** A value that changes smoothly over the marshmallow, 0 to 1: where the warmer patches are. */
const patch = (x: number, y: number) => 0.5 + 0.25 * Math.sin(x * 61 + y * 23 + 1.3) + 0.15 * Math.sin(x * 29 - y * 71 + 4.1) + 0.1 * Math.sin(x * 113 + y * 97);

type Anim = { from: number; to: number; start: number; seconds: number };
const at = (a: Anim, now: number) => a.from + (a.to - a.from) * ease(clamp((now - a.start) / Math.max(0.001, a.seconds)));

export class Stick {
  /** One stick for each way of holding it, each drawn at its own length: a stick is never stretched (I51). */
  readonly #sticks: Record<keyof typeof STICK, Drawing>;
  get stick(): Drawing {
    return this.#sticks[this.choices.hold];
  }
  #shown = false; // from when the marshmallow appears until it is over (`away`)
  readonly marsh: Drawing;
  readonly bit: Drawing; // the bit left on its face
  readonly flame: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #rest: Float32Array; // where each corner of the marshmallow lies, 0 to 1 across and up
  #colours: THREE.BufferAttribute;
  // the state, on the page's clock (seconds)
  #time = 0;
  #on = false;
  #appeared = -9;
  #toast: Anim = { from: 0, to: 0, start: 0, seconds: 0 };
  #flame: Anim = { from: 0, to: 0, start: 0, seconds: 0 };
  #turns: number[] = []; // when it was turned
  #left = 1;
  #bitAt = -9;
  #pose: { name: Pose; from: THREE.Vector3 | null; start: number; seconds: number } = { name: 'rest', from: null, start: 0, seconds: 0 };
  #drop: { start: number; from: THREE.Vector3; to: THREE.Vector3 } | null = null;
  #landed = false;
  #out = -9; // when its flame went out
  #face = false;
  #licked = -9; // when the bit on its face is licked off
  #camera: THREE.Camera | null = null;
  /** The tongue that licks it off. */
  readonly tongue: Drawing;
  #smoke = 0; // the next puff of smoke, by the clock
  choices: Choices;
  /** Where the marshmallow is in the world now (for the creatures' eyes and the breath), and whether it is drawn. */
  readonly point = new THREE.Vector3();
  seen = false;
  /** Something happened that the page wants to hear about: it landed in the fire. */
  onLand: (() => void) | null = null;

  constructor(choices: Choices) {
    this.choices = choices;
    const wood = colourOf('#8a5a34');
    const stick = (long: number) => sketch([{ outline: strip([0.016, 0.014, 0.011], long, { base: 'round' }), length: long, color: wood, tip: colourOf('#5b3a24'), surface: 'wood', lines: [{ points: openCurve([[-0.004, long * 0.2], [-0.003, long * 0.5]]), width: 0.4 }] }], { ink: WARM_INK });
    this.#sticks = { A: stick(STICK.A), B: stick(STICK.B), C: stick(STICK.C) };
    // a soft cylinder seen from the side: straight sides, round shoulders, a hint of its top
    const w = HALF, h = TALL;
    this.marsh = sketch([{
      outline: closedCurve([[-w * 0.96, 0.012], [-w, h * 0.5], [-w * 0.94, h * 0.93], [-w * 0.5, h], [0, h * 1.01], [w * 0.5, h], [w * 0.94, h * 0.93], [w, h * 0.5], [w * 0.96, 0.012], [w * 0.5, -0.002], [0, -0.004], [-w * 0.5, -0.002]], 0.012),
      length: h, color: STOPS[0][1], surface: 'fuzz', big: false,
      lines: [{ points: openCurve([[-w * 0.82, h * 0.8], [0, h * 0.74], [w * 0.82, h * 0.8]]), width: 0.45 }],
    }], { ink: WARM_INK, line: 0.9 });
    // a dab of soft, toasted marshmallow, not a dot (I50): gooey cream with a golden crust on top and a drip
    this.bit = sketch([
      { outline: closedCurve([[-0.04, 0.006], [-0.036, 0.024], [-0.016, 0.034], [0.01, 0.033], [0.034, 0.026], [0.042, 0.01], [0.034, -0.002], [0.026, -0.002], [0.024, -0.014], [0.018, -0.016], [0.014, -0.004], [-0.02, -0.004]], 0.006), length: 0.05, color: colourOf('#fff1d6'), tip: colourOf('#f6dfae'), surface: 'jelly', over: [{ outline: closedCurve([[-0.03, 0.022], [-0.012, 0.032], [0.012, 0.031], [0.032, 0.022], [0.012, 0.018], [-0.012, 0.019]], 0.006), color: colourOf('#e0a24c'), inked: false }] },
    ], { ink: WARM_INK, line: 0.7 });
    this.tongue = sketch([{ outline: closedCurve([[-0.022, 0], [-0.024, 0.02], [-0.012, 0.036], [0.012, 0.036], [0.024, 0.02], [0.022, 0], [0, -0.006]], 0.006), length: 0.04, color: colourOf('#f2828f'), surface: 'jelly', lines: [{ points: openCurve([[0, 0.006], [0, 0.026]]), width: 0.35 }] }], { ink: WARM_INK, line: 0.7 });
    const pos = this.marsh.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.#colours = this.marsh.mesh.geometry.getAttribute('aColor') as THREE.BufferAttribute;
    this.#rest = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) (this.#rest[i * 2] = pos.getX(i) / (2 * w) + 0.5, this.#rest[i * 2 + 1] = pos.getY(i) / h);
    for (const d of [...Object.values(this.#sticks), this.marsh, this.bit, this.tongue]) (d.mesh.frustumCulled = false, (d.mesh.visible = false));
    const fw = 0.26, fh = 0.4;
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh).translate(0, fh / 2, 0), flames());
    const u = this.flame.material.uniforms, look = FLAMES.licking;
    [u.uTongues.value, u.uSpan.value, u.uWidth.value, u.uDrop.value, u.uCurl.value, u.uLick.value] = [3, look.span, look.width * 1.15, look.drop, look.curl, look.lick * 1.3];
    [u.uMid.value, u.uHeart.value, u.uHeartInk.value, u.uFoot.value, u.uSpeed.value, u.uVary.value, u.uAspect.value, u.uSeed.value] = [look.mid, look.heart, look.heartInk, look.foot, 1.6, 0.7, fw / fh, 7];
    this.flame.visible = false;
    this.flame.frustumCulled = false;
  }

  // ---- what the story says (story.ts) ----
  reset(): void {
    this.away();
    this.#on = false;
    this.#appeared = this.#bitAt = this.#out = -9;
    this.#toast = { from: 0, to: 0, start: 0, seconds: 0 };
    this.#flame = { from: 0, to: 0, start: 0, seconds: 0 };
    this.#turns = [];
    this.#left = 1;
    this.#drop = null;
    this.#landed = false;
    this.#face = false;
    this.#licked = -9;
    this.tongue.mesh.visible = false;
    this.#pose = { name: 'rest', from: null, start: 0, seconds: 0 };
    this.marsh.mesh.removeFromParent();
    this.bit.mesh.visible = false;
  }
  appear(): void {
    this.#on = this.#shown = true;
    this.#appeared = this.#time;
  }
  /** It is over: the stick is put away, and nothing of it is drawn any more. */
  away(): void {
    this.#shown = this.#on = false;
    for (const d of Object.values(this.#sticks)) d.mesh.visible = false;
    this.marsh.mesh.visible = this.flame.visible = false;
  }
  /** Everything it draws, to take out of the picture. */
  meshes(): THREE.Object3D[] {
    return [...Object.values(this.#sticks).map((d) => d.mesh), this.marsh.mesh, this.bit.mesh, this.tongue.mesh, this.flame];
  }
  pose(name: Pose, seconds: number): void {
    this.#pose = { name, from: this.seen ? this.point.clone() : null, start: this.#time, seconds };
  }
  toast(to: number, seconds: number): void {
    this.#toast = { from: this.toasted, to, start: this.#time, seconds };
  }
  flameTo(to: number, seconds: number): void {
    this.#flame = { from: this.burning, to, start: this.#time, seconds };
  }
  turn(): void {
    this.#turns.push(this.#time);
  }
  out(): void {
    this.#out = this.#time;
    this.#flame = { from: 0, to: 0, start: 0, seconds: 0 };
  }
  bite(left: number): void {
    this.#left = left;
    this.#bitAt = this.#time;
    if (left <= 0) this.#on = false;
  }
  /** It licks the bit off its face: a tongue comes out, sweeps over it, and it is gone (I50). */
  lick(): void {
    if (this.#face) this.#licked = this.#time;
  }
  /** A bit stays on its face: only after a golden one. */
  faceBit(on: boolean): void {
    this.#face = on;
  }
  drop(): void {
    this.#drop = { start: this.#time, from: this.point.clone(), to: new THREE.Vector3() };
  }
  get toasted(): number {
    return at(this.#toast, this.#time);
  }
  get burning(): number {
    return this.#drop && this.#landed ? 0 : at(this.#flame, this.#time);
  }
  get on(): boolean {
    return this.#on;
  }
  get dropped(): boolean {
    return !!this.#drop;
  }

  // ---- every frame ----
  /**
   * `group`: the toaster's drawing on the stage (it is turned with it). `grip`: the stage's own small stick in its hands, which
   * makes the hands close round something (hidden; null for one that holds it in its mouth). `fire`: the middle of the fire in
   * the world.
   *
   * How it is held (the owner, on the samples: in a hand, not lying on its feet): with hands in front, the stick goes through
   * the far hand, with only a short end beyond it, so that nothing lies along the feet; brought close to the face, that end
   * dips through the floor, which is fine. Four-legged ones carry what they hold on their back (draw/motion/hands.ts), which
   * would not do for a stick over a fire: they hold its end in the mouth, as a dog holds a stick, and to blow on it or eat it
   * they lay it down in front of them.
   */
  update(seconds: number, o: { m: Mover; group: THREE.Object3D; grip: THREE.Mesh | null; extra: THREE.Group; fire: { x: number; z: number }; camera: THREE.Camera }): void {
    this.#time += seconds;
    this.#camera = o.camera;
    const t = this.#time, { m, group, grip, extra } = o, c = this.choices, mouthHeld = !grip;
    if (grip) grip.visible = false;
    for (const d of Object.values(this.#sticks)) if (d !== this.stick) d.mesh.visible = false;
    if (this.stick.mesh.parent !== group) group.add(this.stick.mesh);
    const want = this.#target(m, o.fire, mouthHeld), from = this.#pose.from, k = from ? ease(clamp((t - this.#pose.start) / Math.max(0.01, this.#pose.seconds))) : 1;
    const P = from ? from.clone().lerp(want, k) : want;
    group.updateMatrixWorld();
    const local = group.worldToLocal(P.clone());
    const H = this.#holdAt(m, group, mouthHeld);
    const toward = new THREE.Vector2(local.x - H.x, local.y - H.y), reach = toward.length();
    const dir = reach > 0.08 ? toward.normalize() : new THREE.Vector2(0.5, 0.86);
    // the far hand is behind the body (draw/body/build.ts: its arm on layer -4, of LAYER each): the stick is just behind that
    // hand, which closes over it, and comes out from behind the body. In the mouth it is in front of the face.
    const z = mouthHeld ? 0.05 : -0.021;
    // always its own length: through the hand to the marshmallow, the rest of it beyond the hand. Coming out, it slides along
    // its own line from behind the creature, as one pulls a stick out.
    const L = STICK[c.hold], slide = (1 - ease(clamp((t - this.#appeared) / OUT))) * L * 0.55;
    const tip = new THREE.Vector2(local.x, local.y).addScaledVector(dir, 0.035 - slide);
    const s = this.stick.mesh;
    s.visible = this.#shown;
    s.position.set(tip.x - dir.x * L, tip.y - dir.y * L, z);
    s.rotation.z = Math.atan2(dir.y, dir.x) - Math.PI / 2;
    s.scale.set(1, 1, 1);
    local.x -= dir.x * slide;
    local.y -= dir.y * slide;
    // the marshmallow, on the end of it, or falling into the fire
    const mm = this.marsh.mesh;
    const appear = clamp((t - this.#appeared) / 0.35), pop = appear < 1 ? Math.sin(appear * Math.PI) * 0.25 + appear : 1;
    const toast = this.toasted, puffed = c.brown === 'C' ? 1 + 0.26 * clamp((toast - 0.15) / 0.45) - 0.08 * clamp((toast - 0.85) / 0.15) : 1;
    const turning = this.#turns.map((when) => clamp((t - when) / 0.5)).find((v) => v > 0 && v < 1) ?? 0; // a card flip, as the creatures turn
    const flip = turning ? Math.abs(Math.cos(turning * Math.PI)) : 1;
    const bitten = clamp((t - this.#bitAt) / 0.12), left = this.#left;
    const size = pop * puffed;
    if (this.#drop) {
      if (mm.parent !== extra) extra.add(mm);
      const d = this.#drop, f = clamp((t - d.start) / 0.62);
      d.to.set(o.fire.x, 0.28, o.fire.z + 0.1);
      const p = d.from.clone().lerp(d.to, f);
      p.y += Math.sin(f * Math.PI) * 0.22 - f * f * 0.05;
      mm.position.set(p.x, p.y - (TALL / 2) * size, p.z + 0.04);
      mm.rotation.z += seconds * 7 * (m.facing > 0 ? -1 : 1);
      mm.scale.setScalar(size * (1 - 0.6 * clamp((f - 0.85) / 0.15)));
      this.point.copy(p);
      if (f >= 1 && !this.#landed) {
        this.#landed = true;
        this.#burst(m, d.to);
        this.onLand?.();
      }
      mm.visible = !this.#landed;
    } else {
      if (mm.parent !== group) group.add(mm);
      const lean = Math.atan2(dir.y, dir.x);
      mm.position.set(local.x, local.y - (TALL / 2) * size * (0.5 + 0.5 * left), 0.055);
      mm.rotation.z = (lean - Math.PI / 2) * 0.15;
      mm.scale.set(size * flip * (0.55 + 0.45 * left ** 0.6), size * (0.35 + 0.65 * (bitten < 1 ? 1 - (1 - left) * bitten : left)), size);
      mm.visible = this.#on && this.#shown && appear > 0;
      this.point.copy(P);
    }
    this.seen = true;
    // its colours
    this.#paint(toast, turning ? (t - this.#turns[this.#turns.length - 1] < 0.25 ? this.#turns.length - 1 : this.#turns.length) : this.#turns.length);
    // its flame, and smoke
    const burning = this.burning, B = c.burn === 'B';
    const fl = this.flame;
    if (fl.parent !== extra) extra.add(fl);
    fl.visible = burning > 0.02 && mm.visible;
    if (fl.visible) {
      const big = (B ? 1.45 : 1) * (0.25 + 0.75 * burning) * size;
      fl.position.set(this.point.x, this.point.y - TALL * 0.35 * size, this.point.z + 0.06);
      fl.scale.set(big * (0.9 + 0.1 * Math.sin(t * 9)), big * (1 + 0.08 * Math.sin(t * 13)), 1);
      fl.material.uniforms.uLevel.value = 1;
      fl.material.uniforms.uInk.value = 2.4;
      if (t > this.#smoke) {
        this.#smoke = t + (B ? 0.09 : 0.22);
        const top = new THREE.Vector3(this.point.x, this.point.y + 0.3 * big, this.point.z + 0.05);
        m.around.signs.add('puff', top, { vx: (Math.random() - 0.5) * 0.25, vy: 0.45 + Math.random() * 0.2, size: (B ? 0.075 : 0.045) + Math.random() * 0.03, life: B ? 1.5 : 0.9, color: B ? [0.28, 0.24, 0.23] : [0.62, 0.6, 0.6] });
      }
    }
    // a wisp of smoke after it is out
    const since = t - this.#out;
    if (since > 0 && since < 1.6 && t > this.#smoke && this.#on) {
      this.#smoke = t + 0.16;
      m.around.signs.add('puff', new THREE.Vector3(this.point.x, this.point.y + TALL * 0.5, this.point.z + 0.05), { vx: Math.sin(t * 3) * 0.12, vy: 0.35, size: 0.04 + 0.03 * Math.random(), life: 1.3, color: [0.55, 0.54, 0.55] });
    }
    // the bit on its face, and the tongue that licks it off: out from the mouth, over to the bit, and back with it
    const bit = this.bit.mesh, tongue = this.tongue.mesh;
    if (bit.parent !== extra) extra.add(bit);
    if (tongue.parent !== extra) extra.add(tongue);
    const licking = this.#licked < 0 ? 0 : clamp((t - this.#licked) / 0.9);
    if (this.#face && licking >= 1) this.#face = false;
    bit.visible = this.#face;
    tongue.visible = this.#face && licking > 0 && licking < 1;
    if (this.#face) {
      // on the cheek just beside the mouth, above where a hand holding the stick comes; drawn in front of that hand
      const f = m.bones.face, p = m.facePoint(f.eyeSpread * 0.8, f.mouthY + f.eyeSize * 0.35), mouth = m.facePoint(f.eyeSpread * 0.15, f.mouthY);
      const gone = clamp((licking - 0.45) / 0.35); // it shrinks into the tongue
      bit.position.set(p.x, p.y - 0.012, p.z + 0.16);
      bit.scale.set(m.growth * 1.35 * (1 - gone) * m.facing, m.growth * 1.35 * (1 - gone), 1);
      if (tongue.visible) {
        const out = Math.sin(licking * Math.PI), to = new THREE.Vector3(mouth.x, mouth.y, mouth.z).lerp(new THREE.Vector3(p.x, p.y, p.z), Math.min(1, licking * 1.6));
        tongue.position.set(to.x, to.y - 0.03 * out, p.z + 0.17);
        tongue.scale.set(m.growth * (0.7 + 0.5 * out) * m.facing, m.growth * (0.7 + 0.5 * out), 1);
        tongue.rotation.z = -0.6 * m.facing * out;
      }
    }
  }

  /** Where it is to be now, in the world, for the pose it is in. */
  /** Where the stick is held, in the creature's own frame: the far hand; or the mouth, or the floor where it is laid down. */
  #holdAt(m: Mover, group: THREE.Object3D, mouthHeld: boolean): THREE.Vector3 {
    if (mouthHeld) {
      const f = m.bones.face, p = this.#laidDown() ? m.toWorld(-0.05, 0.01) : m.facePoint(f.eyeSpread * 0.4, f.mouthY);
      return group.worldToLocal(new THREE.Vector3(p.x, p.y, p.z));
    }
    const far = m.bones.limbs.arms.find((a) => a.side > 0) ?? m.bones.limbs.arms[0];
    if (far) return new THREE.Vector3(far.hand.x, far.hand.y, 0);
    const h = m.holdPoint(0.1);
    return new THREE.Vector3(h.x, h.y, 0);
  }
  /** One that holds it in its mouth has laid it down in front of it, to blow on it or eat it. */
  #laidDown(): boolean {
    return ['show', 'blow', 'mouth', 'rest'].includes(this.#pose.name);
  }

  #target(m: Mover, fire: { x: number; z?: number }, mouthHeld = false): THREE.Vector3 {
    const c = this.choices, side = Math.sign(fire.x - m.root.x) || 1, f = m.bones.face;
    const mouth = m.facePoint(0, f.mouthY);
    const z = m.root.z + 0.05, t = this.#time;
    if (mouthHeld && this.#laidDown()) {
      // on the floor in front of it, the marshmallow by its chin (eating: right under its mouth, as it bends down)
      const p = m.toWorld(m.bones.half + (this.#pose.name === 'mouth' ? 0.08 : 0.3), this.#pose.name === 'rest' ? 0.06 : this.#pose.name === 'mouth' ? 0.16 : 0.1);
      return new THREE.Vector3(p.x, p.y, z);
    }
    switch (this.#pose.name) {
      case 'over': {
        // Where it is to be seen: at the edge of the flames, at the fire's own depth. It is drawn at the creature's depth (it
        // turns with it), so it is put where the camera sees that point of the fire, on the creature's plane (B32: a toaster
        // sitting well in front of the fire otherwise held it beside its face).
        const [back, y] = c.hold === 'B' ? [0.32, 1.02] : c.hold === 'C' ? [0.5, 0.66] : [0.42, 0.76];
        const sway = Math.sin(t * 1.3) * 0.012;
        const seen = new THREE.Vector3(fire.x - side * back + sway, y + Math.sin(t * 1.7) * 0.01, (fire.z ?? z) + 0.25);
        const eye = this.#camera?.position;
        if (!eye || Math.abs(seen.z - eye.z) < 0.01) return new THREE.Vector3(seen.x, seen.y, z);
        const k = (z - eye.z) / (seen.z - eye.z), on = eye.clone().lerp(seen, k);
        // never nearer to it than this, nor farther than its arms and the stick reach
        const reach = Math.abs(on.x - m.root.x), least = c.hold === 'C' ? 0.6 : 0.72;
        if (reach < least) on.x = m.root.x + side * least;
        if (reach > STICK[c.hold] + 0.15) on.x = m.root.x + side * (STICK[c.hold] + 0.15); // the stick is only so long
        return new THREE.Vector3(on.x, Math.min(Math.max(on.y, 0.4), 1.2), z);
      }
      case 'show': {
        const p = m.toWorld(m.bones.half + 0.3, m.tall * 0.8);
        return new THREE.Vector3(p.x, p.y, z);
      }
      case 'blow':
        return new THREE.Vector3(mouth.x + side * 0.24, mouth.y + 0.05, z);
      case 'mouth': // at the side of the mouth, so that the face is still seen
        return new THREE.Vector3(mouth.x + side * 0.11, mouth.y - 0.01, z);
      case 'shake': {
        const p = m.toWorld(m.bones.half + 0.42, m.tall * 0.85);
        return new THREE.Vector3(p.x + Math.sin(t * 17) * 0.09, p.y + Math.cos(t * 13) * 0.07, z);
      }
      default: { // held low and forward, away from the face
        const p = m.toWorld(m.bones.half + 0.42, m.tall * 0.36);
        return new THREE.Vector3(p.x, p.y, z);
      }
    }
  }

  /**
   * The colours of each corner of the marshmallow, from how toasted it is. Browning A: evenly, a few warmer patches.
   * B: the side towards the fire first (below while over the fire); every turn swaps the sides. C: the same as A, with pale
   * cracks in the skin as it swells. Burnt with B (`burn`): embers in the crust for a moment after the flame.
   */
  #paint(level: number, turns: number): void {
    const c = this.choices, a = this.#colours.array as Float32Array, rest = this.#rest, n = this.#colours.count;
    const embers = c.burn === 'B' ? clamp(1 - (this.#time - this.#out) / 2.2) * (this.#out > 0 ? 1 : 0) : 0;
    const flaming = this.burning;
    for (let i = 0; i < n; i++) {
      const x = rest[i * 2], y = rest[i * 2 + 1], p = patch(x, y);
      let l = level + (p - 0.5) * 0.12 * (1 - Math.abs(level - 0.5));
      if (c.brown === 'B') {
        // the lower half browns first; after each turn the browned side is on top and the pale side towards the fire
        const below = 1 - y, up = turns % 2 ? y : below;
        l = level + (up - 0.5) * 0.36 * Math.sin(Math.PI * clamp(level * 1.15)) + (p - 0.5) * 0.06;
      }
      let col = toastColour(l);
      if (c.brown === 'C' && level > 0.3 && level < 0.9) {
        const crack = Math.max(0, Math.sin(x * 40 + Math.sin(y * 9) * 2) * Math.sin(y * 31 + x * 7)) ** 6;
        col = mixC(col, toastColour(0.12), crack * clamp((level - 0.3) / 0.2) * 0.8);
      }
      if (embers > 0 || flaming > 0.4) {
        const crack = Math.max(0, Math.sin(x * 37 + y * 11) * Math.sin(y * 29 - x * 13)) ** 4;
        const glowing = Math.max(embers, c.burn === 'B' ? clamp(flaming - 0.4) : 0);
        col = [col[0] + crack * glowing * 3.2, col[1] + crack * glowing * 0.8, col[2] + crack * glowing * 0.1];
      }
      a[i * 3] = col[0];
      a[i * 3 + 1] = col[1];
      a[i * 3 + 2] = col[2];
    }
    this.#colours.needsUpdate = true;
  }

  /** Into the fire: a flare of little flames and sparks. */
  #burst(m: Mover, p: THREE.Vector3): void {
    for (let i = 0; i < 6; i++) m.around.signs.add('flame', { x: p.x + (Math.random() - 0.5) * 0.3, y: p.y + 0.1, z: p.z + 0.1 }, { vx: (Math.random() - 0.5) * 0.6, vy: 0.6 + Math.random() * 0.6, size: 0.09 + Math.random() * 0.05, life: 0.8, delay: i * 0.04 });
    for (let i = 0; i < 10; i++) m.around.signs.add('star', { x: p.x, y: p.y + 0.15, z: p.z + 0.1 }, { vx: (Math.random() - 0.5) * 1.6, vy: 0.8 + Math.random() * 1.2, fall: 2.5, size: 0.025 + Math.random() * 0.02, life: 0.9, color: [1, 0.62, 0.2] });
    m.around.signs.add('puff', { x: p.x, y: p.y + 0.35, z: p.z + 0.1 }, { vy: 0.5, size: 0.12, life: 1.6, color: [0.3, 0.27, 0.26] });
  }
}
