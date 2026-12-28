// Which tests a change runs: too few would let something broken through.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { affected } from './affected.ts';

const FILES: Record<string, string> = {
  'world/a.ts': `export const a = 1;`,
  'world/b.ts': `import { a } from './a.ts';`,
  'world/b.test.ts': `import './b.ts';\nspawn(path.join(import.meta.dirname, 'main.ts'));`,
  'world/main.ts': `await import('./late.ts');`,
  'world/late.ts': ``,
  'world/server.test.ts': ``,
  'home/c.test.ts': `read('notes.md'); load('home/list.json');`,
  'home/notes.md': ``,
  'home/list.json': `{}`,
  'home/page.css': ``,
  'mind/d.test.ts': ``,
};
const ALL = ['home/c.test.ts', 'mind/d.test.ts', 'world/b.test.ts', 'world/server.test.ts'];

test('a change runs the tests that lead to it, and all of them where that cannot be told', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-affected-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  const run = (...changed: string[]) => affected(root, Object.keys(FILES), changed);
  assert.deepEqual(run('world/a.ts'), ['world/b.test.ts'], 'through another file');
  assert.deepEqual(run('world/late.ts'), ['world/b.test.ts'], 'through a program that is started');
  assert.deepEqual(run('mind/d.test.ts'), ['mind/d.test.ts'], 'itself');
  assert.deepEqual(run('home/notes.md'), ['home/c.test.ts'], 'a document that a test reads');
  assert.deepEqual(run('home/list.json'), ['home/c.test.ts']);
  assert.deepEqual(run('docs/x.md', 'CLAUDE.md'), [], 'other documents');
  assert.deepEqual(run('home/page.css'), ['home/c.test.ts', 'world/server.test.ts'], 'a page or a style');
  for (const other of ['package.json', 'shared/examples/creatures/x.json', 'home/places/y.json', 'deploy/unknown.service']) assert.deepEqual(run(other), ALL, other);
});
