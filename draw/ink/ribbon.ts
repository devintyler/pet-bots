// A ribbon is a bendable axis. Every shape hangs on one: bend the ribbon, and the shape bends with it.
// It has a few joints, which are what moves, and a smooth curve through them, cut into SEGMENTS pieces.
import { DEG, clamp, lerp } from './maths.ts';

export const SEGMENTS = 12;
export type Place2D = { x: number; y: number; angle: number }; // angle: which way the ribbon runs there, 0 = up

export class Ribbon {
  readonly length: number;
  readonly joints: number; // joint 0 is the root, joint `joints` the tip
  // the joints: where they are, and how fast they go
  readonly px: Float32Array;
  readonly py: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  // the smooth curve: its points, the direction to its right-hand side, and how wide the shape is there
  readonly cx = new Float32Array(SEGMENTS + 1);
  readonly cy = new Float32Array(SEGMENTS + 1);
  readonly nx = new Float32Array(SEGMENTS + 1);
  readonly ny = new Float32Array(SEGMENTS + 1);
  readonly wide = new Float32Array(SEGMENTS + 1).fill(1);

  constructor(length: number, joints = 1) {
    this.length = length;
    this.joints = joints;
    this.px = new Float32Array(joints + 1);
    this.py = new Float32Array(joints + 1);
    this.vx = new Float32Array(joints + 1);
    this.vy = new Float32Array(joints + 1);
  }

  /** Works out the smooth curve through the joints. */
  smooth(): this {
    const { px, py, joints: K, cx, cy, nx, ny } = this;
    for (let s = 0; s <= SEGMENTS; s++) {
      const u = (s / SEGMENTS) * K,
        i = Math.min(K - 1, u | 0),
        t = u - i,
        t2 = t * t,
        t3 = t2 * t;
      const bx = px[i],
        by = py[i],
        ex = px[i + 1],
        ey = py[i + 1];
      // the neighbours decide how the curve leaves and arrives; at the ends they are imagined
      const ax = i ? px[i - 1] : 2 * bx - ex,
        ay = i ? py[i - 1] : 2 * by - ey,
        dx = i + 2 <= K ? px[i + 2] : 2 * ex - bx,
        dy = i + 2 <= K ? py[i + 2] : 2 * ey - by;
      cx[s] = 0.5 * (2 * bx + (ex - ax) * t + (2 * ax - 5 * bx + 4 * ex - dx) * t2 + (3 * bx - ax - 3 * ex + dx) * t3);
      cy[s] = 0.5 * (2 * by + (ey - ay) * t + (2 * ay - 5 * by + 4 * ey - dy) * t2 + (3 * by - ay - 3 * ey + dy) * t3);
      const tx = ex - ax + 2 * (2 * ax - 5 * bx + 4 * ex - dx) * t + 3 * (3 * bx - ax - 3 * ex + dx) * t2,
        ty = ey - ay + 2 * (2 * ay - 5 * by + 4 * ey - dy) * t + 3 * (3 * by - ay - 3 * ey + dy) * t2;
      const l = Math.hypot(tx, ty) || 1;
      nx[s] = ty / l;
      ny[s] = -tx / l;
    }
    return this;
  }
  /** Evens out the directions, so that something wide folds softly and does not crease. */
  soften(): void {
    const { nx, ny } = this;
    for (let round = 0; round < 3; round++)
      for (let s = 1; s < SEGMENTS; s++) {
        const x = nx[s - 1] + 2 * nx[s] + nx[s + 1],
          y = ny[s - 1] + 2 * ny[s] + ny[s + 1],
          l = Math.hypot(x, y) || 1;
        nx[s] = x / l;
        ny[s] = y / l;
      }
  }
  /** Lays it straight or evenly curled, for things without springs. Degrees; 0 is up. */
  lay(x: number, y: number, lean = 0, curl = 0): this {
    const { px, py, joints } = this;
    const piece = this.length / joints;
    let a = lean * DEG;
    px[0] = x;
    py[0] = y;
    for (let i = 1; i <= joints; i++, a += (curl * DEG) / joints) {
      px[i] = px[i - 1] + Math.sin(a) * piece;
      py[i] = py[i - 1] + Math.cos(a) * piece;
    }
    return this.smooth();
  }
  /** A bow from one point to another, pulled towards a third. Arms and legs are made this way. */
  bow(x0: number, y0: number, pullX: number, pullY: number, x1: number, y1: number, wide: number): void {
    for (let s = 0; s <= SEGMENTS; s++) {
      const t = s / SEGMENTS,
        a = (1 - t) * (1 - t),
        b = 2 * t * (1 - t),
        c = t * t;
      this.cx[s] = a * x0 + b * pullX + c * x1;
      this.cy[s] = a * y0 + b * pullY + c * y1;
      const dx = (1 - t) * (pullX - x0) + t * (x1 - pullX),
        dy = (1 - t) * (pullY - y0) + t * (y1 - pullY),
        l = Math.hypot(dx, dy) || 1;
      this.nx[s] = -dy / l;
      this.ny[s] = dx / l;
      this.wide[s] = wide;
    }
  }
  /** Where a point of the shape, drawn at (x, y) while the ribbon was straight, has gone. */
  at(x: number, y: number, out: Place2D = { x: 0, y: 0, angle: 0 }): Place2D {
    const u = clamp((y / this.length) * SEGMENTS, -SEGMENTS, 2 * SEGMENTS),
      i = clamp(Math.floor(u), 0, SEGMENTS - 1),
      t = u - i,
      k = clamp(t, 0, 1);
    const nx = lerp(this.nx[i], this.nx[i + 1], k),
      ny = lerp(this.ny[i], this.ny[i + 1], k),
      w = lerp(this.wide[i], this.wide[i + 1], k);
    out.x = lerp(this.cx[i], this.cx[i + 1], t) + nx * x * w;
    out.y = lerp(this.cy[i], this.cy[i + 1], t) + ny * x * w;
    out.angle = Math.atan2(-ny, nx);
    return out;
  }
}
