// What the page holds, counted: every picture it keeps and every buffer of sound, by what it is. There is no way to ask a
// browser for this (Safari has none, and Firefox gives no number a page may read), so the page adds up what it made itself:
// width times height times four bytes for a picture, four bytes a sample for sound. What the browser adds (its own code,
// the page's script) is not in it: for that, look at the browser's own process from outside, as the report of the page's
// builder did (the memory of the whole Firefox, blank page and this page).
export type Part = { what: string; bytes: number };
const parts = new Map<string, Part>();

export const note = (key: string, what: string, bytes: number): void => void parts.set(key, { what, bytes });
export const canvasBytes = (c: { width: number; height: number }): number => c.width * c.height * 4;
export const all = (): Part[] => [...parts.values()];
export const total = (): number => all().reduce((sum, p) => sum + p.bytes, 0);
export const megabytes = (bytes: number): string => `${(bytes / 1048576).toFixed(1)} MB`;

/** The JavaScript heap, where the browser tells (Chrome does; Safari and Firefox do not). */
export const heap = (): number | null => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;

export function report(rooms: number): string {
  const lines = all().map((p) => `${p.what}: ${megabytes(p.bytes)}`);
  const h = heap();
  return [`With ${rooms} rooms, what the page made itself holds ${megabytes(total())}:`, ...lines, ...(h === null ? [] : [`(JavaScript heap, as the browser says: ${megabytes(h)})`]), 'For comparison, the glade alone on a phone is about 270 MB (reviews/2026-12-27-phone-memory.md).'].join('\n');
}
