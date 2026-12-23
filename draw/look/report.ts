// For pages that are opened by draw/look/firefox.ts: sends back what was found. A mistake in the page is sent back too.
import type { Report } from './firefox.ts';

export const report = (r: Report): Promise<unknown> => fetch('/report', { method: 'POST', body: JSON.stringify(r) }).catch(() => {});
export function reportMistakes(): void {
  addEventListener('error', (e) => report({ error: `${e.message} (${e.filename}:${e.lineno})` }));
  addEventListener('unhandledrejection', (e) => report({ error: String(e.reason?.stack ?? e.reason) }));
  // a shader that does not compile is only written to the console
  const complain = console.error;
  console.error = (...words) => (complain(...words), report({ error: words.map(String).join(' ').slice(0, 3000) }));
}
