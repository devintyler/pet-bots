// One line that you say to them. At once, without a model, the one spoken to looks up and answers in its own way; then a
// scene is asked for that hears the line. The line is kept only until that scene, never in the log, and nobody else's page
// hears of it. So many a day (`world.saying`).
import type { Answer, SayingNow } from '../shared/messages.ts';
import { areaAt } from '../shared/place.ts';
import { asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { weighted } from './luck.ts';
import { soon } from './pace.ts';
import { askSaid } from './scenes.ts';
import { DAY, MINUTE, SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { View } from './ideas.ts';
import { free } from './touched.ts';

/** After so long without a chance to ask, the line is only heard if some other scene comes. */
const GIVE_UP = 5 * MINUTE;

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

const today = (life: Life) => (life.world.sayings ?? []).filter((when) => life.world.now - when < DAY);
export function sayingNow(life: Life): SayingNow {
  const perDay = life.world.settings.world.saying;
  return { perDay, left: Math.max(0, perDay - today(life).length) };
}

/** Whoever hears a line that is meant for nobody in particular: one that you see, the nearest to the front. */
function listener(life: Life): Creature | undefined {
  const w = life.world, awake = w.creatures.filter((c) => !asleep(c) && !c.carried);
  const seen = awake.filter((c) => !w.owner.area || areaAt(w.place, whereNow(c, w.now).at.x)?.id === w.owner.area);
  return (seen.length ? seen : awake).sort((a, b) => whereNow(b, w.now).at.z - whereNow(a, w.now).at.z)[0];
}

export function say(life: Life, words: string, to?: string): Answer {
  const w = life.world;
  if (!w.settings.world.saying) return no('that is switched off');
  if (!sayingNow(life).left) return no('no more today');
  if (w.settings.money.paused) return no('calls are paused');
  if (w.said && !w.said.asked && w.now - w.said.at < GIVE_UP) return no('they are still waiting to think about the last one');
  const c = to === undefined ? listener(life) : life.creature(to);
  if (!c) return no(to === undefined ? 'everybody is asleep' : 'nobody here is called that');
  if (asleep(c)) return no('it is asleep');
  w.sayings = [...today(life), w.now];
  w.said = { words, ...(to !== undefined && { to }), at: w.now };
  life.note({ kind: 'owner-said', from: 'owner', ...(to !== undefined && { whom: to }) });
  life.tell({ kind: 'saying', ...sayingNow(life) });
  if (free(life, c)) {
    const v = new View(life, c), near = v.hand ?? v.thing();
    const answer = weighted<Step[]>(w.luck, [
      [[{ do: 'nod', feel: 'happy' }, { do: 'say', words: v.mutter('heard', undefined, 0.35) }], 2],
      [[{ do: 'think', about: near?.id, mark: 'ask', feel: 'curious' }], near ? 1.5 : 0],
      [[{ do: 'say', words: v.mutter('heard', undefined, 0.35), feel: 'curious' }], 1],
    ])!;
    c.plan = { idea: 'answers: said', steps: [{ do: 'look', stay: 1, feel: 'curious' }, ...answer] };
    soon(life, c);
  }
  hearSaid(life);
  return yes;
}

/** Asks for a scene that hears the line; if something else is going on, a little later. */
export function hearSaid(life: Life): void {
  const w = life.world, s = w.said;
  if (!s || s.asked || w.now - s.at >= GIVE_UP) return;
  if (askSaid(life)) s.asked = true;
  else if (!w.later.some((l) => l.kind === 'hear-said')) life.later({ when: w.now + 5 * SECOND, kind: 'hear-said' });
}
