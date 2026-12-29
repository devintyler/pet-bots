// What the page says about forms and second eggs. Only sentences, so that a test can read them.
import type { Wardrobe } from '../shared/forms.ts';
import type { EggNow } from '../shared/messages.ts';

type Form = Wardrobe['forms'][number];
const MINUTE = 60_000, HOUR = 60 * MINUTE;

/** "in about 5 hours". It is not exact on purpose: an egg takes the time it takes. */
export function inAbout(ms: number): string {
  if (ms < 2 * MINUTE) return 'any moment now';
  if (ms < 50 * MINUTE) return `in about ${Math.round(ms / MINUTE)} minutes`;
  const hours = Math.round(ms / HOUR);
  if (hours < 2) return 'in about an hour';
  return hours < 36 ? `in about ${hours} hours` : `in about ${Math.round(hours / 24)} days`;
}
export function aboutEgg({ of, ready, called }: EggNow, now: number, owner: boolean): string {
  if (!of) return '';
  if (called) return `${of.name} is coming out!`;
  if (ready) return `${of.name} has changed in there, and is ready.${owner ? ' Tap the egg, and everybody comes to see.' : ''}`;
  return `${of.name} has wrapped itself up, and is changing in there. It comes out ${inAbout(of.about - now)}. Nothing about it is lost: it stays ${of.name}.`;
}
/** A new egg that is tapped before it can be opened. */
export const waitingEggSays = (state: 'resting' | 'growing', about: number | undefined, now: number): string =>
  state === 'resting' ? 'Fast asleep. This egg waits until there is room at home.' : `Something is growing in there. It can be opened ${inAbout((about ?? now) - now)}.`;
export function formName({ kind, friend, ended }: Form): string {
  if (kind === 'original') return 'As it hatched';
  if (kind === 'pair') return `${ended ? 'When it matched' : 'Matches'} ${friend ?? 'a friend'}`;
  return 'From its second egg';
}
/** Who has chosen what it wears, and for how long. */
export function whoChose({ by, until, wears, forms }: Wardrobe, now: number): string {
  if (by === 'owner') return until && until > now ? `You chose this. It chooses for itself again ${inAbout(until - now)}.` : 'You chose this. Soon it chooses for itself again.';
  const worn = forms.find((f) => f.id === wears);
  return worn?.kind === 'pair' && !worn.ended ? `It wears this for as long as it matches ${worn.friend ?? 'its friend'}.` : 'It chooses for itself what to wear, and changes now and then, at most once a day.';
}
export const asksToKeep = (name: string): string => `${name} has changed. Do you want it to stay like this? The other form stays in its wardrobe either way.`;
