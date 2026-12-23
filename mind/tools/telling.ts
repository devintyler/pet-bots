// Acts as prose, to read a scene without seeing it.
import type { Act } from '../../shared/messages.ts';
import { VERB_NAMES } from '../../shared/verbs.ts';
import type { Verb } from '../../shared/verbs.ts';

type Name = (id?: string) => string;
const HOW: Record<string, string> = { sneaky: 'on tiptoe', hurried: 'in a hurry', heavy: 'with heavy steps', proud: 'with its chest out', bouncy: 'bouncing', secretly: 'out of the corner of its eye', hard: 'for a long time', playful: 'for fun', rough: 'roughly' };
const MARK: Record<string, string> = { love: ', with a heart', ask: ', with a question mark', wow: ', with an exclamation mark', no: ', crossed out', sad: ', with a tear' };
/** A verb that is not here yet is simply named. */
const DOES: Partial<Record<Verb, (x: string, a: Act) => string>> = {
  hop: (x) => (x ? `jumps up at ${x}` : 'hops up and down'),
  go: (x) => (x ? `goes to ${x}` : 'wanders off'), look: (x) => `looks at ${x || 'you'}`, think: () => 'thinks', say: () => '', nod: () => 'nods', refuse: () => 'shakes its head',
  wave: (x) => (x ? `waves at ${x}` : 'waves at you'), take: (x, a) => (a.works ? `takes ${x}` : `pulls at ${x} and does not get it`), give: (x) => `gives what it has to ${x}`, show: (x) => `holds up what it has for ${x}`,
  put: (x) => (x ? `sets it down by ${x}` : 'sets it down'), toss: (_, a) => (a.works ? 'throws it up and catches it' : 'throws it up and misses'), kick: () => 'kicks it away and runs after it', inspect: (x) => `studies ${x} from both sides`,
  guard: (x) => `plants itself in front of ${x}`, chase: (x) => `chases ${x}`, flee: (x) => `runs away from ${x}`, hide: () => 'hides', scare: (x) => `jumps out at ${x}`, bump: (x) => `bumps into ${x}`, hug: (x) => `hugs ${x}`,
  comfort: (x) => `pats ${x}`, bow: (x) => `bows to ${x}`, dance: (x) => (x ? `dances with ${x}` : 'dances'), laugh: () => 'laughs', stomp: () => 'stamps its feet', sulk: (x) => (x ? `turns its back on ${x}` : 'sulks'), sit: () => 'sits down', nap: () => 'falls asleep', wait: () => 'waits',
};

export function tellActs(acts: Act[], name: Name): string {
  const feels = new Map<string, string>();
  const lines = acts.flatMap((a) => {
    if (!VERB_NAMES.includes(a.do as Verb)) return []; // answers happen by themselves
    const who = name(a.who), to = a.to ? name(a.to) : '', about = a.about ? name(a.about) : '';
    const how = a.how ? ` ${HOW[a.how]}` : '';
    const feel = a.feel && a.feel !== 'calm' && feels.get(a.who) !== a.feel ? ` *(${a.feel})*` : '';
    if (a.feel) feels.set(a.who, a.feel);
    const picture = about ? `${about}${a.mark ? MARK[a.mark] : ''}` : '';
    if (a.do === 'say') return [`${who}${to ? `, to ${to}` : ''}: ${a.words ? `**“${a.words}”**` : ''}${picture ? `${a.words ? ' ' : ''}[${picture}]` : ''}${feel}`];
    if (a.do === 'think') return [`${who} thinks of ${picture}.${feel}`];
    return [`${who} ${DOES[a.do as Verb]?.(to, a) ?? `does: ${a.do} ${to}`}${how}.${feel}`];
  });
  return lines.map((l) => (/[.)\]*”]$/.test(l) ? l : `${l}.`)).join('  \n');
}
