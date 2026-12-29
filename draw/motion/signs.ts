// Little drawn signs: hearts, notes, tears, dust, Zs. This half moves them; draw/paint/signs.ts draws them.
import { randomFrom } from '../ink/maths.ts';
import type { Random } from '../ink/maths.ts';
import type { Colour } from '../ink/colour.ts';
import type { Vec } from './pose.ts';

export const SIGNS = ['puff', 'heart', 'star', 'tear', 'z', 'note', 'bang', 'ask', 'drop', 'steam', 'crumb', 'leaf', 'bubble', 'envy', 'scribble', 'vein', 'rock', 'flame'] as const;
export type SignName = (typeof SIGNS)[number];
export const COLOURS: Record<SignName, Colour> = {
  puff: [1, 0.97, 0.9], heart: [0.95, 0.24, 0.32], star: [1, 0.8, 0.28], tear: [0.45, 0.78, 1], z: [0.55, 0.62, 0.95], note: [0.32, 0.3, 0.62],
  bang: [0.98, 0.42, 0.22], ask: [0.25, 0.55, 0.85], drop: [0.55, 0.85, 1], steam: [1, 1, 1], crumb: [0.85, 0.6, 0.35], leaf: [0.86, 0.5, 0.16], bubble: [0.86, 0.95, 1],
  envy: [0.35, 0.82, 0.2], scribble: [0.45, 0.32, 0.62], vein: [0.98, 0.2, 0.18], rock: [0.55, 0.55, 0.62], flame: [1, 0.5, 0.14],
};
export type How = { vx?: number; vy?: number; fall?: number; size?: number; life?: number; delay?: number; floor?: number; color?: Colour; topples?: number /* a rock that was put there: after so long it tumbles down */ };
export type Sign = Vec & Required<Omit<How, 'delay' | 'floor' | 'topples'>> & { name: SignName; age: number; floor?: number; topples?: number; spin: number; turned: number };
/** What is drawn of a sign at one moment. */
export type Shown = { name: SignName; x: number; y: number; z: number; size: number; opacity: number; turned: number; color: Colour };

export const MOST_SIGNS = 220;

export class Signs {
  list: Sign[] = [];
  #random: Random = randomFrom(5);

  add(name: SignName, at: Vec, { vx = 0, vy = 0, fall = 0, size = 0.08, life = 1.2, delay = 0, floor, color = COLOURS[name], topples }: How = {}): void {
    if (this.list.length >= MOST_SIGNS) this.list.shift();
    const r = this.#random,
      dust = name === 'puff' || name === 'leaf';
    this.list.push({
      name, x: at.x, y: at.y, z: at.z + 0.06, vx, vy, fall, size, life, age: -delay, floor, color, topples,
      spin: (r() - 0.5) * (dust ? 3 : 0.5),
      turned: dust ? r() * 6 : (r() - 0.5) * 0.3,
    });
  }
  step(dt: number): void {
    const splash: Sign[] = [];
    for (const p of this.list) {
      p.age += dt;
      if (p.age < 0) continue;
      if (p.topples !== undefined && p.age >= p.topples) {
        const r = this.#random;
        Object.assign(p, { topples: undefined, vx: (r() - 0.5) * 0.9, vy: 0.25 + r() * 0.3, fall: 4, spin: (r() - 0.5) * 12 });
      }
      p.vy -= p.fall * dt;
      if (p.name === 'leaf') p.vy = Math.max(p.vy, -0.45); // it sails
      if (!p.fall) {
        p.vx *= 1 - 2.2 * dt;
        p.vy *= 1 - 1.6 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turned += p.spin * dt;
      // A rock does not burst and does not fade: it lands, and lies where it fell.
      if (p.name === 'rock') {
        if (p.fall && p.floor !== undefined && p.y < p.floor + p.size * 0.6) Object.assign(p, { y: p.floor + p.size * 0.6, vx: 0, vy: 0, fall: 0, spin: 0 });
      } else if (p.floor !== undefined && p.y < p.floor + 0.02) {
        p.y = p.floor + 0.02;
        p.age = p.life;
        splash.push(p);
      }
    }
    this.list = this.list.filter((p) => p.age < p.life);
    for (const p of splash) for (const d of [-1, 0, 1]) this.add('drop', p, { vx: d * 0.35, vy: 0.4, fall: 3, size: 0.018, life: 0.35 });
  }
  /**
   * How a sign looks now, or null if it is not there yet. Whatever happens, the opacity stays between 0 and 1: past the
   * end of its life a puff once got an impossible one, and was drawn as a black shape for an instant.
   */
  static look(p: Sign): Shown | null {
    if (p.age < 0) return null;
    const u = Math.min(1, p.age / p.life),
      cloud = p.name === 'puff' || p.name === 'steam',
      pop = u < 0.12 ? 1.25 * Math.sin((u / 0.12) * 1.9) : 1;
    const rock = p.name === 'rock';
    const opacity = cloud ? 0.85 * (1 - u) ** 1.2 : u > 0.75 && !rock ? (1 - u) * 4 : 1;
    const floats = p.name === 'z' || p.name === 'heart' || p.name === 'note' || p.name === 'bubble';
    return {
      name: p.name, x: p.x + (floats ? Math.sin(p.age * 4) * 0.03 : 0), y: p.y, z: p.z, turned: p.turned, color: p.color,
      size: p.size * (cloud ? 0.5 + 1.1 * Math.sqrt(u) : rock ? Math.min(1, (p.life - p.age) / 0.2) : pop), // a rock shrinks away into the floor
      opacity: Math.min(1, Math.max(0, opacity)),
    };
  }
}
