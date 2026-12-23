// The status page: the only place where trouble may be seen. It asks /health twice a minute.
import { check } from '../../shared/check.ts';
import { Health } from '../../shared/messages.ts';
import { element, wordFor } from '../settings-form.ts';
import { ago, howItIs } from './words.ts';

const note = document.getElementById('note')!;
const facts = document.getElementById('facts')!;

async function look(): Promise<void> {
  const found = await fetch('/health').then((r) => r.json()).then((data) => check(Health, data)).catch(() => null);
  if (!found?.ok) {
    note.textContent = 'The home cannot be reached. It may be starting again; this page keeps asking.';
    facts.parentElement!.hidden = true;
    return;
  }
  const h = found.value;
  note.textContent = howItIs(h);
  facts.parentElement!.hidden = false;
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
look();
setInterval(() => document.hidden || look(), 30_000);
document.addEventListener('visibilitychange', () => document.hidden || look());
