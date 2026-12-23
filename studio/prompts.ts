// Every word that Opus is sent. PROMPTS.md is made from this file, so what the owner reads is what is sent.
//
// The fixed text comes first, and a conversation is only ever added to: that is what prompt caching needs, and Opus's
// own thinking, which is sent back with it, is only valid that way.
import fs from 'node:fs';
import type Anthropic from '@anthropic-ai/sdk';
import type { CreatureRecord } from '../shared/creature.ts';
import type { Start } from './dice.ts';
import { EFFORT, REVISIONS } from './limits.ts';

const page = fs.readFileSync(new URL('../draw/creature-guide.md', import.meta.url), 'utf8');
/** What stands below the first line in the guide's file; above it is meant for us. */
export const GUIDE = page.slice(page.indexOf('\n---\n') + 5).trim();

/** One line for somebody who lives here already. */
export const residentLine = (r: CreatureRecord) => `- ${r.name}: ${r.note} (${r.body.plan}, ${r.skin}, ${r.colors.main})`;

export function draftMessage({ place, thing, material, word }: Start, residents: readonly string[]): string {
  const home = residents.length ? `These already live here or wait in their eggs. Be unlike all of them, in idea, outline and colour:\n${residents.join('\n')}` : 'Nobody lives here yet.';
  return `An egg was found ${place}. This is its starting point. It was rolled with dice, so nobody has thought about whether it fits together:

- something everybody knows: ${thing}
- a material: ${material}
- an odd word: ${word}

The first is what the creature comes from, turned into something that does not exist. Let the other two bend it, in its body, its colours or its temperament. Where it was found matters only if it helps.

${home}

Write the record of the creature that hatches from it.`;
}

export type Seen = { look: number; problems: readonly string[] }; // `look`: the number of the picture

/** What the code has to say about the record in this picture. */
function notes(repairs: readonly string[], problems: readonly string[], alike: string | null): string {
  const lines = [
    ...repairs.map((r) => `- The code could not use a value and changed it. ${r}`),
    ...problems.map((p) => `- When it was put through its movements, something went wrong. ${p}`),
    ...(alike ? [`- On paper it is much like ${alike}, who is here already.`] : []),
  ];
  return lines.length ? `\n${lines.join('\n')}\n` : '';
}
const SHOWS = 'The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.';
const JUDGE = 'Look at it as somebody would who meets it for the first time and has not read the record. Can they see the idea, starting with the outline? Is it something that does not exist, or could it be mistaken for a real animal? Does every part belong? Is something hidden, broken, muddy, in the way of the face, or simply dull?';

export function lookMessage(look: number, { repairs = [], problems = [], alike = null }: { repairs?: readonly string[]; problems?: readonly string[]; alike?: string | null } = {}): string {
  return `Picture ${look}: this is your creature, drawn from your record. ${SHOWS}
${notes(repairs, problems, alike)}
${JUDGE}

If it needs work, answer with {"looks": "what does not work, and what you change", "record": {the whole new record}}. You may change anything, even the idea, but keep to the starting point. You will see the new one too.
${problems.length ? 'It cannot hatch as long as something goes wrong in its movements, so this one needs a change.' : 'If you would not change anything, answer with {"looks": "why it works", "done": true}.'}
Answer with one JSON object and nothing else. This is look ${look}; at most ${REVISIONS} changes are possible.`;
}

/** The last look only chooses. So whoever hatches was seen exactly as it is, and nothing is changed unseen. */
export function lastMessage(look: number, { repairs = [], problems = [], alike = null, able }: { repairs?: readonly string[]; problems?: readonly string[]; alike?: string | null; able: readonly number[] }): string {
  return `Picture ${look}: this is your creature, drawn from your record. ${SHOWS}
${notes(repairs, problems, alike)}
${JUDGE}

This was the last look, and nothing can be changed any more. Which picture shows the creature that should hatch? You can choose from: ${able.join(', ')}. Choose the one that somebody would be happiest to meet, also if it is an earlier one.
Answer with {"looks": "why this one", "show": the number of the picture}, or with "show": 0 if none of them is fit to be seen. Then this egg starts again with other dice.
Answer with one JSON object and nothing else.`;
}

export type Turn = Anthropic.MessageParam;
export type Request = { max_tokens: number; thinking: Anthropic.ThinkingConfigParam; output_config: Anthropic.OutputConfig; system: Anthropic.TextBlockParam[]; messages: Turn[] };

const remember = { cache_control: { type: 'ephemeral' as const } }; // for five minutes; four places at most in one request
export const request = (messages: Turn[], maxTokens: number): Request => ({
  max_tokens: maxTokens,
  thinking: { type: 'adaptive' },
  output_config: { effort: EFFORT },
  system: [{ type: 'text', text: GUIDE, ...remember }],
  messages,
});
export const draftTurn = (start: Start, residents: readonly string[]): Turn => ({ role: 'user', content: draftMessage(start, residents) });
/** `again`: somebody will read this far again, so it is worth storing. After the last look nobody does. */
export const lookTurn = (png: string, text: string, again: boolean): Turn => ({
  role: 'user',
  content: [
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: png } },
    { type: 'text', text, ...(again ? remember : {}) },
  ],
});
