// Every word that is sent for an everyday scene. It started from the prompt of the story test, which the owner preferred
// to dice 10 of 12 times. New since then: words, scenes for one alone, memory and sparks.
import { canPull } from '../../shared/scene.ts';
import type { Situation } from '../../shared/scene.ts';
import { FEELS, MARKS, VERBS } from '../../shared/verbs.ts';
import type { VerbRules } from '../../shared/verbs.ts';
import { YOU } from '../memory.ts';
import type { Game, Head, Played } from '../memory.ts';
import { AWAY, awayMoment } from './away.ts';
import { SPARKS } from './sparks.ts';
import { APPROVED } from './approved.ts';
import type { Approved } from './approved.ts';

// How many are asked for. With more than one, code takes the one least like the last ones: less repeating, but slower and
// dearer. One is what the owner's model was tested with.
export const SCENES: number = 1;

const needs = { hold: 'only while holding something', free: 'only with empty hands' };
const verbLine = ([name, v]: [string, VerbRules]) => {
  const args = [v.to && `to: ${v.to.kinds.join(' or ')}${v.to.optional ? ', optional' : ''}`, v.about && `about: creature or thing${v.about === 'optional' ? ', optional' : ''}; mark optional`, v.how && `how: ${v.how.join(', ')}`, v.needs && needs[v.needs]].filter(Boolean);
  return `- \`${name}\` (${v.seconds} s): ${v.text}.${args.length ? ` [${args.join('; ')}]` : ''}`;
};

/** Prompt J: one more point under "What makes a good scene". */
export const FROM_WHERE_THEY_ARE = `
- It grows out of what they are doing. The moment says what each is busy with: begin there, and let somebody who was content where it
  was stay there for a beat or two before anything pulls it away. Nobody has to hurry.`;
/** Prompt B: two parts of the moment, each only when there is something. The names and the line are filled in. */
export const NAMES_HEAD = '**Names the one who watches has given**';
export const NAMES_TAIL = 'The creatures have heard these names. They may use them, and those who heard one only lately still get it a little wrong.';
export const SAID_HEAD = '**The one who watches has just said something**';
export const SAID_TAIL = `They heard it. They understand single words better than whole sentences, and are sure they understood. Let the scene show what
they make of it: do it, do something near it, do the opposite, ask back, or be too busy. They do not answer in sentences, and
nobody explains the mistake.`;
/** What is typed stands between quotes on one line, whatever it holds. */
const quoted = (s: string) => `"${s.replace(/\s+/g, ' ').replaceAll('"', "'").trim()}"`;
function yourWord({ names, said }: Situation): string[] {
  return [
    ...(names?.length ? [`${NAMES_HEAD}\n${names.map((n) => `- \`${n.id}\`: ${quoted(n.name)}`).join('\n')}\n${NAMES_TAIL}`] : []),
    ...(said ? [`${SAID_HEAD}\nTo ${said.to ? `\`${said.to}\`` : 'all of them'}: ${quoted(said.words)}\n${SAID_TAIL}`] : []),
  ];
}

/** Prompt A: the answer also says what somebody is up to. It stands in place of the last line. */
export const LINE_ANSWER = `\`{"scenes": [{"upto": "...", "why": "one sentence: what the scene is about", "beats": [ ... ], "leaves": [...]}, ...]}\`

\`upto\` is shown to the one who watches while the scene plays: one short sentence in the present tense, plain words, their names, at most
14 words. It says what somebody wants or wonders, and must not give away how it ends.`;
const ANSWER = `\`{"scenes": [{"why": "one sentence: what the scene is about", "beats": [ ... ], "leaves": [{"who": "...", "about": "...", "opinion": "..."}]}, ...]}\``;

export const sceneRules = (approved: Approved): string => `You write short scenes for small creatures that live in a quiet place outdoors. One person watches them through a window, now and then, for years. A scene is acted out by code: there is no narrator. The watcher only sees what the creatures do, how they do it, their faces, little pictures in speech and thought bubbles, and a few words now and then. If something is not visible in a beat, it does not exist.

You get a moment: who is there, what they are like, what they carry in their heads, what just happened, and a spark. Write what happens next.

**What makes a good scene**
- One small story: somebody wants something, something gets in the way, and it turns out in a way that fits who they are. A surprise is welcome if it makes sense afterwards.
- The watcher can follow why. Show a wish before it is acted on (a look, a thought bubble), and let the others react to what is done to them.
- The creatures differ. A shy one and a bold one go after the same thing in different ways.
- They remember. If something in their heads fits, let it show in what they do. Do not retell it, and do not force it.
- It has an ending: the last beats show how things stand now. Not every ending is a hug, a dance or a gift.
- Carefree. They may be cross, sad, scared or unfair to each other, but nobody is hurt, and nothing is broken for good.${approved.fromWhereTheyAre ? FROM_WHERE_THEY_ARE : ''}

**A scene is a list of beats,** played one after the other. A beat is one creature doing one thing:

\`{"who": "...", "do": "...", "to": "...", "how": "...", "about": "...", "mark": "...", "words": "...", "feel": "...", "with": true}\`

Only \`who\` and \`do\` are always needed. Use the short names from the moment.

**The verbs** (with about how long each takes, walking there included)
${Object.entries(VERBS).filter(([, rules]) => !('own' in rules)).map(verbLine).join('\n')}

**The other fields**
- \`how\`: changes the way it moves. Only the words listed with that verb.
- \`feel\`: how \`who\` feels from this beat on. It shows in its face and in how it stands and walks, until its next \`feel\`. One of: ${FEELS.join(', ')}.
- \`mark\`: added to the picture in a bubble. ${Object.entries(MARKS).map(([k, v]) => `\`${k}\` = ${v}`).join(', ')}. Without a mark the bubble shows just the picture: "that one".
- \`with\`: true if this beat happens at the same moment as the one before it. Not possible if both involve the same creature or thing.
- \`say\` or \`wave\` without \`to\` is meant for the one who watches.

**How they speak** (\`words\` with \`say\`)
- One to six words. They have been in the world for a few days and are learning everything for the first time. They are sure of things that are not so, ask what nobody asks, and find small things enormous.
- Think of what it would really notice: how a thing smells, whether it is asleep, whom it belongs to, where it goes at night. Plain small words. Never a joke for grown-ups, never cute on purpose, never an explanation of the scene.
- Each in its own way: a bold one announces, a timid one asks, a grumpy one objects.
- For the tone only, never to be used again: "it is asleep on the outside", "I was here first, moon", "are you the same cloud", "he is long today", "you go. I look".
- Write the words correctly. Code makes them come out a little wrong, as creatures speak here.

**What the code decides**
- A creature holds one thing at a time. Things stay where they are put.
- What somebody makes with \`make\` it holds afterwards, and can then give away, show or set down like anything else. A drawing shows whatever \`about\` names. With \`words\` you may give the thing a name of its own, at most 24 letters, as the creature would call it, such as "Sorry pebble" or "Soup for nobody": it keeps that name. Code draws it, after what the name says where it can.
- **Making is rare.** A creature makes only one or two things in a whole day, and a drawing is rarer still. Most scenes make nothing: they use what is there already.
- A thing set down at the flat stone for presents (\`gift-stone\`, if it is among the places) is wrapped up and is for the one who watches. Nobody else touches it. Presents are special: not in every scene.
- Pulling a thing out of somebody's hands only works if you are at least as bold, or if the other is asleep. Otherwise there is a short tug of war and the owner keeps it. The moment tells you who can pull from whom.
- The one something is done to reacts for a second by itself (it is startled, hugs back, is pushed aside). What it does about it is up to you.
- Creatures without a beat stand and watch. A sleeping creature sleeps until its next beat, or until somebody hugs, bumps, scares or robs it.
- A beat that is not possible is left out.

**Length:** with two or more creatures 40 to 60 seconds, which is usually 13 to 18 beats. One alone: 25 to 40 seconds, 8 to 12 beats. Add up the times above.

**What stays:** \`leaves\` holds what somebody thinks from now on because of this scene: at most one, and often none. \`who\` thinks it, \`about\` is a creature, a thing or a place, and \`opinion\` is one short plain sentence, as the creature would see it. An opinion is particular ("Mim gives things back if you look sad"), never general ("Friends are nice").

${SCENES === 1 ? '**Write one scene** for this moment.' : `**Write ${SCENES} different scenes** for the same moment, each with another idea of what the spark could mean, another start and another end. Only one will be played.`}

Answer with one JSON object and nothing else:

${approved.line ? LINE_ANSWER : ANSWER}`;
/** What is sent. */
export const SCENE_RULES = sceneRules(APPROVED);

const level = (v: number, low: string, mid: string, high: string) => (v < 0.35 ? low : v < 0.65 ? mid : high);
const describe = ({ who, name, note, mind: m }: { who: string; name: string; note: string; mind: { bold: number; cheer: number; curious: number } }) =>
  `- \`${who}\`: ${name}. ${note} (${level(m.bold, 'timid', 'neither timid nor bold', 'bold')}, ${level(m.cheer, 'grumpy', 'even-tempered', 'cheerful')}, ${level(m.curious, 'not very curious', 'fairly curious', 'very curious')})`;

/** Who lives here and where: the same text as long as the same creatures are there. The order must not depend on chance. */
export function home(s: Pick<Situation, 'cast' | 'points'>, called = ''): string {
  const cast = [...s.cast].sort((a, b) => (a.who < b.who ? -1 : 1));
  return `**Who is there**
${cast.map(describe).join('\n')}

**Places**
${s.points.map((p) => `- \`${p.id}\`: ${p.text}`).join('\n')}${theirName(called)}`;
}
/** Only if the owner has told them a name. It stands behind what is the same for everybody, so the start can still be cached. */
const theirName = (called: string) => called && `

**The name of the one who watches**
The creatures call the one who watches ${called}. They may use that name when they want to: when they speak to that person, miss them or think about them. Now and then, not in every line and not in every scene. It is spelled exactly like this.`;

export type Asked = { situation: Situation; heads: Head[]; games: Game[]; played: Played[]; spark: string; talk: number; names: (id: string) => string; away?: number; approved?: Approved }; // away: nobody has been watching for so many hours

export function moment({ situation: s, heads, games, played, spark, talk, names, away, approved = APPROVED }: Asked): string {
  const awake = s.cast.filter((c) => !c.asleep);
  const pulls = s.cast.length < 2 ? [] : awake.flatMap((a) => s.cast.filter((b) => b !== a && !b.asleep).map((b) => `\`${a.who}\` ${canPull(a.mind.bold, b.mind.bold, false) ? 'can' : 'cannot'} pull things from \`${b.who}\``));
  const row = [...s.cast.map((c) => ({ id: c.who, x: c.at.x })), ...s.things.flatMap((t) => (t.at ? [{ id: t.id, x: t.at.x }] : []))].sort((a, b) => a.x - b.x);
  const state = s.cast.map((c) => `\`${c.who}\` is ${c.asleep ? 'asleep' : c.sore && c.feel === 'cross' ? '' : c.feel}${c.sore ? `${c.feel === 'cross' && !c.asleep ? '' : ' and '}cross with \`${c.sore}\`` : ''}${c.wants ? `, and has its eye on \`${c.wants}\`` : ''}`);
  const things = s.things.map((t) => `\`${t.id}\` (${t.name}${t.fixed ? ', stays where it is' : ''})${t.heldBy ? `, in the hands of \`${t.heldBy}\`` : ''}`);
  const minds = s.cast.flatMap((c) => inside(c, heads.find((h) => h.who === c.who), names));
  const before = played.slice(-6).map((p) => `- ${watcher(p.scene.why)}`);
  const some = (title: string, lines: string[]) => (lines.length ? [`**${title}**\n${lines.join('\n')}`] : []);
  return [
    ...some('What they carry in their heads', minds),
    ...some('Games they made up', games.map((g) => `- "${g.name}", played by ${g.know.map((k) => `\`${k}\``).join(', ')}: ${g.scene.why}`)),
    ...some('The last scenes, so now something else', before),
    ...some('Just before', s.lately.map((l) => `- ${watcher(l)}`)),
    `**The moment**
${watcher(s.text)} It is ${clock(s.hour)}.

**Right now**
- ${state.join('; ')}.
- Things: ${things.join('; ') || 'none'}.
- From left to right: ${row.map((r) => `\`${r.id}\``).join(', ')}.${pulls.length ? `\n- ${pulls.join('; ')}.` : ''}
- Talking: ${talk < 0.05 ? 'nobody says a word in these scenes; bubbles with pictures only' : talk < 0.35 ? 'one or two of the beats have words' : talk < 0.7 ? 'about one beat in five has words' : 'about one beat in three has words'}.

${approved.yourWord ? yourWord(s).map((part) => `${part}\n\n`).join('') : ''}${away === undefined ? '' : `${awayMoment(away)}\n\n`}**The spark**
${(away === undefined ? SPARKS : AWAY)[spark]?.text ?? spark}

${SCENES === 1 ? 'Write the scene, as the only one in "scenes".' : `Write the ${SCENES} scenes.`}`,
  ].join('\n\n');
}

/** The world's sentences call the owner "you"; to a model that would be itself. */
export const watcher = (line: string) => line.replace(/\bYou\b/g, 'The one who watches').replace(/\byou\b/g, 'the one who watches');

function inside(c: Situation['cast'][number], head: Head | undefined, names: (id: string) => string): string[] {
  const thoughts = head?.opinions.map((o) => (o.about === YOU && !/watch/.test(o.text) ? `${o.text} (about the one who watches)` : o.text)) ?? c.opinions;
  const parts = [
    ...(c.project ? [`Busy with: ${c.project}.`] : []),
    ...(head?.project ? [`For days it has had this in its head: ${head.project.text} Next: ${head.project.next}`] : []),
    ...(thoughts.length ? [`Thinks: ${thoughts.join(' ')}`] : []),
    ...(head?.words.length ? [`Its own words: ${head.words.map((w) => `"${w.says}" for ${names(w.means)}`).join(', ')}.`] : []),
  ];
  return parts.length ? [`- \`${c.who}\`: ${parts.join(' ')}`] : [];
}
function clock(hour: number): string {
  if (hour < 5) return 'the middle of the night';
  if (hour < 9) return 'early morning';
  if (hour < 12) return 'the morning';
  if (hour < 14) return 'around noon';
  if (hour < 18) return 'the afternoon';
  return hour < 21 ? 'the evening' : 'late in the evening';
}
