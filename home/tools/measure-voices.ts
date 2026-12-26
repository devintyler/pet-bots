// Measures the voices of the choosing page (home/choose/), since whoever builds them cannot hear: how loud, whether
// anything is cut off at the top, clicks, how bright, how much noise runs beside the voice, how punchy, and how the
// pitch moves. Free, and nothing is played.
//
//   node home/tools/measure-voices.ts                              the made voices
//   node home/tools/measure-voices.ts --letters RECORDING.wav      also talking in letters from a recording (with its .json from cut-letters.ts)
//   node home/tools/measure-voices.ts --today http://127.0.0.1:8816   also today's voices, made by a Firefox without a window
//                                                                  (needs `node tools/serve.ts 8816` running)
//   ... --out FOLDER                                               also writes each as a WAV, to look at or listen to
import fs from 'node:fs';
import path from 'node:path';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import type { Voice } from '../babble.ts';
import { bankOf } from '../choose/cut.ts';
import type { Bank } from '../choose/cut.ts';
import { sayGrown, timbreOf } from '../choose/grown.ts';
import { sayLetters, sayRoughly, spell, wayOf } from '../choose/letters.ts';
import { atRate, readWav, spectrum, writeWav } from '../choose/samples.ts';

export type Measured = {
  seconds: number;
  peak: number; // 1 is the most a speaker can play
  atTop: number; // samples at the very top: cut off
  loud: number; // how loud all of it is, on average (the root of the mean square)
  step: number; // the largest jump from one sample to the next, as a share of the peak: a cut in the middle of a wave is a big one
  bands: number[]; // dB in each octave round 125, 250, 500, 1000, 2000, 4000, 8000 and 16000 Hz, against all of it
  bright: number; // % of the strength above 4000 Hz
  clear: number; // dB of voice above the noise beside it, where there is voice (higher is cleaner)
  hz: number; // the middle pitch
  moves: number; // halftones between low and high pitch (the middle 90 %)
  starts: number; // beginnings a second
  attack: number; // thousandths of a second a beginning takes to get loud
  air: number; // % of the time that is quiet: the gaps between sounds and words
};

export function measure(samples: Float32Array, rate: number): Measured {
  let peak = 0, atTop = 0;
  for (const x of samples) (peak = Math.max(peak, Math.abs(x))), (atTop += Math.abs(x) >= 0.999 ? 1 : 0);
  let step = 0, power = 0;
  for (let i = 1; i < samples.length; i++) (step = Math.max(step, Math.abs(samples[i] - samples[i - 1]))), (power += samples[i] ** 2);
  // How strong each octave is, over all of it.
  const size = 2048, bands = new Float64Array(8);
  let all = 1e-12, high = 0;
  for (let at = 0; at + size <= samples.length; at += size / 2) {
    const tones = spectrum(samples, at, size);
    for (let k = 1; k < tones.length; k++) {
      const hz = (k * rate) / size, power = tones[k] ** 2, band = Math.round(Math.log2(hz / 125));
      all += power;
      if (hz > 4000) high += power;
      if (band >= 0 && band < 8) bands[band] += power;
    }
  }
  // Pitch and clearness, every hundredth of a second, on a copy with a quarter of the samples (voices lie below 6000 Hz).
  const small = atRate(samples, rate, 12000), frame = 480;
  const pitches: number[] = [], clears: number[] = [];
  for (let at = 0; at + frame + 180 < small.length; at += 120) {
    let power = 1e-9;
    for (let i = 0; i < frame; i++) power += small[at + i] ** 2;
    if (power / frame < (0.05 * peak) ** 2) continue;
    let best = 0, lag = 0;
    for (let l = 16; l <= 170; l++) {
      let alike = 0, other = 1e-9;
      for (let i = 0; i < frame; i++) (alike += small[at + i] * small[at + i + l]), (other += small[at + i + l] ** 2);
      const like = alike / Math.sqrt(power * other);
      if (like > best * 1.04) [best, lag] = [like, l];
    }
    if (best < 0.6) continue; // no voice here: a hiss, or a tick
    pitches.push(12000 / lag);
    clears.push(10 * Math.log10(best / (1 - Math.min(0.9999, best))));
  }
  pitches.sort((a, b) => a - b);
  const part = (share: number) => pitches[Math.floor(share * (pitches.length - 1))] ?? 0;
  // Loudness every 2 thousandths of a second, each over 10 (longer than one wave of a low voice): where sounds begin, and how quickly.
  const hop = Math.round(rate / 500), loud: number[] = [];
  for (let at = 0; at + hop * 5 <= samples.length; at += hop) {
    let sum = 0;
    for (let i = 0; i < hop * 5; i++) sum += samples[at + i] ** 2;
    loud.push(Math.sqrt(sum / (hop * 5)));
  }
  const top = loud.reduce((a, b) => Math.max(a, b), 0);
  let starts = 0, quiet = 0;
  const attacks: number[] = [];
  for (let i = 1; i < loud.length; i++) {
    if (loud[i] < 0.1 * top) quiet++;
    // a beginning: from under a sixth to over a half of the top within 0.04 seconds
    if (loud[i - 1] < top / 6 && loud[i] >= top / 6) {
      const over = loud.slice(i, i + 20).findIndex((x) => x > top / 2);
      if (over >= 0) starts++, attacks.push((over + 1) * 2);
    }
  }
  attacks.sort((a, b) => a - b);
  const seconds = samples.length / rate;
  return {
    seconds, peak, atTop, loud: Math.sqrt(power / samples.length), step: step / (peak || 1),
    bands: [...bands].map((b) => 10 * Math.log10(b / all + 1e-12)),
    bright: (100 * high) / all,
    clear: clears.reduce((a, b) => a + b, 0) / (clears.length || 1),
    hz: part(0.5), moves: 12 * Math.log2((part(0.95) || 1) / (part(0.05) || 1)),
    starts: starts / seconds, attack: attacks[attacks.length >> 1] ?? 0, air: (100 * quiet) / loud.length,
  };
}

const LINE = 'me find rock! is good rock? me keep it for you.';
if (import.meta.main) {
  const args = process.argv.slice(2), flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const rate = 48000, out = flag('--out');
  if (out) fs.mkdirSync(out, { recursive: true });
  const rows: [string, Measured][] = [];
  const add = (name: string, samples: Float32Array) => {
    rows.push([name, measure(samples, rate)]);
    if (out) fs.writeFileSync(path.join(out, `${name.replace(/[^\w]+/g, '-')}.wav`), writeWav(samples, rate));
  };

  let bank: Bank | null = null, recorded = 220;
  const letters = flag('--letters');
  if (letters) {
    const bytes = fs.readFileSync(letters), { hz, cuts } = JSON.parse(fs.readFileSync(`${letters}.json`, 'utf8'));
    const wav = readWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    add('the recording itself', atRate(wav.samples, wav.rate, rate));
    bank = bankOf(atRate(wav.samples, wav.rate, rate), rate, cuts);
    recorded = hz;
    const turns = [...bank.letters].map(([letter, { turn }]) => `${letter}${turn === null ? '' : `:${(turn / rate).toFixed(2)}`}`);
    console.log(`letters, and where the sound turns in those that do not tell most at their beginning (seconds):\n  ${turns.join(' ')}\n`);
  }
  const voices: [string, Voice, string][] = ['steepwell', 'selvedge', 'beware', 'thunderpuff'].map((id) => {
    const file = path.resolve(import.meta.dirname, `../../shared/examples/creatures/${id}.json`);
    return [id, must(CreatureFile, JSON.parse(fs.readFileSync(file, 'utf8')), id).record.voice, id];
  });
  for (const kind of ['chirp', 'coo', 'squeak', 'hum', 'growl', 'chime'] as const) voices.push([kind, { kind, pitch: 0.5, speed: 0.5, wobble: 0.3 }, 'pim']);

  const today = flag('--today');
  const browser = today ? await (await import('./browser.ts')).openBrowser() : null;
  if (browser) await browser.open(`${today}/home/choose/`);
  for (const [name, voice, who] of voices) {
    const way = wayOf(voice, who), timbre = timbreOf(voice, who, way), said = spell(LINE, way, 'happy', who);
    console.log(`${name}: ${Math.round(way.hz)} Hz, ${Math.round(way.long * 1000)} ms a letter, melody ${way.tune} over ${way.range.toFixed(1)} halftones, hops ${way.hop.toFixed(1)}, stress ${way.stress.toFixed(1)}, rhythm ${way.rhythm.join('/')}, vowels x${way.vowels.toFixed(2)}, word gap ${way.gap.toFixed(1)}, mouth x${timbre.size.toFixed(2)}`);
    if (browser) {
      // today's voice as the game makes it, one sentence after the other, without the game's loudness guard
      const made: number[] = await browser.run(`
        const { babble } = await import('/home/babble.ts'), { speak } = await import('/home/voices.ts'), { sentences } = await import('/home/choose/letters.ts');
        const voice = ${JSON.stringify(voice)}, all = [];
        let start = 0;
        for (const sentence of sentences(${JSON.stringify(LINE)})) {
          const said = babble(sentence, voice, 'happy', ${JSON.stringify(who)});
          all.push(...said.map((s) => ({ ...s, at: s.at + start })));
          start += Math.max(0, ...said.map((s) => s.at + s.long)) + 0.2;
        }
        const audio = new OfflineAudioContext(1, Math.ceil((start + 0.3) * ${rate}), ${rate}), level = audio.createGain();
        level.gain.value = 0.5;
        level.connect(audio.destination);
        speak(audio, level, voice, all, 0.02);
        return [...(await audio.startRendering()).getChannelData(0)].map((x) => Math.round(x * 32767));`);
      add(`${name} today`, Float32Array.from(made, (x) => x / 32767));
    }
    if (bank) {
      add(`${name} recorded letters`, sayLetters(said, bank, way.hz / recorded));
      add(`${name} recorded, the rough way`, sayRoughly(LINE, bank, way.hz / recorded));
    }
    add(`${name} made letters`, sayGrown(said, way, timbre, rate));
    add(`${name} made syllables`, sayGrown(spell(LINE, way, 'happy', who, 'syllables'), way, timbre, rate, 'syllables'));
  }
  browser?.close();
  const n = (x: number, digits = 0, wide = 6) => x.toFixed(digits).padStart(wide);
  console.log(`\n${'"' + LINE + '", happy'.padEnd(0)}\n${''.padEnd(34)}  secs  peak atTop  loud  step  clear    Hz moves starts/s attack  air%  bright%   125   250   500    1k    2k    4k    8k   16k`);
  for (const [name, m] of rows)
    console.log(`${name.padEnd(34)}${n(m.seconds, 1)}${n(m.peak, 2)}${n(m.atTop)}${n(m.loud, 3)}${n(m.step, 2)}${n(m.clear, 1, 7)}${n(m.hz)}${n(m.moves, 1)}${n(m.starts, 1, 9)}${n(m.attack, 0, 7)}${n(m.air)}${n(m.bright, 1, 9)} ${m.bands.map((b) => n(b)).join('')}`);
}
