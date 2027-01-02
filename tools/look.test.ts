import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const look = (...ask: string[]) => spawnSync(process.execPath, [path.join(import.meta.dirname, 'look.ts'), ...ask], { encoding: 'utf8', env: { ...process.env, NODE_PATH: '' } });

test('the script that looks at a test home never goes to the running game, and never says the key', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-look-test-')), out = ['--out', folder];
  try {
    fs.writeFileSync(path.join(folder, 'owner-key'), 'a-key-nobody-may-see-0123');
    fs.mkdirSync(path.join(folder, 'data'));
    fs.symlinkSync(path.join(folder, 'data'), path.join(folder, 'other'));
    for (const ask of [['8802', '--data', folder, ...out], ['8859', '--data', path.join(folder, 'data'), ...out], ['8859', '--data', path.join(folder, 'other'), ...out]]) {
      const r = look(...ask);
      assert.equal(r.status, 2);
      assert.match(r.stderr, /never for the running game/);
    }
    const none = look('8859', '--data', folder, ...out); // as far as it gets without Playwright
    assert.equal(none.status, 2);
    assert.match(none.stderr, /NODE_PATH/);
    assert.ok(!`${none.stdout}${none.stderr}`.includes('nobody-may-see'));
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
