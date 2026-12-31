// Everybody who was said goodbye to, the last one first: a picture, the name, how long it lived here and its last words. For the page
// "Who has left" and for the settings in the game, which each draw the pictures in their own way.
import { check } from '../../shared/check.ts';
import { LeftHome } from '../../shared/messages.ts';
import { element } from '../settings-form.ts';

const DAY = 86_400_000;
const date = (at: number) => new Date(at).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
function stayed(came: number | undefined, left: number): string {
  if (came === undefined) return `Left on ${date(left)}.`;
  const days = Math.max(1, Math.round((left - came) / DAY));
  return `Lived here for ${days} day${days > 1 ? 's' : ''}, and left on ${date(left)}.`;
}
type One = LeftHome['who'][number];

/** Fills `list`, and says in `note` how it went. `picture` makes the place for the picture of one of them. */
export async function showLeft(note: HTMLElement, list: HTMLElement, picture: (one: One) => HTMLElement): Promise<LeftHome['who']> {
  let status = 0, found: ReturnType<typeof check<LeftHome>> | null = null;
  try {
    const reply = await fetch('/left', { signal: AbortSignal.timeout(10_000) });
    status = reply.status;
    if (reply.ok) found = check(LeftHome, await reply.json());
  } catch {}
  if (!found?.ok) {
    note.textContent = status === 403 ? 'Only the owner can see this.' : found ? 'This list cannot be read at the moment.' : 'The home cannot be reached at the moment.';
    return [];
  }
  const { who } = found.value;
  note.textContent = who.length ? 'They are not forgotten.' : 'Nobody has left. Everybody who ever lived here is at home.';
  list.replaceChildren(...[...who].reverse().map((one) => {
    const box = element('section', 'group');
    box.append(picture(one), element('h2', '', one.record.name), element('p', '', one.record.note), element('p', 'when', stayed(one.came, one.left)), ...(one.words ? [element('p', '', `“${one.words}”`)] : []));
    return box;
  }));
  return who;
}
