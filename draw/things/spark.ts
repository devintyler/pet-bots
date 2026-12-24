// A spark that a happy creature has left behind: a small golden star that hangs over the ground, turns and breathes.
import { must } from '../../shared/check.ts';
import { ItemRecord } from '../../shared/item.ts';
import type { SparkNow } from '../../shared/shop.ts';
import { ItemDrawing } from './item.ts';

const STAR = must(ItemRecord, { name: 'Spark', size: 0.1, light: '#ffd76a', layers: [{ form: 'star', w: 1.2, color: '#ffa81f', surface: 'glaze' }, { form: 'star', w: 0.6, color: '#ffe48a', surface: 'glow' }] }, 'a spark');
const COMES = 0.6; // seconds in which it pops up

export class Spark {
  readonly now: SparkNow;
  readonly spot: { x: number; z: number; ground: number };
  readonly view = new ItemDrawing(STAR);
  #age: number;
  /** `quietly`: it was here already. */
  constructor(now: SparkNow, spot: Spark['spot'], quietly: boolean) {
    this.now = now;
    this.spot = spot;
    this.#age = quietly ? COMES : 0;
  }
  get at() {
    const { x, z, ground } = this.spot, up = Math.min(1, this.#age / COMES);
    return { x, y: ground + 0.05 + 0.17 * up + Math.sin(this.#age * 1.7 + x * 5) * 0.03 + Math.sin(up * Math.PI) * 0.25, z };
  }
  tick(dt: number): void {
    this.#age += dt;
  }
  show(): void {
    const { mesh } = this.view.drawing, { x, y, z } = this.at, up = Math.min(1, this.#age / COMES), t = this.#age * 1.7 + x * 3;
    mesh.position.set(x, y, z + 0.03);
    mesh.rotation.z = Math.sin(t * 0.7) * 0.25;
    mesh.scale.setScalar(Math.max(0.01, up * (1 + 0.09 * Math.sin(t * 1.9))));
    this.view.show(1);
  }
}
