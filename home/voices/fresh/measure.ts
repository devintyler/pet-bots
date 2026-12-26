// Renders the takes and prints what can be measured of them. `node home/voices/fresh/measure.ts [first] [folder for WAVs]`
// With a folder, every line is also written there as a WAV, to look at or to play.
import { mkdirSync } from 'node:fs';
import { report, writeWav } from './analyse.ts';
import type { Report } from './analyse.ts';
import { CAST, LINES } from './cast.ts';
import { speak, syllables, throat } from './speak.ts';
import type { Take } from './speak.ts';
import { FIRST } from './takes.ts';
import { SECOND } from './takes2.ts';

const RATE = 44100;
const n = (v: number, digits = 0, width = 6) => v.toFixed(digits).padStart(width);
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1);

export function row(r: Report, said: number): string {
  return [
    n(r.seconds, 2), n(said / r.seconds, 1), n(r.longestGapMs), n(r.lowShare * 100, 0, 5), n(r.pitchHz), n(r.pitchLowHz), n(r.pitchHighHz), n(r.rangeSemitones, 1),
    n(r.clean, 2), n(r.centroidHz), ...r.shares.map((s) => n(s * 100, 0, 4)), n(r.peak, 2), n(r.crestDb, 1), n(r.clipped),
  ].join(' ');
}
export const HEAD = '  secs  syl/s gap ms  low%  pitch    low   high  range  clean centre <300 -1k -3k -6k  >6k   peak  crest clipped';

export function measure(takes: Take[], out?: string): void {
  if (out) mkdirSync(out, { recursive: true });
  for (const take of takes) {
    console.log(`\n== ${take.name}: ${take.about}`);
    console.log('creature     size  own Hz ' + HEAD);
    for (const who of CAST) {
      const rows = LINES.map((line, i) => {
        const x = speak(line.text, who, line.feel, take, RATE);
        if (out) writeWav(`${out}/${take.id}-${who.name.toLowerCase()}-${i}-${line.feel}.wav`, { rate: RATE, x });
        return { r: report({ rate: RATE, x }), said: syllables(line.text, who, take).length };
      });
      // One row per creature: the average over the lines, but the worst gap and the widest pitch.
      const avg = { ...rows[0]!.r } as Report;
      for (const k of ['seconds', 'pitchHz', 'rangeSemitones', 'lowShare', 'clean', 'centroidHz', 'crestDb'] as const) avg[k] = mean(rows.map((v) => v.r[k]));
      avg.shares = avg.shares.map((_, b) => mean(rows.map((v) => v.r.shares[b]!)));
      avg.longestGapMs = Math.max(...rows.map((v) => v.r.longestGapMs));
      avg.pitchLowHz = Math.min(...rows.map((v) => v.r.pitchLowHz));
      avg.pitchHighHz = Math.max(...rows.map((v) => v.r.pitchHighHz));
      avg.peak = Math.max(...rows.map((v) => v.r.peak));
      avg.clipped = rows.reduce((a, v) => a + v.r.clipped, 0);
      console.log(who.name.padEnd(12), n(who.size, 2, 4), n(throat(who, take.next).hz, 0, 7), row(avg, mean(rows.map((v) => v.said))));
    }
    const who = CAST[2]!;
    console.log(`-- ${who.name}, line by line`);
    LINES.forEach((line) => {
      const x = speak(line.text, who, line.feel, take, RATE);
      console.log(line.feel.padEnd(10), row(report({ rate: RATE, x }), syllables(line.text, who, take).length), ' ', syllables(line.text, who, take).map((s) => s.onset + s.vowel + s.coda + (s.pause ? (s.pause === 2 ? s.end : ',') : '')).join(' '));
    });
  }
}

if (import.meta.main) {
  const t = performance.now();
  // `first` as the first word measures the first version instead of the second.
  const first = process.argv[2] === 'first';
  measure(first ? FIRST : SECOND, process.argv[first ? 3 : 2]);
  console.log(`\nrendered and measured in ${((performance.now() - t) / 1000).toFixed(1)} s`);
}
