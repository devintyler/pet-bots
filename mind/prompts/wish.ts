// What a model is told when a creature is about to wish for something that nobody here can make. It thinks the thing up and
// says how it is drawn; the checker of `shared/item.ts` repairs or refuses the answer. It is asked ahead of time, so nobody
// waits for it, and without it the wishes come from the small list in world/making.ts.
import { FORMS, SOUNDS } from '../../shared/item.ts';
import { SURFACES } from '../../shared/creature.ts';

export type Wisher = { who: string; name: string; note: string; mind: { bold: number; cheer: number; curious: number } };

export const WISH_RULES = `Small creatures live in a quiet place outdoors, and one person watches over them. Now and then one of them wishes for a thing that nobody there could make. You think up that thing, and say how it is drawn.

**The thing**
- It fits in two small hands. It is a thing, not somebody, and it needs no words to be understood.
- One clear idea that this creature in particular would want: something everybody knows, with one thing about it that is not so in our world. "A bell that rings when it wants to", "a cup of cloud".
- No brands, no weapons, no writing on it, nothing for grown-ups.
- \`name\`: at most 24 characters, plain words. \`note\`: one short dry sentence about it, at most 90 characters.

**How it is drawn**
- Two to eight \`layers\`, simple forms on top of each other, the first one at the back. It has to be recognised at the size of a thumbnail: a large main form first, then the few parts that say what it is.
- Every form fills a box from -1 to 1 and is then sized: \`w\` and \`h\` (0.03 to 1.5; without \`h\` it is as high as wide), moved by \`x\` (to the right) and \`y\` (up), and turned by \`rot\` degrees. The whole should stay within -1 and 1, and stand on -1 or lie a little above it.
- \`form\`: ${FORMS.join(', ')}. \`surface\`: ${SURFACES.join(', ')}. \`color\`: "#rrggbb", soft and warm, with enough contrast between neighbours.
- \`size\` 0.12 to 0.2. \`bounce\` 0 to 1. \`rolls\` and \`floats\`: true or false. \`light\`: a colour, only if it glows. \`sound\` when it is shaken: ${SOUNDS.join(', ')}.

Answer with one JSON object and nothing else, like this one:

\`{"name": "Very small lantern", "note": "Enough light for one.", "size": 0.15, "bounce": 0.2, "rolls": false, "floats": false, "light": "#ffc46b", "sound": "none", "layers": [{"form": "jar", "w": 0.7, "h": 0.8, "y": -0.12, "color": "#ffd9a0", "surface": "smooth"}, {"form": "drop", "w": 0.26, "h": 0.4, "y": -0.16, "color": "#ff9a45", "surface": "glow"}, {"form": "cap", "w": 0.6, "h": 0.3, "y": 0.76, "color": "#7a5a48", "surface": "wood"}]}\``;

export const wishMoment = ({ name, note, mind: m }: Wisher, known: string[]): string => {
  const level = (v: number, low: string, high: string) => (v < 0.35 ? low : v > 0.65 ? high : '');
  const is = [level(m.bold, 'timid', 'bold'), level(m.cheer, 'grumpy', 'cheerful'), level(m.curious, 'not very curious', 'very curious')].filter(Boolean);
  return `**Who wishes:** ${name}. ${note}${is.length ? ` (${is.join(', ')})` : ''}

**There already, so something else:** ${known.slice(-30).join(', ') || 'nothing yet'}.`;
};
