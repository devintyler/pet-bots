// The made-up answer to a line that you have said: one of them picks out a word it knows, a thing or a place, is sure that
// this is what you meant, and goes there. No model is asked. It plays until the owner has said yes to the words for one
// (mind/prompts/approved.ts), and whenever the models are pretend ones. The line itself is never repeated.
import type { Beat, Scene, Situation } from '../../shared/scene.ts';
import { one } from '../luck.ts';
import type { Luck } from '../luck.ts';

const small = (name: string) => name.toLowerCase().replace(/^(a|the) /, '');
/** The words of a name that are worth listening for. */
const words = (name: string) => small(name).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !['the', 'and', 'for', 'with', 'old', 'big', 'little', 'very'].includes(w));

/** What in the line it believes it has understood. */
function understood(s: Situation, line: string): { id: string; name: string; thing: boolean } | undefined {
  const heard = new Set(line.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  const given = new Map((s.names ?? []).map((n) => [n.id, n.name]));
  const all = [
    ...s.things.map((t) => ({ id: t.id, names: [t.name, given.get(t.id)], thing: !t.fixed })),
    ...s.points.map((p) => ({ id: p.id, names: [p.id.replaceAll('-', ' '), given.get(p.id)], thing: false })),
  ];
  // A name that you gave beats the ordinary one, and a whole name beats one word of it.
  const score = ({ names: [plain, own] }: (typeof all)[number]) => Math.max(0, ...[own, plain].map((n, i) => (n ? words(n).filter((w) => heard.has(w)).length * (i ? 1 : 2) : 0)));
  const best = all.map((x) => [x, score(x)] as const).sort((a, b) => b[1] - a[1])[0];
  return best?.[1] ? { id: best[0].id, name: best[0].names[1] ?? small(best[0].names[0]!), thing: best[0].thing } : undefined;
}

export function saidScene(s: Situation, seed: number): Scene {
  const luck: Luck = { at: seed >>> 0 }, awake = s.cast.filter((c) => !c.asleep);
  const able = s.said?.heard ? awake.filter((c) => s.said!.heard!.includes(c.who)) : awake;
  const me = awake.find((c) => c.who === s.said?.to) ?? one(luck, able.length ? able : awake) ?? s.cast[0];
  // Of a line to all, each of those who heard it makes something of its own.
  const heard = awake.filter((c) => c !== me && s.said?.heard?.includes(c.who));
  const other = s.said?.heard ? heard[0] : awake.find((c) => c !== me);
  const meant = understood(s, s.said?.words ?? '');
  const holds = s.things.find((t) => t.heldBy === me.who);
  const places = s.points.filter((p) => !p.hide);
  const where = meant?.id ?? one(luck, places.length ? places : s.points).id;
  const beat = (do_: Beat['do'], more: Partial<Beat> = {}): Beat => ({ who: me.who, do: do_, with: false, ...more });
  const beats: Beat[] = [
    ...(holds && meant?.id !== holds.id ? [beat('put')] : []),
    beat('wait', { feel: 'curious' }),
    beat('nod', { feel: 'proud' }),
    beat('go', { to: where, how: 'proud' }),
    ...(meant ? [] : [beat('look', { to: where, how: 'hard' })]),
    beat('say', { words: one(luck, ['this one. yes', 'I did it', 'found you', 'here it is']) }),
    ...(meant && meant.id !== holds?.id && s.things.some((t) => t.id === meant.id) ? [beat('inspect', { to: meant.id, feel: 'curious' })] : []),
    ...(meant?.thing && meant.id !== holds?.id ? [beat('take', { to: meant.id, feel: 'happy' })] : []),
    ...(other ? [{ who: other.who, do: 'look' as const, to: me.who, with: false }, { who: other.who, do: 'think' as const, about: me.who, mark: 'ask' as const, with: false }] : []),
    ...heard.slice(1).map((c, i) => ({ who: c.who, with: false, ...([{ do: 'go', to: me.who }, { do: 'nod', feel: 'proud' }, { do: 'hop', feel: 'happy' }] as const)[i % 3] })),
    beat('hop', { feel: 'joy' }),
    beat('wave', { feel: 'proud' }), // at you: there, done
  ];
  const what = meant ? `the ${meant.name}` : 'something';
  return { upto: `${me.name} is sure what you meant.`, why: `${me.name} thought you said something about ${what}, and saw to it.`, beats, leaves: [] };
}
