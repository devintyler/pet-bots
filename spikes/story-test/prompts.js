// Every word that is sent. Both models get exactly the same.
import { FEELS, MARKS, PLACES, VERBS, canPull } from './play/verbs.js';
import { TRAIT } from './play/check.js';

const needs = { hold: 'only while holding something', free: 'only with empty hands' };
const verbLine = ([name, v]) => {
  const args = [v.to && `to: ${v.to.replace('?', '').split('|').join(' or ')}${v.to.endsWith('?') ? ', optional' : ''}`, v.about && 'about: creature or thing; mark optional', v.how && `how: ${v.how.join(', ')}`, v.needs && needs[v.needs]];
  return `- \`${name}\` (${v.sec} s): ${v.text}.${args.some(Boolean) ? ` [${args.filter(Boolean).join('; ')}]` : ''}`;
};

export const SYSTEM = `You write short scenes for small creatures that live in a corner of a wood. Somebody watches them through a window. A scene lasts about one minute and is acted out by code, without any words: there is no narrator and no text on the screen. The watcher only sees what the creatures do, how they do it, their faces, and little pictures in speech and thought bubbles. If something is not visible in a beat, it does not exist.

You get a moment: who is there, what they are like, what just happened. Write what happens next.

**What makes a good scene**
- One small story: somebody wants something, something gets in the way, and it turns out in a way that fits who they are. A surprise is welcome if it makes sense afterwards.
- The watcher can follow why. Show a wish before it is acted on (a look, a thought bubble), and let the others react to what is done to them.
- The creatures differ. A shy one and a bold one go after the same thing in different ways.
- It has an ending: the last beats show how things now stand between them.
- Carefree. They may be cross, sad, scared or unfair to each other, but nobody is hurt.

**A scene is a list of beats,** played one after the other. A beat is one creature doing one thing:

\`{"who": "...", "do": "...", "to": "...", "how": "...", "about": "...", "mark": "...", "feel": "...", "with": true}\`

Only \`who\` and \`do\` are always needed. Use the short names from the moment.

**The verbs** (with about how long each takes, walking there included)
${Object.entries(VERBS).map(verbLine).join('\n')}

**The other fields**
- \`how\`: changes the way it moves. Only the words listed with that verb.
- \`feel\`: how \`who\` feels from this beat on. It shows in its face and in how it stands and walks, until its next \`feel\`. One of: ${FEELS.join(', ')}.
- \`mark\`: added to the picture in a bubble. ${Object.entries(MARKS).map(([k, v]) => `\`${k}\` = ${v}`).join(', ')}. Without a mark the bubble shows just the picture: "that one".
- \`with\`: true if this beat happens at the same moment as the one before it. Not possible if both involve the same creature or thing.

**Places:** ${Object.entries(PLACES).map(([k, p]) => `\`${k}\` (${p.text})`).join(', ')}. The \`egg\` always lies in the nest; it counts as a thing, but nobody can take it.

**What the code decides**
- A creature holds one thing at a time. Things stay where they are put.
- Pulling a thing out of somebody's hands only works if you are at least as bold, or if the other is asleep. Otherwise there is a short tug of war and the owner keeps it. The moment tells you who can pull from whom.
- The one something is done to reacts for a second by itself (it is startled, hugs back, is pushed aside). What it does about it is up to you.
- Creatures without a beat stand and watch. A sleeping creature sleeps until its next beat, or until somebody hugs, bumps, scares or robs it.
- A beat that is not possible is left out.

**Length:** 50 to 65 seconds. Add up the times above; that is usually 16 to 20 beats.

Answer with one JSON object and nothing else:

\`{"why": "one sentence: what the scene is about", "beats": [ ... ]}\``;

const level = (v, low, mid, high) => (v < 0.35 ? low : v < 0.65 ? mid : high);
export function describe(id, r) {
  const m = (k) => TRAIT(r, k),
    speed = r.moves?.tempo ?? 0.5;
  return `- \`${id}\`: ${r.name}. ${r.note} (${level(m('bold'), 'timid', 'neither timid nor bold', 'bold')}, ${level(m('cheer'), 'grumpy', 'even-tempered', 'cheerful')}, ${level(m('curious'), 'not very curious', 'fairly curious', 'very curious')}, ${level(speed, 'slow', 'unhurried', 'quick')})`;
}
const side = (x) => (x < -0.4 ? 'on the left' : x > 0.4 ? 'on the right' : 'in the middle');
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

export function moment(s, records) {
  const pulls = s.cast.flatMap((a) =>
    s.cast.filter((b) => b !== a).map((b) => `\`${a.who}\` ${canPull(records[a.who].mind.bold, records[b.who].mind.bold, false) ? 'can' : 'cannot'} pull things from \`${b.who}\``),
  );
  const where = (t) => (t.heldBy ? `in the hands of \`${t.heldBy}\`` : `on the ground ${t.id === 'jar' ? 'behind the bush' : side(t.x)}`);
  const names = { biscuit: 'a moon biscuit', star: 'the borrowed star, which glows', jar: 'a jar of evening', rock: 'a very good rock', boat: 'a paper boat', plum: 'a bouncing plum' };
  return `**The moment**
${s.text}

**Who is there**
${s.cast.map((c) => describe(c.who, records[c.who])).join('\n')}

**Right now**
- ${s.cast.map((c) => `\`${c.who}\` is ${side(c.x)}, ${c.asleep ? 'asleep' : c.feel ?? 'calm'}`).join('; ')}.
- Things: ${s.things.length ? list(s.things.map((t) => `\`${t.id}\` (${names[t.id]}), ${where(t)}`)) + '. And the' : 'only the'} \`egg\` in the nest.
- ${pulls.join('; ')}.

Write the scene.`;
}
