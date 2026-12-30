// The moment as one creature sees it: what is near, who is there, how it feels, and the small steps that many ideas share.
import type { Place, Spot } from '../../shared/place.ts';
import type { Feel, How, MARKS } from '../../shared/verbs.ts';
import { apart, around, portalFrom, together } from '../walk.ts';
import { areaAt } from '../../shared/place.ts';
import { seasonNow } from '../../shared/season.ts';
import { CROSSED } from '../acts.ts';
import { asleep, hatching, whereNow } from '../life.ts';
import type { Life } from '../life.ts';
import { between, chance, one, weighted } from '../luck.ts';
import { PRESENTS, basketOf, freeOnShelf, isYours, roomThings } from '../baskets.ts';
import { outside } from '../sky.ts';
import { bondOf, isLonely } from '../bonds.ts';
import type { Creature, Step, Thing, Visitor } from '../state.ts';
import { mutter } from '../words.ts';
import { saysName } from '../names.ts';
import type { Topic } from '../words.ts';

/** Stands where a given name goes, while the words are made. */
const HOLE = '¶';

/** The moment, as one creature sees it. */
export class View {
  life: Life;
  me: Creature;
  at: Spot;
  drawnTo?: string; // somebody lively: rather that one than another (pace.ts)
  constructor(life: Life, me: Creature) {
    this.life = life;
    this.me = me;
    this.at = whereNow(me, life.world.now).at;
  }
  get w() { return this.life.world; }
  get luck() { return this.w.luck; }
  get mind() { return this.me.record.mind; }
  get mood() { return this.me.mood; }
  get hand(): Thing | undefined { return this.life.held(this.me); }
  /** What lies around it. What is on the other side of a portal it neither sees nor goes to without a reason. */
  get place(): Place { return around(this.w.place, this.at.x); }
  /** You look, and at this part of the place. */
  get watched() { return this.w.owner.watching && (!this.w.owner.area || areaAt(this.w.place, this.at.x)?.id === this.w.owner.area); }
  /** You look, but at the other side of the portal. */
  get missed() { return this.w.owner.watching && !this.watched; }
  get season() { return seasonNow(this.w.settings.feel.season, this.w.now); }
  get portal() { return portalFrom(this.w.place, this.at.x); }
  get dusk() {
    const left = (this.w.settings.world.nightFrom - this.life.hour() + 24) % 24;
    return left < 3 && !this.life.night;
  }
  /** Things on the ground that anybody may take: a present that waits for you is not one of them. */
  get loose(): Thing[] {
    return this.w.things.filter((t) => t.at && !t.wrapped && together(this.w.place, t.at, this.at));
  }
  /** One to do something with: rather its favourite or a near one, and hardly ever one from its own collection. */
  thing(fits = (_: Thing) => true): Thing | undefined {
    const p = this.me.project, heap = p && !p.finished && ['gather', 'stash'].includes(p.kind) ? this.life.spotOf(p.point) : undefined;
    return weighted(this.luck, this.loose.filter(fits).map((t) => {
      const much = (t.id === this.me.dear.thing ? 1.6 : 1) + 1 / (0.6 + apart(t.at!, this.at));
      return [t, heap && apart(t.at!, heap) < 0.75 ? much * 0.1 : much];
    }));
  }
  point(...kinds: string[]): string | undefined {
    // Hiding places only when asked for: whoever strolls there cannot be seen. And nobody strolls into the bathtub.
    const able = this.place.points.filter((p) => (kinds.length ? kinds.includes(p.kind) : p.kind !== 'hide' && p.kind !== 'bath'));
    // Not the one it stands at: an idea should lead somewhere.
    const far = able.filter((p) => apart(p.at, this.at) > 0.5);
    // Rather a near one, but it does get about: the glade is wide.
    return weighted(this.luck, far.map((p) => [p.id, 1 / (2.5 + apart(p.at, this.at))])) ?? able[0]?.id;
  }
  /** A butterfly or the like that is near enough to be interesting; rather the nearest. */
  visitor(...kinds: Visitor['kind'][]): Visitor | undefined {
    return weighted(this.luck, this.w.visitors.map((v) => {
      const far = apart(this.life.spotOf(v.id)!, this.at);
      return [v, v.going || v.on || far > 6 || (kinds.length && !kinds.includes(v.kind)) ? 0 : 1 / (0.5 + far)];
    }));
  }
  get others(): Creature[] {
    return this.w.creatures.filter((c) => c !== this.me && !c.carried && !hatching(c, this.w.now) && together(this.w.place, whereNow(c, this.w.now).at, this.at));
  }
  /** Somebody awake to do something with; rather one it likes. */
  get friend(): Creature | undefined {
    const able = this.others.filter((o) => !asleep(o) && !o.missed);
    return able.find((o) => o.id === this.drawnTo) ?? weighted(this.luck, able.map((o) => [o, 0.2 + bondOf(this.life.world, this.me, o.id)]));
  }
  /** What it has put away in its basket. */
  get basket(): Thing[] { return basketOf(this.w, this.me.id); }
  /** What it keeps in its room in the old tree: what you gave it. It can take one out wherever it is. */
  get kept(): Thing[] { return roomThings(this.w, this.me.id); }
  /** Where presents for you are laid out, as long as there is room. */
  get giftStone(): string | undefined {
    return this.w.things.filter(isYours).length < PRESENTS ? this.w.place.points.find((p) => p.kind === 'gifts' && !(this.justCame && !this.here(p.id)))?.id : undefined;
  }
  /** The shelf, if it has room and is in this part of the place. */
  get shelf(): string | undefined {
    const at = this.w.place.points.find((p) => p.kind === 'shelf')?.id;
    return at && this.here(at) && freeOnShelf(this.w) !== null ? at : undefined;
  }
  /** Is it out in the weather? */
  get out(): boolean { return outside(this.life, this.me); }
  /** Somewhere to get out of the rain and the wind, on this side of the portal. */
  get cover(): string | undefined {
    const all = this.w.place.points.filter((p) => (p.kind === 'sleep' || p.kind === 'hide') && this.here(p.id));
    return all.find((p) => p.at.patch === 'hollow')?.id ?? (all.length ? this.one(...all).id : undefined);
  }
  /** It came through the portal only a while ago. The cave is worth a longer stay. */
  get justCame(): boolean {
    const stay = areaAt(this.w.place, this.at.x)?.roof ? 14 : 6;
    return !!this.portal && this.w.now - (this.me.lastTime[CROSSED] ?? -Infinity) < stay * 60_000;
  }
  /** Is that on this side of the portal? */
  here(id: string | undefined): boolean {
    const at = this.life.spotOf(id);
    return !at || together(this.w.place, at, this.at);
  }
  /** The point where the portal is, on this side. */
  get ring(): string | undefined { return this.place.points.find((p) => p.kind === 'portal')?.id; }
  /** Somewhere on its other side. */
  beyond(): string | undefined {
    const there = this.portal && around(this.w.place, this.portal.there.x);
    return there ? weighted(
      this.luck,
      there.points.map((p) => [p.id, ['open', 'view', 'water', 'play'].includes(p.kind) ? 1 / (4 + apart(p.at, this.portal!.there)) : 0]),
    ) : undefined;
  }
  chance(share: number) { return chance(this.luck, share); }
  between(a: number, b: number) { return between(this.luck, a, b); }
  one<T>(...list: T[]): T { return one(this.luck, list); }
  /** The step, or nothing. For `[...maybe(0.5, step)]`. */
  maybe(share: number, ...steps: (Step | null)[]): Step[] {
    return this.chance(share) ? steps.filter((s) => s !== null) : [];
  }
  /** How it walks when nothing special is the matter. */
  get gait(): How | undefined {
    const { bold } = this.mind, { weight, bounce } = this.me.record.moves, { joy, energy } = this.mood, { is, until } = this.me.feel;
    if ((until > this.w.now && ['cross', 'sad', 'sleepy'].includes(is)) || isLonely(this.me)) return this.one('heavy', undefined); // nobody skips along when cross
    return weighted(
      this.luck,
      [
        [undefined, 2],
        ['bouncy', joy * bounce * 2.4],
        ['proud', bold * joy],
        ['heavy', weight * (1.1 - energy)],
        ['sneaky', (1 - bold) * 0.4],
      ] as [How | undefined, number][],
    );
  }

  // ---- steps that many ideas share ----
  go(to: string | Spot, how = this.gait): Step {
    return typeof to === 'string' ? { do: 'go', to, how } : { do: 'go', at: to, how };
  }
  /** Says something, now and then only with a picture. The owner's setting decides how often it speaks at all. */
  say(topic: Topic, about?: string, share = 1, extra: Partial<Step> = {}): Step[] {
    if (!this.chance(Math.min(1, this.w.settings.pace.talk * 1.1 * share))) return [];
    // A name that you gave is said as this one knows it, and no rule that makes words come out wrong touches it.
    const given = about ? saysName(this.life, this.me, about) : undefined;
    const name = given ? HOLE : about && this.life.nameOf(about, false);
    // Said to one of the others, it is not about you.
    const words = extra.to ? mutter(this.luck, topic, name, 0.35) : this.mutter(topic, name, 0.35);
    return [{ do: 'say', words: given ? words.replaceAll(HOLE, given).slice(0, 60) : words, about, ...extra }];
  }
  /** Words for nobody in particular, or for you: then your name may be in them, if you have told them one. */
  mutter(topic: Topic, about: string | undefined, skill: number): string { return mutter(this.luck, topic, about, skill, !!this.w.settings.world.callsYou); }
  think(about: string, mark?: keyof typeof MARKS): Step { return { do: 'think', about, mark }; }
  sit(least = 6, most = 18): Step { return { do: 'sit', stay: this.between(least, most) }; }
  feel(feel: Feel): { feel: Feel } { return { feel }; }
}

/** `only`: when it can come up at all. For what most creatures never have on their minds. */
export type Idea = { only?: (v: View) => boolean; wants: (v: View) => number; calm?: boolean; rest: number; steps: (v: View) => Step[] | null };
