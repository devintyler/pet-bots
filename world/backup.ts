// Copies of the home off this machine, with Backblaze's `b2` tool and gpg: one file a night, encrypted here before it leaves.
// The same way the owner's other backups work. The tool for the owner is tools/backup.ts; the steps to set it up are in
// deploy/README.md. Off until their config file is there.
//
// What goes, each night (the list is `sent` below, and nothing else ever does):
//   the newest nightly copy of the world, the copy of what was spent, of the kept moments and of the studio's eggs, and the
//   inbox. The other copies in data/copies/ stay here. Old files in the bucket are removed by a lifecycle rule there (the
//   README), never by this code: a bug here could not then lose the copies.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copiesIn } from './restore.ts';
import { Refused } from './store.ts';

const FOLDER = 'home/'; // in the bucket
const FILE = /^pets-home-\d{4}-\d\d-\d\d_\d{6}\.tar\.gz\.gpg$/;
const OLD = 3 * 86_400_000; // a copy goes every night: one older than this means that something stopped

export type Setup = { b2: string; bucket: string; passwordFile: string; keyId: string; key: string };
export type Night = { name: string; size: number; at: number };

/** The b2 tool of the owner's other backup (a systemd unit has no ~/.local/bin in its PATH), or the one in PETS_B2. */
export const findB2 = (env: NodeJS.ProcessEnv) => env.PETS_B2 ?? path.join(os.homedir(), '.local/share/xfriend-offsite/venv/bin/b2');
export const configFile = (env: NodeJS.ProcessEnv) => env.PETS_BACKUP_CONFIG ?? path.join(os.homedir(), '.config/pets-home/backup.env');

/** A file with a secret in it: only its owner may read it. */
function secret(file: string, what: string): string {
  let mode: number;
  try {
    mode = fs.statSync(file).mode;
  } catch {
    throw new Refused(`There is no ${what} at ${file}. See deploy/README.md.`);
  }
  if (mode & 0o077) throw new Refused(`Others can read ${file}. Close it first: chmod 600 ${file}`);
  return fs.readFileSync(file, 'utf8');
}

/** Null if there is no config file: then there are no copies off the machine, and that is as it should be. */
export function readSetup(env: NodeJS.ProcessEnv): Setup | null {
  const file = configFile(env);
  if (!fs.existsSync(file)) return null;
  const said = new Map<string, string>();
  for (const line of secret(file, 'config file').split('\n')) {
    const [, name, value] = /^\s*(\w+)\s*=\s*(.*?)\s*$/.exec(line) ?? [];
    if (name) said.set(name, value.replace(/^(["'])(.*)\1$/, '$2'));
  }
  // The first version of this setup named the bucket inside an address, s3:s3.REGION.backblazeb2.com/BUCKET/home: that is still taken.
  const bucket = said.get('PETS_BACKUP_BUCKET') ?? /^s3:[^/]+\/([^/]+)/.exec(said.get('PETS_BACKUP_REPOSITORY') ?? '')?.[1];
  const keyId = said.get('PETS_BACKUP_KEY_ID'), key = said.get('PETS_BACKUP_KEY');
  if (!bucket) throw new Refused(`PETS_BACKUP_BUCKET (the name of the bucket) is missing in ${file}.`);
  if (!(keyId && key)) throw new Refused(`PETS_BACKUP_KEY_ID and PETS_BACKUP_KEY are both needed in ${file}.`);
  const passwordFile = path.join(path.dirname(file), 'backup-password');
  if (!secret(passwordFile, 'password file').trim()) throw new Refused(`The password file ${passwordFile} is empty.`);
  const b2 = findB2(env);
  if (!fs.existsSync(b2)) throw new Refused(`The b2 tool is not at ${b2}. Set PETS_B2 to where it is.`);
  return { b2, bucket, passwordFile, keyId, key };
}

/** A private folder for one piece of work, and the end of it. The plain copy never stays anywhere else. */
function working<T>(work: (folder: string) => T): T {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-backup-'));
  try {
    return work(folder);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

/** Runs b2 with nothing of our environment but what it needs. The key goes in the environment, never on the command line. */
function b2(setup: Setup, scratch: string, args: string[]): string {
  const { HOME, PATH } = process.env;
  const env = { HOME, PATH, B2_APPLICATION_KEY_ID: setup.keyId, B2_APPLICATION_KEY: setup.key, B2_ACCOUNT_INFO: path.join(scratch, 'account') };
  const done = spawnSync(setup.b2, args, { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.status === 0) return done.stdout;
  // Whatever it said, without the key in it should it be quoted back.
  const said = (done.error?.message ?? done.stderr.trim().slice(-800)).replaceAll(setup.key, '…').replaceAll(setup.keyId, '…');
  throw new Refused(`b2 ${args.slice(0, 2).join(' ')} did not work: ${said}`);
}

function gpg(setup: Setup, args: string[], input?: Buffer): Buffer {
  const done = spawnSync('gpg', ['--batch', '--quiet', '--yes', '--pinentry-mode', 'loopback', '--passphrase-file', setup.passwordFile, ...args], { input, maxBuffer: 1 << 30 });
  if (done.status === 0) return done.stdout;
  throw new Refused(`gpg did not work (is the password in the password file the one of these copies?): ${done.error?.message ?? done.stderr.toString().trim().slice(-300)}`);
}

/**
 * Decrypts a file, and only if it really was encrypted with the password: gpg alone also "decrypts" a file that was never
 * encrypted, which someone who can write to the bucket could plant. Its own status says what it did.
 */
function decrypt(setup: Setup, file: string): Buffer {
  const status = path.join(path.dirname(file), 'gpg-status');
  const plain = gpg(setup, ['--status-file', status, '--decrypt', file]);
  const said = fs.readFileSync(status, 'utf8');
  // Also not one that a key could open: only the password may.
  if (/^\[GNUPG:\] (ENC_TO|PUBKEY_ENC|DECRYPTION_KEY)/m.test(said) || !/^\[GNUPG:\] DECRYPTION_OKAY/m.test(said) || !/^\[GNUPG:\] (GOODMDC|BEGIN_DECRYPTION)/m.test(said) || !/^\[GNUPG:\] NEED_PASSPHRASE_SYM/m.test(said))
    throw new Refused(`${path.basename(file)} was not encrypted with the password: it is not trusted.`);
  return plain;
}

const tar = (args: string[], input?: Buffer) => {
  const done = spawnSync('tar', args, { input, maxBuffer: 1 << 30 });
  if (done.status !== 0) throw new Refused(`tar did not work: ${done.error?.message ?? done.stderr.toString().trim().slice(-300)}`);
  return done.stdout;
};

/** The files in the bucket, oldest first. */
export function nights(setup: Setup): Night[] {
  const listed = working((scratch) => b2(setup, scratch, ['ls', '--json', `b2://${setup.bucket}/${FOLDER}`]));
  const files = JSON.parse(listed) as { fileName: string; size?: number; uploadTimestamp?: number }[];
  return files
    .map((f) => ({ name: f.fileName.slice(FOLDER.length), size: f.size ?? 0, at: f.uploadTimestamp ?? 0 }))
    .filter((f) => FILE.test(f.name))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** Downloads one night into the folder, decrypts it, and checks that it reads. Returns the folder holding what was in it. */
function open(setup: Setup, scratch: string, name: string): string {
  const file = path.join(scratch, 'night.gpg');
  b2(setup, scratch, ['file', 'download', '--no-progress', `b2://${setup.bucket}/${FOLDER}${name}`, file]);
  const plain = decrypt(setup, file);
  // Only plain files and folders: a link in it could point out of the folder it is unpacked into.
  const long = tar(['-tvzf', '-'], plain).toString().split('\n').filter(Boolean);
  if (long.some((l) => !/^[-d]/.test(l))) throw new Refused(`${name} holds something that is not a file or a folder: it is not trusted.`);
  const listing = tar(['-tzf', '-'], plain).toString();
  if (!/^(\.\/)?copies\/world-[^/]+\.sqlite$/m.test(listing)) throw new Refused(`${name} has no world in it.`);
  const into = path.join(scratch, 'plain');
  fs.mkdirSync(into);
  tar(['-xzf', '-', '-C', into], plain);
  return into;
}

/** Downloads the newest night and reads it back as a restore would. Returns its name. */
export function checkNewest(setup: Setup): string {
  const newest = nights(setup).at(-1);
  if (!newest) throw new Refused('Nothing is in the bucket yet.');
  working((scratch) => {
    const into = open(setup, scratch, newest.name);
    const world = fs.readdirSync(path.join(into, 'copies')).find((f) => /^world-.*\.sqlite$/.test(f))!;
    if (!fs.statSync(path.join(into, 'copies', world)).size) throw new Refused(`The world in ${newest.name} is empty.`);
  });
  return newest.name;
}

const stamp = (clock: number) => {
  const d = new Date(clock), p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

/** Sends tonight's file. `worries`: what the owner should look at, though something was sent. */
export function send(setup: Setup, folder: string, clock: number): { world: string; name: string; worries: string[] } {
  const copies = path.join(folder, 'copies');
  const nightly = (name: string) => /^world-\d{4}-\d\d-\d\d\.sqlite$/.test(name);
  // copiesIn opens each copy and checks it: the world is taken from a finished copy, never by copying a live database.
  const sound = copiesIn(folder).map((c) => c.name).filter(nightly).sort();
  const world = sound.at(-1);
  if (!world) throw new Refused(`There is no nightly copy of a world in ${copies}: nothing was sent.`);

  const worries: string[] = [];
  const damaged = fs.readdirSync(copies).filter((f) => nightly(f) && f > world);
  if (damaged.length) worries.push(`${damaged.join(', ')} cannot be read, so ${world} was sent`);
  if (clock - fs.statSync(path.join(copies, world)).mtimeMs > OLD) worries.push(`the newest copy, ${world}, is old: is the home making its nightly copies?`);

  const sent = [`copies/${world}`, 'copies/spending.sqlite', 'copies/moments.sqlite', 'copies/studio', 'inbox.jsonl'].filter((f) => fs.existsSync(path.join(folder, f)));
  const name = `pets-home-${stamp(clock)}.tar.gz.gpg`;
  working((scratch) => {
    const stage = path.join(scratch, 'stage');
    for (const f of sent) {
      fs.mkdirSync(path.dirname(path.join(stage, f)), { recursive: true });
      fs.cpSync(path.join(folder, f), path.join(stage, f), { recursive: true });
    }
    const encrypted = path.join(scratch, name);
    gpg(setup, ['--symmetric', '--cipher-algo', 'AES256', '-o', encrypted], tar(['-C', stage, '-czf', '-', '.']));
    // It must read back, here, before it goes: a file that cannot be opened is worse than none.
    const back = gpg(setup, ['--decrypt', encrypted]);
    if (!/copies\/world-/.test(tar(['-tzf', '-'], back).toString())) throw new Refused('The copy does not read back: nothing was sent.');
    b2(setup, scratch, ['file', 'upload', '--no-progress', setup.bucket, encrypted, FOLDER + name]);
  });
  return { world, name, worries };
}

/**
 * Brings one night back into a data folder, and puts nothing over anything that is there. The world goes among the copies, to
 * be put in place by tools/restore.ts; the rest goes where it belongs if nothing is there. `left`: what was already there.
 */
export function fetchBack(setup: Setup, folder: string, wanted?: string): { world: string; name: string; left: string[] } {
  const all = nights(setup);
  const name = wanted ? all.find((n) => n.name === wanted)?.name : all.at(-1)?.name;
  if (!name) throw new Refused(wanted ? `There is no ${wanted} in the bucket. See: node world/tools/backup.ts list` : 'Nothing is in the bucket yet.');
  return working((scratch) => {
    const holding = open(setup, scratch, name);
    const found = fs.readdirSync(path.join(holding, 'copies')).find((f) => /^world-.*\.sqlite$/.test(f));
    if (!found) throw new Refused('There is no world in that one.');
    fs.mkdirSync(path.join(folder, 'copies'), { recursive: true, mode: 0o700 });
    const world = `fetched-${found}`; // a name of its own: the copy of that day may still be here
    fs.copyFileSync(path.join(holding, 'copies', found), path.join(folder, 'copies', world));

    const left: string[] = [];
    const place = (from: string, to: string) => {
      const source = path.join(holding, from), target = path.join(folder, to);
      if (!fs.existsSync(source)) return;
      if (fs.existsSync(target)) return void left.push(to);
      // Companions of a database that is gone would be read into the one that comes back.
      for (const end of ['-wal', '-shm']) fs.rmSync(target + end, { force: true });
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.cpSync(source, target, { recursive: true });
    };
    place('copies/spending.sqlite', 'copies/spending.sqlite'); // restore.ts takes it from there
    place('copies/moments.sqlite', 'copies/moments.sqlite');
    place('copies/moments.sqlite', 'moments.sqlite');
    place('copies/studio', 'studio');
    place('copies/studio', 'copies/studio');
    place('inbox.jsonl', 'inbox.jsonl');
    return { world, name, left };
  });
}
