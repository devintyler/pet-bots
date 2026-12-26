// Finds the letters in a recording of somebody saying them with a pause after each, and writes where they are into a
// small file beside the recording (NAME.wav.json). The recording itself is never copied, and neither file belongs in git.
//
//   node home/tools/cut-letters.ts RECORDING.wav                  shows the loud pieces it finds, with their times
//   node home/tools/cut-letters.ts RECORDING.wav a b c d ...      names them in order and writes the file
//
// A name is a letter or a number; `-` skips a piece (a cough, a click); `2+3` is one piece that holds two, cut at its
// quietest moment. For a recording of the alphabet in order: a b c d e f g h i j k l m n o p q r s t u v w x y z
import fs from 'node:fs';
import { pieces } from '../choose/cut.ts';
import { readWav } from '../choose/samples.ts';

/** The pitch of a piece of voice in Hz, or 0: the distance at which the wave looks most like itself again. */
export function pitchOf(samples: Float32Array, rate: number, from: number, to: number): number {
  const size = Math.round(0.04 * rate), start = Math.round(((from + to) / 2) * rate - size / 2);
  let best = 0.5, found = 0, power = 1e-9;
  for (let i = 0; i < size; i++) power += samples[start + i] ** 2;
  for (let lag = Math.round(rate / 700); lag < rate / 70; lag++) {
    let alike = 0;
    for (let i = 0; i < size; i++) alike += samples[start + i] * (samples[start + i + lag] ?? 0);
    if (alike / power > best * 1.05) [best, found] = [alike / power, lag]; // a little more is needed for twice the distance: that is the same note an octave lower
  }
  return found ? rate / found : 0;
}

if (import.meta.main) {
  const [file, ...names] = process.argv.slice(2);
  if (!file) {
    console.error('usage: node home/tools/cut-letters.ts RECORDING.wav [NAMES ...]');
    process.exit(2);
  }
  const bytes = fs.readFileSync(file);
  const { samples, rate } = readWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const found = pieces(samples, rate);
  let peak = 0;
  for (const x of samples) peak = Math.max(peak, Math.abs(x));
  console.log(`${(samples.length / rate).toFixed(1)} seconds, ${rate} samples a second, loudest ${(peak * 100).toFixed(0)} % of full${peak > 0.99 ? ': TOO LOUD, it is cut off at the top. Record again, further from the microphone' : ''}`);
  console.log(`${found.length} pieces`);
  if (!names.length) {
    found.forEach(([from, to], i) => console.log(`${String(i + 1).padStart(3)}  ${from.toFixed(2)} to ${to.toFixed(2)}  ${Math.round(pitchOf(samples, rate, from, to)) || '  -'} Hz`));
  } else {
    if (names.length !== found.length) {
      console.error(`${names.length} names for ${found.length} pieces: run it without names to see the pieces`);
      process.exit(1);
    }
    const cuts: Record<string, [number, number]> = {}, pitches: number[] = [];
    found.forEach(([from, to], i) => {
      if (names[i] === '-') return;
      const hz = pitchOf(samples, rate, from, to);
      if (hz) pitches.push(hz);
      const [one, two] = names[i].split('+');
      if (!two) return void (cuts[one] = [from, to]);
      // the quietest hundredth of a second in its middle half
      let quietest = Infinity, at = (from + to) / 2;
      for (let t = from + (to - from) / 4; t < to - (to - from) / 4; t += 0.005) {
        let sum = 0;
        for (let k = Math.round(t * rate); k < (t + 0.01) * rate; k++) sum += samples[k] ** 2;
        if (sum < quietest) [quietest, at] = [sum, t + 0.005];
      }
      (cuts[one] = [from, at]), (cuts[two] = [at, to]);
    });
    pitches.sort((a, b) => a - b);
    const hz = Math.round(pitches[pitches.length >> 1] ?? 0);
    fs.writeFileSync(`${file}.json`, JSON.stringify({ hz, cuts }, null, 1));
    console.log(`${Object.keys(cuts).length} letters and numbers, spoken at about ${hz} Hz: ${file}.json`);
  }
}
