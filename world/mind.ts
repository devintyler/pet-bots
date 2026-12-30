// What a creature at nine hearts has on its mind (heart 9: "you see what it thinks"). Read from what the game already knows:
// its plan, its wish, its quarrel, its feeling. Nothing here is made up, and nothing is changed: it only looks.
//
// One thought at a time, the most pressing first:
//   the end of its ninth heart's moment: you (its very first thought)   in your hand, or stroked: you
//   jealous of the one your hand was on; cross with whom it fell out with; you were away so long (with a tear)
//   the thing it asked you to throw; you are back and it has not greeted you yet; it is sad
//   what it is doing or setting out to do: making something, going somewhere, busy with somebody or something
//   its wish, the thing out of the shop it would love; it longs to be stroked; sleepy; and otherwise, fond of you: you, or now
//   and then one of the answers you gave to its questions (I44)
//
// The page is told only when it changes (`Minds`), and a thought stays at least HOLD so that it can be seen at all.
import type { OnMind, MindNow } from '../shared/mind.ts';
import { THOUGHTS_FROM } from '../shared/mind.ts';
import type { Life } from './life.ts';
import { asleep, hatching } from './life.ts';
import type { Creature, Step } from './state.ts';
import { SECOND } from './state.ts';
import { isLonely, yourHearts } from './bonds.ts';
import { aimFrom } from './aims.ts';
import { wantShown } from './wants.ts';
import { DREAM } from '../shared/together.ts';
import { MOMENT } from './moment.ts';
import { inMind } from './questions.ts';
import { dice } from './luck.ts';

/** A thought is shown at least this long before another takes its place, unless it is about you or its quarrel. */
export const HOLD = 4 * SECOND;
/** With nothing else on its mind it thinks of you, or of something you told it, for spells of this long (I44): never a flicker. */
const MUSING = 45 * SECOND;
/** About so many of those spells are of something you told it. */
const TOLD = 0.35;
/** Below this its energy reads as sleepy. */
const SLEEPY = 0.18;
/** These are said to you, not about anything: they tell nothing of what it has in mind. */
const SAYS_NOTHING: readonly string[] = ['look', 'wait', 'nod', 'wave', 'laugh', 'say', 'think', 'refuse', 'sit', 'stand'];

export const thinksVisibly = (c: Creature): boolean => yourHearts(c) >= THOUGHTS_FROM;

/** What `c` has on its mind at this moment, or nothing to show. */
export function mindOf(life: Life, c: Creature): OnMind | undefined {
  const w = life.world, now = w.now;
  if (hatching(c, now) || asleep(c) || w.farewell?.who === c.id) return undefined; // asleep it dreams instead (dreams.ts)
  const besides = crossWith(life, c);
  const plus = (m: OnMind): OnMind => (besides && besides !== m.of && m.kind !== 'cross' && m.kind !== 'jealous' ? { ...m, cross: besides } : m);

  // The end of the moment of its ninth heart: it looks at you, and its first thought rises: you.
  if (c.plan?.idea === MOMENT && Math.floor(yourHearts(c)) === THOUGHTS_FROM && !c.plan.steps.length) return { kind: 'you', mark: 'love', moment: true };
  if (c.carried || c.enjoys) return plus({ kind: 'you', mark: 'love' });
  if (c.upset?.why === 'jealous' && c.upset.of) return { kind: 'jealous', of: c.upset.of };
  if (c.upset?.why === 'fell out' && c.upset.of) return { kind: 'cross', of: c.upset.of, mark: 'no' };
  if (c.upset?.why === 'left alone') return plus({ kind: 'missed you', mark: 'sad' });
  if (c.invites && life.thing(c.invites.thing)) return plus({ kind: 'throw', of: c.invites.thing });
  if (c.missed) return plus({ kind: 'missed you', mark: 'love' });
  if (c.low) return plus({ kind: 'low', mark: 'sad', ...(c.low.by && life.creature(c.low.by) && { of: c.low.by }) });

  const doing = planned(life, c);
  if (doing) return plus(doing);
  const wish = c.wish && life.thing(c.wish.thing)?.in === DREAM ? c.wish.thing : undefined;
  if (wish) return plus({ kind: 'wish', of: wish });
  const wants = wantShown(w, c);
  if (wants) return plus({ kind: 'wants', of: wants });
  if (isLonely(c)) return plus({ kind: 'missed you', mark: 'sad' });
  if (c.mood.energy < SLEEPY) return plus({ kind: 'sleepy' });
  if (besides) return { kind: 'cross', of: besides, mark: 'no' };
  return musing(life, c); // nine hearts: when nothing else is on its mind, you are, or what you told it
}

/** Nothing else on its mind: you; or, for a spell now and then, one of your answers to its questions (I44). */
function musing(life: Life, c: Creature): OnMind {
  const w = life.world, there = (id: string) => !!life.creature(id) || !!life.thing(id) || w.place.points.some((p) => p.id === id);
  const told = inMind(c, w.now).filter((a) => (a.pick.id ? there(a.pick.id) : !!a.pick.sign));
  const roll = dice(`${c.id} musing ${Math.floor(w.now / MUSING)}`); // the same all through a spell, whenever it is asked
  if (!told.length || roll() >= TOLD) return { kind: 'you', mark: 'love' };
  const { pick } = told[Math.floor(roll() * told.length)];
  return { kind: 'told', ...(pick.id ? { of: pick.id } : { sign: pick.sign }), mark: 'love' };
}

/** What it is doing, or about to do: the act under way, or else the next step of its plan. */
function planned(life: Life, c: Creature): OnMind | undefined {
  const now = life.world.now, act = c.act && c.act.ends > now ? c.act : null;
  const busy = act && c.doing?.act === act.act ? c.doing.step : undefined;
  const next = c.plan?.steps[0];
  const making = [busy, next].find((s) => s?.do === 'make');
  if (making) return { kind: 'make', sign: 'make', ...(making.meant && life.creature(making.meant) && { of: making.meant }) };
  // Under way: where it goes and what for. Standing: what it is about to set out for, or what it is busy with right now.
  const walking = act && act.path.length > 0 && now < act.arrives;
  const step: Step | undefined = walking ? (busy ?? { do: 'go', to: act.to }) : act && !SAYS_NOTHING.includes(act.do) ? (busy ?? { do: act.do as Step['do'], to: act.to, about: act.about }) : next;
  if (!step || SAYS_NOTHING.includes(step.do)) return undefined;
  const aim = aimFrom(life, c, step, 'habit', walking || step !== next ? (c.plan?.steps ?? []) : undefined);
  if (!aim) return undefined;
  if (aim.to && c.wish?.thing === aim.to) return { kind: 'wish', of: aim.to, ...(aim.sign && { sign: aim.sign }) };
  const kind = step.do === 'go' || walking ? 'go' : 'with';
  if (kind === 'go' && aim.to && aim.sign === 'stroll') return { kind, of: aim.to };
  return { kind, ...(aim.to && { of: aim.to }), ...(aim.sign && { sign: aim.sign }) };
}

/** Whom it is cross with: its own grudge, or somebody's against it. */
function crossWith(life: Life, c: Creature): string | undefined {
  const w = life.world, now = w.now;
  if (c.sore && c.sore.until > now && life.creature(c.sore.who)) return c.sore.who;
  return w.creatures.find((o) => o.sore?.who === c.id && o.sore.until > now)?.id;
}

/**
 * What the pages were last told, for each one at nine hearts; and what to tell them now. A thought that is not about you or a quarrel
 * waits until the one before has been there HOLD, so that a busy creature does not flicker.
 */
export class Minds {
  #told = new Map<string, { text: string; since: number }>();

  /** Everybody's thought as it stands, for the welcome. */
  now(life: Life): MindNow[] {
    return life.world.creatures.filter(thinksVisibly).slice(0, 12).flatMap((c) => {
      const mind = this.#told.has(c.id) ? this.#last(c.id) : mindOf(life, c);
      return mind ? [{ who: c.id, mind }] : [];
    });
  }
  #last(who: string): OnMind | undefined {
    const t = this.#told.get(who)?.text;
    return t ? (JSON.parse(t) as OnMind) : undefined;
  }
  /** Tells the pages of every thought that has changed (news `mind`). */
  update(life: Life): void {
    const now = life.world.now;
    for (const c of life.world.creatures) {
      const told = this.#told.get(c.id);
      const mind = thinksVisibly(c) ? mindOf(life, c) : undefined;
      const text = mind ? JSON.stringify(mind) : '';
      if (text === (told?.text ?? '')) continue;
      const urgent = !mind || ['you', 'missed you', 'jealous', 'cross', 'throw'].includes(mind.kind);
      if (told && !urgent && now - told.since < HOLD) continue;
      this.#told.set(c.id, { text, since: now });
      life.tell({ kind: 'mind', who: c.id, ...(mind && { mind }) });
    }
    for (const who of this.#told.keys()) if (!life.creature(who)) this.#told.delete(who);
  }
}
