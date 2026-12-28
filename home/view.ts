// Where you were looking, kept in this browser, so that a page that is loaded anew begins there: however that came about,
// by hand or because the phone threw the page away behind another app. An open card, album or setting is not kept.
import { check, maybe, moment, number, object, text, yesNo } from '../shared/check.ts';
import type { Typed } from '../shared/check.ts';

/** After so long it is a new visit, which begins where most of them are. */
const FRESH = 12 * 3600_000;

const Kept = object({ area: text(40), x: number(-1000, 1000), y: number(-100, 100), far: number(1, 100), following: maybe(text(40)), satBack: maybe(yesNo()), at: moment() });
export type KeptView = Typed<typeof Kept>;

/** What was written, if it can be believed and is not too old. */
export function readView(written: string | null, now: number): KeptView | null {
  try {
    const read = check(Kept, JSON.parse(written ?? 'null'));
    if (!read.ok) return null;
    const view = read.value;
    return now - view.at < FRESH && view.at <= now + 60_000 ? view : null;
  } catch {
    return null;
  }
}
