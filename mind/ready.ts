// While a model thinks, life goes on: half a minute later somebody has picked up the rock. A scene that begins with empty
// hands would then lose its first beats. This puts the hands back as they were when the question was asked.
import type { Beat, Scene, Situation } from '../shared/scene.ts';

export function catchUp(scene: Scene, asked: Situation, now: Situation): Scene {
  const first: Beat[] = [];
  const holds = (s: Situation, who: string) => s.things.find((t) => t.heldBy === who)?.id;
  const plays = new Set(scene.beats.map((b) => b.who));
  // First everybody sets down what they should not have, and only then does anybody take something back.
  for (const { who } of now.cast) if (plays.has(who) && holds(now, who) && holds(now, who) !== holds(asked, who)) first.push({ who, do: 'put', with: false });
  for (const { who } of now.cast) {
    const had = holds(asked, who);
    if (plays.has(who) && had && holds(now, who) !== had && now.things.some((t) => t.id === had)) first.push({ who, do: 'take', to: had, how: 'hurried', with: false });
  }
  return { ...scene, beats: [...first, ...scene.beats].slice(0, 24) };
}
