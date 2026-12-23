// The first news on every new connection: everything as it is now.
import { FORMAT } from '../shared/messages.ts';
import type { News } from '../shared/messages.ts';
import { actsNow, asNow } from './life.ts';
import type { World } from './state.ts';
import { asTold } from './visitors.ts';

/** `when` is the server's clock, which may be a moment behind the world: the world runs a little ahead (see server.ts). */
export function welcome(w: World, page: string, may: 'act' | 'look', when = w.now): Extract<News, { kind: 'welcome' }> {
  const hour = ((((when / 60_000 + w.offset) / 60) % 24) + 24) % 24;
  return structuredClone({
    number: Math.max(1, w.count.news), when: Math.round(when), kind: 'welcome', format: FORMAT, page, may, hour, place: w.place,
    creatures: w.creatures.map((c) => asNow(c, w.now)), things: w.things, eggs: w.eggs, visitors: w.visitors.map(asTold), acts: actsNow(w), feel: w.settings.feel,
  });
}
