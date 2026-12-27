// Checks by measurement, in a browser without a window, that the game's voice is the page's "Cleaned" with "Gentle":
// the very same samples.   node home/voices/tune/check.ts
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { sendFile } from '../../../tools/serve.ts';
import { openBrowser } from '../../tools/browser.ts';

/** Runs in the page, so it is written as text: the browser imports the voices from the server. */
const IN_PAGE = `
  const { babble } = await import('/home/babble.ts');
  const { speak } = await import('/home/voices.ts');
  const { render, wayOut } = await import('/home/voices/tune/play.ts');
  const { rest } = await import('/home/voices/tune/knobs.ts');
  const { CLEANED } = await import('/home/voices/tune/voice.ts');
  const { VOICES } = await import('/shared/creature.ts');
  const { FEELS } = await import('/shared/verbs.ts');
  const game = async (who, line, squeeze) => {
    const audio = new OfflineAudioContext(2, 9 * 44100, 44100);
    speak(audio, wayOut(audio, 1, squeeze).in, who.voice, babble(line.words, who.voice, line.feel, who.id), 0.02);
    return (await audio.startRendering()).getChannelData(0);
  };
  // Cleaned leaves the rattle; Gentle takes it away.
  const how = { knobs: rest(), gone: CLEANED, smooth: 1 };
  let max = 0, loudest = 0, count = 0;
  for (const kind of VOICES) for (const feel of FEELS) for (const [id, pitch, wobble] of [['pim', 0.2, 0.3], ['a', 0.8, 0.9]]) for (const squeeze of [false, true]) {
    const who = { id, voice: { kind, pitch, speed: 0.4, wobble } }, line = { words: 'Good morning! so big...', feel };
    const x = await game(who, line, squeeze), y = await render(who, line, how, { squeeze });
    for (let i = 0; i < x.length; i++) (max = Math.max(max, Math.abs(x[i] - y[i]))), (loudest = Math.max(loudest, Math.abs(x[i])));
    count++;
  }
  return count + ' renders, the game against Cleaned with Gentle: largest sample difference ' + max + ' (the loudest sample is ' + loudest.toFixed(3) + ')';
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
