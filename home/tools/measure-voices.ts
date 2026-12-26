// Measures the voices of the choosing page (home/choose/), since whoever builds them cannot hear: how loud, whether
// anything is cut off at the top, how bright, how much noise runs beside the voice, how punchy, how the pitch moves and
// how much quiet there is between words. Free, and nothing is played.
//
//   node home/tools/measure-voices.ts                                the takes that are worked out as numbers (the made voice)
//   node home/tools/measure-voices.ts --today http://127.0.0.1:8816  also today's voices and the take that uses them, made by
//                                                                    a Firefox without a window (needs `node tools/serve.ts 8816`)
//   ... --out FOLDER                                                 also writes each as a WAV, to look at or listen to
import fs from 'node:fs';
import path from 'node:path';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import type { Voice } from '../babble.ts';
import { burst, forToday, SIZES, TAKES, written } from '../choose/burst.ts';
import { sayGrown, timbreOf } from '../choose/grown.ts';
import { atRate, spectrum, writeWav } from '../choose/samples.ts';
import { wayOf } from '../choose/way.ts';

export type Measured = {
  seconds: number;
  peak: number; // 1 is the most a speaker can play
  atTop: number; // samples at the very top: cut off
  loud: number; // how loud all of it is, on average (the root of the mean square)
  bands: number[]; // dB in each octave round 125, 250, 500, 1000, 2000, 4000, 8000 and 16000 Hz, against all of it
  clear: number; // dB of voice above the noise beside it, where there is voice (higher is cleaner)
  hz: number; // the middle pitch
  moves: number; // halftones between low and high pitch (the middle 90 %)
  starts: number; // beginnings a second
  attack: number; // thousandths of a second a beginning takes to get loud
  air: number; // % of the time that is quiet: the gaps between sounds and words
  small: number; // % of the strength above 300 Hz: what a small speaker can play
};

export function measure(samples: Float32Array, rate: number): Measured {
  let peak = 0, atTop = 0, power = 0;
  for (const x of samples) (peak = Math.max(peak, Math.abs(x))), (atTop += Math.abs(x) >= 0.999 ? 1 : 0), (power += x * x);
  // How strong each octave is, over all of it.
  const size = 2048, bands = new Float64Array(8);
  let all = 1e-12, small300 = 0;
  for (let at = 0; at + size <= samples.length; at += size / 2) {
    const tones = spectrum(samples, at, size);
    for (let k = 1; k < tones.length; k++) {
      const band = Math.round(Math.log2((k * rate) / size / 125));
      all += tones[k] ** 2;
      if ((k * rate) / size > 300) small300 += tones[k] ** 2;
      if (band >= 0 && band < 8) bands[band] += tones[k] ** 2;
    }
  }
  // Pitch and clearness, every hundredth of a second, on a copy with a quarter of the samples. A voice above 750 Hz is
  // taken for one an octave lower: enough to compare, not to trust for the whistles.
  const small = atRate(samples, rate, 12000), frame = 480;
  const pitches: number[] = [], clears: number[] = [];
  for (let at = 0; at + frame + 180 < small.length; at += 120) {
    let strength = 1e-9;
    for (let i = 0; i < frame; i++) strength += small[at + i] ** 2;
    if (strength / frame < (0.05 * peak) ** 2) continue;
    let best = 0, lag = 0;
    for (let l = 16; l <= 170; l++) {
      let alike = 0, other = 1e-9;
      for (let i = 0; i < frame; i++) (alike += small[at + i] * small[at + i + l]), (other += small[at + i + l] ** 2);
      const like = alike / Math.sqrt(strength * other);
      if (like > best * 1.04) [best, lag] = [like, l];
    }
    if (best < 0.6) continue; // no voice here: a tick of air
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
    seconds, peak, atTop, loud: Math.sqrt(power / samples.length),
    bands: [...bands].map((b) => 10 * Math.log10(b / all + 1e-12)),
    clear: clears.reduce((a, b) => a + b, 0) / (clears.length || 1),
    hz: part(0.5), moves: 12 * Math.log2((part(0.95) || 1) / (part(0.05) || 1)),
    starts: starts / seconds, attack: attacks[attacks.length >> 1] ?? 0, air: (100 * quiet) / loud.length, small: (100 * small300) / all,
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
  const voices: [string, Voice, string][] = ['steepwell', 'selvedge', 'beware', 'thunderpuff'].map((id) => {
    const file = path.resolve(import.meta.dirname, `../../shared/examples/creatures/${id}.json`);
    return [id, must(CreatureFile, JSON.parse(fs.readFileSync(file, 'utf8')), id).record.voice, id];
  });
  voices.push(['coo (pim)', { kind: 'coo', pitch: 0.5, speed: 0.5, wobble: 0.3 }, 'pim']);

  const today = flag('--today');
  const browser = today ? await (await import('./browser.ts')).openBrowser() : null;
  if (browser) await browser.open(`${today}/home/choose/`);
  /** Today's kind of voice (voices.ts) for sounds that were worked out here, or for the whole line as the game says it. */
  const game = async (voice: Voice, who: string, sounds: object[] | null): Promise<Float32Array> => {
    const made: number[] = await browser!.run(`
      const { babble } = await import('/home/babble.ts'), { speak } = await import('/home/voices.ts'), { sentences } = await import('/home/choose/way.ts');
      const voice = ${JSON.stringify(voice)}, given = ${JSON.stringify(sounds)}, all = given ?? [];
      let start = given ? Math.max(...given.map((s) => s.at + s.long)) : 0;
      if (!given) for (const sentence of sentences(${JSON.stringify(LINE)})) {
        const said = babble(sentence, voice, 'happy', ${JSON.stringify(who)});
        all.push(...said.map((s) => ({ ...s, at: s.at + start })));
        start += Math.max(0, ...said.map((s) => s.at + s.long)) + 0.2;
      }
      const audio = new OfflineAudioContext(1, Math.ceil((start + 0.3) * ${rate}), ${rate}), level = audio.createGain();
      level.gain.value = 0.5;
      level.connect(audio.destination);
      speak(audio, level, voice, all, 0.02);
      return [...(await audio.startRendering()).getChannelData(0)].map((x) => Math.round(x * 32767));`);
    return Float32Array.from(made, (x) => x / 32767);
  };
  for (const [name, voice, who] of voices) {
    const way = wayOf(voice, who), timbre = timbreOf(voice, who, way);
    console.log(`${name}: ${Math.round(way.hz)} Hz (today ${Math.round(way.today)}), melody ${way.tune} over ${way.range.toFixed(1)} halftones, rhythm ${way.rhythm.join('/')}`);
    if (browser) add(`${name} today, whole line`, await game(voice, who, null));
    for (const take of TAKES) {
      console.log(`   ${take.id}  ${(['fuller', 'longer', 'longest'] as const).map((size) => written(LINE, way, who, take, SIZES[size])).join('   |   ')}`);
      const said = burst(LINE, way, 'happy', who, take, SIZES.longer);
      if (take.engine === 'made') add(`${name} ${take.id} ${take.name}`, sayGrown(said, way, timbre, rate));
      else if (browser) add(`${name} ${take.id} ${take.name}`, await game(voice, who, forToday(said, voice, who, way)));
    }
  }
  browser?.close();
  const n = (x: number, digits = 0, wide = 6) => x.toFixed(digits).padStart(wide);
  console.log(`\n"${LINE}", happy, length "longer", middle pace\n${''.padEnd(34)}  secs  peak atTop  loud  clear    Hz moves starts/s attack  air% >300Hz%   125   250   500    1k    2k    4k    8k   16k`);
  for (const [name, m] of rows)
    console.log(`${name.padEnd(34)}${n(m.seconds, 1)}${n(m.peak, 2)}${n(m.atTop)}${n(m.loud, 3)}${n(m.clear, 1, 7)}${n(m.hz)}${n(m.moves, 1)}${n(m.starts, 1, 9)}${n(m.attack, 0, 7)}${n(m.air)}${n(m.small, 0, 8)} ${m.bands.map((b) => n(b)).join('')}`);
}
