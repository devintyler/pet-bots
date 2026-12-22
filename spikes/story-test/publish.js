// Puts the judging page where the server on port 8799 finds it, as plain files.
//   node publish.js              the real test, once `node run.js --paid` has finished
//   node publish.js --practice   two pairs of dice against dice, in practice/, to try the page
import './hooks.js';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ADDRESS, WEB } from './settings.js';
const HERE = import.meta.dirname,
  VISUAL = path.join(HERE, '../visual-test');

// Makes a folder that works by itself. Only touches the three names it makes.
export function build(dest, from) {
  for (const f of ['test.json', 'key.json']) if (!fs.existsSync(path.join(from, f))) throw new Error(`${f} is not ready in ${from}`);
  for (const f of ['index.html', 'story-test', 'visual-test']) fs.rmSync(path.join(dest, f), { recursive: true, force: true });
  const copy = (a, b, filter) => fs.cpSync(a, path.join(dest, b), { recursive: true, filter });
  copy(path.join(HERE, 'page'), 'story-test/page');
  copy(path.join(HERE, 'play'), 'story-test/play');
  copy(path.join(VISUAL, 'vendor'), 'visual-test/vendor');
  copy(path.join(VISUAL, 'src'), 'visual-test/src', (f) => !/\/src\/(app|records\.js)/.test(f));
  for (const f of ['test.json', 'key.json']) fs.copyFileSync(path.join(from, f), path.join(dest, 'story-test/page', f));
  fs.writeFileSync(path.join(dest, 'index.html'), '<!doctype html><meta http-equiv="refresh" content="0; url=story-test/page/index.html">\n');
}
export async function practicePack(dir) {
  const { TRY_OUT } = await import('./situations.js'),
    { RECORDS } = await import('./cast.js'),
    { mix, prepare } = await import('./write.js'),
    { rollScene } = await import('./dice.js');
  const one = (s, seed) => prepare(rollScene(s, RECORDS, seed, 50), s, RECORDS);
  const done = TRY_OUT.map((s, i) => ({ s, p: { id: s.id, model: 'dice', side: i % 2 }, written: { ...one(s, 11 + i), why: '' }, rolled: one(s, 21 + i) }));
  fs.mkdirSync(dir, { recursive: true });
  mix('practice', done, { dice: 'Other dice' }, RECORDS, (name, data) => fs.writeFileSync(path.join(dir, name), JSON.stringify(data)), true);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const practice = process.argv.includes('--practice');
  if (practice) await practicePack(path.join(HERE, 'out-practice/page'));
  build(practice ? path.join(WEB, 'practice') : WEB, path.join(HERE, practice ? 'out-practice/page' : 'out'));
  console.log(`Ready: ${ADDRESS}${practice ? 'practice/' : ''}`);
}
