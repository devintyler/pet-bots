// Which test files can a set of changed files make fail? Followed from the imports, and from paths written out as strings
// (a test that reads a page or starts a program). Where that cannot be told, it says "all" rather than guess.
import fs from 'node:fs';
import path from 'node:path';

/** Read by name or folder by folder, from too many places to follow. */
const EVERYTHING = [/^package(-lock)?\.json$/, /^tsconfig\.json$/, /^shared\/examples\//, /^home\/(places|recordings)\//];
/** Read by no test, unless one names the file. */
const NOBODY = /^(docs|art|spikes|\.claude)\/|\.md$|^\.gitignore$/;
/** Styles, pages, fonts: served and looked at by these. */
const PAGES = /^(home|draw)\//, PAGE_TESTS = /^(home|draw|tools)\/|^world\/server\.test\.ts$/;

const CODE = /\.(ts|mjs|js)$/;
// A string that looks like a path to a file.
const NAMED = /['"`]([\w./-]+\.(?:ts|js|mjs|json|md|html|css|sh|service))['"`]/g;

/**
 * `files`: every file of the repo, from its root. `changed`: those that differ, also ones that are gone.
 * Gives the test files to run, sorted.
 */
export function affected(root: string, files: string[], changed: string[]): string[] {
  const tests = files.filter((f) => f.endsWith('.test.ts') && !f.startsWith('spikes/'));
  if (changed.some((f) => EVERYTHING.some((r) => r.test(f)))) return tests.sort();
  const known = new Set([...files, ...changed]);
  /** For each file, those that import it or name it. */
  const users = new Map<string, string[]>();
  for (const file of files) {
    if (!CODE.test(file) || file.startsWith('spikes/')) continue;
    for (const [, name] of fs.readFileSync(path.join(root, file), 'utf8').matchAll(NAMED)) {
      // Beside the file that says it, or from the root of the repo.
      const used = [path.posix.join(path.posix.dirname(file), name), path.posix.normalize(name)].find((f) => known.has(f));
      if (used && used !== file) users.set(used, [...(users.get(used) ?? []), file]);
    }
  }
  const out = new Set<string>(), seen = new Set<string>();
  const follow = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (tests.includes(file)) out.add(file);
    users.get(file)?.forEach(follow);
  };
  for (const file of changed) {
    follow(file);
    if (CODE.test(file) || users.has(file) || NOBODY.test(file)) continue;
    if (PAGES.test(file)) tests.filter((t) => PAGE_TESTS.test(t)).forEach((t) => out.add(t));
    else return tests.sort(); // something this does not know about
  }
  return [...out].sort();
}
