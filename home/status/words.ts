// The sentences of the status page.
import type { Health } from '../../shared/messages.ts';
import { wordFor } from '../settings-form.ts';

const HOUR = 3_600_000;

export function ago(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 2) return 'just now';
  if (minutes < 90) return `${minutes} minutes ago`;
  const hours = Math.round(ms / HOUR);
  return hours < 48 ? `${hours} hours ago` : `${Math.round(hours / 24)} days ago`;
}
export function howItIs(h: Health): string {
  const troubles: string[] = [];
  if (h.notSaved) troubles.push(`NOTHING IS BEING SAVED (since ${ago(h.now - h.notSaved.since)}): ${h.notSaved.why}. Until this is put right, a restart loses everything since then.`);
  if (h.lastBackup !== undefined && h.now - h.lastBackup > 36 * HOUR) troubles.push(`The last backup was ${ago(h.now - h.lastBackup)}; there should be one every night.`);
  if (h.resting.length) troubles.push(`${h.resting.map(wordFor).join(' and ')} had a bad spell and ${h.resting.length > 1 ? 'are' : 'is'} resting; the backup does the work.`);
  return troubles.join(' ') || 'All is well.';
}
