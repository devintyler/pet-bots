// The first news on every new connection: everything as it is now.
import { toastingNow } from './toasting.ts';
import { treeNow } from './tree.ts';
import { FORMAT } from '../shared/messages.ts';
import type { News } from '../shared/messages.ts';
import type { MindNow } from '../shared/mind.ts';
import type { TalkNow } from '../shared/talk.ts';
import { togetherNow } from './bonds.ts';
import { namesNow } from './names.ts';
import { sayingNow } from './saying.ts';
import { darkNow } from './touched.ts';
import { dreamsNow } from './dreams.ts';
import { actsNow, asNow, thingNow } from './life.ts';
import type { Life } from './life.ts';
import { shopNow, sparksNow } from './shop.ts';
import { skyNow } from './sky.ts';
import { asTold } from './visitors.ts';
import { wardrobeNow } from './wardrobe.ts';

/**
 * `when` is the server's clock, which may be a moment behind the world: the world runs a little ahead (see server.ts). `minds`: what
 * those with nine hearts have on their minds, as the pages were last told (mind.ts); `talks`: talking with them (talk.ts), left out
 * where nobody can talk. Only the owner's pages get either (called.ts).
 */
export function welcome(life: Life, page: string, may: 'act' | 'look', when = life.world.now, minds: MindNow[] = [], talks?: TalkNow[]): Extract<News, { kind: 'welcome' }> {
  const w = life.world;
  const wardrobes = w.creatures.flatMap((c) => wardrobeNow(life, c) ?? []).slice(0, 12);
  const hour = ((((when / 60_000 + w.offset) / 60) % 24) + 24) % 24;
  const dreams = dreamsNow(life), dark = darkNow(life), names = namesNow(life), tree = treeNow(life), toasting = toastingNow(w);
  return structuredClone({
    number: Math.max(1, w.count.news), when: Math.round(when), kind: 'welcome', format: FORMAT, page, may, hour, place: w.place,
    creatures: w.creatures.map((c) => asNow(c, w.now)), things: w.things.slice(0, 200).map((t) => thingNow(life, t)), eggs: w.eggs, visitors: w.visitors.map(asTold), acts: actsNow(w), feel: w.settings.feel, together: togetherNow(life), shop: shopNow(w), sky: skyNow(w), sparks: sparksNow(w), ...(wardrobes.length && { wardrobes }), ...(w.ceremony && w.ceremony.until > w.now && { ceremony: w.ceremony }), ...(w.playing?.told && { scene: w.playing.told }), ...(dreams.length && { dreams }), ...(dark.length && { dark }), ...(names.length && { names }), saying: sayingNow(life), ...(w.wanted && { nameWanted: w.wanted }), ...(tree && { tree }), ...(minds.length && { minds }), ...(talks && { talks }), ...(toasting.length && { toasting }), ...(w.tree?.opening && { opens: w.tree.opening.now }),
  });
}
