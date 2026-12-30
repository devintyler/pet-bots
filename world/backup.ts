// Copies of the home off this machine, with restic: it encrypts here, before anything leaves, and keeps the history. The
// tool for the owner is tools/backup.ts; the steps to set it up are in deploy/README.md. Off until their config file is there.
//
// What goes, each night (the list is `sent` below, and nothing else ever does):
//   the newest nightly copy of the world, the copy of what was spent, of the kept moments and of the studio's eggs, and the
//   inbox. The other copies in data/copies/ stay here: the history in the bucket is made of the nights.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copiesIn } from './restore.ts';
import { Refused } from './store.ts';

const TAG = 'pets-home';
const KEEP = ['--keep-daily', '7', '--keep-weekly', '5', '--keep-monthly', '12'];
const OLD = 3 * 86_400_000; // the home makes a copy every night: one older than this means that something stopped

export type Setup = { restic: string; repository: string; passwordFile: string; keyId?: string; key?: string };

/** restic as deploy/install-restic.sh puts it (a systemd unit has no ~/.local/bin in its PATH), or one from the PATH. */
export function findRestic(env: NodeJS.ProcessEnv): string | null {
  if (env.PETS_RESTIC) return env.PETS_RESTIC;
  const places = [path.join(os.homedir(), '.local/bin'), ...(env.PATH ?? '').split(path.delimiter)];
  return places.map((folder) => path.join(folder, 'restic')).find((file) => fs.existsSync(file)) ?? null;
}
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
  const repository = said.get('PETS_BACKUP_REPOSITORY'), keyId = said.get('PETS_BACKUP_KEY_ID'), key = said.get('PETS_BACKUP_KEY');
  if (!repository) throw new Refused(`PETS_BACKUP_REPOSITORY is missing in ${file}.`);
  if (/^(s3|b2):/.test(repository) && !(keyId && key)) throw new Refused(`PETS_BACKUP_KEY_ID and PETS_BACKUP_KEY are both needed in ${file}.`);
  const passwordFile = path.join(path.dirname(file), 'backup-password');
  if (!secret(passwordFile, 'password file').trim()) throw new Refused(`The password file ${passwordFile} is empty.`);
  const restic = findRestic(env);
  if (!restic) throw new Refused('restic is not installed. Run deploy/install-restic.sh');
  return { restic, repository, passwordFile, keyId, key };
}

/** Runs restic with nothing of our environment but what it needs, so that no other key can reach it. */
function run(setup: Setup, args: string[], cwd?: string): string {
  const { HOME, PATH, XDG_CACHE_HOME } = process.env;
  const env = {
    HOME, PATH, XDG_CACHE_HOME,
    RESTIC_REPOSITORY: setup.repository, RESTIC_PASSWORD_FILE: setup.passwordFile,
    ...(setup.keyId && { AWS_ACCESS_KEY_ID: setup.keyId, AWS_SECRET_ACCESS_KEY: setup.key }),
  };
  const done = spawnSync(setup.restic, ['--retry-lock', '5m', ...args], { cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.status === 0) return done.stdout;
  if (done.status === 10) throw new Refused('There is nothing set up in the bucket yet. Once: node world/tools/backup.ts init');
  if (done.status === 12) throw new Refused('The password in the password file does not open these copies.');
  throw new Refused(`restic ${args[0]} did not work: ${done.error?.message ?? done.stderr.trim().slice(-800)}`);
}

/** Once, before the first night: makes the encrypted store in the bucket. */
export const start = (setup: Setup) => void run(setup, ['init']);

export type Snapshot = { short_id: string; time: string };
export const snapshots = (setup: Setup): Snapshot[] => JSON.parse(run(setup, ['snapshots', '--json', '--tag', TAG])) as Snapshot[];

/** Reads everything that is in the bucket and checks it. */
export const checkBucket = (setup: Setup) => run(setup, ['check', '--read-data']);

/** Sends tonight's copy and thins the old ones. `worries`: what the owner should look at, though something was sent. */
export function send(setup: Setup, folder: string, clock: number): { world: string; worries: string[] } {
  const copies = path.join(folder, 'copies');
  const nightly = (name: string) => /^world-\d{4}-\d\d-\d\d\.sqlite$/.test(name);
  const sound = copiesIn(folder).map((c) => c.name).filter(nightly).sort();
  const world = sound.at(-1);
  if (!world) throw new Refused(`There is no nightly copy of a world in ${copies}: nothing was sent.`);

  const worries: string[] = [];
  const damaged = fs.readdirSync(copies).filter((f) => nightly(f) && f > world);
  if (damaged.length) worries.push(`${damaged.join(', ')} cannot be read, so ${world} was sent`);
  if (clock - fs.statSync(path.join(copies, world)).mtimeMs > OLD) worries.push(`the newest copy, ${world}, is old: is the home making its nightly copies?`);

  const sent = [`copies/${world}`, 'copies/spending.sqlite', 'copies/moments.sqlite', 'copies/studio', 'inbox.jsonl'].filter((f) => fs.existsSync(path.join(folder, f)));
  run(setup, ['unlock']); // only a lock that an interrupted run left behind
  // Run from inside the data folder, so that what is kept says `copies/…` and not where this machine has it.
  run(setup, ['backup', '--host', TAG, '--tag', TAG, ...sent], folder);
  // By tag: by default restic groups by the list of paths, which is new every day, and then nothing would ever be thinned.
  run(setup, ['forget', '--prune', '--tag', TAG, '--group-by', 'tags', ...KEEP]);
  return { world, worries };
}

/**
 * Brings one night back into a data folder, and puts nothing over anything that is there. The world goes among the copies, to
 * be put in place by tools/restore.ts; the rest goes where it belongs if nothing is there. `left`: what was already there.
 */
export function fetchBack(setup: Setup, folder: string, snapshot: string): { world: string; left: string[] } {
  fs.mkdirSync(path.join(folder, 'copies'), { recursive: true, mode: 0o700 });
  const holding = fs.mkdtempSync(path.join(folder, 'fetching-'));
  try {
    run(setup, ['restore', snapshot, '--tag', TAG, '--target', holding]);
    const found = fs.readdirSync(path.join(holding, 'copies')).find((f) => /^world-.*\.sqlite$/.test(f));
    if (!found) throw new Refused('There is no world in that one.');
    const world = `fetched-${found}`; // a name of its own: the copy of that day may still be here
    fs.renameSync(path.join(holding, 'copies', found), path.join(folder, 'copies', world));

    const left: string[] = [];
    const place = (from: string, to: string) => {
      const source = path.join(holding, from), target = path.join(folder, to);
      if (!fs.existsSync(source)) return;
      if (fs.existsSync(target)) return void left.push(to);
      // Companions of a database that is gone would be read into the one that comes back.
      for (const end of ['-wal', '-shm']) fs.rmSync(target + end, { force: true });
      fs.cpSync(source, target, { recursive: true });
    };
    place('copies/spending.sqlite', 'copies/spending.sqlite'); // restore.ts takes it from there
    place('copies/moments.sqlite', 'copies/moments.sqlite');
    place('copies/moments.sqlite', 'moments.sqlite');
    place('copies/studio', 'studio');
    place('copies/studio', 'copies/studio');
    place('inbox.jsonl', 'inbox.jsonl');
    return { world, left };
  } finally {
    fs.rmSync(holding, { recursive: true, force: true });
  }
}
