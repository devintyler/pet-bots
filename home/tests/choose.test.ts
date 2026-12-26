// The pages for choosing (home/choose/): talking in letters stays clean and the same each time, and new pictures are for signs there are.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIMS } from '../../shared/messages.ts';
import { bankOf, pieces } from '../choose/cut.ts';
import { DESIGNS } from '../choose/designs.ts';
import { sayGrown, sayOne, soundsOf, timbreOf } from '../choose/grown.ts';
import { lengthOf, sayLetters, sayRoughly, spell, wayOf } from '../choose/letters.ts';
import { faster, readWav, spectrum, writeWav } from '../choose/samples.ts';

const RATE = 48000;
const coo = { kind: 'coo', pitch: 0.39, speed: 0.35, wobble: 0.22 } as const, chirp = { kind: 'chirp', pitch: 0.78, speed: 0.3, wobble: 0.29 } as const;
const LINE = 'me find rock! is good rock? me keep it for you.';
const peak = (x: Float32Array) => x.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
const step = (x: Float32Array) => x.reduce((a, b, i) => Math.max(a, Math.abs(b - (x[i - 1] ?? 0))), 0);

test('the same words from the same creature are spelled the same, in order of time, a sound for every letter', () => {
  for (const by of ['letters', 'syllables'] as const) {
    const way = wayOf(coo, 'steepwell'), said = spell(LINE, way, 'happy', 'steepwell', by);
    assert.deepEqual(spell(LINE, way, 'happy', 'steepwell', by), said);
    assert.equal(said.length, by === 'letters' ? LINE.replace(/[^a-z]/g, '').length : 11);
    said.forEach((s, i) => assert.ok(s.long > 0.03 && s.long < 0.5 && Math.abs(s.steps) < 24 && s.at >= (said[i - 1]?.at ?? 0) + (said[i - 1]?.long ?? 0) * 0.99, `${by} ${i}`));
  }
});

test('a question climbs through its last word, and creatures talk at their own pitch and speed', () => {
  const way = wayOf(coo, 'steepwell'), asked = spell('is good rock?', way, 'calm', 'steepwell').slice(-4);
  assert.ok(asked[3].steps > asked[0].steps + 2 && asked[3].bend > 0);
  const other = wayOf(chirp, 'selvedge');
  assert.ok(other.hz > way.hz * 1.3, 'who is higher today stays higher');
  for (const w of [way, other]) assert.ok(w.hz >= 150 && w.hz <= 520 && w.long >= 0.06 && w.long <= 0.105);
});

test('played faster, a tone stays one tone: nothing is added beside it', () => {
  const tone = Float32Array.from({ length: 8192 }, (_, i) => Math.sin((2 * Math.PI * 9000 * i) / RATE));
  // the share of the strength that is not at 9000 × 1.7 = 15300 Hz, in dB
  const beside = (x: Float32Array) => {
    const tones = spectrum(x, 256, 2048), at = Math.round((15300 * 2048) / RATE);
    let there = 0, all = 0;
    tones.forEach((t, k) => ((all += t * t), Math.abs(k - at) <= 8 && (there += t * t)));
    return 10 * Math.log10((all - there) / all + 1e-12);
  };
  assert.ok(beside(faster(tone, 1.7, 0, 4096)) < -60, `clean: ${beside(faster(tone, 1.7, 0, 4096))}`);
  const nearest = Float32Array.from({ length: 4096 }, (_, i) => tone[Math.floor(i * 1.7)]);
  assert.ok(beside(nearest) > -30, 'taking the nearest sample adds a hiss that can be measured');
  assert.ok(faster(tone, 1, 100, 500).every((x, i) => Math.abs(x - tone[100 + i]) < 1e-3), 'at its own speed it is itself');
});

/** A "recording" of letters with pauses, said by the made voice: what the owner's recording would be, without anybody's voice. */
function recorded(letters: string): Float32Array {
  const one = Math.round(0.45 * RATE), out = new Float32Array(letters.length * one + one);
  [...letters].forEach((letter, i) => out.set(sayOne(letter, 0.22, 220, { size: 1.2, tilt: 1, even: 1 }, RATE).map((x) => x * 0.5), i * one + 4000));
  return out;
}

test('the letters of a recording are found, and talking with them neither reaches the top nor clicks', () => {
  const letters = 'mefindrockisgoodkeepityou', wav = recorded(letters);
  const found = pieces(wav, RATE);
  assert.equal(found.length, letters.length);
  const bank = bankOf(wav, RATE, Object.fromEntries(found.map((cut, i) => [letters[i], cut])));
  const way = wayOf(coo, 'steepwell'), said = spell(LINE, way, 'happy', 'steepwell');
  const clean = sayLetters(said, bank, way.hz / 220);
  assert.equal(clean.length, Math.ceil((lengthOf(said) + 0.08) * RATE));
  assert.ok(peak(clean) <= 0.9 && peak(clean) > 0.2 && clean[0] === 0 && clean.at(-1) === 0);
  // The rough way cuts from the middle of one wave into the next, and that jump is what clicks; the clean way has no such jump.
  // Shown with letters that are plain soft tones, where every jump comes from the method and none from the letter.
  const tones = Object.fromEntries([...'aeiou'].map((letter, i) => [letter, [i * 0.4 + 0.05, i * 0.4 + 0.3] as [number, number]]));
  const hummed = Float32Array.from({ length: 2 * RATE }, (_, i) => (i % (0.4 * RATE) > 0.05 * RATE && i % (0.4 * RATE) < 0.3 * RATE ? 0.4 * Math.sin((2 * Math.PI * 220 * i) / RATE) + 0.1 * Math.sin((2 * Math.PI * 660 * i) / RATE) : 0));
  const soft = bankOf(hummed, RATE, tones), words = 'i owe you a eau. oi! you? aye, i.';
  const smooth = sayLetters(spell(words, way, 'happy', 'steepwell'), soft, 1.2), rough = sayRoughly(words, soft, 1.31); // at 1.31 its cuts fall in the middle of a wave
  assert.ok(step(smooth) / peak(smooth) < 0.12 && step(rough) / peak(rough) > 0.3, `${step(smooth) / peak(smooth)} ${step(rough) / peak(rough)}`);
});

test('the made voice says every letter and number, the same each time, and never reaches the top', () => {
  for (const [voice, who] of [[coo, 'steepwell'], [chirp, 'selvedge']] as const) {
    const way = wayOf(voice, who), timbre = timbreOf(voice, who, way);
    for (const by of ['letters', 'syllables'] as const) {
      const said = spell(LINE, way, 'joy', who, by), made = sayGrown(said, way, timbre, RATE, by);
      assert.deepEqual(sayGrown(said, way, timbre, RATE, by), made);
      assert.ok(peak(made) <= 0.9 && peak(made) > 0.2 && made.every(Number.isFinite), `${who} ${by}`);
    }
  }
  for (const letter of 'abcdefghijklmnopqrstuvwxyz0123456789') {
    const one = sayOne(letter, 0.09, 300, { size: 1.4, tilt: 1, even: 0.7 }, RATE);
    assert.ok(peak(one) > 0.1 && Math.abs(one[0]) < 1e-6 && Math.abs(one.at(-1)!) < 1e-3, letter);
  }
  // a vowel has no air in it: from one sample to the next it moves no more than its highest overtone can
  const vowel = sayOne('o', 0.12, 250, { size: 1.3, tilt: 1, even: 1 }, RATE);
  assert.ok(step(vowel) / peak(vowel) < 0.3, `${step(vowel) / peak(vowel)}`);
});

test('a syllable keeps its own consonants', () => {
  assert.deepEqual([soundsOf('rock').before, soundsOf('rock').after], ['r', 'k']);
  assert.deepEqual([soundsOf('ship').before, soundsOf('six').after, soundsOf('me').after, soundsOf('cent').before], ['c', 'x', undefined, 's']);
});

test('a WAV that was written is read back as it was', () => {
  const made = Float32Array.from({ length: 300 }, (_, i) => Math.sin(i / 7) * 0.8), back = readWav(writeWav(made, 44100).buffer as ArrayBuffer);
  assert.equal(back.rate, 44100);
  assert.ok(back.samples.length === 300 && back.samples.every((x, i) => Math.abs(x - made[i]) < 1e-4));
});

test('new pictures are for signs that exist, three or four each', () => {
  for (const [sign, designs] of Object.entries(DESIGNS)) {
    assert.ok([...AIMS, 'empty-nest'].includes(sign), sign);
    assert.ok(designs.length >= 3 && designs.length <= 4, sign);
  }
});
