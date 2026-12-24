// Two friends whirl round each other until they match. It begins almost with nothing: they look at each other, and the first leaves
// stir. The wind rises, draws them together and off the ground, they spin faster and faster, light gathers between them, and in the
// brightest moment they have their new looks. Then it lets go of them, slower and slower, and sets them down where they stood.
//
// Only sums over the time, so a page that comes late, or draws slowly, sees the same.
import { MOST_SIGNS } from '../motion/signs.ts';
import type { Signs } from '../motion/signs.ts';
import type { Mover } from '../motion/mover.ts';
import type { Vec } from '../motion/pose.ts';
import { clamp, lerp, smooth } from '../ink/maths.ts';
import { colourOf } from '../ink/index.ts';
import type { Colour } from '../ink/colour.ts';
import { halo } from './egg.ts';

type Times = { starts: number; swaps: number; ends: number };
/** Of the time before the change: so much is only wind, before their feet leave the ground. */
const CALM = 0.42;
const TURNS = 6, // round each other, up to the change
  FASTER = 2.6; // how much of that at the end: 1 would be an even pace
const AFTER = 2; // whole turns while it dies down
const HIGH = 0.5; // so far off the ground
const GOLD: Colour = [1, 0.82, 0.36], CREAM: Colour = [1, 0.95, 0.86];

export class Whirl {
  readonly light = halo([1, 0.86, 0.5]);
  /** Between the two, as soon as both are here. */
  centre: Vec | null = null;
  /** 0 to 1: the light between them. */
  shines = 0;
  readonly #who: readonly [string, string];
  readonly #t: Times;
  #from: [Vec, Vec] | null = null; // where they stood
  #burst = false;
  #owed = 0; // leaves that are not whole yet
  #n = 0;

  constructor(who: readonly [string, string], times: Times) {
    this.#who = who;
    this.#t = times;
  }
  is(who: readonly [string, string], { starts, ends }: Times): boolean {
    return who.join() === this.#who.join() && starts === this.#t.starts && ends === this.#t.ends;
  }
  /** One step. False: it is over. */
  blow(time: number, dt: number, find: (id: string) => Mover | undefined, signs: Signs, quiet: boolean): boolean {
    const { starts, swaps, ends } = this.#t, two = this.#who.map(find);
    if (time >= ends) return false;
    const [a, b] = two;
    if (!a || !b) return time < starts; // one of them has gone
    if (time < starts) return true;
    this.#from ??= [a, b].map((m) => ({ x: m.spot.x, y: m.spot.ground, z: m.spot.z })) as [Vec, Vec];
    const [p, q] = this.#from, mid = { x: (p.x + q.x) / 2, y: Math.max(p.y, q.y), z: (p.z + q.z) / 2 }, wide = Math.max(0.35, Math.hypot(p.x - q.x, p.z - q.z) / 2);

    const u = (time - starts) / (swaps - starts), spins = clamp((u - CALM) / (1 - CALM), 0, 1), v = clamp((time - swaps) / (ends - swaps), 0, 1);
    // After the change it goes on just as fast as it was, and comes to rest in whole turns, so everybody ends where they began.
    const slows = (TURNS * FASTER * (ends - swaps)) / ((swaps - starts) * (1 - CALM) * AFTER);
    const turns = v ? TURNS + AFTER * (1 - (1 - v) ** slows) : TURNS * spins ** FASTER;
    const up = v ? 1 - smooth(0.15, 0.95, v) : smooth(0, 0.85, spins), near = wide * lerp(1, 0.66, up);
    const angle = Math.atan2(p.z - q.z, p.x - q.x) + turns * 2 * Math.PI, fast = v ? 1 - v : spins;
    [a, b].forEach((m, i) => {
      const at = angle + i * Math.PI, x = Math.cos(at), z = Math.sin(at), home = this.#from![i];
      // Back at rest they stand exactly on their own spots, also if one stood a little behind the other.
      m.swept = { x: lerp(home.x, mid.x + x * near, up), y: home.y + HIGH * up * (1 + 0.16 * Math.sin(at * 2 + i)), z: lerp(home.z, mid.z + z * near * 0.55, up) };
      if (up < 0.02) m.swept = null;
      // Drawn anew in the middle of it: it has been in the wind all along, and does not fly there from the ground.
      else if (Math.hypot(m.root.x - m.swept.x, m.root.y - m.swept.y) > 0.3) m.root = { ...m.swept };
      const way = -z > 0 ? 1 : -1; // the way it is blown just now
      if (fast > 0.45) m.turn.set(way);
      else if (up > 0.02 && fast > 0.12) m.turn.to(way);
      else m.turn.to(home.x < mid.x ? 1 : -1); // face to face
    });
    this.centre = { x: mid.x, y: mid.y + 0.62 + HIGH * 0.5 * up, z: mid.z };
    this.shines = v ? (1 - v) ** 2 : 0.12 * smooth(0, CALM, u) + 0.88 * spins ** 3;
    this.#paint(time, v);
    if (quiet) return true;

    // The wind itself: leaves in their colours, and sparks between them.
    const colours = [a, b].flatMap(({ record: { colors } }) => [colourOf(colors.main), colourOf(colors.accent)]);
    const wind = v ? 1 - v : 0.12 + 0.88 * smooth(0, 1, u);
    this.#owed += dt * 44 * wind;
    for (; this.#owed >= 1 && signs.list.length < MOST_SIGNS - 45; this.#owed--) {
      const n = this.#n++, at = n * 2.4, ring = wide * (1.25 + 0.55 * ((n * 0.37) % 1)), pace = (0.5 + 2.6 * wind) * ring;
      const from = { x: mid.x + Math.cos(at) * ring, y: mid.y + 1.7 * ((n * 0.61) % 1) * (0.25 + 0.75 * wind), z: mid.z + Math.sin(at) * 0.45 + 0.05 };
      signs.add(n % 3 ? 'leaf' : 'star', from, { vx: -Math.sin(at) * pace, vy: 0.35 + 1.1 * wind, fall: 0.2, size: n % 3 ? 0.04 + 0.018 * (n % 4) : 0.035, life: 0.9 + 0.5 * ((n * 0.23) % 1), color: n % 3 ? colours[n % colours.length] : GOLD });
    }
    if (time >= swaps && !this.#burst) {
      this.#burst = true;
      if (v > 0.2) return true; // that was before anybody looked
      for (let i = 0; i < 40; i++) {
        const at = (i / 40) * 2 * Math.PI, far = 1.3 + 0.9 * ((i * 0.37) % 1);
        signs.add(i % 4 ? 'star' : 'heart', this.centre, { vx: Math.cos(at) * far, vy: Math.sin(at) * far * 0.8 + 0.7, fall: 1.4, size: 0.045 + 0.03 * (i % 3), life: 1.2 + 0.7 * ((i * 0.71) % 1), color: i % 4 ? [GOLD, CREAM, colours[i % colours.length]][i % 3] : undefined });
      }
      for (const m of [a, b]) m.jolt(-1.2);
    }
    return true;
  }
  #paint(time: number, after: number): void {
    const { uMuch, uRays, uTurn } = this.light.material.uniforms, { shines, centre } = this;
    this.light.visible = shines > 0.01;
    this.light.position.set(centre!.x, centre!.y, centre!.z - 0.35);
    // For a blink it is so bright that one does not see how they change.
    const flash = after ? Math.max(0, 1 - after * 5) : clamp((shines - 0.8) / 0.2, 0, 1);
    this.light.position.z = flash > 0.3 ? centre!.z + 0.8 : centre!.z - 0.35;
    uMuch.value = shines * 1.7 + flash * 2.6;
    uRays.value = shines * 0.9;
    uTurn.value = (time - this.#t.starts) / 420; // small numbers: a shader cannot count finely with big ones
    this.light.scale.setScalar(1 + 0.9 * shines + 0.5 * flash);
  }
  /** Lets go of them, and takes its light along. */
  end(find: (id: string) => Mover | undefined): void {
    for (const id of this.#who) {
      const m = find(id);
      if (m?.swept) m.swept = null;
    }
    this.light.geometry.dispose();
    this.light.material.dispose();
    this.light.removeFromParent();
  }
}
