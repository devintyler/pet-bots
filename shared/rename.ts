// A creature has a new name: the old one is put right wherever it stands in words that are kept. Only the values under
// certain keys are looked at, so that no id and no fixed word can ever be changed, and only the whole name, as it is
// written: "Moss" is found in "Moss's hat" and not in "Mossy" or "the moss".

/** A key under which free words are kept, and how long they may get by this (no format holds less under that key). */
const WORDS: Record<string, number> = {
  name: 24, note: 200, words: 40, why: 200, upto: 90, text: 120, opinion: 120, line: 160, next: 120, last: 200,
  lives: 200, madeLately: 24, lately: 24,
};
/** Some keys hold more or less, which shows by what stands beside them. */
function room(here: object, key: string): number | undefined {
  if (key === 'note' && 'layers' in here) return 120; // of a thing
  if (key === 'words' && 'do' in here) return 60; // of an act or a beat
  if (key === 'text' && 'began' in here) return 200; // of a story
  return Object.hasOwn(WORDS, key) ? WORDS[key] : undefined;
}
const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const whole = (name: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${literal(name)}(?![\\p{L}\\p{M}\\p{N}])`, 'gu');

export function renamed(text: string, from: string, to: string, most = Infinity): string {
  const out = text.replace(whole(from), () => to);
  // A longer name must not make a text too long for its format, or the saved world would be refused.
  return out === text ? text : out.slice(0, Math.max(most, text.length)).trim();
}

/** Changes everything it is given, however deep. `skip`: keys that are left alone with all that is in them. */
export function renameIn(value: unknown, from: string, to: string, skip: readonly string[] = []): void {
  const seen = new Set<object>(); // the same record may be held twice, and must not be renamed twice
  const walk = (here: object, under: number | undefined) => {
    if (seen.has(here)) return;
    seen.add(here);
    for (const [key, x] of Object.entries(here)) {
      if (skip.includes(key)) continue;
      const most = Array.isArray(here) ? under : room(here, key);
      if (typeof x === 'string') {
        if (most !== undefined) (here as Record<string, unknown>)[key] = renamed(x, from, to, most);
      } else if (x && typeof x === 'object') walk(x, most);
    }
  };
  if (value && typeof value === 'object') walk(value, undefined);
}
