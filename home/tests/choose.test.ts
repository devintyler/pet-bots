// The pages for choosing (home/choose/): a burst of made-up talk is short, never the words of the line, the same each time
// and clean; and new pictures are for signs there are.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIMS } from '../../shared/messages.ts';
import { burst, forToday, invented, SIZES, TAKES } from '../choose/burst.ts';
import { DESIGNS } from '../choose/designs.ts';
import { sayGrown, sayOne, soundsOf, timbreOf } from '../choose/grown.ts';
import { faster, spectrum } from '../choose/samples.ts';
import { lengthOf, wayOf } from '../choose/way.ts';

const RATE = 48000;
const coo = { kind: 'coo', pitch: 0.39, speed: 0.35, wobble: 0.22 } as const, chirp = { kind: 'chirp', pitch: 0.78, speed: 0.3, wobble: 0.29 } as const;
const LINES = ['me find rock! is good rock? me keep it for you.', 'today me go to pond. big frog say hello. me say hello too! frog jump. splash!', 'mm.'];
const peak = (x: Float32Array) => x.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
const step = (x: Float32Array) => x.reduce((a, b, i) => Math.max(a, Math.abs(b - (x[i - 1] ?? 0))), 0);

test('a burst is short whatever the line, in order of time, and the same each time', () => {
  const way = wayOf(coo, 'steepwell');
  for (const take of TAKES) for (const line of LINES) for (const [size, most] of Object.entries(SIZES)) {
    const said = burst(line, way, 'happy', 'steepwell', take, most), about = `${take.id} ${size} "${line}"`;
    assert.deepEqual(burst(line, way, 'happy', 'steepwell', take, most), said, about);
    assert.ok(said.length >= 1 && said.length <= Math.round(most * take.more), about);
    assert.ok(lengthOf(said) < 0.32 * most + 0.6, `${about}: ${lengthOf(said)} seconds`);
    said.forEach((s, i) => assert.ok(s.long > 0.03 && s.long < 0.5 && Math.abs(s.steps) < 24 && s.at >= (said[i - 1]?.at ?? 0) + (said[i - 1]?.long ?? 0) * 0.99, `${about} ${i}`));
  }
});

test('no word of the line is said: only invented syllables, and each creature has its own', () => {
  const words = LINES.join(' ').toLowerCase().match(/[a-z]+/g)!;
  for (const take of TAKES) for (const who of ['steepwell', 'selvedge', 'beware']) {
    const way = wayOf(coo, who);
    for (const line of LINES) for (const s of burst(line, way, 'calm', who, take, 12)) assert.match(s.text, /^[mnlwbdgptk]?[aeiou][nkt]?$/, `${take.id} ${who} ${s.text}`);
    // "rock" is always the same invented word for the same creature, and never "rock"
    const rock = invented('rock', who, take, 2);
    assert.deepEqual(invented('Rock!', who, take, 2), rock);
    assert.ok(!words.includes(rock.join('')), rock.join(''));
  }
  assert.notDeepEqual(invented('rock', 'steepwell', TAKES[1], 2), invented('rock', 'selvedge', TAKES[1], 2));
});

test('words stand apart, a question climbs, and who is higher today stays higher', () => {
  const way = wayOf(coo, 'steepwell'), take = TAKES[2];
  const said = burst('me find rock and keep it for you now', way, 'calm', 'steepwell', take, 12);
  const gaps = said.slice(1).map((s, i) => s.at - said[i].at - said[i].long).sort((a, b) => a - b);
  assert.ok(gaps.at(-1)! > 0.1 && gaps.at(-1)! > 2.5 * Math.max(0.01, gaps[0]), `${gaps}`);
  const asked = burst('is good rock?', way, 'calm', 'steepwell', take, 4);
  assert.ok(asked.at(-1)!.bend > 0 && asked.at(-1)!.steps > asked[0].steps);
  const other = wayOf(chirp, 'selvedge');
  assert.ok(other.hz > way.hz * 1.3);
  for (const w of [way, other]) assert.ok(w.hz >= 150 && w.hz <= 520);
});

test('the made voice says a burst the same each time, never reaches the top, and has no air in a vowel', () => {
  for (const [voice, who] of [[coo, 'steepwell'], [chirp, 'selvedge']] as const) {
    const way = wayOf(voice, who), timbre = timbreOf(voice, who, way);
    for (const take of TAKES.filter((t) => t.engine === 'made')) {
      const said = burst(LINES[0], way, 'joy', who, take, 12), made = sayGrown(said, way, timbre, RATE);
      assert.deepEqual(sayGrown(said, way, timbre, RATE), made);
      assert.ok(peak(made) <= 0.9 && peak(made) > 0.2 && made.every(Number.isFinite) && made[0] === 0 && made.at(-1) === 0, `${who} ${take.id}`);
    }
  }
  for (const text of ['ma', 'ti', 'ko', 'bun', 'wek', 'o']) {
    const one = sayOne(text, 0.09, 300, { size: 1.4, tilt: 1, even: 0.7 }, RATE);
    assert.ok(peak(one) > 0.1 && Math.abs(one[0]) < 1e-6 && Math.abs(one.at(-1)!) < 1e-3, text);
  }
  // from one sample to the next a vowel moves no more than its highest overtone can: there is no noise under the voice
  const vowel = sayOne('o', 0.12, 250, { size: 1.3, tilt: 1, even: 1 }, RATE);
  assert.ok(step(vowel) / peak(vowel) < 0.3, `${step(vowel) / peak(vowel)}`);
});

test('for today’s voice a burst has no breath and no roughness in it', () => {
  const way = wayOf(coo, 'pim'), said = burst(LINES[0], way, 'sleepy', 'pim', TAKES[0], 7); // Pim has breath today, and sleepy adds more
  const sounds = forToday(said, coo, 'pim', way);
  assert.equal(sounds.length, said.length);
  assert.ok(sounds.every((s) => s.breath === 0 && s.rough === 0 && s.start !== 'hiss' && s.high >= 66 && s.high <= 2600));
});

test('a syllable keeps its own consonants', () => {
  assert.deepEqual([soundsOf('rock').before, soundsOf('rock').after], ['r', 'k']);
  assert.deepEqual([soundsOf('ta').before, soundsOf('ta').after, soundsOf('min').after, soundsOf('o').before], ['t', undefined, 'n', undefined]);
});

test('played faster, a tone stays one tone: nothing is added beside it', () => {
  const tone = Float32Array.from({ length: 8192 }, (_, i) => Math.sin((2 * Math.PI * 9000 * i) / RATE));
  // the share of the strength that is not at 9000 × 1.7 = 15300 Hz, in dB
  const tones = spectrum(faster(tone, 1.7, 0, 4096), 256, 2048), at = Math.round((15300 * 2048) / RATE);
  let there = 0, all = 0;
  tones.forEach((t, k) => ((all += t * t), Math.abs(k - at) <= 8 && (there += t * t)));
  assert.ok(10 * Math.log10((all - there) / all + 1e-12) < -60);
});

test('new pictures are for signs that exist, three or four each', () => {
  for (const [sign, designs] of Object.entries(DESIGNS)) {
    assert.ok([...AIMS, 'empty-nest'].includes(sign), sign);
    assert.ok(designs.length >= 3 && designs.length <= 4, sign);
  }
});
