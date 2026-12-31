// The status page. It asks /health twice a minute.
import { askHealth, showHealth } from './status-box.ts';

const note = document.getElementById('note')!, facts = document.getElementById('facts')!;
async function look(): Promise<void> {
  const h = await askHealth();
  showHealth(note, facts, h);
  facts.parentElement!.hidden = !h;
}
void look();
setInterval(() => document.hidden || look(), 30_000);
document.addEventListener('visibilitychange', () => document.hidden || look());
