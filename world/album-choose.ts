// Which five moments of a day are shown, and what is written under them. Only sums and words: no model, no files.
import type { MomentKind } from '../shared/moments.ts';

export const A_DAY = 5;

export type Ranked = { id: string; kind: MomentKind; score: number; who: string[]; at: number };

/** The really big ones: nothing else of the day comes before them. */
const BIG: MomentKind[] = ['hatching', 'form', 'matching', 'farewell', 'room'];
/** After those: one first time, one quarrel made up, and then the best scenes. Whatever is left fills the rest. */
const TURNS: ((k: MomentKind) => boolean)[] = [(k) => k === 'first', (k) => k === 'made-up', (k) => k === 'scene'];
const FALLBACK: Record<MomentKind, number> = { hatching: 5, form: 5, matching: 5, farewell: 5, room: 5, 'made-up': 3, first: 2, scene: 4, together: 1, small: 0 };

/**
 * `best` first by score; somebody who is in a moment already taken counts against another one, so that they are
 * not all about the same two.
 */
export function choose<T extends Ranked>(all: T[], most = A_DAY): T[] {
  const taken: T[] = [];
  const shown = new Map<string, number>();
  const worth = (m: T) => m.score - 8 * m.who.reduce((sum, who) => sum + (shown.get(who) ?? 0), 0) / Math.max(1, m.who.length);
  const take = (wanted: (m: T) => boolean): boolean => {
    let best: T | undefined;
    for (const m of all) if (!taken.includes(m) && wanted(m) && (!best || worth(m) > worth(best) || (worth(m) === worth(best) && m.at < best.at))) best = m;
    if (!best || taken.length >= most) return false;
    taken.push(best);
    for (const who of best.who) shown.set(who, (shown.get(who) ?? 0) + 1);
    return true;
  };
  while (take((m) => BIG.includes(m.kind)));
  for (const turn of TURNS) take((m) => turn(m.kind));
  for (const rank of [5, 4, 3, 2, 1, 0]) while (take((m) => FALLBACK[m.kind] === rank));
  return taken.sort((a, b) => a.at - b.at);
}

const WORDS: Record<string, [first: string, did: string]> = {
  hug: ['first hug', 'hugged'],
  dance: ['first dance', 'danced with'],
  comfort: ['first time comforting somebody', 'comforted'],
  bow: ['first time saying sorry', 'said sorry to'],
  make: ['first time making something', 'made something for'],
  toss: ['first try at juggling', 'played catch beside'],
  kick: ['first kick', 'played with'],
  give: ['first present', 'gave something to'],
  show: ['first time showing something off', 'showed something to'],
};

/** The line under the picture, when no model has said what a scene was about. `verb`: for `first` and `together`. */
export function lineFor(kind: MomentKind, names: string[], verb = ''): string {
  const [a = 'Somebody', b] = names, both = b ? `${a} and ${b}` : a;
  if (kind === 'small') {
    if (verb === 'quiet') return 'A quiet while';
    return (b ? `${a} and ${b}, while you were away` : `${a}, while you were away`).slice(0, 90);
  }
  const line = {
    hatching: `${a} came out of the egg`,
    form: `${a} came out changed`,
    matching: `${both} changed to match`,
    farewell: `We said goodbye to ${a}`,
    room: `${a}’s room was opened`,
    first: `${a}’s ${WORDS[verb]?.[0] ?? 'first time'}`,
    'made-up': `${both} made it up`,
    together: b ? `${a} ${WORDS[verb]?.[1] ?? 'was with'} ${b}` : `A moment with ${a}`,
    scene: names.length > 2 ? `${a}, ${b} and the others` : b ? `${a} and ${b}` : `A moment with ${a}`,
  }[kind];
  return line.slice(0, 90);
}
