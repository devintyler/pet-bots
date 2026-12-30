// The matters of taste on the sample page, two or three versions each, and how the owner's picks are kept and sent: kept in
// this browser at once, sent with one tap to the little server (home/tools/choose-server.ts), as the earlier choosing pages
// did. What is sent lands in choose-results/ beside the server.
import { PICKED } from '../../shared/toasting.ts';
import type { Choices } from '../../shared/toasting.ts';

export type Topic = { id: keyof Choices; title: string; versions: { id: string; name: string; about: string }[] };

export const TOPICS: readonly Topic[] = [
  {
    id: 'hold', title: 'How the stick is held',
    versions: [
      { id: 'A', name: 'Out over the fire', about: 'Both hands, the stick reaching out nearly level, the marshmallow at the side of the flames.' },
      { id: 'B', name: 'Up, like a fishing rod', about: 'The stick tilted up, the marshmallow dangling higher, by the tips of the flames.' },
      { id: 'C', name: 'Close and careful', about: 'A shorter reach, leaning in towards the fire, its eyes never leaving it.' },
    ],
  },
  {
    id: 'brown', title: 'How it browns and burns',
    versions: [
      { id: 'A', name: 'Evenly', about: 'White to cream to golden all over, with a few warmer patches. Burnt: black all over.' },
      { id: 'B', name: 'From below, turned', about: 'The side towards the fire browns first; it is turned twice so the other side catches up.' },
      { id: 'C', name: 'Puffs up', about: 'It swells as it warms and gets a crisp golden skin with pale cracks. Burnt: a black crust.' },
    ],
  },
  {
    id: 'burn', title: 'When it catches fire',
    versions: [
      { id: 'A', name: 'A small flame', about: 'A little flame of its own, then out with a thin wisp of smoke.' },
      { id: 'B', name: 'Big flame, smoke, embers', about: 'A bigger flame trailing dark smoke; once out, its crust glows with embers for a moment.' },
    ],
  },
  {
    id: 'help', title: 'How the friend helps',
    versions: [
      { id: 'A', name: 'They blow together', about: 'The friend leans in and both puff at it until it is out.' },
      { id: 'B', name: 'One big puff', about: 'The friend takes a deep breath and blows it out in one go; the toaster just waves it.' },
      { id: 'C', name: 'Fans it out', about: 'The friend flaps and fans at the flame until it gives in.' },
    ],
  },
  {
    id: 'sound', title: 'The sounds',
    versions: [
      { id: 'A', name: 'Soft and close', about: 'A quiet sizzle that grows as it browns, a soft "fff" as it catches, breathy puffs.' },
      { id: 'B', name: 'Bouncy', about: 'The sizzle and a little rising whistle as it browns, a chime when golden, a "poof" as it catches, squeaky puffs.' },
    ],
  },
];

type Mark = { pick?: string; text?: string };
const KEY = 'choose-marsh-1';

/** The picks: kept in this browser at once; the page plays what is picked. */
export class Marks {
  marks: Record<string, Mark> = {};
  constructor() {
    try {
      this.marks = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    } catch {} // a private window keeps nothing: the page still works
  }
  #keep(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.marks));
    } catch {}
  }
  pick(id: string, value: string | undefined): void {
    this.marks[id] = { ...this.marks[id], pick: value };
    this.#keep();
  }
  text(id: string, text: string): void {
    this.marks[id] = { ...this.marks[id], text };
    this.#keep();
  }
  /** What is played: the pick, or where nothing is picked here, what the owner picked (the game's). */
  choices(): Choices {
    return Object.fromEntries(TOPICS.map((t) => [t.id, t.versions.some((v) => v.id === this.marks[t.id]?.pick) ? this.marks[t.id].pick : PICKED[t.id]])) as Choices;
  }
  /** What goes to the server: with the names of the topics and versions, so that the file can be read without the page. */
  sending(): Record<string, Record<string, string>> {
    const out: Record<string, Record<string, string>> = {};
    for (const t of TOPICS) {
      const m = this.marks[t.id], v = t.versions.find((x) => x.id === m?.pick);
      if (v || m?.text) out[t.id] = { name: t.title, ...(v && { pick: `${v.id}. ${v.name}` }), ...(m?.text && { text: m.text }) };
    }
    if (this.marks.overall?.text) out.overall = { name: 'Anything else', text: this.marks.overall.text };
    return out;
  }
  async send(): Promise<number> {
    const marks = this.sending();
    const answer = await fetch('/choose-result', { method: 'POST', body: JSON.stringify({ page: 'marsh', marks }) });
    if (!answer.ok) throw new Error(String(answer.status));
    return Object.keys(marks).length;
  }
}
