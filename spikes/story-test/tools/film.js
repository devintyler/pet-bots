// node tools/film.js                 every verb once, as strips of pictures in out-film/
// node tools/film.js star 3          the dice scene no. 3 for the situation "star"
// Needs Firefox. Free.
import '../hooks.js';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
const { SITUATIONS, TRY_OUT } = await import('../situations.js');
const { RECORDS } = await import('../cast.js');
const { rollScene } = await import('../dice.js');
const { check } = await import('../play/check.js');

const ROOT = path.resolve(import.meta.dirname, '../..'),
  OUT = path.join(ROOT, 'story-test/out-film');
const find = (id) => [...SITUATIONS, ...TRY_OUT].find((s) => s.id === id);
export const VERB_REEL = [
  ['walks', 'star', [{ who: 'beware', do: 'go', to: 'tree', how: 'heavy' }, { who: 'beware', do: 'go', to: 'middle', how: 'sneaky' }, { who: 'selvedge', do: 'go', to: 'edge', how: 'proud' }, { who: 'selvedge', do: 'go', to: 'beware', how: 'hurried' }, { who: 'beware', do: 'go', to: 'tree', how: 'bouncy' }]],
  ['talk', 'star', [{ who: 'beware', do: 'think', about: 'star' }, { who: 'beware', do: 'say', to: 'selvedge', about: 'star', mark: 'ask' }, { who: 'selvedge', do: 'refuse', to: 'beware' }, { who: 'selvedge', do: 'say', about: 'beware', mark: 'no' }, { who: 'beware', do: 'nod' }, { who: 'selvedge', do: 'guard', to: 'star' }, { who: 'beware', do: 'look', to: 'star', how: 'secretly' }, { who: 'beware', do: 'look', to: 'star', how: 'hard' }]],
  ['pulling', 'star', [{ who: 'beware', do: 'take', to: 'star' }, { who: 'selvedge', do: 'take', to: 'star', feel: 'cross' }, { who: 'beware', do: 'show', to: 'selvedge' }, { who: 'beware', do: 'give', to: 'selvedge' }, { who: 'selvedge', do: 'put', to: 'bush' }]],
  ['hiding', 'boat', [{ who: 'yoohoo', do: 'hide' }, { who: 'steepwell', do: 'inspect', to: 'boat' }, { who: 'steepwell', do: 'go', to: 'nest' }, { who: 'yoohoo', do: 'scare', to: 'steepwell' }, { who: 'steepwell', do: 'flee', to: 'yoohoo' }, { who: 'steepwell', do: 'chase', to: 'yoohoo' }]],
  ['kind', 'rock', [{ who: 'upsadaisy', do: 'comfort', to: 'dapple' }, { who: 'upsadaisy', do: 'toss' }, { who: 'upsadaisy', do: 'kick' }, { who: 'upsadaisy', do: 'give', to: 'dapple' }, { who: 'dapple', do: 'hug', to: 'upsadaisy' }, { who: 'dapple', do: 'dance', to: 'upsadaisy' }, { who: 'dapple', do: 'laugh' }, { who: 'upsadaisy', do: 'wave', to: 'dapple' }]],
  ['cross', 'forgiven', [{ who: 'steepwell', do: 'stomp' }, { who: 'steepwell', do: 'sulk', to: 'marzipan' }, { who: 'marzipan', do: 'bow', to: 'steepwell', feel: 'shy' }, { who: 'steepwell', do: 'bump', to: 'marzipan', how: 'rough' }, { who: 'marzipan', do: 'bump', to: 'steepwell', how: 'playful' }, { who: 'marzipan', do: 'sit' }, { who: 'steepwell', do: 'nap' }, { who: 'marzipan', do: 'wait' }]],
  ['three', 'watch', [{ who: 'dapple', do: 'guard', to: 'egg' }, { who: 'beware', do: 'inspect', to: 'egg' }, { who: 'yoohoo', do: 'go', to: 'dapple' }, { who: 'beware', do: 'bump', to: 'dapple' }, { who: 'yoohoo', do: 'hug', to: 'dapple' }]],
];

export async function film(films, { every = 0.8, cols = 6 } = {}) {
  fs.mkdirSync(OUT, { recursive: true });
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
  let finish, fail;
  const done = new Promise((ok, no) => ((finish = ok), (fail = no)));
  const pass = randomUUID(); // only the page opened here knows it
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (['/job', '/done'].includes(url.pathname) && url.searchParams.get('pass') !== pass) return res.writeHead(403).end();
    if (url.pathname === '/job') {
      const things = ['biscuit', 'star', 'jar', 'rock', 'boat', 'plum'];
      return res.end(JSON.stringify({ records: RECORDS, things, films, every, cols }));
    }
    if (url.pathname === '/done') {
      let o;
      try {
        const parts = [];
        for await (const p of req) parts.push(p);
        o = JSON.parse(Buffer.concat(parts));
      } catch {
        return res.writeHead(400).end();
      }
      const film = films.find((f) => f.name === o.name); // no other name is ever written
      if (film) {
        fs.writeFileSync(path.join(OUT, film.name + '.jpg'), Buffer.from(o.data.split(',')[1], 'base64'));
        console.log(`${film.name}.jpg  ${o.seconds.toFixed(0)} s`);
      }
      res.writeHead(film || o.end || o.error ? 200 : 400).end();
      if (o.error) fail(new Error(o.error));
      if (o.end) finish();
      return;
    }
    const file = path.join(ROOT, path.normalize(url.pathname));
    if (!TYPES[path.extname(file)] || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'story-film-'));
  fs.writeFileSync(path.join(profile, 'user.js'), 'user_pref("webgl.force-enabled", true);\nuser_pref("browser.shell.checkDefaultBrowser", false);\nuser_pref("datareporting.policy.dataSubmissionEnabled", false);\n');
  const browser = spawn('firefox', ['--headless', '--no-remote', '--profile', profile, `http://127.0.0.1:${server.address().port}/story-test/tools/film.html?pass=${pass}`], { stdio: 'ignore', detached: true }),
    timer = setTimeout(() => fail(new Error('the browser took too long')), 540000);
  try {
    await done;
  } finally {
    clearTimeout(timer);
    try {
      process.kill(-browser.pid, 'SIGTERM'); // only the browser started here
    } catch {}
    server.closeAllConnections();
    server.close();
    await new Promise((ok) => setTimeout(ok, 800));
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
const [id, seed] = process.argv.slice(2);
if (id) {
  const s = find(id),
    beats = check(rollScene(s, RECORDS, +(seed ?? 1), 55), s, RECORDS).beats;
  await film([{ name: `dice-${id}-${seed ?? 1}`, situation: s, beats, every: 1.6 }]);
} else {
  await film(
    VERB_REEL.map(([name, at, beats]) => {
      const c = check(beats, find(at), RECORDS);
      if (c.dropped.length || c.repaired) console.log(name, c.dropped, c.repaired);
      return { name, situation: find(at), beats: c.beats };
    }),
  );
}
