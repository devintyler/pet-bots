// Checks by measurement, in a browser without a window, that the page's copy of the voice is the game's voice, and what
// cleaning changes.   node home/voices/tune/check.ts
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { sendFile } from '../../../tools/serve.ts';
import { openBrowser } from '../../tools/browser.ts';

/** Runs in the page, so it is written as text: the browser imports the voice from the server. */
const IN_PAGE = `
  const { render } = await import('/home/voices/tune/play.ts');
  const { rest } = await import('/home/voices/tune/knobs.ts');
  const { NOTHING, CLEANED } = await import('/home/voices/tune/voice.ts');
  const { facts, same } = await import('/home/voices/tune/measure.ts');
  const { VOICES } = await import('/shared/creature.ts');
  const { FEELS } = await import('/shared/verbs.ts');
  // The noise is luck. For comparing, every noise buffer gets the very same noise, and every start in it the same place.
  let seed = 1, drawn = 0, mute = false;
  Math.random = () => (mute ? 0.5 : drawn++ < 22050 ? (seed = (seed * 16807) % 2147483647) / 2147483647 : 0.37);
  const make = BaseAudioContext.prototype.createBuffer;
  BaseAudioContext.prototype.createBuffer = function (...a) { seed = 1; drawn = 0; return make.apply(this, a); };
  const reset = () => {};
  const worst = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
  const out = [];
  let max = 0;
  for (const kind of VOICES) for (const feel of FEELS) {
    const who = { id: 'pim', voice: { kind, pitch: 0.4, speed: 0.4, wobble: 0.4 } }, line = { words: 'Good morning! so big...', feel };
    reset(); const a = await render(who, line, null);
    reset(); const b = await render(who, line, { knobs: rest(), gone: NOTHING });
    max = Math.max(max, worst(a, b));
  }
  out.push(\`copy with nothing removed vs the game, \${VOICES.length * FEELS.length} renders: largest sample difference \${max}\`);
  // With the game's own noise turned to silence, what is left of it must be exactly the copy with noise removed.
  const noNoise = { ...NOTHING, breath: true, hiss: true, pop: true };
  max = 0;
  for (const kind of VOICES) for (const feel of FEELS) {
    const who = { id: 'a', voice: { kind, pitch: 0.4, speed: 0.4, wobble: 0.4 } }, line = { words: 'Please sit, so big...', feel };
    mute = true; const a = await render(who, line, null, { squeeze: false });
    mute = false; const b = await render(who, line, { knobs: rest(), gone: noNoise }, { squeeze: false });
    max = Math.max(max, worst(a, b));
  }
  out.push(\`game with its noise silenced vs copy with noise removed, \${VOICES.length * FEELS.length} renders: largest sample difference \${max}\`);
  const lines = [['Good morning! I found a shiny thing.', 'happy'], ['me find rock! is good rock?', 'curious'], ['where you go? me wait and wait...', 'sad'], ['no. that is my spot.', 'cross']];
  for (const [kind, pitch, speed, wobble, id] of [['coo', .389, .35, .22, 'steepwell'], ['hum', .599, .55, .85, 'a'], ['hum', .25, .25, .7, 'b'], ['growl', .3, .4, .3, 'c'], ['squeak', .7, .6, .3, 'd'], ['chirp', .7, .6, .3, 'e']]) {
    for (const squeeze of [false, true]) {
      const sum = {};
      for (const [words, feel] of lines) {
        const who = { id, voice: { kind, pitch, speed, wobble } }, line = { words, feel };
        const set = { today: null, nothing: NOTHING, onlyTick: { ...NOTHING, tick: true }, cleaned: CLEANED };
        let today;
        for (const [n, gone] of Object.entries(set)) {
          reset(); const x = await render(who, line, gone && { knobs: rest(), gone }, { squeeze });
          today ??= x; const f = facts(x); const s = (sum[n] ??= { loud: 0, bright: 0, peak: 0, sec: 0, same: 0, jump: 0 });
          let jump = 0; for (let i = 1; i < x.length; i++) jump = Math.max(jump, Math.abs(x[i] - x[i - 1]));
          s.loud += f.loud / 4; s.bright += f.bright / 4; s.sec += f.seconds / 4; s.peak = Math.max(s.peak, f.peak); s.same += same(today, x) / 4; s.jump = Math.max(s.jump, jump);
        }
      }
      out.push(\`\${id} \${kind} \${squeeze ? 'as heard' : 'no compressor'}: \` + Object.entries(sum).map(([n, s]) => \`\\n   \${n.padEnd(9)} loud \${s.loud.toFixed(2)} bright \${s.bright.toFixed(0)} peak \${s.peak.toFixed(3)} secs \${s.sec.toFixed(2)} identical \${(s.same * 100).toFixed(1)}%\`).join(''));
    }
  }
  return out.join('\\n');`;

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
