// The soak test: puts a creature through everything there is, without a screen, and looks for what must never happen:
// impossible numbers (they are drawn as black shapes), bodies that fly apart, somebody who is not where the server says,
// things that end up with the wrong one, and ears and tails that never come to rest.
import { must } from '../../shared/check.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import { ItemRecord } from '../../shared/item.ts';
import { Act, CreatureNow, EggNow, ThingNow } from '../../shared/messages.ts';
import { Place } from '../../shared/place.ts';
import { FeelSettings } from '../../shared/settings.ts';
import { ANSWERS, FEELS, HOWS, VERB_NAMES, rulesOf } from '../../shared/verbs.ts';
import type { How, Verb } from '../../shared/verbs.ts';
import { Vector3 } from 'three';
import { tipOf } from '../motion/trails.ts';
import { LivingStage } from '../stage.ts';

export const START = 1_800_000_000_000;
/** In a calm creature the tip of an ear or tail stays within this part of its own length. */
export const RESTLESS = 0.2;
/** Nothing of a creature is ever further from where it stands than this. */
const FARTHEST = 4;

const THING = must(ItemRecord, { name: 'Plum', size: 0.13, layers: [{ form: 'round', color: '#a8559e', surface: 'jelly' }, { form: 'leaf', w: 0.4, y: 1, color: '#7cbb5e' }], bounce: 0.8, light: '#ffd873' }, 'a plum');
const PLACE = {
  id: 'floor', name: 'A floor', joins: [], blocks: [], points: [{ id: 'door', kind: 'open' as const, at: spot(0), text: 'a door' }],
  patches: [{ id: 'floor', height: 0, corners: [{ x: -3, z: -2 }, { x: 3, z: -2 }, { x: 3, z: 2 }, { x: -3, z: 2 }] }],
};
function spot(x: number, z = 0) {
  return { patch: 'floor', x, z };
}

export type Result = { problems: string[]; acts: number; frames: number; farthest: number; stray: number };

export function soak(record: CreatureRecord, partner: CreatureRecord, { settings = {}, quick = false }: { settings?: Partial<FeelSettings>; quick?: boolean } = {}): Result {
  const FRAME = quick ? 80 : 1000 / 30; // between two pictures. The motion in between is worked out all the same
  const out: Result = { problems: [], acts: 0, frames: 0, farthest: 0, stray: 0 };
  const said = new Set<string>();
  const problem = (doing: string, what: string) => {
    const text = `${record.name}: ${doing}: ${what}`;
    if (!said.has(text)) out.problems.push(text);
    said.add(text);
  };
  const stage = new LivingStage();
  const feel = must(FeelSettings, settings, 'feel');
  stage.feel(feel);
  stage.place(must(Place, PLACE, 'floor'));
  let now = START,
    number = 0;

  const look = (doing: string) => {
    out.frames++;
    const { actors, props, eggs, signs, signsShown } = stage.parts();
    for (const { id, mover: m, view, egg } of actors) {
      const P = view.drawing.positions;
      let far = 0;
      for (let i = 0; i < P.length; i++) far = Math.max(far, Math.abs(P[i]));
      if (!finite(P)) problem(doing, `${id} has a point that is not a number`);
      else if (far > FARTHEST) problem(doing, `${id} is stretched to ${far.toFixed(1)}`);
      else out.farthest = Math.max(out.farthest, far);
      for (const [name, u] of Object.entries(view.look)) {
        const v = u.value as number | { toArray(): number[] };
        if (!finite(typeof v === 'number' ? [v] : v.toArray())) problem(doing, `${id}: ${name} is not a number`);
      }
      if (![m.root.x, m.root.y, m.root.z, view.group.rotation.y, view.group.scale.x].every(Number.isFinite)) problem(doing, `${id} is nowhere`);
      if (!egg && m.root.y < -0.01) problem(doing, `${id} is under the ground`);
    }
    for (const { id, thing, view } of props) if (!finite(view.drawing.positions) || !finite([thing.at.x, thing.at.y, thing.at.z, thing.turned])) problem(doing, `the ${id} is broken`);
    for (const e of eggs) e.group.traverse((o) => finite(o.position.toArray()) || problem(doing, 'the egg is broken'));
    // what the little signs send to the screen: every number possible, every opacity between 0 and 1
    for (const list of [signs.at, signs.look, signs.color]) if (!finite(list.array.subarray(0, signsShown * list.itemSize))) problem(doing, 'a sign that is not a number');
    for (let i = 0; i < signsShown; i++) if (!(signs.look.getY(i) >= 0 && signs.look.getY(i) <= 1)) problem(doing, 'a sign with an impossible opacity');
  };
  const run = (doing: string, ms: number) => {
    for (const until = now + ms; now < until; ) stage.update((now = Math.min(until, now + FRAME))), look(doing);
  };
  const where = (id: string) => stage.parts().actors.find((a) => a.id === id)!.mover;
  const near = (doing: string, x: number, z: number, moment: string, by = 0.03) => {
    const { root } = where('one');
    const off = Math.hypot(root.x - x, root.z - z);
    if (off > by) problem(doing, `at ${moment} it is ${off.toFixed(2)} away from its spot`);
  };
  const act = (a: Record<string, unknown>) => {
    const { starts, arrives, ends } = { starts: now, arrives: now, ends: now + 1500, ...a } as Record<string, number>; // the format wants whole milliseconds
    stage.act(must(Act, { act: ++number, path: [], ...a, starts: Math.round(starts), arrives: Math.round(arrives), ends: Math.round(ends) }, String(a.do)));
  };
  const plum = (at: Record<string, unknown>) => stage.thing(must(ThingNow, { id: 'plum', record: THING, ...at }, 'plum'));

  stage.creature(must(CreatureNow, { id: 'one', record, at: spot(0) }, 'one'));
  stage.creature(must(CreatureNow, { id: 'two', record: partner, at: spot(1.4, 0.3), facing: 'left' }, 'two'));
  plum({ at: spot(-0.6) });
  run('standing', 600);

  // ---- does it come to rest? One hop, two seconds of standing, then a second of watching the tips ----
  const one = where('one');
  one.layers.idle.start(null);
  one.gaze.wander.left = 99; // no glances either: they move ears and tails rightly
  one.jump(1);
  run('a hop', 2600);
  const trails = one.bones.trails.filter((t) => !t.rigid && t.drive !== 'flame' && t.drive !== 'wisp' && t.drive !== 'float' && t.drive !== 'wing'),
    tips = trails.map(() => [] as [number, number][]);
  for (let i = 0; i < 30; i++) {
    run('resting', 33);
    trails.forEach((t, k) => tips[k].push(tipOf(t.ribbon)));
  }
  trails.forEach((t, k) => {
    const mid = [0, 1].map((n) => tips[k].reduce((sum, p) => sum + p[n], 0) / tips[k].length);
    const off = Math.max(...tips[k].map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1])));
    if (off < 0.02) return; // a tiny curl that still settles: too small to see
    const stray = off / t.ribbon.length;
    out.stray = Math.max(out.stray, stray);
    if (stray > RESTLESS) problem('resting', `${t.name} still swings (${(stray * 100).toFixed(0)}% of its length)`);
  });

  // ---- every verb and every answer, in every way ----
  let x = 0,
    z = 0,
    holder: 'one' | 'two' | null = null,
    before = '';
  const doings: [Act['do'], How | undefined][] = [
    ...VERB_NAMES.flatMap((v): [Verb, How | undefined][] => [[v, undefined], ...(quick ? [] : (rulesOf(v).how ?? []).map((h): [Verb, How] => [v, h]))]),
    ...ANSWERS.map((a): [Act['do'], undefined] => [a, undefined]),
  ];
  for (const [verb, how] of doings) {
    const doing = how ? `${verb} ${how}` : verb;
    out.acts++;
    const rules = (VERB_NAMES as string[]).includes(verb) ? rulesOf(verb as Verb) : null;
    const needs = rules?.needs === 'hold' || verb === 'tug' ? 'one' : verb === 'receive' ? 'two' : verb === 'take' ? 'nobody' : null;
    if (needs) {
      plum(needs === 'nobody' ? { at: spot(x + 0.5, z) } : { heldBy: needs });
      holder = needs === 'nobody' ? null : needs;
      run(doing, 700);
    }
    // half of them with a way to go
    const goes = rules?.to || verb === 'kick' || ['startled', 'pushed', 'run-away', 'land'].includes(verb);
    const far = verb === 'startled' || verb === 'pushed' || verb === 'land' ? 0.3 : 0.9;
    const toX = goes ? (x > 0 ? x - far : x + far) : x,
      toZ = goes ? -z || 0.25 : z;
    const starts = now + 60,
      arrives = starts + (goes ? far * 1700 : 0),
      ends = arrives + 2600;
    const to = rules?.to?.kinds[0] === 'thing' ? 'plum' : rules?.to?.kinds[0] === 'place' ? 'door' : 'two';
    act({ who: 'one', do: verb, how, to: verb === 'nap' || verb === 'sit' ? undefined : to, words: verb === 'say' ? 'mine mine?' : undefined, starts, arrives, ends, works: number % 4 > 0, path: goes ? [spot(x, z), spot(toX, toZ)] : [], feel: FEELS[number % FEELS.length] });
    act({ who: 'two', do: ANSWERS[number % ANSWERS.length], to: 'one', starts: starts + 300, arrives: starts + 300, ends });
    run(doing, starts - now);
    near(doing, x, z, 'the start', before === 'hide' ? 0.5 : 0.12); // it may still lean over from what it did before, or peek out from behind a bush
    before = verb;
    x = toX;
    z = toZ;
    run(doing, arrives - now);
    near(doing, x, z, 'arrival');
    run(doing, 800);
    if (['take', 'receive'].includes(verb)) plum({ heldBy: (holder = 'one') });
    if (verb === 'give') plum({ heldBy: (holder = 'two') });
    if (verb === 'put') {
      plum({ at: spot(x + 0.3, z) });
      holder = null;
    }
    run(doing, ends - now);
    near(doing, x, z, 'the end');
    run(doing, 200);
    const has = stage.parts().props[0].thing;
    if ((has.holder && (has.holder === where('one') ? 'one' : 'two')) !== holder) problem(doing, 'the plum is with the wrong one');
    if (holder && (!has.inHand || Math.hypot(has.at.x - has.holder!.root.x, has.at.y - has.holder!.root.y) > 1.6)) problem(doing, 'the plum is not in the hands it should be in');
  }

  // ---- feelings, turning in the middle of a turn, the owner's finger, sleep ----
  for (const f of FEELS) {
    stage.creature(must(CreatureNow, { id: 'one', record, at: spot(x, z), feel: f }, f));
    run(f, quick ? 500 : 1500);
  }
  for (const faces of ['left', 'right', 'left']) {
    act({ who: 'one', do: 'wait', faces, ends: now + 250 });
    run('turning', 260);
  }
  for (const how of ['pet', 'poke'] as const) {
    stage.touch('one', how, new Vector3(x, 0.5, z));
    run(how, 400);
  }
  for (let i = 0; i < 12; i++) {
    stage.carry('one', new Vector3(x + Math.sin(i) * 0.8, 1 + 0.4 * Math.sin(i * 2), 0.5));
    run('carried', 90);
  }
  stage.carry('one', null);
  run('falling', 350);
  x = 0.2;
  z = 0.1;
  act({ who: 'one', do: 'land', path: [spot(0), spot(x, z)], arrives: now + 500, ends: now + 1500 });
  run('landing', 1600);
  near('landing', x, z, 'the end');
  act({ who: 'one', do: 'nap', ends: now + 2000 });
  run('asleep', 4000);
  if (where('one').asleep < 0.95) problem('asleep', 'it is not asleep');
  stage.touch('one', 'pet', new Vector3(x, 0.4, z));
  run('petted asleep', 900);
  if (where('one').asleep < 0.95) problem('petted asleep', 'it woke up');

  // ---- a page that was hidden, and one that comes late ----
  now += 60_000;
  stage.update(now);
  look('coming back');
  act({ who: 'one', do: 'go', starts: now - 1000, arrives: now + 1000, ends: now + 1500, path: [spot(x, z), spot(x + 1, z)] });
  run('coming late', FRAME);
  near('coming late', x + 0.5, z, 'halfway', 0.15);
  run('coming late', 1600);

  // ---- hatching ----
  stage.gone('one');
  stage.egg(must(EggNow, { id: 'egg', at: spot(0), main: record.colors.main, accent: record.colors.accent, ready: true }, 'egg'));
  run('an egg', 1500);
  stage.hatch('egg', must(CreatureNow, { id: 'one', record, at: spot(0.4, 0.4) }, 'one'), now + 200);
  run('hatching', (11 / feel.speed) * 1000);
  const { actors, eggs } = stage.parts();
  if (eggs.length) problem('hatching', 'the egg is still there');
  const born = actors.find((a) => a.id === 'one')!;
  if (!born.view.group.visible || born.mover.growth !== 1 || born.view.look.uClip.value > -99) problem('hatching', 'it did not come out whole');
  near('hatching', 0.4, 0.4, 'the end');
  stage.dispose();
  return out;
}
function finite(list: ArrayLike<number>): boolean {
  for (let i = 0; i < list.length; i++) if (!Number.isFinite(list[i])) return false;
  return true;
}
