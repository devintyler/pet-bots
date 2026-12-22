// Every word the model is sent. PROMPTS.md is made from this file, so what the owner reads is what is sent.
import fs from 'node:fs';
import { MODEL, EFFORT, MAX_TOKENS, LOOKS } from './settings.js';

export const GUIDE = fs.readFileSync(new URL('./guide.md', import.meta.url), 'utf8').trim();

// Where each egg was found. One per egg, in this order, so the two groups get different ones.
export const PLACES = [
  'behind the woodpile, on the first cold morning',
  'under a bridge, after three days of rain',
  'on a windowsill, at noon, in full sun',
  'at the bottom of a drawer nobody opens',
  'in tall grass, at dusk, with the crickets going',
  'on the beach, just above the line of seaweed',
  'on the roof, the night of the strong wind',
  'beside the path to the well, before anyone was up',
  'in the pocket of a coat bought second-hand',
  'on a high ledge, where the snow had not melted',
  'among the onions, late in the summer',
  'at a railway stop where no train comes any more',
  'under the stairs, during a power cut',
  'in a hollow stump, in thick fog',
  'on the kitchen table, though nobody had put it there',
  'at the edge of a frozen pond, in the afternoon',
  'in an old quarry, under a full moon',
  'inside a rolled-up carpet, in spring',
  'by the back door, next to the empty bottles',
  'in the orchard, the day after the harvest',
  'on a hilltop, minutes before a thunderstorm',
  'in the reeds, while the mist was lifting',
  'in the attic, on a very hot evening',
  'on a doorstep, on the last day of the year',
];

const resident = (r) =>
  `- ${r.name}: ${r.note} (${[r.body?.plan, r.skin, r.colors?.main].filter(Boolean).join(', ')})`;

export function draftMessage(place, residents) {
  const home = residents.length
    ? `These already live here. Be unlike all of them, in idea, outline and colour:\n${residents.map(resident).join('\n')}`
    : 'Nobody lives here yet.';
  return `An egg was found ${place}. Let that matter only if it helps the idea.\n\n${home}\n\nWrite the record of the creature that hatches from it.`;
}

export function lookMessage(round, { replaced = [], problems = [] } = {}) {
  const notes = [
    ...replaced.map((x) => `- The code did not know a word and replaced it. ${x}`),
    ...problems.map((x) => `- When it was put through its movements: ${x}`),
  ];
  return `This is your creature, drawn from your record. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.
${notes.length ? `\n${notes.join('\n')}\n` : ''}
Look at it as somebody would who meets it for the first time and has not read the record. Can they see the idea, starting with the outline? Is something hidden, broken, muddy, in the way of the face, or simply dull?

If it needs work, answer with {"looks": "what does not work, and what you change", "record": {the whole new record}}. You may change anything, even the idea.
If you would not change anything, answer with {"looks": "why it works", "done": true}.
Answer with one JSON object and nothing else. This is look ${round} of ${LOOKS}${round === LOOKS ? ', so a new record is shown as it comes out, without another look' : ''}.`;
}

// The same start for every request, so all of them can read it from the cache.
const cached = { cache_control: { type: 'ephemeral' } };
export const request = (messages) => ({
  model: MODEL,
  max_tokens: MAX_TOKENS,
  thinking: { type: 'adaptive' },
  output_config: { effort: EFFORT },
  system: [{ type: 'text', text: GUIDE, ...cached }],
  messages,
});
export const draftTurn = (place, residents) => ({ role: 'user', content: draftMessage(place, residents) });
export const lookTurn = (round, png, notes) => ({
  role: 'user',
  content: [
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: png } },
    // Remember everything up to here, unless this is the last round and nothing will read it again.
    { type: 'text', text: lookMessage(round, notes), ...(round < LOOKS ? cached : {}) },
  ],
});
