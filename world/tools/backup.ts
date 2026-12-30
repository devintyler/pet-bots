// Copies of the home in the owner's Backblaze bucket, encrypted before they leave. Off until they set it up: deploy/README.md.
//
//   node world/tools/backup.ts                  says whether it is set up, and changes nothing
//   node world/tools/backup.ts run              sends tonight's file (the timer does this)
//   node world/tools/backup.ts list             the files that are in the bucket
//   node world/tools/backup.ts check            downloads the newest and reads it back
//   node world/tools/backup.ts fetch [NAME]     brings the newest (or that one) into data/, over nothing
//     --data FOLDER                             another folder than data/
import path from 'node:path';
import { parseArgs } from 'node:util';
import { checkNewest, configFile, fetchBack, nights, readSetup, send } from '../backup.ts';
import { Refused } from '../store.ts';

const { values: { data }, positionals: [command, wanted] } = parseArgs({ allowPositionals: true, options: { data: { type: 'string', default: path.resolve(import.meta.dirname, '../../data') } } });
const COMMANDS = ['run', 'list', 'check', 'fetch'];

try {
  if (command && !COMMANDS.includes(command)) throw new Refused(`There is no command ${command}. There are: ${COMMANDS.join(', ')}.`);
  const setup = readSetup(process.env);
  if (!setup) {
    console.log(`Copies off this machine are not set up (no ${configFile(process.env)}). Nothing was sent. See deploy/README.md.`);
    // For the timer this is fine; somebody who asked for something did not get it.
    if (command && command !== 'run') process.exitCode = 1;
  } else if (!command) {
    console.log(`Set up, to the bucket ${setup.bucket}. To see what is there: node world/tools/backup.ts list`);
  } else if (command === 'run') {
    const { name, worries } = send(setup, data!, Date.now());
    console.log(`Sent ${name}.`);
    for (const worry of worries) console.error(`But: ${worry}.`);
    if (worries.length) process.exitCode = 1; // so that systemd shows it as failed
  } else if (command === 'list') {
    const all = nights(setup);
    for (const n of all) console.log(`${n.name}  ${new Date(n.at).toString().slice(0, 21)}  ${(n.size / 1e6).toFixed(1)} MB`);
    if (!all.length) console.log('Nothing is in the bucket yet.');
  } else if (command === 'check') {
    console.log(`${checkNewest(setup)}: downloaded, opened with the password, and its world is there.`);
  } else {
    const { world, left } = fetchBack(setup, data!, wanted);
    console.log(`Fetched, as copies/${world}. To put it back: stop the home, then  node world/tools/restore.ts ${world}`);
    if (left.length) console.log(`Already there, and left as they are: ${left.join(', ')}.`);
  }
} catch (error) {
  if (!(error instanceof Refused)) throw error;
  console.error(error.message);
  process.exit(1);
}
