// The pages for choosing (home/choose/): a burst of made-up talk is never the words of the line, at a talking pace, inside
// a small span of pitch, the same each time and clean; and new pictures are for signs there are.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIMS } from '../../shared/messages.ts';
import { burst, forToday, invented, PACES, SIZES, TAKES } from '../choose/burst.ts';
import { DESIGNS } from '../choose/designs.ts';
import { sayGrown, sayOne, soundsOf, timbreOf } from '../choose/grown.ts';
import { faster, spectrum } from '../choose/samples.ts';
import { lengthOf, wayOf } from '../choose/way.ts';

const RATE = 48000;
const coo = { kind: 'coo', pitch: 0.39, speed: 0.35, wobble: 0.22 } as const, chirp = { kind: 'chirp', pitch: 0.78, speed: 0.3, wobble: 0.29 } as const;
const LINES = ['me find rock! is good rock? me keep it for you.', 'today me go to pond. big frog say hello. me say hello too! frog jump. splash!', 'mm.'];
const peak = (x: Float32Array) => x.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
const step = (x: Float32Array) => x.reduce((a, b, i) => Math.max(a, Math.abs(b - (x[i - 1] ?? 0))), 0);

test('a burst has no more syllables than asked for, runs in order of time, and is the same each time', () => {
  const way = wayOf(coo, 'steepwell');
  for (const take of TAKES) for (const line of LINES) for (const [size, most] of Object.entries(SIZES)) {
    const said = burst(line, way, 'happy', 'steepwell', take, most), about = `${take.id} ${size} "${line}"`;
    assert.deepEqual(burst(line, way, 'happy', 'steepwell', take, most), said, about);
    assert.ok(said.length >= 1 && said.length <= most, about);
    said.forEach((s, i) => assert.ok(s.long > 0.05 && s.long < 0.7 && s.at >= (said[i - 1]?.at ?? 0) + (said[i - 1]?.long ?? 0) * 0.99, `${about} ${i}`));
  }
});

test('it talks at a talking pace: three to five syllables a second with the pauses, and an easy pace is slower', () => {
  for (const [voice, who] of [[coo, 'steepwell'], [chirp, 'selvedge'], [{ kind: 'chirp', pitch: 0.59, speed: 0.85, wobble: 0.36 }, 'thunderpuff']] as const) {
    const way = wayOf(voice, who);
    for (const take of TAKES) {
      const said = burst(LINES[1], way, 'calm', who, take, 16), each = said.length / lengthOf(said);
      assert.ok(each > 2.5 && each < 5, `${who} ${take.id}: ${each}`);
      assert.ok(lengthOf(burst(LINES[1], way, 'calm', who, take, 16, PACES.easy)) > lengthOf(said) * 1.1);
    }
  }
});

test('no word of the line is said: invented syllables, no consonant twice running, and each creature has its own', () => {
  const words = LINES.join(' ').toLowerCase().match(/[a-z]+/g)!;
  for (const take of TAKES) for (const who of ['steepwell', 'selvedge', 'beware', 'pim']) {
    const way = wayOf(coo, who);
    for (const line of LINES) for (const s of burst(line, way, 'calm', who, take, 22)) assert.match(s.text, /^[mnlwyrbdptk]?[aeiou]{1,2}n?$/, `${take.id} ${who} ${s.text}`);
    for (const word of words) {
      const made = invented(word, who, take, 4), onsets = made.map((x) => /^[^aeiou]*/.exec(x)![0]);
      onsets.forEach((c, i) => assert.ok(!c || c !== onsets[i - 1], `${take.id} ${who} ${made}`));
      assert.ok(!words.includes(made.join('')), made.join(''));
    }
    // "rock" is always the same invented word for the same creature
    assert.deepEqual(invented('Rock!', who, take, 3), invented('rock', who, take, 3));
  }
  assert.notDeepEqual(invented('rock', 'steepwell', TAKES[1], 3), invented('rock', 'selvedge', TAKES[1], 3));
});

test('the pitch stays inside the creature’s own span within a sentence, even for an excited question, and inside a human range', () => {
  for (const [voice, who] of [[coo, 'steepwell'], [chirp, 'selvedge'], [{ kind: 'growl', pitch: 0, speed: 0.5, wobble: 0.3 }, 'low'], [{ kind: 'squeak', pitch: 1, speed: 0.5, wobble: 0.3 }, 'high']] as const) {
    const way = wayOf(voice, who);
    assert.ok(way.hz >= 125 && way.hz <= 340 && way.span >= 3 && way.span <= 6, `${who} ${way.hz}`);
    for (const take of TAKES) for (const feel of ['joy', 'surprised', 'sad'] as const) {
      const said = burst('where you go now, is it far away from here today?', way, feel, who, take, 22), steps = said.map((s) => s.steps);
      assert.ok(Math.max(...steps) - Math.min(...steps) <= way.span + 0.001, `${who} ${take.id} ${feel}: ${Math.max(...steps) - Math.min(...steps)}`);
      // with the glide of each syllable and the feeling, still never under 95 or over 480 Hz
      for (const s of said) assert.ok(way.hz * 2 ** ((s.steps - Math.abs(s.bend) / 2) / 12) > 95 && way.hz * 2 ** ((s.steps + Math.abs(s.bend) / 2) / 12) < 480, `${who} ${feel}`);
    }
  }
});

test('words stand apart, and a question climbs at its end', () => {
  const way = wayOf(coo, 'steepwell'), take = TAKES[1];
  const said = burst('me find rock and keep it for you now', way, 'calm', 'steepwell', take, 16);
  const gaps = said.slice(1).map((s, i) => s.at - said[i].at - said[i].long).sort((a, b) => a - b);
  assert.ok(gaps.at(-1)! > 0.1 && gaps.at(-1)! > 2.5 * Math.max(0.01, gaps[0]), `${gaps}`);
  const asked = burst('is good rock?', way, 'calm', 'steepwell', take, 6);
  assert.ok(asked.at(-1)!.bend > 0 && asked.at(-1)!.steps > asked[0].steps - 0.5);
});

test('the made voice says a burst the same each time, never reaches the top, and has no air in a vowel', () => {
  for (const [voice, who] of [[coo, 'steepwell'], [chirp, 'selvedge']] as const) {
    const way = wayOf(voice, who), timbre = timbreOf(voice, who, way);
    for (const take of TAKES.filter((t) => t.engine === 'made')) {
      const said = burst(LINES[0], way, 'joy', who, take, 16), made = sayGrown(said, way, timbre, RATE);
      assert.deepEqual(sayGrown(said, way, timbre, RATE), made);
      assert.ok(peak(made) <= 0.9 && peak(made) > 0.2 && made.every(Number.isFinite) && made[0] === 0 && made.at(-1) === 0, `${who} ${take.id}`);
    }
  }
  for (const text of ['ma', 'ti', 'ko', 'bun', 'yai', 'rou', 'o']) {
    const one = sayOne(text, 0.09, 300, { size: 1.4, tilt: 1, even: 0.7 }, RATE);
    assert.ok(peak(one) > 0.1 && Math.abs(one[0]) < 1e-6 && Math.abs(one.at(-1)!) < 1e-3, text);
  }
  // from one sample to the next a vowel moves no more than its highest overtone can: there is no noise under the voice
  const vowel = sayOne('o', 0.12, 250, { size: 1.3, tilt: 1, even: 1 }, RATE);
  assert.ok(step(vowel) / peak(vowel) < 0.3, `${step(vowel) / peak(vowel)}`);
});

test('for today’s voice a burst has no breath and no roughness in it', () => {
  const way = wayOf(coo, 'pim'), said = burst(LINES[0], way, 'sleepy', 'pim', TAKES[0], 12); // Pim has breath today, and sleepy adds more
  const sounds = forToday(said, coo, 'pim', way);
  assert.equal(sounds.length, said.length);
  assert.ok(sounds.every((s) => s.breath === 0 && s.rough === 0 && s.start !== 'hiss' && s.high >= 95 && s.high <= 480));
});

test('a syllable keeps its own consonants', () => {
  assert.deepEqual([soundsOf('rock').before, soundsOf('rock').after], ['r', 'k']);
  assert.deepEqual([soundsOf('ta').before, soundsOf('ta').after, soundsOf('min').after, soundsOf('o').before, soundsOf('yai').before], ['t', undefined, 'n', undefined, 'y']);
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
