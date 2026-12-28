// Copies of the home in the owner's Backblaze bucket, encrypted before they leave. Off until they set it up: deploy/README.md.
//
//   node world/tools/backup.ts                  says whether it is set up, and changes nothing
//   node world/tools/backup.ts init             once: makes the encrypted store in the bucket
//   node world/tools/backup.ts run              sends tonight's copy and thins the old ones (the timer does this)
//   node world/tools/backup.ts list             the nights that are in the bucket
//   node world/tools/backup.ts check            reads all of it back and checks it
//   node world/tools/backup.ts fetch [ID]       brings the newest night (or that one) into data/, over nothing
//     --data FOLDER                             another folder than data/
import path from 'node:path';
import { parseArgs } from 'node:util';
import { checkBucket, configFile, fetchBack, readSetup, send, snapshots, start } from '../backup.ts';
import { Refused } from '../store.ts';

const { values: { data }, positionals: [command, wanted] } = parseArgs({ allowPositionals: true, options: { data: { type: 'string', default: path.resolve(import.meta.dirname, '../../data') } } });
const COMMANDS = ['init', 'run', 'list', 'check', 'fetch'];

try {
  if (command && !COMMANDS.includes(command)) throw new Refused(`There is no command ${command}. There are: ${COMMANDS.join(', ')}.`);
  const setup = readSetup(process.env);
  if (!setup) {
    console.log(`Copies off this machine are not set up (no ${configFile(process.env)}). Nothing was sent. See deploy/README.md.`);
    // For the timer this is fine; somebody who asked for something did not get it.
    if (command && command !== 'run') process.exitCode = 1;
  } else if (!command) {
    console.log(`Set up, to ${setup.repository}. To see what is there: node world/tools/backup.ts list`);
  } else if (command === 'init') {
    start(setup);
    console.log('Done. Keep a copy of the password file somewhere that is not this machine: without it the copies are lost.');
  } else if (command === 'run') {
    const { world, worries } = send(setup, data!, Date.now());
    console.log(`Sent ${world} and what goes with it.`);
    for (const worry of worries) console.error(`But: ${worry}.`);
    if (worries.length) process.exitCode = 1; // so that systemd shows it as failed
  } else if (command === 'list') {
    const all = snapshots(setup);
    for (const s of all) console.log(`${s.short_id}  ${new Date(s.time).toString().slice(0, 21)}`);
    if (!all.length) console.log('Nothing is in the bucket yet.');
  } else if (command === 'check') {
    checkBucket(setup);
    console.log('All that is in the bucket can be read and is whole.');
  } else {
    const { world, left } = fetchBack(setup, data!, wanted ?? 'latest');
    console.log(`Fetched, as copies/${world}. To put it back: stop the home, then  node world/tools/restore.ts ${world}`);
    if (left.length) console.log(`Already there, and left as they are: ${left.join(', ')}.`);
  }
} catch (error) {
  if (!(error instanceof Refused)) throw error;
  console.error(error.message);
  process.exit(1);
}
