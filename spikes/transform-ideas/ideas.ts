// Five ideas for how a transformation could work, and what Opus is asked for each of them. Nothing here is part of the game:
// it prepares a talk with the owner. The life stories are made up; the creatures are real ones.
//
// `keeps` is what the CODE copies from the old record after Opus has answered, whatever Opus wrote. So "what stays the
// same" is a promise and not a hope, and how long that list is, is the biggest difference between the ideas.
import fs from 'node:fs';
import type { CreatureRecord } from '../../shared/creature.ts';

type Field = keyof CreatureRecord;
export type Job = {
  id: string; // of the picture and the result
  who: string; // the file of the creature, from the top of the project
  idea: string; // one line: what kind of change this is
  story: string; // what it has lived through
  ask: string; // what should become of it
  keeps: readonly Field[];
  after?: string; // another job that has to be finished first: its result is shown to Opus too
};
const FACE = ['name', 'eyes', 'mouth', 'nose', 'cheeks'] as const;
const example = (name: string) => `shared/examples/creatures/${name}.json`;
const RUSTLEWHIRL = 'docs/keepers/rustlewhirl.json';

export const JOBS: Job[] = [
  {
    id: 'second-egg', who: RUSTLEWHIRL, idea: 'It wraps itself up for some days, like in a second egg, and comes out as something new.',
    story: 'It has lived here for three months. It made more things than anybody else: crowns of leaves, small piles, drawings of its friends. It carried everything it liked to one spot under the old tree and slept there. In the last week it wound its leaves round itself, tighter every night, until only a big rustling bundle was left.',
    ask: 'What comes out of the bundle? It is grown up now, and what it did most, collecting and making, has shaped its body. This is the largest change there is: a new outline, new parts, new colours if they fit. But its friends must know it at once: the face stays, and one thing about it must still say "whirl of dry leaves".',
    keeps: [...FACE, 'voice'],
  },
  {
    id: 'feeling', who: example('thunderpuff'), idea: 'One great feeling runs over, and for some hours it has another form. Then it changes back, and can do it again when the feeling returns.',
    story: 'It has barked at everything for weeks, and there was never any lightning. Today its small, shy friend was frightened by a noise in the dark. It flew in between, barked as loud as it could, and this time the lightning came.',
    ask: 'Show the form it has while it is full of courage: the storm it always wanted to be. It lasts only for some hours, so it is clearly the same creature, turned up: the same body and face, but its colours, its light and what grows on it may change a lot. Proud, not dangerous.',
    keeps: [...FACE, 'note', 'body', 'head', 'skin', 'legs', 'arms'],
  },
  {
    id: 'pair-steepwell', who: example('steepwell'), idea: 'Two best friends change in the same moment and become a matching pair.',
    story: 'Its best friend is Selvedge, a shy moth that carries a bit of moonlight in its chest and has soft brown and cream wings. Every evening the two sat on the jetty: Selvedge gave the light, and Steepwell, the teapot, poured. By now they walk alike and nod at the same moment.',
    ask: 'It changes together with Selvedge, and the two become a pair, as a cup belongs to its saucer. Steepwell stays a teapot, but something of the moth and its moonlight has become part of it. Give the pair ONE sign that both can wear, so that anybody sees that they belong together, and say in "looks" what it is.',
    keeps: [...FACE, 'voice', 'mind'],
  },
  {
    id: 'pair-selvedge', who: example('selvedge'), after: 'pair-steepwell', idea: 'Two best friends change in the same moment and become a matching pair.',
    story: 'Its best friend is Steepwell, a round teapot of blue glaze. Every evening the two sat on the jetty: Selvedge gave the light of the moon in its chest, and Steepwell poured. By now they walk alike and nod at the same moment.',
    ask: 'It changes together with Steepwell, who has changed already: its new record is below. Selvedge stays a moth with moonlight, but something of the teapot has become part of it. It must wear the sign of the pair that Steepwell wears, in its own way.',
    keeps: [...FACE, 'voice', 'mind'],
  },
  {
    id: 'journey', who: example('beware'), idea: 'It goes away on a journey by itself and comes back changed by the place where it was.',
    story: 'For days it stood in front of the ring of stones and stared. Then it went through, alone. On the other side is a cave full of crystals: violet and turquoise, dark and quiet, with light that comes out of the stone. It charged at everything there too. After two days it came back through the ring.',
    ask: 'Show how it came home. Its body and its face are the same, but the cave has rubbed off on it: what its skin and its horns are made of, its colours, a pattern, perhaps something that has begun to grow on it. One horn is still straight and the other one is still soft and curled. A traveller, a little proud of it.',
    keeps: [...FACE, 'body', 'head', 'muzzle', 'arms', 'legs', 'legLength', 'voice', 'mind'],
  },
  {
    id: 'treasure', who: RUSTLEWHIRL, idea: 'A thing that it never lets go of becomes a part of it.',
    story: 'Long ago the owner gave it a small star that shines, "Borrowed star". It has carried the star every day since then, slept on it, and never swapped it for anything. This morning the star is nowhere to be found, and Rustlewhirl shines.',
    ask: 'The star has become a part of its body. This is a small change with a clear meaning: the star, its light and its warm yellow must be seen at once, in a place that makes sense for a whirlwind of leaves, and the rest has only shifted a little to go with it.',
    keeps: [...FACE, 'body', 'voice', 'mind', 'moves', 'arms', 'legs'],
  },
];

export const loadRecord = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8')).record;

// ---- the words that are sent; the creature guide (draw/creature-guide.md) goes first, as for an egg ----

export function firstMessage(job: Job, old: CreatureRecord, partner?: CreatureRecord): string {
  return `This time you do not invent a new creature. One that lives here already is about to transform, which happens a few times in its life at most. The picture shows it as it is now, and this is its record:

${JSON.stringify(old)}

What kind of change this is: ${job.idea}

What it has lived through: ${job.story}

${job.ask}
${partner ? `\nThe new record of its friend ${partner.name}:\n${JSON.stringify(partner)}\n` : ''}
These fields stay exactly as they are, because the code copies them from the old record: ${job.keeps.join(', ')}. Everything else is yours. Whoever loved the old one should be delighted, and never feel that it was swapped for another.${job.keeps.includes('note') ? '' : ' Write a new note: one or two short sentences about what it is now.'}

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "record": {the whole new record}}.`;
}

const SHOWS = 'The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings.';
const JUDGE = 'Compare it with the first picture. Is it plainly the same creature? Is the change worth a big moment, or would somebody hardly notice? Can one see from the outline what happened to it? Is something hidden, broken, muddy, or in the way of the face?';
const notes = (lines: readonly string[]) => (lines.length ? `\n${lines.map((l) => `- ${l}`).join('\n')}\n` : '');

export const lookMessage = (look: number, changes: number, wrong: readonly string[], broken: boolean): string => `Picture ${look + 1}: this is how it looks after the change, drawn from your record. ${SHOWS}
${notes(wrong)}
${JUDGE}

If it needs work, answer with {"looks": "what does not work, and what you change", "record": {the whole new record}}.
${broken ? 'Something goes wrong in its movements, so this one needs a change.' : 'If you would not change anything, answer with {"looks": "why it works", "done": true}.'}
Answer with one JSON object and nothing else. At most ${changes} more ${changes === 1 ? 'change is' : 'changes are'} possible.`;

export const lastMessage = (look: number, wrong: readonly string[], able: readonly number[]): string => `Picture ${look + 1}: this is how it looks after the change, drawn from your record. ${SHOWS}
${notes(wrong)}
${JUDGE}

Nothing can be changed any more. Which one should it become? You can choose from these pictures: ${able.map((n) => n + 1).join(', ')}.
Answer with one JSON object and nothing else: {"looks": "why this one", "show": the number of the picture}.`;
