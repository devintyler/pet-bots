// A stand-in for the living drawings: soft egg shapes in the creature's colours that follow its acts. It lets the page be
// built and tested before (and without) `draw/`. Nothing else knows about it, so this file can simply be deleted.
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import type { Raycaster } from 'three';
import { LIGHT, colourOf, lightHour, lightLamps } from '../draw/ink/index.ts';
import type { Heard, Stage } from '../shared/drawing.ts';
import type { Act, CreatureNow, EggNow, ThingNow } from '../shared/messages.ts';
import type { Place, Spot } from '../shared/place.ts';
import type { FeelSettings } from '../shared/settings.ts';
import { heightAt, spotBelow } from './ground.ts';

type Doll = {
  kind: 'creature' | 'thing' | 'egg';
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  picture: HTMLCanvasElement;
  height: number;
  at: Vector3; // where its feet are
  side: number; // which way it looks: 1 right, -1 left
  shown: number; // the same, on its way there
  held: Vector3 | null; // in the owner's hand
  by?: string; // held by this creature
  act?: Act;
  arrived?: boolean;
  bump: number; // a springy bit of squash after a touch or a landing
  lies: boolean;
};

export class StandIn implements Stage {
  readonly group = new Group();
  onSound: ((sound: Heard) => void) | null = null;
  #dolls = new Map<string, Doll>();
  #place: Place | null = null;
  #last = 0;

  place(place: Place) {
    this.#place = place;
  }
  creature(c: CreatureNow) {
    const { main, second, accent } = c.record.colors;
    const doll = this.#doll(c.id, 'creature', 0.95 * c.record.body.size * c.record.body.tall, (g) => face(g, main, second, accent, c.record.eyes.count));
    doll.act = undefined;
    doll.side = c.facing === 'right' ? 1 : -1;
    doll.lies = c.stance === 'nap' || c.stance === 'sleep';
    if (!c.carried) this.#put(doll, c.at);
  }
  thing(t: ThingNow) {
    const doll = this.#doll(t.id, 'thing', t.record.size * 2, (g) => blob(g, t.record.layers[0].color, 0.42));
    doll.by = t.heldBy;
    if (t.at) this.#put(doll, t.at);
  }
  egg(e: EggNow) {
    this.#put(this.#doll(e.id, 'egg', 0.6, (g) => (blob(g, e.main, 0.4), dots(g, e.accent))), e.at);
  }
  visitor() {}
  spark() {} // too small to matter here
  hatch(egg: string, creature: CreatureNow) {
    this.gone(egg);
    this.creature(creature);
    this.onSound?.({ what: 'egg-opens', id: egg, strength: 1 });
  }
  whirl() {}
  wrap(id: string, egg: EggNow) {
    this.gone(id);
    this.egg(egg);
  }
  gone(id: string) {
    const doll = this.#dolls.get(id);
    if (!doll) return;
    doll.mesh.removeFromParent();
    doll.mesh.geometry.dispose();
    doll.mesh.material.map?.dispose();
    doll.mesh.material.dispose();
    this.#dolls.delete(id);
  }
  afresh() {
    for (const id of [...this.#dolls.keys()]) this.gone(id);
  }
  act(act: Act) {
    const doll = this.#dolls.get(act.who);
    if (doll) Object.assign(doll, { act, arrived: false });
  }
  feel(_: FeelSettings) {}

  update(now: number) {
    const seconds = Math.min(0.1, Math.max(0, (now - this.#last) / 1000));
    this.#last = now;
    LIGHT.uTime.value = ((now % 3_600_000) / 1000) * 0.7;
    for (const [id, d] of this.#dolls) {
      if (d.kind === 'creature') this.#play(id, d, now);
      const holder = d.by ? this.#dolls.get(d.by) : undefined;
      if (d.held) d.at.copy(d.held).y -= d.height * 0.8;
      else if (holder) d.at.set(holder.at.x + holder.side * 0.3, holder.at.y + holder.height * 0.35, holder.at.z + 0.05);
      d.bump *= Math.exp(-seconds * 6);
      d.shown += (d.side - d.shown) * (1 - Math.exp(-seconds * 9));
      const squash = 1 - 0.25 * d.bump * Math.cos(now / 45);
      // The card flip: turning to the left is the mirror image of turning to the right.
      d.mesh.rotation.y = ((1 - Math.abs(d.shown)) * d.side * Math.PI) / 2;
      d.mesh.scale.set((d.shown < 0 ? -1 : 1) / squash, squash * (d.lies ? 0.6 : 1), 1);
      d.mesh.position.set(d.at.x, d.at.y + (d.height * squash * (d.lies ? 0.6 : 1)) / 2, d.at.z);
    }
  }
  #play(id: string, d: Doll, now: number) {
    const a = d.act;
    if (!a || d.held || now < a.starts) return;
    d.lies = a.do === 'nap' && now >= a.arrives;
    const step = Math.abs(Math.sin(now / 130));
    if (a.path.length && now < a.arrives) {
      const before = d.at.x;
      along(d.at, this.#place!, a.path, (now - a.starts) / (a.arrives - a.starts));
      if (Math.abs(d.at.x - before) > 1e-4) d.side = Math.sign(d.at.x - before);
      d.at.y += step * 0.06;
      return;
    }
    if (d.arrived) return;
    d.arrived = true;
    if (a.path.length) this.#put(d, a.path[a.path.length - 1]);
    if (a.faces) d.side = a.faces === 'right' ? 1 : -1;
    if (!['go', 'wait', 'look', 'attend'].includes(a.do)) d.bump = 1;
    if (a.do === 'land') this.onSound?.({ what: 'land', id, strength: 0.6 });
  }
  #put(d: Doll, spot: Spot) {
    d.at.set(spot.x, this.#place ? heightAt(this.#place, spot) : 0, spot.z);
  }

  where(id: string) {
    const d = this.#dolls.get(id);
    return d ? { middle: d.mesh.position.clone(), height: d.height } : null;
  }
  under(ray: Raycaster) {
    const meshes = [...this.#dolls].map(([id, d]) => Object.assign(d.mesh, { name: id }));
    return ray.intersectObjects(meshes, false)[0]?.object.name ?? null;
  }
  release(id: string) {
    this.carry(id, null);
  }
  carry(id: string, point: Vector3 | null) {
    const d = this.#dolls.get(id);
    if (!d) return;
    if (!point && d.held && this.#place) this.#put(d, spotBelow(this.#place, d.at));
    d.held = point ? point.clone() : null;
    d.by = undefined;
  }
  touch(id: string, how: 'pet' | 'poke', _point: Vector3) {
    const d = this.#dolls.get(id);
    if (d) d.bump = how === 'poke' ? 1 : 0.5;
  }
  light(hour: number, lamps: { at: Vector3; color: string; strength: number }[]) {
    lightHour(hour);
    lightLamps(lamps.map(({ at, color, strength }) => ({ x: at.x, y: at.y, z: at.z, reach: 4.4, color: colourOf(color).map((c) => c * 1.5 * strength) })));
  }
  portrait(id: string) {
    return this.#dolls.get(id)?.picture.toDataURL() ?? null;
  }
  figure() {
    return null;
  }
  dispose() {
    for (const id of [...this.#dolls.keys()]) this.gone(id);
  }

  #doll(id: string, kind: Doll['kind'], height: number, paint: (g: CanvasRenderingContext2D) => void): Doll {
    const known = this.#dolls.get(id);
    if (known) return known;
    const picture = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
    paint(picture.getContext('2d')!);
    const map = new CanvasTexture(picture);
    map.colorSpace = SRGBColorSpace;
    const mesh = new Mesh(new PlaneGeometry(height, height), new MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4, side: 2 }));
    const doll: Doll = { kind, mesh, picture, height, at: new Vector3(), side: 1, shown: 1, held: null, bump: 0, lies: false };
    this.#dolls.set(id, doll);
    this.group.add(mesh);
    return doll;
  }
}

/** Where on the path it is after this part of the way, 0 to 1. Between two patches the height changes too. */
function along(out: Vector3, place: Place, path: Spot[], part: number): void {
  const lengths = path.slice(1).map((b, i) => Math.hypot(b.x - path[i].x, b.z - path[i].z));
  let left = part * lengths.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
  const t = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
  const [a, b] = [path[i], path[i + 1]];
  const [ha, hb] = [heightAt(place, a), heightAt(place, b)];
  out.set(a.x + (b.x - a.x) * t, ha + (hb - ha) * t, a.z + (b.z - a.z) * t);
}

function blob(g: CanvasRenderingContext2D, color: string, wide: number) {
  g.beginPath();
  g.ellipse(64, 66, wide * 128, 58, 0, 0, 7);
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#3a2b33';
  g.stroke();
}
function dots(g: CanvasRenderingContext2D, color: string) {
  g.fillStyle = color;
  for (const [x, y, r] of [[46, 50, 7], [78, 40, 6], [84, 78, 9], [54, 92, 6]]) (g.beginPath(), g.arc(x, y, r, 0, 7), g.fill());
}
function face(g: CanvasRenderingContext2D, main: string, second: string, accent: string, eyes: number) {
  blob(g, main, 0.38);
  g.fillStyle = second;
  (g.beginPath(), g.ellipse(68, 92, 28, 24, 0, 0, 7), g.fill());
  g.fillStyle = accent;
  (g.beginPath(), g.arc(46, 68, 6, 0, 7), g.arc(100, 68, 6, 0, 7), g.fill());
  g.fillStyle = '#2a2030';
  for (let i = 0; i < eyes; i++) (g.beginPath(), g.ellipse(74 + (i - (eyes - 1) / 2) * 30, 52, 7, 10, 0, 0, 7), g.fill());
}
