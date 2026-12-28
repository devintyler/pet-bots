// Marks a test that takes many seconds because it simulates for a long time. `npm run check` (work in progress) leaves it
// out, unless its own file or a file it is about has changed; `npm test` always runs it, and so does plain `node --test`.
// Never mark a test of privacy, money limits or saved worlds: those run every time they are affected.
import fs from 'node:fs';
import path from 'node:path';

/**
 * `test('name', long(import.meta.filename, 'world/pace.ts'), () => ...)`: `about` are the files (from the root of the repo)
 * that the test is there to watch.
 */
export function long(file: string, ...about: string[]): { skip: false | string } {
  const root = path.resolve(import.meta.dirname, '..');
  const gone = about.find((f) => !fs.existsSync(path.join(root, f)));
  if (gone) throw new Error(`${path.basename(file)} watches ${gone}, which is not there`);
  const changed = process.env.PETS_QUICK_CHANGED;
  if (changed === undefined) return { skip: false }; // not a quick run
  const mine = [path.relative(root, file), ...about];
  return { skip: changed.split('\n').some((f) => mine.includes(f)) ? false : 'long' };
}
