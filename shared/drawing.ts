// What `draw/` offers and `home/` and `studio/` use: one stage with everybody and everything on it. Only types: the
// drawing itself is `createStage` in draw/stage.ts. (The one list here is the names of the movement sounds.)
//
// The stage has no window, no camera and no clock of its own. Whoever uses it says what time it is, so a studio can draw
// a minute of life in a second, and the same news always gives the same pictures.
import type { Group, Raycaster, Vector3 } from 'three';
import type { CreatureRecord } from './creature.ts';
import type { Act, CreatureNow, EggNow, ThingNow } from './messages.ts';
import type { Place, Spot } from './place.ts';
import type { SparkNow } from './shop.ts';
import type { FeelSettings } from './settings.ts';
import type { VisitorNow } from './visitor.ts';

export type Stage = {
  /** Add this to a three.js scene. */
  readonly group: Group;

  // ---- told by the news (see messages.ts) ----
  place(place: Place): void; // for the heights of the ground
  creature(now: CreatureNow): void; // new, or changed
  thing(now: ThingNow): void;
  egg(now: EggNow): void;
  visitor(now: VisitorNow): void; // has come, or flies on
  spark(now: SparkNow): void; // somebody has left one behind; `gone` when it has been taken
  hatch(egg: string, creature: CreatureNow, when: number): void;
  /** It wraps itself up: it shrinks away among leaves and light, and the egg grows in its place. */
  wrap(id: string, egg: EggNow, when: number): void;
  /** Two of them draw together and spin round each other, faster and faster, and stand apart again at the end. `creature` changes them meanwhile. */
  whirl(who: readonly [string, string], times: { starts: number; swaps: number; ends: number }): void;
  gone(id: string): void; // a creature walks on a little and fades; anything else is away at once
  /** Forgets everybody and everything at once, without goodbyes. The news that follow say who is here now, and where. */
  afresh(): void;
  act(act: Act): void; // begins at `act.starts`, which may still be ahead. A page that comes late joins in the middle
  feel(settings: FeelSettings): void;

  /** Moves everything to this moment: milliseconds of the server's clock. A long gap (a hidden page) is skipped over. */
  update(now: number): void;

  // ---- for the camera, bubbles and touch ----
  /** The middle of its body, or of the thing, egg or visitor, and how tall it is. Null if it is not here. */
  where(id: string): { middle: Vector3; height: number; half?: number } | null; // half: half its width, of a creature
  /** What lies under the finger. */
  under(ray: Raycaster): string | null;
  /** The owner holds it here; it dangles and looks about. Null lets go of it: it falls until the act `land` comes. */
  carry(id: string, point: Vector3 | null, over?: Spot | null): void; // `over`: where it would land, to show it on the ground
  /**
   * The owner lets go of a thing: it flies on with this `speed`, falls, bounces as much as it is bouncy, and comes to rest at
   * this spot. The news that say the same change nothing any more.
   */
  release(id: string, speed: Vector3, at: Spot): void;
  /** Answers a touch at once, before the server has heard of it. */
  touch(id: string, how: Touch, point: Vector3): void;
  /**
   * How much of a creature is seen, besides its own fading at a portal (1 all of it, 0 none): for a page that shows only a
   * part of a place, such as one room of the old tree opened, the rest black (home/tree/visit.ts). 1 by default.
   */
  dim(id: string, seen: number): void;
  /** Points of light, such as lanterns, and the hour of the day, 0 to 24. */
  light(hour: number, lamps: { at: Vector3; color: string; strength: number }[]): void;
  /** A small picture for a bubble or a list. It may be null for a moment, until it has been drawn. */
  portrait(id: string, pixels: number): string | null;
  /** The whole of somebody with this record, who need not be here: for a wardrobe. */
  figure(record: CreatureRecord, pixels: number): string | null;

  /** Set this to hear what makes a sound, at the moment it is seen. Voices are not here: they come from `act.words`. */
  onSound: ((sound: Heard) => void) | null;
  /** Set this to say where a thing that a creature puts away belongs (it flies there); null: down onto whoever keeps it. */
  awayTo: ((now: ThingNow, from: { x: number; y: number; z: number }) => { x: number; y: number; z: number } | null) | null;
  /** Is this thing still flying to where it is put away? */
  flying(id: string): boolean;
  dispose(): void;
};

/**
 * How the owner's hand touches somebody. `struggle`: held by a hand it does not know yet, it squirms and kicks for about half a
 * second (the page then lets it pop free). A movement of its own, for anything that wants to wriggle out of something.
 * `hold`: your finger has rested on it and has hold of it now: it perks up. Petting or picking up may follow.
 * `scorch`: it has come too near a fire: little flames and a "!" over it, a hop, a fizz (the world has it run out of the way).
 */
export type Touch = 'hold' | 'pet' | 'poke' | 'brush' | 'struggle' | 'scorch';
/** The sounds of how somebody moves (home/move-sounds.ts). */
export const MOVEMENTS = ['flap', 'flutter', 'dance', 'shake', 'stomp', 'tap', 'tiptoe', 'thud', 'slide', 'drift', 'sit', 'flop', 'roll', 'huff', 'sigh', 'yawn', 'sneeze', 'sniff', 'giggle', 'clap', 'purr', 'squish', 'bump', 'squeeze', 'heart', 'sparkle', 'ask', 'bang', 'jiggle', 'wriggle', 'pop', 'sizzle'] as const;
export type Movement = (typeof MOVEMENTS)[number];
export type Heard = {
  what: 'step' | 'hop' | 'land' | 'turn' | 'thing-hits' | 'thing-taken' | 'egg-moves' | 'egg-cracks' | 'egg-opens' | 'newcomer' | 'splash' | 'leaves' | 'croak' | 'portal' | 'chime' | 'munch' | 'foam' | 'brush' | 'spark' | 'clean' | 'beat' | Movement; // beat: a landing on a beat of a rhythm (heart 8); `id` 'finger' is your tap on the drum
  id: string;
  strength: number; // 0 to 1
};
