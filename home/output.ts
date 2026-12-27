// The one way out to the speaker. Everything is made louder here, for the small speaker of a phone, and nothing can clip:
// a compressor holds the loud moments down, and behind it a soft ceiling that no sample gets past.

/** How much louder everything goes in, and again after the compressor. */
export const BOOST = 2.6, AFTER = 1.2;
/** Below this a sample is left as it is; above it is bent towards CEILING. */
const KNEE = 0.7, CEILING = 0.98;

export function outputOf(audio: BaseAudioContext): AudioNode {
  const boost = audio.createGain(), rumble = audio.createBiquadFilter(), press = audio.createDynamicsCompressor(), roof = audio.createWaveShaper(), after = audio.createGain();
  after.gain.value = AFTER;
  boost.gain.value = BOOST;
  // What no phone can play would only take room from the rest.
  rumble.type = 'highpass';
  rumble.frequency.value = 70;
  [press.threshold.value, press.knee.value, press.ratio.value, press.attack.value, press.release.value] = [-12, 10, 14, 0.002, 0.25];
  roof.curve = Float32Array.from({ length: 2049 }, (_, i) => {
    const x = (i - 1024) / 1024, far = Math.abs(x);
    return far <= KNEE ? x : Math.sign(x) * (KNEE + (CEILING - KNEE) * Math.tanh((far - KNEE) / (CEILING - KNEE)));
  });
  boost.connect(rumble).connect(press).connect(after).connect(roof).connect(audio.destination);
  return boost;
}
