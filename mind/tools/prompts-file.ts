// Writes mind/PROMPTS.md: every word that is sent, made by the same code that sends it, and what it costs.
//   node mind/tools/prompts-file.ts
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Situation } from '../../shared/scene.ts';
import { startingSettings } from '../../shared/settings.ts';
import { wholeText } from '../ask/question.ts';
import type { Question } from '../ask/question.ts';
import type { Line } from '../day.ts';
import { AWAY_CALLS, Mind, WISH_CALLS } from '../mind.ts';
import { MODELS, costOf, worstCase } from '../models.ts';
import { AWAY } from '../prompts/away.ts';
import { FROM_WHERE_THEY_ARE, LINE_ANSWER, NAMES_HEAD, NAMES_TAIL, SAID_HEAD, SAID_TAIL, home } from '../prompts/scene.ts';
import { DREAM } from '../prompts/night.ts';
import { APPROVED } from '../prompts/approved.ts';
import { SPARKS } from '../prompts/sparks.ts';
import { ROOM_CALLS, roomQuestion } from '../room.ts';
import { CAP } from './cap.ts';
import { EXAMPLE as MIM, usually } from './trial-room.ts';

const FILE = path.resolve(import.meta.dirname, '../PROMPTS.md');
/** Measured in the story test: Haiku's prompts there had this many characters per token. */
const PER_TOKEN = 2.7;
/** Tokens that came out in the story test for one scene, on average, mostly thinking. */
const OUT = { haiku: 2996, deepseek: 5898 };
/**
 * What the running game's spending log held on 2026-12-25, after its first two and a half days: averages for one call.
 * Written down by hand; nothing counts with these.
 */
const SEEN = {
  scene: { calls: 20, dollars: 0.0045, out: 6430, seconds: 26, bad: 3 }, // DeepSeek
  backup: { calls: 2, dollars: 0.0016, out: 2615, seconds: 13 }, // Haiku, as the backup for scenes
  away: { calls: 6, dollars: 0.0055, seconds: 29 }, // DeepSeek
  wish: { calls: 2, dollars: 0.0022, seconds: 14 }, // DeepSeek
  night: { calls: 6, dollars: 0.0015, out: 2519, seconds: 12 }, // Haiku
};

/** A made-up evening on the third day, to show the prompts with something in the creatures' heads. */
export function example(): { mind: Mind; situation: Situation; night: Pick<Situation, 'cast' | 'things' | 'points'>; day: Line[] } {
  const glade = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../home/places/glade.json'), 'utf8'));
  const creature = (who: string, x: number, more: object) => {
    const { record: r } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../../shared/examples/creatures/${who}.json`), 'utf8'));
    return { who, name: r.name, note: r.note, mind: r.mind, at: { patch: 'glade', x, z: 0.3 }, feel: 'calm' as const, asleep: false, opinions: [], ...more };
  };
  const situation: Situation = {
    text: 'Beware is holding the Paper boat. Steepwell is cross with Beware. Beware feels left alone, because you have not stroked it for a long time. Steepwell and Beware are close friends.', hour: 19.2,
    cast: [creature('steepwell', -1.2, { feel: 'cross', wants: 'plum', sore: 'beware', project: 'looking for the best place to sit' }), creature('beware', 0.4, { feel: 'proud', wants: 'boat', likes: 'steepwell' })],
    things: [{ id: 'plum', name: 'Bouncing plum', at: { patch: 'glade', x: 2, z: 0.4 }, fixed: false }, { id: 'boat', name: 'Paper boat', heldBy: 'beware', fixed: false }, { id: 'rock', name: 'Very good rock', at: { patch: 'glade', x: -3, z: 0.5 }, fixed: false }],
    points: glade.points.map((p: { id: string; text: string; kind: string }) => ({ id: p.id, text: p.text, hide: p.kind === 'hide' })),
    lately: ['Beware took the Paper boat from Steepwell.', 'Steepwell sulked.', 'You stroked Beware.'],
  };
  const mind = new Mind({ db: new DatabaseSync(':memory:'), settings: startingSettings, clock: () => 0, offset: () => 0, models: {} });
  mind.state.heads = [
    { who: 'steepwell', name: 'Steepwell', project: { text: 'It is finding out whether the plum likes the rock.', next: 'It puts the two side by side and does not look.', since: 0, because: [40] }, words: [{ says: 'rollfruit', means: 'plum', since: 0 }], diary: [{ day: '2027-01-05', line: 'The rollfruit sat still when I told it to.' }],
      opinions: [{ number: 3, about: 'beware', text: 'Beware says hello by pulling.', because: [31], since: 0, strength: 1 }, { number: 5, about: 'you', text: 'The one who watches knocks on me to see if I am home.', because: [12, 13], since: 0, strength: 0.51 }] },
    { who: 'beware', name: 'Beware', words: [], diary: [], opinions: [{ number: 7, about: 'steepwell', text: 'Steepwell gets warm when it is cross.', because: [44], since: 0, strength: 1 }] },
  ];
  const old = (number: number, why: string) => ({ number, event: number * 100, when: 0, works: true, scene: { why, beats: [{ who: 'beware', do: 'wait' as const, with: false }], leaves: [] } });
  mind.state.played = [old(1, 'Steepwell asks the plum whether it is a friend of the rock.'), old(2, 'Beware charges at Steepwell and apologises to the wrong end.')];
  const day: Line[] = [
    { text: 'The one who watches came twice and stayed 45 minutes in all.', events: [600, 900] }, { text: 'Steepwell studied the Bouncing plum from both sides (14 times).', events: [611, 640, 660] }, { text: 'Beware took the Paper boat from Steepwell.', events: [702] },
    { text: 'The one who watches stroked Steepwell (3 times).', events: [720, 721, 722] }, { text: 'Steepwell carries the plum to the rock, and Beware sits down between them. Steepwell pulled and pulled, and did not get it.', events: [731] }, { text: 'Steepwell sat down for a while (9 times).', events: [740, 760, 780] },
  ];
  return { mind, situation, night: situation, day };
}

/** New words that wait for the owner's yes (prompts/approved.ts): shown here, and in nothing that is sent. */
function switchedOff(): string {
  const box = (s: string) => `~~~text\n${s.trim()}\n~~~`;
  const off = [
    !APPROVED.line && `### \`line\`: the scene answer says what somebody is up to (trial 1, prompt A)\n\nIn place of the last line of the scene rules:\n\n${box(LINE_ANSWER)}`,
    !APPROVED.fromWhereTheyAre && `### \`fromWhereTheyAre\`: a scene starts from what they are doing (trial 1, prompt J)\n\nOne more point under "What makes a good scene". With it, the moment also gets a sentence for each one that is in the middle of something, such as "Mim is staying by the plum, in no hurry."\n\n${box(FROM_WHERE_THEY_ARE)}`,
    !APPROVED.yourWord && `### \`yourWord\`: names, and something said (trial 2, prompt B)\n\nTwo parts of the moment of a scene, before the spark, each only when there is something. The names and the line are examples.\n\n${box(`${NAMES_HEAD}\n- \`frog-1\`: "Gustav"\n- \`gift-stone\`: "the table"\n${NAMES_TAIL}`)}\n\n${box(`${SAID_HEAD}\nTo \`mim\`: "go and find the frog"\n${SAID_TAIL}`)}\n\nWhere the line is meant for nobody in particular, it reads "To all of them:". With it on, the sentences the world makes for a model also use the given names, and "Just before" and the night\'s lines can say "You touched the willow.", "You made a gust of wind.", "You said something to Mim." (to a model: "The one who watches ...").`,
    !APPROVED.dreams && `### \`dreams\`: the night answers with a dream (trial 3, prompt C)\n\nIn the night rules, before "Answer with one JSON object", and a field \`"dream": {"pictures": ["...", "..."], "feel": "...", "words": "..."}\` in the answer.\n\n${box(DREAM)}`,
  ].filter(Boolean);
  return off.length ? `## Written, and not sent: waiting for the owner\n\nSwitched on in \`mind/prompts/approved.ts\`, one by one. Everything below this section is what is sent now.\n\n${off.join('\n\n')}\n\n` : '';
}

export function everyPrompt(): string {
  const { mind, situation, night, day } = example();
  const noon: Situation = { ...situation, hour: 12.6 }, happens = mind.happeningQuestion(noon, 'quarrel', 5.2);
  const looksBack = mind.nightQuestion({ ...night, gone: [{ who: 'hush', name: 'Hush' }] }, mind.head('steepwell')!, day, true);
  const sparkList = (book: typeof SPARKS) => Object.entries(book).map(([name, s]) => `- **${name}**${s.for ? ` (${s.for === 'alone' ? 'for one alone' : 'for two or more'})` : ''}: ${s.text}`).join('\n');
  const scene = mind.sceneQuestion(situation, 'two wants'), look = mind.nightQuestion(night, mind.head('steepwell')!, day, true);
  const tokens = (s: string) => Math.round(s.length / PER_TOKEN), cents = (n: number) => `$${n.toFixed(4)}`;
  const price = (who: 'haiku' | 'deepseek', q: Question, out: number, cached: boolean) => {
    const start = tokens(q.rules + q.home), rest = tokens(q.moment);
    return costOf(who, { input: rest + (cached || who === 'haiku' ? 0 : start), cacheRead: cached ? start : 0, cacheWrite: !cached && who === 'haiku' ? start : 0, output: out }, true);
  };
  const one = price('deepseek', scene, OUT.deepseek, true), back = price('haiku', scene, OUT.haiku, true), first = price('haiku', scene, OUT.haiku, false), night1 = price('haiku', look, OUT.haiku, true);
  const named = home(situation, 'Pim').slice(home(situation).length).trim();
  const wishes = mind.wishQuestion({ who: 'steepwell', name: situation.cast[0].name, note: situation.cast[0].note, mind: situation.cast[0].mind }, ['Bouncing plum', 'Paper boat', 'Very good rock', 'Bunch of flowers']);
  const wish1 = price('deepseek', wishes, OUT.deepseek, false), wish2 = price('haiku', wishes, OUT.haiku, false);
  const away1 = price('deepseek', happens, OUT.deepseek, false), away2 = price('haiku', happens, OUT.haiku, false);
  const run = (scenes: number, nights: number) => `$${(scenes * one + nights * night1).toFixed(2)}`;
  const box = (s: string) => `~~~text\n${s}\n~~~`;
  return `# Every prompt of the mind, and what it costs

Scenes, nights, what happens while nobody watches, wishes, and the paragraph with your name have all been sent in the running
game, since 2026-12-23. Only the lines about a goodbye, and the question about a room's colour, have never been sent to a model. This file is made by \`mind/tools/prompts-file.ts\` from the same code that sends the prompts,
and a paid run refuses to start if the two differ.

${switchedOff()}## A trial outside the game (each run waits for the owner's go)

\`\`\`
node mind/tools/week.ts --paid --days 3 --keys /home/devin/Friend/pet-bots/.env     first: about ${run(42, 6)}
node mind/tools/week.ts --paid --days 7 --keys /home/devin/Friend/pet-bots/.env     then, if it reads well: about ${run(88, 18)}
\`\`\`

It lives through the days in a copy of the world that exists only in memory. The running game and its data are not
touched. What comes out is a text to read, like \`samples/week.md\`, in \`mind/trial/\` (not in git), with every answer beside it.

- **Never more than $${CAP.toFixed(2)}, all paid runs together.** The cap is \`CAP\` in \`mind/tools/week.ts\`; no switch raises it. Before each
  call the most it could cost is written down and must fit, or nobody is asked. What was spent is kept in a file, so the cap
  also holds when a run is started again.
- **What is sent:** the texts below, with the names and notes of the creatures, places and things, and what happened to
  them. The one who watches is "the one who watches": nothing about you or the project. **The one exception is yours to make:** if
  you fill in "What they call you" in the settings, that name is sent along (see "If they have a name for you").

## What it costs

| | Usually | The most that is set aside |
| --- | --- | --- |
| One scene, DeepSeek, busy hours | ${cents(one)} | ${cents(worstCase('deepseek', wholeText(scene), scene.longest))} |
| The same from Claude Haiku, the backup | ${cents(back)} (the first of an evening ${cents(first)}) | ${cents(worstCase('haiku', wholeText(scene), scene.longest))} |
| One creature's look back at night, Claude Haiku | ${cents(night1)} | ${cents(worstCase('haiku', wholeText(look), look.longest))} |

- An hour of watching, 20 scenes: about ${(one * 2000).toFixed(0)} cents. An hour and a half a day and three nights' looks: about $${((one * 30 + night1 * 3) * 30).toFixed(1)} a month.
- **How long they think is most of the cost.** The guess is what the story test measured: ${OUT.haiku.toLocaleString('en')} tokens for one scene with
  Haiku, ${OUT.deepseek.toLocaleString('en')} with DeepSeek.
- **Seen in the running game** (its first two and a half days, to 2026-12-25): a scene from DeepSeek cost ${cents(SEEN.scene.dollars)} on average, with
  ${SEEN.scene.out.toLocaleString('en')} tokens out, and took ${SEEN.scene.seconds} seconds (${SEEN.scene.calls} calls, ${SEEN.scene.bad} of them could not be played). From Haiku, the backup: ${cents(SEEN.backup.dollars)},
  ${SEEN.backup.out.toLocaleString('en')} tokens, ${SEEN.backup.seconds} seconds (${SEEN.backup.calls} calls). A look back at night: ${cents(SEEN.night.dollars)} and ${SEEN.night.seconds} seconds (${SEEN.night.calls} calls). A story while nobody
  watched: ${cents(SEEN.away.dollars)} and ${SEEN.away.seconds} seconds (${SEEN.away.calls} calls). A wish: ${cents(SEEN.wish.dollars)} and ${SEEN.wish.seconds} seconds (${SEEN.wish.calls} calls).
- Prices per million tokens, read 2026-12-23: Haiku $${MODELS.haiku.price.input.toFixed(2)} in, $${MODELS.haiku.price.output.toFixed(2)} out, $${MODELS.haiku.price.cacheRead} reread from the cache. DeepSeek
  $${MODELS.deepseek.price.input} in, $${MODELS.deepseek.price.output.toFixed(2)} out, and twice that in its busy hours.

| | Model | Thinking | Longest answer |
| --- | --- | --- | --- |
| Scenes: asked first. Nights: the backup | \`${MODELS.deepseek.model}\` | \`${MODELS.deepseek.effort}\`, as in the story test | scenes ${scene.longest.toLocaleString('en')}, nights ${look.longest.toLocaleString('en')} tokens |
| Nights: asked first. Scenes: the backup | \`${MODELS.haiku.model}\` | \`${MODELS.haiku.effort}\`, as in the story test | the same |

Who is asked first is a setting ("Which model does a job"); these are the starting values, and what the running game uses.

An answer that cannot be used is asked for again, at most twice from each model. Then one line is added at the end:
\`(An earlier answer could not be used: ... Take care of that.)\`

## While nobody watches

When you have been gone for three hours, and then every 2 to 3 hours by day, one bigger story is asked for, until the away days
are over and everyone sleeps. The world plays it like any scene, and what lies somewhere else afterwards stays there until you come.

| | Usually | The most that is set aside |
| --- | --- | --- |
| One happening, DeepSeek, busy hours | ${cents(away1)} | ${cents(worstCase('deepseek', wholeText(happens), happens.longest))} |
| The same from Claude Haiku, the backup | ${cents(away2)} | ${cents(worstCase('haiku', wholeText(happens), happens.longest))} |

- **At most ${AWAY_CALLS} calls in any 24 hours,** second tries and the backup included. So a day away costs about ${(away1 * AWAY_CALLS * 100).toFixed(0)} cents, and three
  days about ${(away1 * AWAY_CALLS * 300).toFixed(0)} cents. If you were gone for long stretches of every single day: about $${(away1 * AWAY_CALLS * 30).toFixed(2)} a month.
- **Only with its own word:** the game asks for it only when started with \`--paid scenes --paid away\`. The running game has it.
- It uses the model for everyday scenes, its backup, the same budget and the pause switch. Without money nothing happens, and habits go on.
- The look back at night is not among these calls. It goes on as before, one question for each creature that was up that day.

Parts 1 and 2 are those of the scenes below, word for word. The third part, an example:

${box(happens.moment)}

### Its sparks

${sparkList(AWAY)}

## A thing to wish for

Now and then, at most about twice a day each, a creature wishes for something that nobody there can make. You say yes, and it
has it. Without this, wishes come from a list of ten things in \`world/making.ts\`, for free. With it a model thinks up a new one
and says how it is drawn. It is asked ahead of time, so nobody waits, and code checks and repairs the drawing. **Nobody looks at
it before it is shown,** so now and then one may look odd: you can say "not this time".

| | Usually | The most that is set aside |
| --- | --- | --- |
| One thing, DeepSeek, busy hours | ${cents(wish1)} | ${cents(worstCase('deepseek', wholeText(wishes), wishes.longest))} |
| The same from Claude Haiku, if you make it the first for scenes | ${cents(wish2)} | ${cents(worstCase('haiku', wholeText(wishes), wishes.longest))} |

- **At most ${WISH_CALLS} calls in any 24 hours,** no second try and no backup: about $${(wish1 * WISH_CALLS * 30).toFixed(2)} a month at the very most.
- **Only with its own word:** \`--paid scenes --paid wishes\`. The running game has it. It uses the model for everyday scenes, the same budget and the pause switch.
- The guess for how long it thinks is the same as for a scene.

### 1. The rules: always the same

${box(wishes.rules)}

### 2. Who wishes: an example

${box(wishes.moment)}

## Why it takes that colour for its room

When a creature has three hearts its room in the old tree waits to be opened. There it tries a few colours,
takes one and says why. Claude Haiku is asked once for each creature, ahead of time, thinking off: usually \$${usually(MIM).toFixed(5)}, at the very most
\$${worstCase('haiku', wholeText(roomQuestion(MIM)), 150).toFixed(4)}.

- **Only with its own word:** \`--paid rooms\`. Without it, or if nothing usable comes, it says plain words of the game's own (\`world/choosing.ts\`).
- At most ${ROOM_CALLS} calls in any 24 hours, and two in a creature's life (the second only if the first came to nothing), within the same budget and pause switch.
- What they call you is not sent. Code offers the colours, and uses an answer only if its colour was on offer and its words are few and plain. With one colour on offer code knows it, however it is written.

### 1. The rules: always the same

${box(roomQuestion(MIM).rules)}

### 2. Who chooses: an example

${box(roomQuestion(MIM).moment)}

A creature that had a room already gets its old colour back. Then the last part is only that one, after "There is one colour for you, and you have wanted it all along:".

## If they have a name for you

The setting "What they call you" is empty at first, and then nothing below is sent. If you fill it in, this stands in
part 2, right below the places, in every scene, every story while you are away, and every look back at night. **So the name goes
to whichever company's model is asked** (Anthropic or DeepSeek). It is not sent when they think up wishes or make new creatures.
Everywhere else in the prompts you stay "the one who watches". It is about ${tokens(named)} tokens more, mostly reread from the cache:
less than a hundredth of a cent a scene. An example with a made-up name:

${box(named)}

- **If you change or empty it,** nothing new is sent. A thought or a line in a diary from before may still hold the old name, until it fades
  after about a week, and may be sent along until then.

## Scenes

**Added for "bonds and making":** the verb \`make\`, two lines about making and presents under
"What the code decides", the sparks "made it", "for you" and (away) "made", and one sentence about the trace while away. The moment
may now say who is close friends, who hardly knows whom, who feels left alone and who has a wish. That is about ${Math.round(1100 / PER_TOKEN / 10) * 10} tokens more
for each scene, or about a hundredth of a cent; most of it is reread from the cache.

Sent in three parts. The first two stay the same from scene to scene, so rereading them costs a tenth.

### 1. The rules: always the same

${box(scene.rules)}

### 2. Who is there, and the places

${box(scene.home)}

### 3. The moment: new every time

An example, made up. What stands under "The spark" is picked by dice.

${box(scene.moment)}

### The sparks

${sparkList(SPARKS)}

## The look back at night

One question for each creature, after five in the morning. The same three parts.

### 1. The rules

${box(look.rules)}

### 2. Who and what is there

${box(look.home)}

For five days after a goodbye this stands below it (never sent yet: nobody has said goodbye):

${box(looksBack.home.slice(look.home.length).trim())}

### 3. One creature's day

An example, made up. The numbered lines are made by code from the log (\`day.ts\`).

${box(look.moment)}
`;
}

if (import.meta.main) {
  fs.writeFileSync(FILE, everyPrompt());
  console.log(`Written: ${FILE}`);
}
