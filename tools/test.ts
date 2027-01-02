// The tests, with short output: a summary, and detail only for what failed.
//
//   npm run check                       the type check, and the tests that the changes since `main` can affect; long ones are left out
//   npm run check -- world/shop.test.ts these files, all of them
//   npm test                            the type check and everything
//   npm run test:merge                  everything, unless this very tree has passed it before
//
// Flags: --changed, --since <ref> (instead of `main`), --if-untested, --no-types, --slowest (names the slowest tests at the end).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from 'node:test';
import { parseArgs } from 'node:util';
import { affected } from './affected.ts';

const root = path.resolve(import.meta.dirname, '..');
process.chdir(root);
const { values: ask, positionals: named } = parseArgs({
  allowPositionals: true,
  options: { changed: { type: 'boolean' }, since: { type: 'string', default: 'main' }, 'if-untested': { type: 'boolean' }, 'no-types': { type: 'boolean' }, slowest: { type: 'boolean' } },
});
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' });
const lines = (text: string) => text.split('\n').filter(Boolean);
/** Shared by all worktrees of this clone, and never committed. */
const shared = path.resolve(git('rev-parse', '--git-common-dir').trim());
/** The tree of what is committed, if the folder holds exactly that. */
const cleanTree = () => (git('status', '--porcelain') ? null : git('rev-parse', 'HEAD^{tree}').trim());
const passedMark = (tree: string) => path.join(shared, 'pets-tested', `${tree}-node${process.versions.node}`);

const full = !ask.changed && !named.length;
const treeBefore = full ? cleanTree() : null;
if (ask['if-untested'] && treeBefore && fs.existsSync(passedMark(treeBefore))) {
  console.log(`already passed: this tree was tested in full on ${fs.readFileSync(passedMark(treeBefore), 'utf8').trim()}. Nothing to run.`);
  process.exit(0);
}

const all = lines(git('ls-files', '--cached', '--others', '--exclude-standard')).filter((f) => fs.existsSync(f));
const allTests = all.filter((f) => f.endsWith('.test.ts') && !f.startsWith('spikes/'));
let changed: string[] = [], files = named.length ? named.map((f) => path.relative(root, path.resolve(f))) : allTests;
const missing = files.filter((f) => !fs.existsSync(f));
if (missing.length) {
  console.error(`no such file: ${missing.join(', ')}`);
  process.exit(1);
}
if (ask.changed && !named.length) {
  const base = git('merge-base', ask.since!, 'HEAD').trim();
  // Committed since then, not yet committed, and new.
  changed = [...new Set([...lines(git('diff', '--name-only', '--no-renames', base)), ...lines(git('ls-files', '--others', '--exclude-standard'))])];
  files = affected(root, all, changed);
}

if (!ask['no-types']) {
  const types = spawnSync(path.join(root, 'node_modules/.bin/tsc'), ['--pretty', 'false'], { encoding: 'utf8' });
  if (types.status !== 0) {
    const out = lines(`${types.stdout}${types.stderr}${types.error?.message ?? ''}`);
    console.log(`${out.slice(0, 30).join('\n')}${out.length > 30 ? `\n… ${out.length - 30} more lines` : ''}\ntype check FAILED; no tests were run`);
    process.exit(1);
  }
}

if (!files.length) {
  console.log(`types ok · no test can be affected by the ${changed.length} changed files`);
  process.exit(0);
}

// The long files first, so that none of them is left over at the end with the other cores idle. From the last full run.
const timesFile = path.join(shared, 'pets-test-times.json');
let times: Record<string, number> = {};
try { times = JSON.parse(fs.readFileSync(timesFile, 'utf8')); } catch { /* the first run */ }
files.sort((a, b) => (times[b] ?? Infinity) - (times[a] ?? Infinity) || a.localeCompare(b));

if (ask.changed && !named.length) process.env.PETS_QUICK_CHANGED = changed.join('\n');
else delete process.env.PETS_QUICK_CHANGED;
// The running game is on this machine too: let it go first. The test processes inherit this.
os.setPriority(10);

type Failure = { file: string; at: string; name: string; why: string };
const failures: Failure[] = [], printed = new Map<string, string[]>(), took: Record<string, number> = {}, left: string[] = [], each: { ms: number; what: string }[] = [];
const began = performance.now();
let passed = 0;
const rel = (file = '') => path.relative(root, file);
/** What is worth reading of an error: the message, and where in this repo. */
function reason(error: any): string {
  const e = error?.cause ?? error;
  if (typeof e !== 'object') return String(e);
  const stack = lines(String(e.stack ?? ''));
  const from = stack.findIndex((l) => /^\s+at /.test(l));
  const message = lines(String(e.message ?? e)).slice(0, 15).map((l) => l.slice(0, 300));
  const here = (from < 0 ? [] : stack.slice(from)).filter((l) => l.includes(root) && !l.includes('node_modules')).slice(0, 4);
  return [...message, ...here.map((l) => l.replaceAll(`file://${root}/`, '').replaceAll(`${root}/`, ''))].join('\n');
}

const stream = run({ files: files.map((f) => path.join(root, f)), concurrency: Math.max(1, os.availableParallelism() - 1) // one core stays free for the game
, timeout: 10 * 60_000 });
stream.on('test:pass', (t) => {
  if (t.skip !== undefined) return void left.push(t.name);
  if (t.details.type === 'suite') return;
  passed++;
  each.push({ ms: t.details.duration_ms, what: `${rel(t.file)}:${t.line}  ${t.name}` });
  took[rel(t.file)] = (took[rel(t.file)] ?? 0) + t.details.duration_ms;
});
stream.on('test:fail', (t) => {
  if (t.details.type === 'suite') return;
  failures.push({ file: rel(t.file), at: `${rel(t.file)}:${t.line}`, name: t.name.replace(`${root}/`, ''), why: reason(t.details.error) });
});
for (const event of ['test:stderr', 'test:stdout'] as const)
  stream.on(event, (t) => printed.set(rel(t.file), [...(printed.get(rel(t.file)) ?? []), ...lines(t.message)].slice(-12)));
for await (const _ of stream); // runs it

const SHOWN = 8;
for (const f of failures.slice(0, SHOWN)) console.log(`\n✖ ${f.at}  ${f.name}\n${f.why.replace(/^/gm, '    ')}`);
if (failures.length > SHOWN) console.log(`\nalso failed:\n${failures.slice(SHOWN).map((f) => `✖ ${f.at}  ${f.name}`).join('\n')}`);
for (const file of new Set(failures.slice(0, SHOWN).map((f) => f.file))) {
  const said = printed.get(file)?.filter((l) => !/ExperimentalWarning|--trace-warnings/.test(l));
  if (said?.length) console.log(`\nprinted by ${file}:\n${said.join('\n').replace(/^/gm, '    ')}`);
}

const seconds = Math.round((performance.now() - began) / 1000);
const what = full ? 'all' : ask.changed && !named.length ? `affected by ${changed.length} changed files` : 'named';
console.log(`${failures.length ? '\n' : ''}${ask['no-types'] ? '' : 'types ok · '}${passed} passed, ${failures.length} failed · ${files.length} of ${allTests.length} files (${what}) · ${Math.floor(seconds / 60)} m ${seconds % 60} s`);
if (ask.slowest) console.log(each.sort((a, b) => b.ms - a.ms).slice(0, 15).map((e) => `${(e.ms / 1000).toFixed(1).padStart(6)} s  ${e.what}`).join('\n'));
if (left.length) console.log(`${left.length} long tests left out; npm test runs them`);

if (full) {
  fs.writeFileSync(timesFile, JSON.stringify(Object.fromEntries(Object.entries(took).map(([f, ms]) => [f, Math.round(ms)]))));
  // Only if nothing was edited or committed while it ran.
  if (!failures.length && treeBefore && cleanTree() === treeBefore) {
    fs.mkdirSync(path.dirname(passedMark(treeBefore)), { recursive: true });
    fs.writeFileSync(passedMark(treeBefore), `${new Date().toISOString()}\n`);
  }
}
process.exit(failures.length ? 1 : 0);
