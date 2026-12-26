// Today's voice from the game (home/babble.ts and home/voices.ts), unchanged, as samples: to play beside the fresh ones
// at the same loudness, and to measure. It needs a browser, since the game builds its voice from WebAudio parts.
import { babble } from '../../babble.ts';
import type { Voice } from '../../babble.ts';
import type { Feel } from '../../../shared/verbs.ts';
import { speak } from '../../voices.ts';

/** `who` is what the game calls the creature: its voice depends on that name too. */
export async function today(text: string, voice: Voice, feel: Feel, who: string, rate: number): Promise<Float32Array> {
  const sounds = babble(text, voice, feel, who);
  if (!sounds.length) return new Float32Array(0);
  const long = Math.max(...sounds.map((s) => s.at + s.long)) + 0.4;
  const audio = new OfflineAudioContext(1, Math.ceil(long * rate), rate);
  speak(audio, audio.destination, voice, sounds, 0.02);
  return (await audio.startRendering()).getChannelData(0);
}
