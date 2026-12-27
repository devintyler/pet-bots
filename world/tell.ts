// Turns events into sentences: for "What happened?", for the text of a day, and for whoever writes a scene. The log
// itself holds no words, so what a person reads is made here, at the moment somebody asks.
import type { WorldEvent } from '../shared/event.ts';

type Name = (id?: string) => string | undefined;

const DID: Record<string, (whom: string, how: string) => string> = {
  go: (x) => `went to ${x}`, look: (x) => `had a long look at ${x}`, think: () => 'was lost in thought', say: (x) => (x === 'you' ? 'had something to say' : `talked to ${x}`),
  nod: () => 'was satisfied', refuse: () => 'would have none of it', wave: (x) => `waved at ${x}`, take: (x) => `took ${x}`, give: (x) => `gave a present to ${x}`,
  show: (x) => `showed ${x} what it had`, put: (x) => (x === 'you' ? 'set something down' : `carried something to ${x}`), toss: () => 'threw something up and caught it', kick: () => 'kicked something about',
  make: () => 'made something', eat: () => 'ate something', inspect: (x) => `studied ${x} from both sides`, guard: (x) => `stood guard over ${x}`, chase: (x) => `ran after ${x}`, flee: (x) => `ran away from ${x}`, hide: () => 'hid',
  scare: (x) => `jumped out at ${x}`, bump: (x, how) => (how === 'rough' ? `shoved ${x}` : `nudged ${x}`), hug: (x) => `hugged ${x}`, comfort: (x) => `comforted ${x}`, bow: (x) => `said sorry to ${x}`,
  hop: (x) => (x === 'you' ? 'hopped up and down' : `jumped about at ${x}`),
  dance: (x) => (x === 'you' ? 'danced' : `danced with ${x}`), laugh: () => 'laughed', stomp: () => 'stamped its feet', sulk: () => 'sulked', sit: () => 'sat down for a while', nap: () => 'lay down', wait: () => 'stood there for a while',
};
const FAILED: Record<string, string> = { toss: 'threw something up and did not catch it', take: 'pulled and pulled, and did not get it', chase: 'ran after somebody and could not catch them' };

/** One sentence, or null if this is nothing to speak of. */
export function sentence(e: WorldEvent, name: Name): string | null {
  const who = name(e.who) ?? 'Somebody', whom = name(e.whom), thing = e.thing ? `the ${name(e.thing)}` : 'something';
  switch (e.kind) {
    case 'did': {
      if (e.verb === 'wait') return null;
      if (e.verb === 'go' && e.point === 'pond') return `${who} went for a swim in the pond.`;
      if (e.verb === 'go' && e.point === 'pool') return `${who} splashed about in the little pool.`;
      if (e.verb === 'go' && e.point === 'cave-pool') return `${who} jumped into the pool in the cave.`;
      if (e.verb === 'hop' && e.point === 'tub') return `${who} sat in the bathtub.`;
      if (e.verb === 'hop' && e.point === 'singing-crystals') return `${who} played on the singing crystals.`;
      if (e.verb === 'look' && (e.point === 'echo-stone' || e.point === 'echo-hole')) return `${who} called to the echo stone, and it answered.`; // echo-hole: its first shape, still in the log
      if (!e.verb || ['take', 'give', 'put', 'nap', 'make', 'eat'].includes(e.verb) && e.works) return null; // their own events say it better
      if (e.works === false) return `${who} ${FAILED[e.verb] ?? `tried to ${e.verb}, and it did not work`}.`;
      return `${who} ${DID[e.verb](name(e.whom) ?? (e.thing ? thing : e.point ? `the ${e.point}` : 'you'), e.how ?? '')}.`;
    }
    case 'met': return `${who} and ${whom} noticed each other.`;
    case 'felt': return e.feel === 'calm' ? null : `${who} was ${({ joy: 'full of joy', love: 'full of love' } as Record<string, string>)[e.feel!] ?? e.feel}.`;
    case 'slept': return `${who} fell asleep.`;
    case 'woke': return `${who} woke up.`;
    case 'thing-taken': return whom ? `${who} took ${thing} from ${whom}.` : `${who} picked up ${thing}.`;
    case 'thing-given': return `${who} gave ${thing} to ${whom}.`;
    case 'thing-put': return `${who} set down ${thing}.`;
    case 'thing-made': return e.who ? `${who} made ${thing}.` : `${thing} turned up.`;
    case 'thing-gone': return e.who ? `${who} threw away ${thing}.` : `${thing} is gone.`;
    case 'thing-kept': return `${who} put ${thing} into its basket.`;
    case 'thing-eaten': return `${who} ate ${thing}.`;
    case 'owner-bought': return `You got ${thing} from the shop.`;
    case 'washed': return `You washed ${who}, who shines now.`;
    case 'wished': return `${who} wished for ${thing}.`;
    case 'closer': return `${who} and ${whom ?? 'you'} grew closer.`;
    case 'grew': return whom ? `${who} has taken a liking to the ways of ${whom}, and it begins to show.` : `${who} has grown a little.`;
    case 'wrapped': return `${who} wrapped itself up, like in a second egg.`;
    case 'turned': return `${who} came out of its second egg, changed.`;
    case 'dressed': return e.from === 'owner' ? `You chose another form for ${who}.` : `${who} chose another one of its forms.`;
    case 'matched': return `${who} and ${whom} match now.`;
    case 'unmatched': return `${who} and ${whom} do not match any more.`;
    case 'owner-opened': return `You opened a present${e.who ? ` from ${who}` : ''}.`;
    case 'owner-kept': return `You put ${thing} into your basket.`;
    case 'owner-took': return `You took ${thing} away from ${who}.`;
    case 'owner-tossed': return `You threw away ${thing}.`;
    case 'egg-found': return 'An egg was found.';
    case 'hatched': return `${who} hatched.`;
    case 'left': return `${who} said goodbye and left.`;
    case 'owner-touched': return e.point ? `You touched the ${e.point.replaceAll('-', ' ')}.` : 'You made a gust of wind.';
    case 'owner-said': return e.whom ? `You said something to ${whom}.` : 'You said something.';
    case 'owner-came': return 'You came.';
    case 'owner-went': return 'You left.';
    case 'owner-picked-up': return `You picked up ${who}.`;
    case 'owner-put-down': return whom ? `You brought ${who} to ${whom}.` : `You put ${who} down.`;
    case 'owner-petted': return `You stroked ${who}.`;
    case 'owner-poked': return `You poked ${who}.`;
    case 'owner-gave': return `You gave ${thing} to ${whom}.`;
    case 'owner-lent': return `You let ${whom} have ${thing} for a while.`;
    case 'owner-moved': return `You moved ${thing}.`;
    default: return null; // the edges of a scene mean nothing to a reader
  }
}
export const linesFor = (events: WorldEvent[], name: Name): string[] =>
  events.flatMap((e) => sentence(e, name) ?? []).filter((line, i, all) => line !== all[i - 1]).map((line) => line[0].toUpperCase() + line.slice(1));
