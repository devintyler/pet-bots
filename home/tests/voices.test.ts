import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VOICES } from '../../shared/creature.ts';
import { FEELS } from '../../shared/verbs.ts';
import { babble } from '../babble.ts';
import { ROUND, speak } from '../voices.ts';

/** Stands in for the browser's sound: it only notes which parts a voice is built from. */
function built(kind: (typeof VOICES)[number], feel: (typeof FEELS)[number], wobble: number) {
  const made: any[] = [];
  const param = () => {
    const p: any = { value: 0, fedBy: [] as any[] };
    p.setValueAtTime = p.linearRampToValueAtTime = p.exponentialRampToValueAtTime = () => p;
    return p;
  };
  const part = (what: string) => {
    const node: any = { what, type: '', gain: param(), frequency: param(), Q: param(), start() {}, stop() {}, to: [] as any[] };
    node.connect = (to: any) => (node.to.push(to), to.fedBy?.push(node), to);
    made.push(node);
    return node;
  };
  const audio: any = { createGain: () => part('gain'), createOscillator: () => part('tone'), createBiquadFilter: () => part('filter'), createBufferSource: () => part('noise') };
  const voice = { kind, pitch: 0.4, speed: 0.5, wobble };
  speak(audio, part('out'), voice, babble('Please, so big! hiss top...', voice, feel, 'pim'), 0);
  return made;
}

test('no voice has noise or a rattle, and every buzzy wave is rounded off', () => {
  for (const kind of VOICES)
    for (const feel of FEELS) {
      const made = built(kind, feel, 0.9);
      assert.equal(made.filter((n) => n.what === 'noise').length, 0);
      const tones = made.filter((n) => n.what === 'tone');
      for (const n of tones) assert.ok(!n.to.some((to: any) => to.fedBy), 'no tone shakes the loudness of another part');
      for (const n of tones.filter((t) => t.type === 'sawtooth' || t.type === 'square')) {
        assert.deepEqual(n.to.map((to: any) => [to.what, to.type]), [['filter', 'lowpass']]);
        assert.ok(n.to[0].frequency.value >= ROUND.above);
      }
      for (const n of tones.filter((t) => t.type === 'triangle')) assert.equal(n.to[0].what, 'gain');
    }
});

test('the wobble is held down only where the voice buzzes', () => {
  // how far the pitch swings, against the pitch: the slow tone that feeds another tone's frequency
  const swing = (kind: (typeof VOICES)[number], wobble: number) => {
    const made = built(kind, 'calm', wobble);
    const tone = made.find((n) => n.what === 'tone' && n.frequency.fedBy.length);
    return tone.frequency.fedBy[0].gain.value;
  };
  assert.equal(swing('hum', 0.9), swing('hum', ROUND.wobble));
  assert.ok(swing('hum', 0.2) < swing('hum', ROUND.wobble));
  assert.ok(swing('coo', 0.9) > swing('coo', ROUND.wobble));
});
