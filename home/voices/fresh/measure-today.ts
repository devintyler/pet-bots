// Measures today's voice from the game the same way as the fresh ones. It opens a browser without a window, since the
// game's voice is built from WebAudio parts.   node home/voices/fresh/measure-today.ts [folder for WAVs]
import { mkdirSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { sendFile } from '../../../tools/serve.ts';
import { openBrowser } from '../../tools/browser.ts';
import { report, writeWav } from './analyse.ts';
import { CAST, LINES } from './cast.ts';
import { level } from './engine.ts';
import { HEAD, row } from './measure.ts';

const RATE = 44100;
/** Every creature saying every line in today's voice: `[creature][line]`, levelled like the fresh voices. */
export async function todays(): Promise<Float32Array[][]> {
  const server = http.createServer((ask, answer) => sendFile(ask.url ?? '/', answer)).listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  const browser = await openBrowser();
  try {
    await browser.open(`http://127.0.0.1:${(server.address() as AddressInfo).port}/home/voices/fresh/blank.html`);
    const all: Float32Array[][] = [];
    for (const who of CAST) {
      const one: Float32Array[] = [];
      for (const line of LINES) {
        // Whole numbers travel better than fractions: 16 bits, as in a WAV.
        const got: number[] = await browser.run(`
          const { today } = await import('/home/voices/fresh/today.ts');
          const x = await today(${JSON.stringify(line.text)}, ${JSON.stringify(who.voice)}, '${line.feel}', ${JSON.stringify(who.id || who.name.toLowerCase())}, ${RATE});
          return Array.from(x, (v) => Math.round(v * 32767));`);
        one.push(level(Float32Array.from(got, (v) => v / 32767), RATE));
      }
      all.push(one);
    }
    return all;
  } finally {
    browser.close();
    server.close();
  }
}

if (import.meta.main) {
  const out = process.argv[2];
  if (out) mkdirSync(out, { recursive: true });
  const all = await todays();
  console.log('creature     ' + HEAD);
  const { syllables } = await import('../../babble.ts');
  all.forEach((one, c) => {
    console.log(`-- ${CAST[c]!.name} (${CAST[c]!.voice.kind})`);
    one.forEach((x, l) => {
      if (out) writeWav(`${out}/today-${CAST[c]!.name.toLowerCase()}-${l}-${LINES[l]!.feel}.wav`, { rate: RATE, x });
      const said = LINES[l]!.text.split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean).reduce((n, w) => n + syllables(w).length, 0);
      console.log(LINES[l]!.feel.padEnd(12), row(report({ rate: RATE, x }), said));
    });
  });
}
