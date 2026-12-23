// A tiny stand-in for the world, for the look page only: turns a pressed button into the news a server would send. It
// knows just enough to bring two creatures together. How it really goes is decided in `world/`.
import { must } from '../../shared/check.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import type { ItemRecord } from '../../shared/item.ts';
import { Act, CreatureNow, ThingNow } from '../../shared/messages.ts';
import type { FeelSettings } from '../../shared/settings.ts';
import { rulesOf, walkSeconds } from '../../shared/verbs.ts';
import type { Feel, How, Verb } from '../../shared/verbs.ts';
import type { LivingStage } from '../stage.ts';

type Actor = { record: CreatureRecord; x: number; z: number };
/** What the other one does meanwhile, and whether it waits until the first one is there. */
const ANSWER: Partial<Record<Verb, [Act['do'], after: number]>> = {
  say: ['attend', 0], show: ['attend', 0], give: ['receive', 0], hug: ['hugged', 0], comfort: ['patted', 200], bow: ['attend', 0], inspect: ['attend', 0],
  dance: ['dance-along', 0], scare: ['startled', 700], bump: ['pushed', 420],
};
const EDGE = 1.7;

export class Director {
  readonly #stage: LivingStage;
  readonly #plum: ItemRecord;
  readonly actors = {} as Record<'first' | 'second', Actor>;
  holder: 'first' | 'second' | null = null;
  settings: FeelSettings;
  #number = 0;
  #later: { when: number; what: () => void }[] = [];

  constructor(stage: LivingStage, plum: ItemRecord, settings: FeelSettings) {
    this.#stage = stage;
    this.#plum = plum;
    this.settings = settings;
  }
  /** What was planned for later, such as a thing that changes hands in the middle of an act. */
  update(now: number): void {
    const due = this.#later.filter((l) => l.when <= now);
    this.#later = this.#later.filter((l) => l.when > now);
    for (const l of due) l.what();
  }
  enter(id: 'first' | 'second', record: CreatureRecord, feel: Feel = 'calm'): void {
    this.actors[id] = { record, x: id === 'first' ? -0.55 : 0.75, z: id === 'first' ? 0.35 : 0.2 };
    this.#stage.gone(id);
    this.tell(id, feel);
    if (!this.holder) this.thing(null);
    else this.thing(this.holder);
  }
  tell(id: 'first' | 'second', feel: Feel = 'calm'): void {
    const a = this.actors[id];
    this.#stage.creature(must(CreatureNow, { id, record: a.record, at: this.#spot(a.x, a.z), facing: id === 'first' ? 'right' : 'left', feel }, id));
  }
  thing(holder: 'first' | 'second' | null, x = 0.05, z = 0.6): void {
    this.holder = holder;
    this.#stage.thing(must(ThingNow, { id: 'plum', record: this.#plum, ...(holder ? { heldBy: holder } : { at: this.#spot(x, z) }) }, 'the plum'));
  }
  #spot = (x: number, z: number) => ({ patch: 'path', x, z });

  /** The first one does this, and the other one answers. */
  act(verb: Verb, how: How | undefined, now: number): void {
    const me = this.actors.first,
      you = this.actors.second,
      rules = rulesOf(verb);
    this.#later = [];
    let begin = Math.round(now + 60);
    // hands full or empty, as the verb needs it
    if (rules.needs === 'hold' && this.holder !== 'first') this.thing('first'), (begin += 500);
    if ((verb === 'take' || verb === 'guard') && this.holder === 'first') this.thing(null, clampX(me.x + 0.9), 0.6), (begin += 500);
    const plum = this.#stage.where('plum')!.middle;

    let goal: { x: number; z: number } | null = null;
    const aim = verb === 'take' || verb === 'guard' ? (this.holder === 'second' ? you : plum) : you;
    const side = Math.sign(aim.x - me.x) || 1,
      gap = { hug: 0.55, comfort: 0.62, bump: 0.75 }[verb as string] ?? 0.85;
    if (verb === 'guard') goal = { x: plum.x, z: plum.z + 0.2 };
    else if (verb === 'take' && !this.holder) goal = { x: plum.x - side * 0.4, z: plum.z - 0.03 };
    else if (['take', 'give', 'show', 'inspect', 'scare', 'bump', 'hug', 'comfort', 'bow', 'dance'].includes(verb)) goal = { x: you.x - side * gap, z: you.z + 0.03 };
    else if (verb === 'go' || verb === 'flee' || verb === 'chase') goal = { x: me.x > 0 ? -1.4 : 1.4, z: me.z > 0.4 ? 0.05 : 0.75 };
    else if (verb === 'hide') goal = { x: -1.1, z: 0 };
    const seconds = goal ? walkSeconds(Math.hypot(goal.x - me.x, goal.z - me.z), me.record, this.settings.speed, how ?? (['flee', 'chase', 'hide'].includes(verb) ? 'hurried' : verb === 'scare' ? 'sneaky' : undefined)) : 0;
    const walks = goal && seconds > 0.45 / this.settings.speed,
      arrives = Math.round(begin + (walks ? seconds * 1000 : 0)),
      ends = arrives + 2600;
    const to = rules.to ? (verb === 'take' || verb === 'guard' ? 'plum' : verb === 'put' || verb === 'hide' ? undefined : 'second') : undefined;
    this.#send({ who: 'first', do: verb, how, to, words: verb === 'say' ? 'plum is mine? mine!' : undefined, path: walks ? [this.#spot(me.x, me.z), this.#spot(goal!.x, goal!.z)] : [], starts: begin, arrives, ends });
    const was = { ...you };
    if (walks) Object.assign(me, goal);

    const answer = ANSWER[verb] ?? (verb === 'take' && this.holder === 'second' ? (['startled', 450] as const) : null);
    if (answer) {
      const [what, after] = answer,
        waits = after > 0 || what !== 'attend';
      if (waits && walks) this.#send({ who: 'second', do: 'attend', to: 'first', path: [], starts: begin + 300, arrives: begin + 300, ends: arrives + after });
      const starts = waits ? arrives + after : begin + 300;
      const hop = what === 'startled' || what === 'pushed';
      if (hop) you.x = clampX(was.x + side * 0.25);
      const lands = starts + (hop && you.x !== was.x ? 650 : 0);
      this.#send({ who: 'second', do: what, how, to: 'first', path: lands > starts ? [this.#spot(was.x, was.z), this.#spot(you.x, you.z)] : [], starts, arrives: lands, ends: Math.max(ends, lands + 900) });
    }
    if (verb === 'chase') {
      // the other one runs ahead
      you.x = clampX(goal!.x + side * 0.1 + Math.sign(goal!.x) * 0.3);
      this.#send({ who: 'second', do: 'run-away', to: 'first', path: [this.#spot(was.x, was.z), this.#spot(you.x, you.z)], starts: begin, arrives, ends });
    }
    const later = (ms: number, holder: 'first' | 'second' | null, x?: number, z?: number) => this.#later.push({ when: arrives + ms, what: () => this.thing(holder, x, z) });
    if (verb === 'take') later(420, 'first');
    if (verb === 'give') later(1200, 'second');
    if (verb === 'put') later(500, null, clampX(me.x + 0.4), me.z + 0.05);
  }
  #send(a: Record<string, unknown>): void {
    this.#stage.act(must(Act, { act: ++this.#number, ...a }, String(a.do)));
  }
  /** The owner let go of it: it lands right there, or on the nearest free ground. */
  land(id: 'first' | 'second', x: number, z: number, now: number): void {
    const a = this.actors[id],
      from = this.#spot(x, z);
    Object.assign(a, { x: clampX(x), z: Math.min(0.9, Math.max(-0.1, z)) });
    this.#send({ who: id, do: 'land', path: [from, this.#spot(a.x, a.z)], starts: Math.round(now) + 20, arrives: Math.round(now) + 420, ends: Math.round(now) + 1600 });
  }
  /** Both on their own, for as long as it takes. */
  single(id: 'first' | 'second', what: Act['do'], now: number, ms = 2500, more: Record<string, unknown> = {}): void {
    const t = Math.round(now) + 40;
    this.#send({ who: id, do: what, path: [], starts: t, arrives: t, ends: t + ms, ...more });
  }
}
const clampX = (x: number) => Math.min(EDGE, Math.max(-EDGE, x));
