// How the home is doing: a sentence and the facts, from /health. For the status page, and for "How is it doing?" in the settings.
import { check } from '../../shared/check.ts';
import { Health } from '../../shared/messages.ts';
import { element, wordFor } from '../settings-form.ts';
import { ago, howItIs } from './words.ts';

export const askHealth = (): Promise<Health | null> =>
  fetch('/health', { signal: AbortSignal.timeout(10_000) }).then((r) => r.json()).then((data) => check(Health, data)).then((r) => (r.ok ? r.value : null)).catch(() => null);
/** Is there anything that the owner should know? */
export const inTrouble = (h: Health): boolean => howItIs(h) !== 'All is well.';

/** `h`: null if there was no answer. */
export function showHealth(note: HTMLElement, facts: HTMLElement, h: Health | null): void {
  note.textContent = h ? howItIs(h) : 'The home cannot be reached. It may be starting again; this page keeps asking.';
  facts.hidden = !h;
  if (!h) return;
  const lines: [string, string][] = [
    ['Last backup', h.lastBackup === undefined ? 'none yet' : ago(h.now - h.lastBackup)],
    ['Spent today', `$${h.spentToday.toFixed(2)}`],
    ['Spent this month', `$${h.spentThisMonth.toFixed(2)}`],
    ['Model errors today', String(h.modelErrorsToday)],
    ['Models that are resting', h.resting.map(wordFor).join(', ') || 'none'],
    ['Eggs in reserve', String(h.eggsInReserve)],
  ];
  facts.replaceChildren(...lines.flatMap(([name, value]) => [element('dt', '', name), element('dd', '', value)]));
}
