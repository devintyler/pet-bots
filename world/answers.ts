// What happens around a question to a model, which takes about half a minute: meanwhile the one it is about stops to think,
// and an answer that cannot be played when it comes is not thrown away, because it is paid for.
import type { Scene, Situation } from '../shared/scene.ts';
import { catchUp } from '../mind/ready.ts';
import { begin } from './acts.ts';
import { afterOn } from './after.ts';
import { asleep, hatching, walking } from './life.ts';
import type { Kept, Life } from './life.ts';
import { ARRIVAL, situationNow, startScene } from './scenes.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature } from './state.ts';

/** So long an answer waits for you. After that it happens without you, and you may find what it left behind. */
export const KEEP_FOR = 15 * MINUTE;
/** A thought lasts so long, and while no answer is there, comes again after so long. In seconds and ms. */
const THOUGHT = 5, AGAIN = 12 * SECOND;
/** What may be broken off for a thought: nothing is lost with any of these. */
const IDLY: readonly string[] = ['look', 'wait', 'say', 'nod', 'wave', 'laugh', 'inspect', 'sit', 'think', 'attend', 'busy'];

/** A question has gone out. The one it is about is whoever you have just done something with, or else one of them. */
export function questionOut(life: Life, asked: Situation): void {
  const w = life.world, awake = asked.cast.filter((c) => !c.asleep).map((c) => c.who);
  const touched = w.recent.findLast((e) => e.from === 'owner' && w.now - e.when < MINUTE && awake.includes(e.whom ?? e.who!));
  const who = touched ? (touched.whom && awake.includes(touched.whom) ? touched.whom : touched.who!) : awake[w.count.scene % awake.length];
  life.question = who ? { who, next: w.now } : null;
}

/** Called again and again while the question is out: it stops and thinks, as soon as that breaks nothing off. */
export function ponder(life: Life): void {
  const w = life.world, q = life.question;
  if (!q || w.now < q.next || !w.owner.watching) return;
  const c = life.creature(q.who);
  if (!c || !freeToThink(life, c)) return;
  // No model and no picture: the page draws a thought bubble around the dots, and dots make no sound.
  begin(life, c, { do: 'think', words: '…', takes: THOUGHT });
  q.next = w.now + AGAIN;
}
function freeToThink(life: Life, c: Creature): boolean {
  const w = life.world, { now } = w, act = c.act;
  if (c.carried || c.enjoys || c.owed || asleep(c) || c.stance === 'nap' || hatching(c, now) || walking(c, now)) return false;
  if (w.playing || w.opening || w.farewell) return false;
  if (!act) return true;
  // Something that is still to happen within its act, such as a thing changing hands, would not happen.
  if (w.later.some((l) => l.by?.who === c.id && l.by.act === act.act)) return false;
  return act.ends <= now || IDLY.includes(act.do);
}

/** The answer is here: it is played at once if you are looking and nothing else is going on, and is kept otherwise. */
export function answered(life: Life, scene: Scene, asked: Situation, area?: string): void {
  life.question = null;
  life.kept = { scene, asked, area, until: life.world.now + KEEP_FOR };
  if (life.world.owner.watching) play(life, life.kept);
}

/**
 * Looks after a kept answer. When you come back it is played after the few seconds of your greeting; if you do not come
 * in time, it is played without you. It is read against that very moment, and what does not fit any more is dropped.
 */
export function tendKept(life: Life): void {
  const w = life.world, k = life.kept;
  if (!k) return;
  const late = w.now >= k.until;
  if (w.owner.watching) {
    if (w.now - w.owner.since >= ARRIVAL) play(life, k);
    if (late) life.kept = null; // something else went on all this time
  } else if (late) {
    play(life, k);
    life.kept = null;
  }
}
/** Plays it, unless it has to wait: then it stays kept. */
function play(life: Life, k: Kept): void {
  const w = life.world;
  if (w.playing || w.opening || w.farewell || life.night || (afterOn(w) && w.after!.kind !== 'return')) return;
  // What a scene leaves in their heads is kept by the mind, with its reasons. The world needs no copy of it.
  const read = startScene(life, { ...catchUp(k.scene, k.asked, situationNow(life, k.area)), leaves: [] }, { away: !w.owner.watching, area: k.area });
  // Refused for a present that is being opened: that is over in a moment. Refused for what is written: it will not fit later.
  if (read.ok || read.problems[0] !== 'somebody is opening a present') life.kept = null;
}
