// The copies off the machine. No test touches the network or the owner's setup: the "bucket" is a folder, and the config is
// a made-up one. The tests that need restic itself are left out where it is not installed (deploy/install-restic.sh).
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fetchBack, findRestic, readSetup, send, start, snapshots } from './backup.ts';
import type { Setup } from './backup.ts';
import { copiesIn, restore } from './restore.ts';
import type { World } from './state.ts';
import { Refused, Store } from './store.ts';

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pets-backup-'));
const tool = path.join(import.meta.dirname, 'tools/backup.ts');
const restic = findRestic(process.env);
const needsRestic = { skip: restic ? false : 'restic is not installed: deploy/install-restic.sh' };

const DAY = 86_400_000, NOW = Date.now();
const world = (name: string) => ({ version: 1, now: NOW, creatures: [{ record: { name } }], settings: { money: {} } }) as unknown as World;

/** A data folder as the running home leaves it, with things that must never leave the machine. */
function home(): string {
  const folder = temp();
  const store = new Store(folder);
  store.save(world('Pim'), []);
  store.copy('2026-12-26');
  store.close();
  for (const [name, text] of Object.entries({ 'owner-key': 'SECRET-KEY', 'owner-password': 'SECRET-HASH', '.env': 'SECRET-ENV', 'server.log': 'SECRET-LOG', 'inbox.jsonl': '{"kind":"idea"}\n' }))
    fs.writeFileSync(path.join(folder, name), text);
  fs.mkdirSync(path.join(folder, 'copies/studio'));
  fs.writeFileSync(path.join(folder, 'copies/studio/egg.json'), '{"egg":1}');
  fs.writeFileSync(path.join(folder, 'copies/moments.sqlite'), 'moments');
  return folder;
}
function config(lines: string, mode = 0o600): { env: NodeJS.ProcessEnv; folder: string } {
  const folder = temp(), file = path.join(folder, 'backup.env');
  fs.writeFileSync(file, lines, { mode });
  fs.writeFileSync(path.join(folder, 'backup-password'), 'a long made-up passphrase\n', { mode: 0o600 });
  return { env: { ...process.env, PETS_BACKUP_CONFIG: file }, folder };
}
function bucket(): Setup {
  const { env } = config(`PETS_BACKUP_REPOSITORY=${path.join(temp(), 'bucket')}\n`);
  const setup = readSetup(env)!;
  start(setup);
  return setup;
}

test('without the config file nothing is set up, and restic is never run', () => {
  const folder = temp(), marker = path.join(folder, 'ran'), fake = path.join(folder, 'restic');
  fs.writeFileSync(fake, `#!/bin/sh\ntouch ${marker}\n`, { mode: 0o755 });
  const env = { ...process.env, PETS_BACKUP_CONFIG: path.join(folder, 'none.env'), PETS_RESTIC: fake };
  assert.equal(readSetup(env), null);
  const said = execFileSync(process.execPath, [tool, 'run', '--data', home()], { env, encoding: 'utf8' });
  assert.match(said, /not set up.*nothing/i);
  assert.equal(fs.existsSync(marker), false);
  for (const command of ['init', 'list', 'check', 'fetch']) assert.equal(spawnSync(process.execPath, [tool, command, '--data', temp()], { env }).status, 1, command);
  assert.equal(fs.existsSync(marker), false);
});

test('a config or a password that others can read is refused', () => {
  const open = config('PETS_BACKUP_REPOSITORY=/nowhere\n', 0o644);
  assert.throws(() => readSetup(open.env), /chmod 600/);
  const { env, folder } = config('PETS_BACKUP_REPOSITORY=/nowhere\n');
  fs.chmodSync(path.join(folder, 'backup-password'), 0o640);
  assert.throws(() => readSetup(env), /chmod 600/);
});

test('a bucket needs both halves of its application key, and a password', () => {
  assert.throws(() => readSetup(config('PETS_BACKUP_REPOSITORY=s3:s3.example.com/b/home\nPETS_BACKUP_KEY_ID=abc\n').env), /PETS_BACKUP_KEY/);
  const { env, folder } = config('PETS_BACKUP_REPOSITORY=/nowhere\n');
  fs.rmSync(path.join(folder, 'backup-password'));
  assert.throws(() => readSetup(env), /password/i);
});

test('what goes is the newest copy and what brings the home back, and no secret', needsRestic, () => {
  const setup = bucket(), folder = home();
  fs.copyFileSync(path.join(folder, 'copies/world-2026-12-26.sqlite'), path.join(folder, 'copies/world-2026-12-25.sqlite'));
  send(setup, folder, NOW);
  const listed = execFileSync(restic!, ['ls', 'latest'], { env: { ...process.env, RESTIC_REPOSITORY: setup.repository, RESTIC_PASSWORD_FILE: setup.passwordFile }, encoding: 'utf8' });
  assert.deepEqual(listed.split('\n').filter((l) => l.startsWith('/')).sort(), ['/copies', '/copies/moments.sqlite', '/copies/spending.sqlite', '/copies/studio', '/copies/studio/egg.json', '/copies/world-2026-12-26.sqlite', '/inbox.jsonl']);
});

test('a home whose disk is gone comes back', needsRestic, () => {
  const setup = bucket();
  send(setup, home(), NOW);
  const folder = path.join(temp(), 'data');
  const got = fetchBack(setup, folder, 'latest');
  assert.equal(got.world, 'fetched-world-2026-12-26.sqlite');
  assert.deepEqual(copiesIn(folder).map((c) => c.name), [got.world]);
  restore(folder, got.world, NOW);
  const store = new Store(folder);
  assert.equal(store.load()!.creatures[0].record.name, 'Pim');
  store.close();
  for (const file of ['spending.sqlite', 'moments.sqlite', 'studio/egg.json', 'inbox.jsonl']) assert.ok(fs.existsSync(path.join(folder, file)), file);
  assert.equal(fs.existsSync(path.join(folder, 'owner-key')), false);
  assert.deepEqual(fs.readdirSync(folder).filter((f) => f.startsWith('fetching')), []);
});

test('fetching puts nothing over what is there', needsRestic, () => {
  const setup = bucket(), folder = home();
  send(setup, folder, NOW);
  const mine = ['copies/world-2026-12-26.sqlite', 'copies/spending.sqlite', 'spending.sqlite', 'inbox.jsonl', 'copies/studio/egg.json'];
  for (const file of mine) fs.writeFileSync(path.join(folder, file), 'mine');
  fs.mkdirSync(path.join(folder, 'studio'), { recursive: true });
  const got = fetchBack(setup, folder, 'latest');
  for (const file of mine) assert.equal(fs.readFileSync(path.join(folder, file), 'utf8'), 'mine', file);
  assert.equal(fs.existsSync(path.join(folder, 'studio/egg.json')), false);
  assert.ok(got.left.includes('studio'));
});

test('old ones are thinned, though each day has another file name', needsRestic, () => {
  const setup = bucket(), folder = home();
  for (const day of ['26', '27', '28']) {
    if (day !== '26') fs.renameSync(path.join(folder, `copies/world-2026-12-${Number(day) - 1}.sqlite`), path.join(folder, `copies/world-2026-12-${day}.sqlite`));
    send(setup, folder, NOW);
  }
  // All three on one calendar day: the last of it stays, and restic holds on to the very first while there are few.
  assert.equal(snapshots(setup).length, 2);
});

test('an old or a damaged newest copy is said, and the best one still goes', needsRestic, () => {
  const setup = bucket(), folder = home();
  assert.deepEqual(send(setup, folder, NOW).worries, []);
  assert.match(send(setup, folder, NOW + 5 * DAY).worries.join(), /old/);
  fs.writeFileSync(path.join(folder, 'copies/world-2026-12-27.sqlite'), 'not a database');
  const sent = send(setup, folder, NOW);
  assert.equal(sent.world, 'world-2026-12-26.sqlite');
  assert.match(sent.worries.join(), /world-2026-12-27.sqlite/);
});

test('with no copy to send, nothing is sent', needsRestic, () => {
  const setup = bucket(), folder = temp();
  assert.throws(() => send(setup, folder, NOW), Refused);
  assert.equal(snapshots(setup).length, 0);
});
