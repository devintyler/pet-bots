// Takes one line out of the .env file and looks at nothing else in it. Keys are never printed or stored, and no other
// key or sign-in is tried when one is missing.
import fs from 'node:fs';

export function readKey(name: string, file: string): string {
  const line = fs.readFileSync(file, 'utf8').split('\n').find((l) => l.startsWith(`${name}=`));
  const key = line?.slice(name.length + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!key) throw new Error(`${name} is not in ${file}. No other key is tried.`);
  return key;
}
