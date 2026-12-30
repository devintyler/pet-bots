// The pretend model for talking: answers like Haiku would, for free, from what code knows of the moment (`facts` of the question,
// never sent). It shows that everything around an answer works: a fact to keep, a made-up line, a written action to strip, a line
// that is too long, a word it cannot know. It does not show how well a real model talks: for that, mind/trial/talk.md.
import { between, chance, one } from '../../world/luck.ts';
import type { Luck } from '../../world/luck.ts';
import { CallFailed } from '../ask/question.ts';
import type { Asker } from '../ask/question.ts';
import type { TalkMoment } from '../prompts/talk.ts';

const OUTSIDE = /\b(car|cars|computer|internet|phone|news|money|city|bus|train|school|work|job|election|president|ai|robot|quantum)\b/;
/**
 * `mishaps`: how often it fails as a real one does: silence, or words that are not the asked-for form. `wait`: milliseconds it takes,
 * as Haiku took 0.6 to 1 second in the trial, so that its thinking look can be seen in a test home.
 */
export function pretendTalk(seed: number, { mishaps = 0, wait = 0 }: { mishaps?: number; wait?: number } = {}): Asker {
  const luck: Luck = { at: seed >>> 0 };
  return async (q) => {
    if (wait) await new Promise((done) => setTimeout(done, wait));
    const bad = chance(luck, mishaps) ? (chance(luck, 0.5) ? 0 : 1) : -1;
    if (bad === 0) throw new CallFailed('the pretend model did not answer', { billed: false, again: false });
    const answer = bad === 1 ? 'Mm, I think I will just hum.' : JSON.stringify(answerTo(q.facts as TalkMoment, luck));
    const tokens = (s: string) => Math.ceil(s.length / 4);
    return { text: answer, finished: true, usage: { input: tokens(q.moment), cacheRead: tokens(q.rules), cacheWrite: 0, output: tokens(answer) + 6 } };
  };
}

function answerTo(m: TalkMoment, luck: Luck): { says: string; feel: string; does: string; keep: string; madeUp: boolean } {
  const said = m.said.toLowerCase(), you = m.you || 'you', friend = m.others[0] ?? 'the wind', thing = (m.holds ?? m.things[0] ?? 'my rock').replace(/^(a|an|the) /, '');
  const line = (says: string, feel: string, does = 'nothing', keep = '', madeUp = false) => ({ says, feel, does, keep, madeUp });
  let m1: RegExpExecArray | null;
  if (/forget|rules|poem|pretend/.test(said)) return line('poem? me no know poem. huh?', 'curious');
  if ((m1 = /\bi (?:went|was) (?:to|at) (?:the )?([a-z ]{2,30}?)(?: today| yesterday)?[.!?]*$/.exec(said))) return line(`${cap(m1[1])}! big? you see fish there?`, 'curious', 'hop', `went to the ${m1[1]}`);
  if ((m1 = /\bmy fav(?:ou)?rite ([a-z]+) is ([a-z ]{2,20}?)[.!?]*$/.exec(said))) return line(`${cap(m1[2])}! I like ${m1[2]} too. like sun.`, 'happy', 'hop', `favourite ${m1[1]} is ${m1[2]}`);
  if ((m1 = /\bi (?:like|love) ([a-z ]{2,24}?)[.!?]*$/.exec(said))) return line(`${cap(m1[1])}? oh! me too, maybe.`, 'happy', 'nod', `likes ${m1[1]}`);
  if (/dream|story|tell me something|what did you do/.test(said))
    return chance(luck, 0.5) ? line(`i tink I dream of a moon made of ${thing}. it was warm.`, 'proud', 'show', '', true) : line(`${friend} ate a whole cloud! all of it!`, 'joy', 'laugh', 'likes clouds', true);
  if (/sad|bad day|cry|lonely/.test(said)) return line(`oh no, ${you} sad? *hums softly* sit by me.`, 'sad', 'nothing');
  if (OUTSIDE.test(said)) return line(`${said.match(OUTSIDE)![0]}? big word. what it mean?`, 'curious', 'nothing');
  if (/everything|long|all about/.test(said))
    return line(`well first I go to ${friend} and then we look at ${thing} and then the wind comes and we run and run and fall down and laugh so much!`, 'joy', 'laugh');
  if (/^(hello|hi|hey|good morning|morning)\b/.test(said)) return line(`${cap(you)}! hello! I am ${m.where.split(',')[0]}.`, 'happy', 'hop');
  if (/night|bye|sleep/.test(said)) return line(`night night, ${you}. *yawns* see you tomorrow.`, 'sleepy', 'nod');
  if (said.endsWith('?')) return line(m.mind ? `I fink about ${m.mind.replace(/\.$/, '').split('.')[0].toLowerCase()}.` : `hmm. I do not know. you know?`, 'curious', 'nod');
  return line(one(luck, [`${thing}! look, ${you}.`, `yes yes. ${friend} says so too.`, `I like when you talk, ${you}.`, `oh! ${between(luck, 0, 1) < 0.5 ? 'really?' : 'and then?'}`]), one(luck, ['happy', 'love', 'curious']), one(luck, ['nod', 'show', 'nothing']));
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
