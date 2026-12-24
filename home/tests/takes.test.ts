// The four takes of the music: in tune, in time with what one sees, and clearly different. Whether they are beautiful, ears must say.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TAKES, below } from '../tools/takes/notes.ts';
import { alone } from '../tools/takes/render.ts';

test('every sound that has a pitch is in tune', () => {
  for (const sound of ['box', 'pluck', 'flute', 'strings', 'choir', 'harp', 'marimba', 'reed'] as const)
    for (const key of [41, 57, 69, 86]) {
      if (key === 86 && sound === 'reed') continue; // it never goes so high
      const wave = alone(sound, key, 1.2).subarray(4410, 4410 + 16384), want = 440 * 2 ** ((key - 69) / 12);
      // How much of this pitch is in it, slightly beside it on both sides: the strongest has to be the right one.
      const much = (hz: number) => { let [a, b] = [0, 0]; for (let i = 0; i < wave.length; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / wave.length), p = (2 * Math.PI * hz * i) / 44_100; a += wave[i] * w * Math.cos(p); b += wave[i] * w * Math.sin(p); } return Math.hypot(a, b); };
      const cents = Array.from({ length: 41 }, (_, i) => (i - 20) * 4), best = cents.map((c) => [c, much(want * 2 ** (c / 1200))]).sort((x, y) => y[1] - x[1])[0][0];
      assert.ok(Math.abs(best) <= 8, `${sound} ${key}: ${best} cents`);
      assert.ok(alone(sound, key, 0.5).every(Number.isFinite));
    }
});
test('each take has its great moment when they match, and an ending of its own', () => {
  for (const [swaps, ends] of [[12.857, 17.857], [18, 25]]) {
    const lasts = TAKES.map(({ id, notes }) => {
      const all = notes(swaps, ends);
      assert.ok(all.length > 60 && all.every((n) => n.at >= 0 && n.long > 0 && n.loud > 0 && n.loud <= 1 && (n.sound === 'shaker' || n.sound === 'clap' || (n.key > 20 && n.key < 110))), id);
      assert.ok(all.filter((n) => Math.abs(n.at - swaps) < 0.01).length >= 4, `${id}: nothing happens when they match`);
      return Math.max(...all.map((n) => n.at + n.long)) - swaps;
    });
    assert.ok(Math.max(...lasts) - Math.min(...lasts) > 3, 'one stops short, another one hangs in the air');
  }
  assert.equal(new Set(TAKES.map((t) => t.notes(12.857, 17.857).map((n) => n.sound).sort().join())).size, TAKES.length);
  assert.equal(below(82, [48, 58, 64, 67]), 79);
});
