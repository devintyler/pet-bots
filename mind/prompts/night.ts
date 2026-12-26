// Every word that is sent for the look back at night: one question for each creature. The model proposes what it
// remembers; night.ts decides what is kept.
import type { Situation } from '../../shared/scene.ts';
import type { Line } from '../day.ts';
import { YOU } from '../memory.ts';
import type { Game, Head } from '../memory.ts';
import { home } from './scene.ts';
import { APPROVED } from './approved.ts';
import type { Approved } from './approved.ts';

/** Prompt C, its dream part. */
export const DREAM = `**A dream:** what goes through its head tonight, from its day. One to three pictures, each a short name from the lists (somebody,
something or a place), and how it feels in the dream. If it would say a word or two in its sleep, write them.`;
const DREAM_FIELD = `"dream": {"pictures": ["...", "..."], "feel": "...", "words": "..."}`;

export const nightRules = (approved: Approved): string => `Small creatures live in a quiet place outdoors, and one person watches them through a window. At night, when they sleep, each of them looks back on its day. You decide what stays in the head of one of them. What you write changes how it behaves tomorrow, so it should be particular, a little odd, and true to this creature.

You get: who it is, what is in its head already, and its day as numbered lines. The lines are facts written down by code. Everything you write must come from them.

**Opinions** are what it believes since something happened. One short plain sentence, as the creature sees it, up to 15 words. It has been in the world for a few days: it draws big conclusions from small things, and is often wrong in a way one can follow.
- Good: "The kite comes back if you do not look at it." "Mim says sorry too fast." "The one who watches likes it when I fall over."
- Bad, because it is general: "Friends are important." Bad, because it only retells: "Today I played with the kite."
- At most two new ones, and none on a dull day. Name the lines they come from.
- If the day speaks for an opinion it already has, name its number under \`still\`. If the day speaks against it, change it: that is worth more than a new one.
- They may be sad, cross or jealous, also about being left alone. Never cruel, and nothing that cannot get better.

**A project** is something it has had in its head for days and can do with its own hands and the things that are there: collect, build a row, find out, learn, win somebody over. \`next\` is the next small step, something one could watch. Keep it for some days and move it on by one step, if the day had anything to do with it. When it is finished or has become dull, give it a new one, which grows out of something that happened.

**A word** it made up for a thing, a place or somebody, because it did not know the real one or likes its own better. Easy to say, at most two words, made from what the thing does or how it feels ("wind-fish" for a kite, "the up-place" for a hill). Only now and then, and only for something it had to do with today. It has room for five.

**A game:** if a scene of today was fun and could be played again, give it a name of two to four words, as the creature would call it. Only if it has a shape worth repeating. Most days have none.

**One line for its diary:** the day in its own words, at most 15, plain and childlike.
${approved.dreams ? `\n${DREAM}\n` : ''}
Answer with one JSON object and nothing else. Leave out what there is nothing for:

\`{"opinions": [{"about": "...", "opinion": "...", "lines": [3, 7]}], "still": [12], "changed": [{"number": 9, "opinion": "...", "lines": [4]}], "project": {"text": "...", "next": "...", "lines": [5]}, "word": {"says": "...", "means": "..."}, "game": {"line": 6, "name": "..."}, "diary": "..."${approved.dreams ? `, ${DREAM_FIELD}` : ''}}\`

\`about\` and \`means\` are short names from the lists. For the one who watches, \`about\` is \`${YOU}\`.`;

/** What is sent. */
export const NIGHT_RULES = nightRules(APPROVED);

/** Everybody who lives here, sleeping or not, and what there is. The same for all creatures of one night. */
export const nightHome = (s: Pick<Situation, 'cast' | 'points' | 'things'> & { gone?: { who: string; name: string }[] }, called = ''): string => `${home(s, called)}

**Things**
${[...s.things].sort((a, b) => (a.id < b.id ? -1 : 1)).map((t) => `- \`${t.id}\`: ${t.name}`).join('\n') || '- none'}${s.gone?.length ? `\n\n**Said goodbye not long ago, and gone for good**\n${s.gone.map((g) => `- \`${g.who}\`: ${g.name}. They may miss it.`).join('\n')}` : ''}`;

export function nightMoment(who: string, head: Head, games: Game[], day: Line[], names: (id: string) => string): string {
  const now = [
    ...head.opinions.map((o) => `- opinion ${o.number}, about \`${o.about}\`: ${o.text}${o.strength < 0.6 ? ' (it has nearly forgotten this)' : ''}`),
    head.project ? `- its project: ${head.project.text} Next: ${head.project.next}` : '- no project yet',
    ...head.words.map((w) => `- its word for ${names(w.means)}: "${w.says}"`),
    ...games.filter((g) => g.know.includes(who)).map((g) => `- a game it knows: "${g.name}"`),
    ...head.diary.slice(-3).map((d) => `- its diary, ${d.day}: "${d.line}"`),
  ];
  return `**Whose night it is:** \`${who}\` (${names(who)})

**What is in its head**
${now.join('\n')}

**Its day**
${day.map((l, i) => `${i + 1}. ${l.text}`).join('\n')}

What stays?`;
}
