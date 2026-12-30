// The copies off the machine. No test touches the network or the owner's setup: b2 is a small pretend program whose "bucket"
// is a folder, and the config is a made-up one. gpg and tar are the real ones.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { checkNewest, fetchBack, nights, readSetup, send } from './backup.ts';
import type { Setup } from './backup.ts';
import { copiesIn, restore } from './restore.ts';
import type { World } from './state.ts';
import { Refused, Store } from './store.ts';

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pets-backup-'));
const tool = path.join(import.meta.dirname, 'tools/backup.ts');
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

const KEY_ID = 'keyid-0001', KEY = 'K-secret-application-key';
/** Pretend b2: the bucket is a folder; every call is logged with what it was given in its arguments and its environment. */
function pretend(): { setup: Setup; bucket: string; log: () => { args: string[]; env: Record<string, string | undefined> }[] } {
  const base = temp(), bucket = path.join(base, 'bucket'), logFile = path.join(base, 'calls.jsonl'), program = path.join(base, 'b2');
  fs.mkdirSync(path.join(bucket, 'home'), { recursive: true });
  fs.writeFileSync(program, `#!${process.execPath}
const fs = require('node:fs'), path = require('node:path');
const args = process.argv.slice(2), bucket = ${JSON.stringify(bucket)};
fs.appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({ args, env: { id: process.env.B2_APPLICATION_KEY_ID, key: process.env.B2_APPLICATION_KEY, account: process.env.B2_ACCOUNT_INFO } }) + '\\n');
if (process.env.B2_APPLICATION_KEY !== ${JSON.stringify(KEY)}) { console.error('unauthorized'); process.exit(1); }
const [a, b] = args;
if (a === 'ls') {
  const files = fs.readdirSync(path.join(bucket, 'home')).map((f) => { const s = fs.statSync(path.join(bucket, 'home', f)); return { fileName: 'home/' + f, size: s.size, uploadTimestamp: s.mtimeMs, action: 'upload' }; });
  console.log(JSON.stringify(files));
} else if (a === 'file' && b === 'upload') {
  fs.copyFileSync(args[4], path.join(bucket, args[5]));
} else if (a === 'file' && b === 'download') {
  fs.copyFileSync(path.join(bucket, args[3].replace('b2://bucket/', '')), args[4]);
} else { console.error('pretend b2 does not know ' + args.join(' ')); process.exit(2); }
`, { mode: 0o755 });
  const { env, folder } = config(`PETS_BACKUP_BUCKET=bucket\nPETS_BACKUP_KEY_ID=${KEY_ID}\nPETS_BACKUP_KEY=${KEY}\n`, 0o600, program);
  return {
    setup: readSetup(env)!, bucket,
    log: () => fs.readFileSync(logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { args: string[]; env: Record<string, string | undefined> }),
  };
}
function config(lines: string, mode = 0o600, b2?: string): { env: NodeJS.ProcessEnv; folder: string } {
  const folder = temp(), file = path.join(folder, 'backup.env');
  fs.writeFileSync(file, lines, { mode });
  fs.writeFileSync(path.join(folder, 'backup-password'), 'a long made-up passphrase\n', { mode: 0o600 });
  return { env: { ...process.env, PETS_BACKUP_CONFIG: file, PETS_B2: b2 ?? '/bin/true' }, folder };
}
/** The names inside what was sent, decrypted by hand as the README says. */
function inside(bucket: string, name: string, password: string): string[] {
  const plain = execFileSync('gpg', ['--batch', '--quiet', '--pinentry-mode', 'loopback', '--passphrase-file', password, '-d', path.join(bucket, 'home', name)]);
  return execFileSync('tar', ['-tzf', '-'], { input: plain, encoding: 'utf8' }).split('\n').filter((l) => l && !l.endsWith('/')).map((l) => l.replace(/^\.\//, '')).sort();
}

test('without the config file nothing is set up, and b2 is never run', () => {
  const folder = temp(), marker = path.join(folder, 'ran'), fake = path.join(folder, 'b2');
  fs.writeFileSync(fake, `#!/bin/sh\ntouch ${marker}\n`, { mode: 0o755 });
  const env = { ...process.env, PETS_BACKUP_CONFIG: path.join(folder, 'none.env'), PETS_B2: fake };
  assert.equal(readSetup(env), null);
  const said = execFileSync(process.execPath, [tool, 'run', '--data', home()], { env, encoding: 'utf8' });
  assert.match(said, /not set up.*nothing/i);
  assert.equal(fs.existsSync(marker), false);
  for (const command of ['list', 'check', 'fetch']) assert.equal(spawnSync(process.execPath, [tool, command, '--data', temp()], { env }).status, 1, command);
  assert.equal(fs.existsSync(marker), false);
});

test('a config or a password that others can read is refused', () => {
  const open = config('PETS_BACKUP_BUCKET=b\nPETS_BACKUP_KEY_ID=i\nPETS_BACKUP_KEY=k\n', 0o644);
  assert.throws(() => readSetup(open.env), /chmod 600/);
  const { env, folder } = config('PETS_BACKUP_BUCKET=b\nPETS_BACKUP_KEY_ID=i\nPETS_BACKUP_KEY=k\n');
  fs.chmodSync(path.join(folder, 'backup-password'), 0o640);
  assert.throws(() => readSetup(env), /chmod 600/);
});

test('it needs a bucket, both halves of the key, a password and the b2 tool; the old address still names the bucket', () => {
  assert.throws(() => readSetup(config('PETS_BACKUP_KEY_ID=i\nPETS_BACKUP_KEY=k\n').env), /PETS_BACKUP_BUCKET/);
  assert.throws(() => readSetup(config('PETS_BACKUP_BUCKET=b\nPETS_BACKUP_KEY_ID=i\n').env), /PETS_BACKUP_KEY/);
  const { env, folder } = config('PETS_BACKUP_BUCKET=b\nPETS_BACKUP_KEY_ID=i\nPETS_BACKUP_KEY=k\n');
  assert.equal(readSetup(env)!.bucket, 'b');
  assert.throws(() => readSetup({ ...env, PETS_B2: '/nowhere/b2' }), /b2 tool/);
  fs.rmSync(path.join(folder, 'backup-password'));
  assert.throws(() => readSetup(env), /password/i);
  const old = config('PETS_BACKUP_REPOSITORY=s3:s3.us-west-004.backblazeb2.com/my-bucket/home\nPETS_BACKUP_KEY_ID=i\nPETS_BACKUP_KEY=k\n');
  assert.equal(readSetup(old.env)!.bucket, 'my-bucket');
  const both = config('PETS_BACKUP_BUCKET=new\nPETS_BACKUP_REPOSITORY=s3:h/old/home\nPETS_BACKUP_KEY_ID=i\nPETS_BACKUP_KEY=k\n');
  assert.equal(readSetup(both.env)!.bucket, 'new');
});

test('one encrypted file goes, with the newest world and what brings the home back, and no secret', () => {
  const { setup, bucket, log } = pretend(), folder = home();
  fs.copyFileSync(path.join(folder, 'copies/world-2026-12-26.sqlite'), path.join(folder, 'copies/world-2026-12-25.sqlite'));
  const sent = send(setup, folder, NOW);
  assert.match(sent.name, /^pets-home-\d{4}-\d\d-\d\d_\d{6}\.tar\.gz\.gpg$/);
  assert.deepEqual(fs.readdirSync(path.join(bucket, 'home')), [sent.name]);
  const raw = fs.readFileSync(path.join(bucket, 'home', sent.name));
  assert.equal(raw.includes('SQLite format'), false, 'what is in the bucket is not readable');
  assert.deepEqual(inside(bucket, sent.name, setup.passwordFile), ['copies/moments.sqlite', 'copies/spending.sqlite', 'copies/studio/egg.json', 'copies/world-2026-12-26.sqlite', 'inbox.jsonl']);
  for (const secretText of ['SECRET-KEY', 'SECRET-HASH', 'SECRET-ENV', 'SECRET-LOG']) assert.equal(raw.includes(secretText), false);
  // The key reaches b2 in its environment and in no argument; the account file is not kept.
  const calls = log();
  assert.ok(calls.length >= 1);
  for (const call of calls) {
    assert.equal(call.env.id, KEY_ID);
    assert.equal(call.args.join(' ').includes(KEY), false);
    assert.equal(call.args.join(' ').includes(KEY_ID), false);
    assert.equal(fs.existsSync(call.env.account!), false);
  }
});

test('the key is not in what is said when b2 refuses', () => {
  const { setup } = pretend();
  const wrong = { ...setup, key: 'another key' };
  assert.throws(() => nights(wrong), (e: Error) => e instanceof Refused && /unauthorized/.test(e.message) && !e.message.includes(KEY));
  const loud = path.join(temp(), 'b2');
  fs.writeFileSync(loud, `#!/bin/sh\necho "bad key $B2_APPLICATION_KEY for $B2_APPLICATION_KEY_ID" >&2\nexit 1\n`, { mode: 0o755 });
  assert.throws(() => nights({ ...setup, b2: loud }), (e: Error) => !e.message.includes(KEY) && !e.message.includes(KEY_ID));
});

test('nothing is sent when the file would not read back, or there is no copy', () => {
  const { setup, bucket } = pretend();
  assert.throws(() => send({ ...setup, passwordFile: '/nowhere' }, home(), NOW), Refused);
  assert.throws(() => send(setup, temp(), NOW), Refused);
  assert.deepEqual(fs.readdirSync(path.join(bucket, 'home')), []);
});

test('a home whose disk is gone comes back, by the tool and by hand', () => {
  const { setup, bucket } = pretend();
  const sent = send(setup, home(), NOW);
  const folder = path.join(temp(), 'data');
  const got = fetchBack(setup, folder);
  assert.equal(got.world, 'fetched-world-2026-12-26.sqlite');
  assert.equal(got.name, sent.name);
  assert.deepEqual(copiesIn(folder).map((c) => c.name), [got.world]);
  restore(folder, got.world, NOW);
  const store = new Store(folder);
  assert.equal(store.load()!.creatures[0].record.name, 'Pim');
  store.close();
  for (const file of ['copies/spending.sqlite', 'moments.sqlite', 'studio/egg.json', 'inbox.jsonl']) assert.ok(fs.existsSync(path.join(folder, file)), file);
  assert.equal(fs.existsSync(path.join(folder, 'owner-key')), false);
  // The README's way, with nothing but gpg and tar:
  const by = temp();
  execFileSync('sh', ['-c', `gpg --batch --quiet --pinentry-mode loopback --passphrase-file "$P" -d "$F" | tar -xzf - -C "$D"`], { env: { ...process.env, P: setup.passwordFile, F: path.join(bucket, 'home', sent.name), D: by } });
  assert.ok(fs.existsSync(path.join(by, 'copies/world-2026-12-26.sqlite')));
});

test('fetching puts nothing over what is there, and asks for a name that exists', () => {
  const { setup } = pretend(), folder = home();
  const sent = send(setup, folder, NOW);
  const mine = ['copies/world-2026-12-26.sqlite', 'copies/spending.sqlite', 'inbox.jsonl', 'copies/studio/egg.json'];
  for (const file of mine.filter((f) => f !== 'copies/world-2026-12-26.sqlite')) fs.writeFileSync(path.join(folder, file), 'mine');
  fs.mkdirSync(path.join(folder, 'studio'), { recursive: true });
  const got = fetchBack(setup, folder, sent.name);
  for (const file of mine.filter((f) => f !== 'copies/world-2026-12-26.sqlite')) assert.equal(fs.readFileSync(path.join(folder, file), 'utf8'), 'mine', file);
  assert.equal(fs.existsSync(path.join(folder, 'studio/egg.json')), false);
  assert.ok(got.left.includes('studio'));
  assert.throws(() => fetchBack(setup, folder, 'pets-home-2020-01-01_000000.tar.gz.gpg'), Refused);
});

test('check downloads the newest, and says if it cannot be opened or nothing is there', () => {
  const { setup, bucket } = pretend();
  assert.throws(() => checkNewest(setup), /Nothing/);
  const folder = home();
  send(setup, folder, NOW);
  const later = send(setup, folder, NOW + 2000);
  assert.equal(checkNewest(setup), later.name);
  assert.throws(() => checkNewest({ ...setup, passwordFile: setup.passwordFile + '-other' }), Refused);
  fs.writeFileSync(path.join(bucket, 'home', 'pets-home-2099-01-01_000000.tar.gz.gpg'), 'damaged');
  assert.throws(() => checkNewest(setup), Refused);
});

test('files that are not ours in the folder are not counted, and the newest name is last', () => {
  const { setup, bucket } = pretend();
  fs.writeFileSync(path.join(bucket, 'home', 'notes.txt'), 'x');
  send(setup, home(), NOW);
  send(setup, home(), NOW + 5 * DAY);
  const all = nights(setup);
  assert.equal(all.length, 2);
  assert.ok(all[0].name < all[1].name);
});

test('an old or a damaged newest copy is said, and the best one still goes', () => {
  const { setup } = pretend(), folder = home();
  assert.deepEqual(send(setup, folder, NOW).worries, []);
  assert.match(send(setup, folder, NOW + 5 * DAY).worries.join(), /old/);
  fs.writeFileSync(path.join(folder, 'copies/world-2026-12-27.sqlite'), 'not a database');
  const sent = send(setup, folder, NOW);
  assert.equal(sent.world, 'world-2026-12-26.sqlite');
  assert.match(sent.worries.join(), /world-2026-12-27.sqlite/);
});

test('a file that was not encrypted with the password, or holds a link, is not trusted', () => {
  const { setup, bucket } = pretend();
  const stage = temp();
  fs.mkdirSync(path.join(stage, 'copies'));
  fs.writeFileSync(path.join(stage, 'copies/world-2026-12-26.sqlite'), 'planted');
  const packed = execFileSync('tar', ['-C', stage, '-czf', '-', '.']);
  // Not encrypted at all, only wrapped as gpg wraps a plain message.
  const wrapped = path.join(temp(), 'p.gpg');
  fs.writeFileSync(path.join(stage, '..', 'x'), packed);
  execFileSync('gpg', ['--batch', '--quiet', '--store', '-o', wrapped, path.join(stage, '..', 'x')]);
  fs.copyFileSync(wrapped, path.join(bucket, 'home/pets-home-2099-01-01_000000.tar.gz.gpg'));
  assert.throws(() => checkNewest(setup), /not encrypted with the password/);
  assert.throws(() => fetchBack(setup, temp()), /not encrypted with the password/);
  // Encrypted properly, but with a link in it.
  fs.rmSync(path.join(bucket, 'home/pets-home-2099-01-01_000000.tar.gz.gpg'));
  fs.symlinkSync('/etc', path.join(stage, 'copies/link'));
  const linked = execFileSync('tar', ['-C', stage, '-czf', '-', '.']);
  const out = path.join(bucket, 'home/pets-home-2099-01-01_000000.tar.gz.gpg');
  execFileSync('gpg', ['--batch', '--quiet', '--pinentry-mode', 'loopback', '--passphrase-file', setup.passwordFile, '--symmetric', '--cipher-algo', 'AES256', '-o', out], { input: linked });
  assert.throws(() => checkNewest(setup), /not a file or a folder/);
});

test('a file that a public key could also open is not trusted', () => {
  const { setup, bucket } = pretend();
  const stage = temp(), ring = temp();
  fs.chmodSync(ring, 0o700);
  fs.mkdirSync(path.join(stage, 'copies'));
  fs.writeFileSync(path.join(stage, 'copies/world-2026-12-26.sqlite'), 'planted');
  const packed = execFileSync('tar', ['-C', stage, '-czf', '-', '.']);
  const g = (args: string[], input?: Buffer) => execFileSync('gpg', ['--homedir', ring, '--batch', '--quiet', '--pinentry-mode', 'loopback', ...args], { input });
  g(['--passphrase', '', '--quick-gen-key', 'someone@example.invalid', 'default', 'default', 'never']);
  const out = path.join(bucket, 'home/pets-home-2099-01-01_000000.tar.gz.gpg');
  g(['--trust-model', 'always', '-r', 'someone@example.invalid', '--passphrase-file', setup.passwordFile, '--symmetric', '--encrypt', '-o', out], packed);
  try { execFileSync('gpgconf', ['--homedir', ring, '--kill', 'all']); } catch { /* no agent to stop */ }
  assert.throws(() => checkNewest(setup), /not encrypted with the password/);
});
