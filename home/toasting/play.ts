// Toasting a marshmallow, in the game: what the world says is being toasted (`room.toasting`, world/toasting.ts) played on the
// game's own stage, by the steps of shared/toasting.ts and the versions the owner picked. The world keeps the toaster and the
// friend sitting meanwhile; this adds the stick and marshmallow (stick.ts), the creatures' marshmallow moves (moves.ts), their
// words as the game's own bubbles (so the marker at the side of the screen shows one that is out of sight), and the sounds
// (noises.ts, and the game's). A page that comes in late joins in the middle. The owner's tap on the flame of one toasting
// alone is told to the world (`help-toast`), which decides; the page puffs at once.
import { setHidden } from '../ui/arrange.ts';
import * as THREE from 'three';
import type { Act } from '../../shared/messages.ts';
import type { ItemRecord } from '../../shared/item.ts';
import { PICKED, stepsOf, tapWindow, plan } from '../../shared/toasting.ts';
import type { Pose, Step, ToastNow } from '../../shared/toasting.ts';
import { fireAt } from '../../shared/tree.ts';
import type { LivingStage } from '../../draw/stage.ts';
import type { Mover } from '../../draw/motion/mover.ts';
import type { Bubbles } from '../bubbles.ts';
import type { Sounds } from '../sounds.ts';
import { install, wordsFor } from './moves.ts';
import { Noises } from './noises.ts';
import { Stick } from './stick.ts';

/** A small stick in the hands, so that they close round something; the long one is drawn through them (stick.ts). */
const GRIP: ItemRecord = { name: 'Stick', note: 'For toasting.', size: 0.1, layers: [{ form: 'stick', w: 0.3, h: 1, x: 0, y: 0, rot: 70, color: '#8a5a34', surface: 'wood' }], bounce: 0.2, rolls: false, floats: false, light: undefined, sound: 'none', food: undefined };
/** How late a step may be and still be played as it comes; older ones only set how things are (a page that came in late). */
const LATE = 1.2;
const ACTS = 1_000_000_000; // the numbers of this page's own acts, far from the world's

type Deps = {
  stage: LivingStage;
  toasting: () => readonly ToastNow[];
  /** The world's clock, in ms. */
  now: () => number;
  bubbles: Bubbles;
  sounds: Sounds;
  /** Is this creature in the part of the place that is shown? Only then is it heard. */
  here: (id: string) => boolean;
  /** Is the inside of the tree shown, and may this page act? Then a tap on the flame helps. */
  mayHelp: () => boolean;
  tell: (say: { kind: 'help-toast'; who: string }) => void;
  rooms: () => number;
  camera: THREE.Camera;
  canvas: HTMLCanvasElement;
  layer: HTMLElement; // for the line that asks for your tap
};

class Toast {
  readonly stick = new Stick(PICKED);
  steps: Step[];
  next = 0; // the first step not played yet
  pose: Pose = 'rest';
  grip: string;
  rescued: number | undefined;
  bites = 0;
  readonly t: ToastNow;
  constructor(t: ToastNow) {
    this.t = t;
    this.steps = stepsOf(t);
    this.rescued = t.rescued;
    this.grip = `toast-grip-${t.who}`;
  }
}

export class Toasts {
  readonly group = new THREE.Group(); // what falls into the fire, smoke above it: in the world
  readonly noises = new Noises();
  #d: Deps;
  #playing = new Map<string, Toast>(); // by `who starts`
  #acts = ACTS;
  #ask: HTMLElement;
  #ray = new THREE.Raycaster();
  lastTap = ''; // for scripts: whose flame was tapped last

  constructor(d: Deps) {
    this.#d = d;
    this.noises.kind = PICKED.sound;
    this.#ask = d.layer.appendChild(Object.assign(document.createElement('div'), { className: 'toast-help', textContent: 'Tap the flame to help!', hidden: true }));
    install({
      choices: () => PICKED,
      marsh: (m) => this.#of(m)?.stick.point.clone() ?? null,
      tip: (m) => this.#of(m)?.stick.point.clone() ?? null,
      toasted: (m) => this.#of(m)?.stick.toasted ?? 0,
      mouth: (m) => m.plan === 'quad',
      cue: (what, m, strength) => {
        const id = this.#idOf(m);
        if (!id || !this.#d.here(id)) return;
        const voice = this.#record(id)?.voice;
        if (what === 'blow') this.noises.blow(strength, this.#playingAs(id) === 'friend' ? 0.8 : 1.1);
        else if (what === 'big-blow') this.noises.bigBlow();
        else if (what === 'fan') this.noises.fan();
        else if (what === 'gulp') this.noises.gulp();
        else if (voice && what === 'hum') this.#d.sounds.say('mmm', voice, 'happy', { side: 0, near: 0.7 }, id);
        else if (voice && what === 'yuck') this.#d.sounds.say('bleh!', voice, 'sad', { side: 0, near: 0.8 }, id);
      },
    });
  }

  #actor(id: string) {
    return this.#d.stage.parts().actors.find((a) => a.id === id);
  }
  #idOf(m: Mover): string | undefined {
    return this.#d.stage.parts().actors.find((a) => a.mover === m)?.id;
  }
  #record(id: string) {
    return this.#actor(id)?.mover.record;
  }
  /** The marshmallow this one toasts, or watches. */
  #of(m: Mover): Toast | undefined {
    const id = this.#idOf(m);
    return [...this.#playing.values()].find((p) => p.t.who === id || p.t.friend === id);
  }
  #playingAs(id: string): 'toaster' | 'friend' | null {
    for (const p of this.#playing.values()) if (p.t.who === id) return 'toaster'; else if (p.t.friend === id) return 'friend';
    return null;
  }

  /** Every frame, after the stage has moved and before the picture is drawn. `seconds`: since the last frame. */
  update(seconds: number): void {
    const d = this.#d, now = d.now(), told = d.toasting();
    // what is over (or was broken off) goes; what is new begins
    for (const [key, p] of this.#playing) if (!told.some((t) => `${t.who} ${t.starts}` === key)) this.#end(key, p);
    for (const t of told) {
      const key = `${t.who} ${t.starts}`;
      let p = this.#playing.get(key);
      if (!p) this.#playing.set(key, (p = this.#begin(t)));
      if (t.rescued !== p.rescued) this.#rescued(p, t);
    }
    let asking: { x: number; y: number } | null = null;
    this.noises.wake(d.sounds.forTree);
    let heat = 0, flame = 0, toasted = 0;
    for (const p of this.#playing.values()) {
      const time = (now - p.t.starts) / 1000;
      if (time < 0) continue;
      while (p.next < p.steps.length && p.steps[p.next].at <= time) this.#play(p, p.steps[p.next++], time);
      const actor = this.#actor(p.t.who), grip = d.stage.parts().props.find((q) => q.id === p.grip)?.view.drawing.mesh ?? null;
      if (!actor) continue;
      const mouth = actor.mover.plan === 'quad';
      if (mouth || grip) p.stick.update(seconds, { m: actor.mover, group: actor.view.group, grip, extra: this.group, fire: fireAt(Math.max(1, d.rooms())), camera: d.camera });
      if (d.here(p.t.who)) {
        heat = Math.max(heat, p.pose === 'over' && p.stick.on ? 1 : 0);
        flame = Math.max(flame, p.stick.on ? p.stick.burning : 0);
        toasted = Math.max(toasted, p.stick.toasted);
      }
      const window = !p.t.friend && p.rescued === undefined ? tapWindow(plan(p.t.ending, false, PICKED)) : null;
      if (window && time >= window.from && time < window.to && d.mayHelp() && d.here(p.t.who)) asking = this.#screen(p.stick.point);
    }
    this.#heat += (heat - this.#heat) * (1 - Math.exp(-seconds * 2.5));
    this.noises.update({ heat: this.#heat, toasted, flame });
    setHidden(this.#ask, !asking);
    if (asking) this.#ask.style.transform = `translate(${asking.x.toFixed(0)}px, ${(asking.y - 70).toFixed(0)}px) translate(-50%, -100%)`;
  }
  #heat = 0;

  #begin(t: ToastNow): Toast {
    const p = new Toast(t), actor = this.#actor(t.who);
    if (actor && actor.mover.plan !== 'quad') this.#d.stage.thing({ id: p.grip, record: GRIP, heldBy: t.who });
    return p;
  }
  #end(key: string, p: Toast): void {
    this.#playing.delete(key);
    this.#d.stage.gone(p.grip);
    p.stick.away();
    for (const mesh of p.stick.meshes()) mesh.removeFromParent(); // over, or broken off: nothing of it is left (I51)
  }
  /** The owner's tap was taken: from now on it ends as a rescue. */
  #rescued(p: Toast, t: ToastNow): void {
    p.rescued = t.rescued;
    const at = ((t.rescued ?? 0) - t.starts) / 1000;
    p.steps = stepsOf(t);
    p.next = p.steps.findIndex((s) => s.at >= at);
    if (p.next < 0) p.next = p.steps.length;
  }

  /** One step of the story, as it comes or, late, only for how things are now. */
  #play(p: Toast, s: Step, time: number): void {
    const d = this.#d, late = time - s.at > LATE, gone = time - s.at, heard = !late && d.here(p.t.who);
    const rest = (seconds: number) => Math.max(0, seconds - gone);
    switch (s.do) {
      case 'appear':
        p.stick.appear();
        if (heard) this.noises.appear();
        break;
      case 'pose':
        p.pose = s.pose;
        p.stick.pose(s.pose, rest(s.seconds));
        break;
      case 'move': {
        const who = s.who === 'friend' ? p.t.friend : p.t.who;
        if (!who || rest(s.seconds) <= 0.2) break;
        const now = d.now();
        d.stage.act({ act: ++this.#acts, who, do: 'wait', words: wordsFor(s.move), path: [], works: true, starts: now, arrives: now, ends: now + rest(s.seconds) * 1000 } as Act);
        break;
      }
      case 'toast':
        p.stick.toast(s.to, rest(s.seconds));
        break;
      case 'turn':
        if (!late) p.stick.turn();
        break;
      case 'golden':
        if (heard) this.noises.golden();
        break;
      case 'catch':
        if (heard) this.noises.catch();
        break;
      case 'flame':
        p.stick.flameTo(s.to, rest(s.seconds));
        break;
      case 'out':
        p.stick.out();
        if (heard) this.noises.out();
        break;
      case 'drop':
        p.stick.drop();
        p.stick.onLand = () => d.here(p.t.who) && this.noises.splash();
        break;
      case 'lick':
        p.stick.lick();
        break;
      case 'bite':
        p.stick.bite(s.left);
        if (p.bites++ === 0 && p.t.ending === 'golden' && p.rescued === undefined) p.stick.faceBit(true);
        break;
      case 'say': {
        const who = s.who === 'friend' ? p.t.friend : p.t.who;
        if (!who || late) break;
        const now = d.now();
        d.bubbles.act({ act: ++this.#acts, who, do: 'say', words: s.words, feel: s.feel, path: [], starts: now, arrives: now, ends: now + 1600, works: true } as Act);
        break;
      }
      case 'end':
        p.stick.away();
        break;
      default:
        break;
    }
  }

  /** A tap on the screen (CSS pixels from its top left): on the flame or marshmallow of one toasting alone? Then it helps. */
  tap(x: number, y: number): boolean {
    const d = this.#d;
    if (!d.mayHelp()) return false;
    const r = d.canvas.getBoundingClientRect();
    this.#ray.setFromCamera(new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1), d.camera);
    for (const p of this.#playing.values()) {
      const time = (d.now() - p.t.starts) / 1000, window = !p.t.friend && p.rescued === undefined ? tapWindow(plan(p.t.ending, false, PICKED)) : null;
      if (!window || time < window.from || time >= window.to || !d.here(p.t.who)) continue;
      const hitMarsh = p.stick.marsh.mesh.visible && this.#ray.intersectObject(p.stick.marsh.mesh, false).length > 0;
      const hit = p.stick.flame.visible ? this.#ray.intersectObject(p.stick.flame, false)[0] : undefined;
      if (!hitMarsh && !(hit?.uv && Math.abs(hit.uv.x - 0.5) < 0.3 && hit.uv.y < 0.75)) continue;
      // a puff from the finger, at once; the world says whether it worked
      const m = this.#actor(p.t.who)?.mover, at = p.stick.point;
      if (m) for (let i = 0; i < 8; i++) m.around.signs.add('puff', { x: at.x + 0.35, y: at.y - 0.25, z: at.z + 0.3 }, { vx: -0.7 + (Math.random() - 0.5) * 0.3, vy: 0.5 + (Math.random() - 0.5) * 0.3, size: 0.04 + 0.03 * Math.random(), life: 0.5, delay: i * 0.03, color: [0.97, 0.97, 1] });
      this.noises.finger();
      d.tell({ kind: 'help-toast', who: p.t.who });
      this.lastTap = p.t.who;
      return true;
    }
    return false;
  }
  /** For scripts that try it in a browser: where each flame one may tap is on the screen now. Nothing in the page uses it. */
  flames(): { who: string; x: number; y: number }[] {
    const now = this.#d.now();
    return [...this.#playing.values()].flatMap((p) => {
      const time = (now - p.t.starts) / 1000, window = !p.t.friend && p.rescued === undefined ? tapWindow(plan(p.t.ending, false, PICKED)) : null;
      return window && time >= window.from && time < window.to ? [{ who: p.t.who, ...this.#screen(p.stick.point) }] : [];
    });
  }
  #screen(p: THREE.Vector3): { x: number; y: number } {
    const q = p.clone().project(this.#d.camera), r = this.#d.canvas;
    return { x: ((q.x + 1) / 2) * r.clientWidth, y: ((1 - q.y) / 2) * r.clientHeight };
  }
}

