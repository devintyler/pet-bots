// Checks by measurement, in a browser without a window, that the game's voice is the page's "Cleaned" with "Gentle":
// the very same samples, also with the sliders set.   node home/voices/tune/check.ts
// With voice-tune/ there, every creature's saved sliders are checked too.
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { sendFile } from '../../../tools/serve.ts';
import { openBrowser } from '../../tools/browser.ts';

/** The sliders to try: made-up ones far from rest, and the owner's saved ones where they are. */
const read = (file: string) => (fs.existsSync(`voice-tune/${file}`) ? JSON.parse(fs.readFileSync(`voice-tune/${file}`, 'utf8')) : null);
const SLIDERS = { saved: read('settings.json')?.creatures ?? {}, mine: read('creatures.json') ?? [] };

/** Runs in the page, so it is written as text: the browser imports the voices from the server. */
const IN_PAGE = `
  const { babble } = await import('/home/babble.ts');
  const { speak } = await import('/home/voices.ts');
  const { render, wayOut } = await import('/home/voices/tune/play.ts');
  const { rest, asTuned } = await import('/home/voices/tune/knobs.ts');
  const { CLEANED } = await import('/home/voices/tune/voice.ts');
  const { VOICES, CreatureFile } = await import('/shared/creature.ts');
  const { must } = await import('/shared/check.ts');
  const { FEELS } = await import('/shared/verbs.ts');
  const game = async (who, line, squeeze) => {
    const audio = new OfflineAudioContext(2, 9 * 44100, 44100);
    speak(audio, wayOut(audio, 1, squeeze).in, who.voice, babble(line.words, who.voice, line.feel, who.id), 0.02);
    return (await audio.startRendering()).getChannelData(0);
  };
  // Cleaned leaves the rattle; Gentle takes it away.
  let max = 0, count = 0;
  const compare = async (who, knobs, line, squeeze) => {
    const x = await game({ ...who, voice: { ...who.voice, tuned: asTuned(knobs) } }, line, squeeze);
    const y = await render(who, line, { knobs, gone: CLEANED, smooth: 1 }, { squeeze });
    for (let i = 0; i < x.length; i++) max = Math.max(max, Math.abs(x[i] - y[i]));
    count++;
  };
  const far = { pitch: -6.5, speed: 0.8, gaps: 0.4, tune: 1.6, variety: 0.7, bright: -5, punch: 0.5 };
  for (const kind of VOICES) for (const feel of FEELS) for (const knobs of [rest(), far, { ...far, punch: -0.4, bright: 4, pitch: 5 }]) {
    const wobble = kind === 'hum' ? 0.9 : 0.3;
    await compare({ id: 'pim', voice: { kind, pitch: 0.4, speed: 0.4, wobble } }, knobs, { words: 'Good morning! so big...', feel }, count % 2 === 0);
  }
  const made = max;
  max = 0;
  let theirs = 0;
  const { saved, mine } = ${JSON.stringify(SLIDERS)};
  for (const [key, knobs] of Object.entries(saved)) {
    const [from, id] = key.split(':');
    const record = from === 'game' ? mine.find((c) => c.id === id) : must(CreatureFile, await (await fetch('/shared/examples/creatures/' + id + '.json')).json(), id).record;
    if (!record) continue;
    for (const feel of FEELS) (await compare({ id, voice: { ...record.voice, tuned: undefined } }, knobs, { words: 'me find rock! is good rock?', feel }, true)), theirs++;
  }
  return 'made-up sliders, ' + (count - theirs) + ' renders: largest sample difference ' + made + '; saved sliders, ' + theirs + ' renders: ' + max;
`;

const server = http.createServer((ask, answer) => sendFile(ask.url ?? '/', answer)).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const browser = await openBrowser();
try {
  await browser.open(`http://127.0.0.1:${(server.address() as AddressInfo).port}/home/voices/tune/blank.html`);
  console.log(await browser.run(IN_PAGE));
} finally {
  browser.close();
  server.close();
}
