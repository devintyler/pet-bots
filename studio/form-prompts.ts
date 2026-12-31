// Every word that Opus is sent for a new form. PROMPTS-FORMS.md is made from this file (tools/form-prompts-page.ts), so what the
// owner reads is what is sent. The creature guide goes in front of it, the same as for an egg.
import type Anthropic from '@anthropic-ai/sdk';
import type { CreatureRecord } from '../shared/creature.ts';
import { KEPT, MAY_GO, MOST_OWN, MOST_OWN_PAIR, PLACES } from './forms.ts';
import type { FormKind } from './forms.ts';
import type { Turn } from './prompts.ts';

/** `lives`: what each of them has lived through, in short lines written by code (world/lives.ts). */
export type Wanted = { kind: FormKind; records: readonly CreatureRecord[]; lives: readonly (readonly string[])[] };

/** The record as Opus reads it. What the owner tuned of a voice is left out: it is no business of a new look. */
const written = ({ voice: { tuned: _, ...voice }, ...record }: CreatureRecord) => JSON.stringify({ ...record, voice });
const lines = (list: readonly string[]) => list.map((l) => `- ${l}`).join('\n');
const freePlaces = (r: CreatureRecord) => PLACES.filter((p) => !r[p]);
const room = (r: CreatureRecord, most = MOST_OWN) => {
  const free = freePlaces(r), own = Math.max(0, most - r.own.length);
  return `Free places: ${free.join(', ') || 'none'}, and room for ${own || 'no'} more ${own === 1 ? 'part' : 'parts'} of its own.`;
};

function secondEgg({ records: [old], lives: [life] }: Wanted): string {
  return `This time you do not invent a new creature. One that lives here already has wrapped itself up, as if in a second egg, and will come out changed. That happens now and then in its life. The picture shows it as it is now, and this is its record:

${written(old)}

What it has lived through:
${lines(life)}

Show what this life has made of it: the same creature, turned up. Somebody who loves it must know it at first sight, and be delighted.

- **Its colours change,** clearly, and in a direction that its life and its idea explain.
- **Something is added** that changes the outline: one large thing that belongs to its idea and could only have grown on this one. One small thing may go with it.
- **Little is taken away.** What it had it still has, perhaps larger, brighter or of another material. At most ${MAY_GO} of its parts may go.
- Nothing may cover the face.

The code copies these fields from the old record, so leave them out: ${KEPT.join(', ')}.
You can change: note, colors, pattern, ${PLACES.join(', ')}, own. ${room(old)} \`own\` is taken as a whole list: repeat the parts that stay. \`null\` takes a part away.
Write a new note: one or two short sentences about what it is now.

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "changes": {only the fields that change}}.`;
}

function pair({ records: [a, b], lives }: Wanted): string {
  return `This time you do not invent a new creature. Two that live here already are best friends, and for some days they will match: each gets a few small additions, so that anybody sees at once that they belong together. The pictures show them as they are now, first ${a.name}, then ${b.name}.

The record of ${a.name}:
${written(a)}

What it has lived through:
${lines(lives[0])}

The record of ${b.name}:
${written(b)}

What it has lived through:
${lines(lives[1])}

Give each of the two something that is plainly the other's, so that anybody who knows them sees at once whom it is matching: a small copy of one of the friend's own parts, in the friend's colour and material. Hands and paws may take the friend's colour too. Invent no new colour and no new thing. Use the friend's colour values exactly as its record gives them. Each keeps everything it has, and it has to be seen from across a meadow, on both of them.

- **Only add.** Nothing they have is changed or taken away, and their skin stays as it is.
- One or two additions for each are plenty. Nothing may cover a face, or a light in a chest.
- ${a.name}: ${room(a, MOST_OWN_PAIR)}
- ${b.name}: ${room(b, MOST_OWN_PAIR)}
- A matching look may have one part of its own more than the guide says, for what it borrows.
- In \`own\` write only the new parts. In \`colors\` you can set hands and paws, and nothing else.
- Write a new note for each: one or two short sentences.

Answer with one JSON object and nothing else: {"looks": "what each takes from the other", "changes": [{only what is added to ${a.name}}, {only what is added to ${b.name}}]}.`;
}
export const firstMessage = (w: Wanted): string => (w.kind === 'pair' ? pair(w) : secondEgg(w));

/** What the code has to say about the records in these pictures. */
export type Notes = { repairs: readonly string[]; problems: readonly string[] };
const notes = ({ repairs, problems }: Notes) => {
  const said = [...repairs.map((r) => `The code did not use everything as you wrote it. ${r}`), ...problems.map((p) => `This will not do. ${p}`)];
  return said.length ? `\n${lines(said)}\n` : '';
};
const SHOWS = 'The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.';
const shows = (kind: FormKind, look: number) => (kind === 'pair' ? `Look ${look}: this is how the two would look, drawn from your changes, in the same order. ${SHOWS}` : `Look ${look}: this is how it would come out, drawn from your changes. ${SHOWS}`);
const JUDGE = {
  'second-egg': 'Compare it with the first picture. Is it plainly the same creature, at first sight? Is the change worth a big moment, or would somebody hardly notice? Can one see from the outline what was added? Is something hidden, broken, muddy, or in the way of the face?',
  pair: 'Compare them with the first pictures. Is each of them plainly the same as before? Would somebody who sees only these two pictures say that they belong together, and see by what? Can you tell from each one alone which friend it borrowed from? Is something hidden, broken, muddy, or in the way of a face?',
};
const FORM = { 'second-egg': '{only the fields that change, compared with the old record, all of them again}', pair: '[{everything that is added to the first}, {everything that is added to the second}]' };

export function lookMessage(kind: FormKind, look: number, left: number, seen: Notes): string {
  return `${shows(kind, look)}
${notes(seen)}
${JUDGE[kind]}

If it needs work, answer with {"looks": "what does not work, and what you change", "changes": ${FORM[kind]}}. You will see the new one too.
${seen.problems.length ? 'As it is it cannot stay, so this one needs a change.' : 'If you would not change anything, answer with {"looks": "why it works", "done": true}.'}
Answer with one JSON object and nothing else. At most ${left} more ${left === 1 ? 'change is' : 'changes are'} possible.`;
}
/** The last look only chooses. So whatever is worn was seen exactly as it is, and nothing is changed unseen. */
export function lastMessage(kind: FormKind, look: number, able: readonly number[], seen: Notes): string {
  return `${shows(kind, look)}
${notes(seen)}
${JUDGE[kind]}

This was the last look, and nothing can be changed any more. Which look should it be? You can choose from: ${able.join(', ')}.
Answer with {"looks": "why this one", "show": the number of the look}, or with "show": 0 if none of them would delight somebody who loves ${kind === 'pair' ? 'them. Then they stay' : 'it. Then it stays'} as before.
Answer with one JSON object and nothing else.`;
}

const remember = { cache_control: { type: 'ephemeral' as const } }; // for five minutes; four places at most in one request
/** `again`: somebody will read this far again, so it is worth storing. */
export function turnOf(pngs: readonly string[], text: string, again: boolean): Turn {
  const pictures = pngs.map((data): Anthropic.ImageBlockParam => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data } }));
  return { role: 'user', content: [...pictures, { type: 'text', text, ...(again ? remember : {}) }] };
}
