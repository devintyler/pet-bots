// Playing a scene: a situation goes out, a scene comes back (from the dice, or later from a model), and its beats become
// acts one after the other. What cannot happen any more by the time it is due is left out, and the story goes on.
import { SNOWMAN, SNOWMAN_DONE } from '../shared/sky.ts';
import { Moment, readScene } from '../shared/scene.ts';
import type { SceneNow } from '../shared/messages.ts';
import { hide, hush, mayRepeat } from './called.ts';
import type { Beat, Situation } from '../shared/scene.ts';
import type { WorldEvent } from '../shared/event.ts';
import { areaAt } from '../shared/place.ts';
import { TREE } from '../shared/tree.ts';
import { seasonNow } from '../shared/season.ts';
import type { Season } from '../shared/season.ts';
import { ceremonyOn } from './ceremony.ts';
import { asleep, hatching, walking, whereNow } from './life.ts';
import { afterOn } from './after.ts';
import { fright, heardByTheStone } from './echo.ts';
import { APPROVED, SHOP_WANT } from '../mind/prompts/approved.ts';
import { givenName, sayNames } from './names.ts';
import { calmness, actOver } from './pace.ts';
import { between } from './luck.ts';
import type { Life } from './life.ts';
import { begin, perform } from './acts.ts';
import { keepStory, lying } from './away.ts';
import { calmed } from './upset.ts';
import { hasMadeEnough, wishComesTrue } from './baskets.ts';
import { wanted } from './wants.ts';
import { CLOSE, NEW, bondOf, closeness, isLonely } from './bonds.ts';
import { missing } from './habits.ts';
import { answering } from './talk.ts';
import { linesFor } from './tell.ts';
import { DAY, MINUTE, SECOND } from './state.ts';
import type { Creature, Playing, Step } from './state.ts';

/** Who can be in a scene together: they have to be in the same area. The one that you look at, or else where most of them are. */
export function areaForScene(life: Life): string | undefined {
  const w = life.world, { place, owner } = w;
  if (!place.areas) return undefined;
  const of = (id?: string) => { const c = life.creature(id); return c && areaAt(place, whereNow(c, w.now).at.x)?.id; };
  if (w.farewell) return of(w.farewell.who);
  if (w.playing?.area) return w.playing.area;
  const spoken = w.said?.asked ? (w.said.to ?? w.said.heard?.[0]) : undefined;
  if (spoken && life.creature(spoken)) return of(spoken); // the answer to your line is where whoever heard it is
  if (owner.watching && owner.area && owner.area !== TREE.area) return owner.area; // nothing is played inside the tree
  const up = w.creatures.filter((c) => !c.carried && !asleep(c)).map((c) => of(c.id));
  const many = (id: string) => up.filter((x) => x === id).length;
  return place.areas.map((a) => a.id).filter((id) => id !== TREE.area).reduce((best, id) => (many(id) > many(best) ? id : best));
}

/** What the sky is doing, for whoever writes the scene, and how far the snowman is. */
function overhead(w: Life['world'], season: Season): string[] {
  const { weather, snowman } = w.sky;
  return [
    weather === 'snow' ? 'Snow is falling.' : weather === 'rain' ? 'It is raining.' : weather === 'storm' ? (season === 'winter' ? 'A snowstorm is blowing, and it is hard to stand.' : 'It is raining hard, and the wind blows.') : '',
    snowman === SNOWMAN_DONE ? 'The snowman that they built stands by the old tree.' : snowman ? 'A snowman by the old tree is half built.' : '',
  ].filter(Boolean);
}
/** What the one who watches has just done stays in "Just before", however much else has happened since. */
const STILL_NEW = 10 * MINUTE;
/**
 * What happened just before, for whoever writes the scene: the last dozen lines, oldest first. A feeling on its own says
 * nothing (it shows no cause), a line that comes again is told once, at its latest place, and the owner's part is kept.
 */
export function justBefore(recent: WorldEvent[], name: (id?: string) => string | undefined, now: number): string[] {
  const latest = new Map<string, { at: number; yours: boolean }>();
  recent.forEach((event, at) => {
    const [line] = event.kind === 'felt' ? [] : linesFor([event], name);
    if (!line) return;
    const yours = (event.from === 'owner' && now - event.when < STILL_NEW) || !!latest.get(line)?.yours;
    latest.delete(line); // so that it moves to the end
    latest.set(line, { at, yours });
  });
  const all = [...latest], kept = all.filter(([, x]) => x.yours).slice(-12);
  const others = all.filter(([, x]) => !x.yours).slice(kept.length - 12 || all.length);
  return [...kept, ...others].sort((a, b) => a[1].at - b[1].at).map(([line]) => line.slice(0, 160));
}

/** What you did elsewhere is nothing that somebody here could have seen. That you came, left or spoke is for everybody. */
function seenThere(life: Life, e: WorldEvent, inside: (spot?: { x: number }) => boolean): boolean {
  if (e.from !== 'owner' || e.kind === 'owner-came' || e.kind === 'owner-went' || e.kind === 'owner-said') return true;
  const t = life.thing(e.thing);
  const creature = (id?: string) => { const c = life.creature(id); return c && whereNow(c, life.world.now).at; };
  return inside(e.at ?? t?.at ?? creature(t?.heldBy) ?? life.world.place.points.find((p) => p.id === e.point)?.at ?? creature(e.whom) ?? creature(e.who));
}

/** What is said of the season, and points that are something else then. */
const OUTSIDE: Record<Season, string> = { spring: 'It is spring, and petals drift about.', summer: '', autumn: 'It is autumn, and leaves are falling.', winter: 'It is winter, and snow lies everywhere.' };
const IN_SEASON: Record<string, Partial<Record<Season, string>>> = {
  'leaf-pile': { spring: 'the heap of fallen petals in the right meadow; they fly up when somebody jumps in', summer: 'the heap of cut grass in the right meadow; it flies up when somebody jumps in', winter: 'the heap of soft snow in the right meadow; it flies up when somebody jumps in' },
  flowers: { winter: 'in the snow at the front, right of the middle' },
};

/** What somebody is in the middle of, in a sentence, so that a scene can start from there. Sent only once approved. */
function inTheMiddle(life: Life, c: Creature): string {
  const p = c.plan, about = p?.about && p.about !== c.id ? life.nameOf(p.about, APPROVED.yourWord) : undefined;
  if (!p || asleep(c) || !about) return '';
  // A point goes by its id, such as `great-crystal`.
  const what = life.creature(p.about) ? about : `the ${about.replaceAll('-', ' ').replace(/^./, (x) => x.toLowerCase())}`;
  return p.till !== undefined ? `${c.record.name} is staying by ${what}, in no hurry.` : `${c.record.name} is busy with ${what}.`;
}

export function situationNow(life: Life, area = areaForScene(life), doing = APPROVED.fromWhereTheyAre): Situation {
  const w = life.world, at = (c: Creature) => whereNow(c, w.now).at, zone = w.place.areas?.find((a) => a.id === area);
  const inside = (spot?: { x: number }) => !!spot && (!zone || (spot.x >= zone.left && spot.x <= zone.right));
  // Whoever has just heard your line comes before the others: if not all fit into a scene, it is they who are in it.
  const fresh = w.said && w.now - w.said.at < STILL_NEW ? w.said : undefined, first = (c: Creature) => (c.id === w.farewell?.who ? 2 : fresh?.to === c.id || fresh?.heard?.includes(c.id) ? 1 : 0);
  const here = w.creatures.filter((c) => !c.carried && inside(at(c)) && c.stance !== 'sleep' && !hatching(c, w.now)
    && !c.upset && !c.missed?.alone) // whoever is upset is waiting for you, not playing a part
.sort((a, b) => first(b) - first(a)).slice(0, 6);
  const name = (id?: string) => life.nameOf(id, APPROVED.yourWord), season = seasonNow(w.settings.feel.season, w.now);
  // How they stand with each other, if there is something to say about it: most have known each other for a while.
  const pairs = here.flatMap((c, i) => here.slice(i + 1).map((o) => ({ c, o, close: closeness(life, c.id, o.id) }))).flatMap(({ c, o, close }) => (close >= CLOSE ? [`${c.record.name} and ${o.record.name} are close friends.`] : close < NEW ? [`${c.record.name} and ${o.record.name} hardly know each other yet.`] : []));
  const facts = here.flatMap((c) => {
    const p = c.project, thing = life.held(c);
    return [
      thing ? `${c.record.name} is holding the ${thing.record.name}.` : '',
      doing ? inTheMiddle(life, c) : '',
      hasMadeEnough(w, c) ? `${c.record.name} has made enough for today, and makes nothing more.` : '',
      c.sore ? `${c.record.name} is cross with ${name(c.sore.who)}.` : '',
      missing(c, w.now) > 0.1 ? `${c.record.name} misses ${name(c.misses.at(-1)!.who)}, who said goodbye and left for good.` : '',
      isLonely(c) ? `${c.record.name} feels left alone, because you have not stroked it for a long time.` : '',
      SHOP_WANT && wanted(w, c) ? `${c.record.name} has seen the ${name(c.want!.thing)} in the shop and would love to have it. You can give it.` : '',
      c.wish ? `${c.record.name} would love to have the ${name(c.wish.thing)}, and has asked you for it.` : '',
      p && !p.finished && p.kind === 'gather' ? `${c.record.name} is collecting things.` : '',
      p && !p.finished && p.kind === 'stash' ? `${c.record.name} is hiding the ${name(p.thing)} and hopes nobody noticed.` : '',
    ].filter(Boolean);
  });
  const things = [
    // What somebody holds has to be in it. Of the rest: what was here from the beginning, and the newest things they made.
    ...[...w.things.filter((t) => here.some((c) => c.id === t.heldBy)), ...w.things.filter((t) => inside(t.at) && !t.wrapped && !t.made), ...w.things.filter((t) => inside(t.at) && !t.wrapped && t.made).reverse()].slice(0, 9)
      .map((t) => ({ id: t.id, name: t.record.name, ...(t.at ? { at: t.at } : { heldBy: t.heldBy }), fixed: false })),
    // One present that waits for you: they may look at it, and nobody opens it.
    ...w.things.filter((t) => t.wrapped && inside(t.at)).slice(-1).map((t) => ({ id: t.id, name: 'A present', at: t.at!, fixed: true })),
    ...w.eggs.filter((e) => inside(e.at)).slice(0, 2).map((e) => ({ id: e.id, name: e.of ? `The second egg, in which ${e.of.name} sleeps and changes` : 'The egg', at: e.at, fixed: true })),
    // Whoever writes the scene may let them look at a butterfly, but nobody can put one in their pocket.
    ...w.visitors.filter((v) => !v.going && inside(life.spotOf(v.id))).slice(0, 2).map((v) => ({ id: v.id, name: `A ${v.kind}`, at: life.spotOf(v.id)!, fixed: true })),
  ];
  // Whatever the moment names has to be something that a beat can name.
  const points = [
    ...w.place.points.filter((p) => inside(p.at)).map((p) => ({ id: p.id, text: IN_SEASON[p.id]?.[season] ?? p.text, hide: p.kind === 'hide' })),
    ...(inside(life.snowman) ? [{ id: SNOWMAN, text: 'the snowman by the old tree', hide: false }] : []),
  ];
  const named = new Set([...things, ...points].map((x) => x.id));
  // The names that you gave to what is here, and what you have just said. `mind/` sends them only once you have said yes.
  const visitors = w.visitors.filter((v) => !v.going && inside(life.spotOf(v.id))).map((v) => v.id);
  const names = [...new Set([...things.map((t) => t.id), ...points.map((p) => p.id), ...visitors])].flatMap((id) => (givenName(life, id) ? [{ id, name: givenName(life, id)! }] : [])).slice(0, 40);
  const present = (id?: string) => here.some((c) => c.id === id), heard = fresh?.heard?.filter(present);
  const said = fresh ? { words: fresh.words, ...(present(fresh.to) && { to: fresh.to }), ...(heard?.length && { heard }) } : undefined;
  return {
    ...(names.length && { names }), ...(said && { said }),
    text: ([zone?.roof ? `They are in ${zone.name.replace(/^./, (x) => x.toLowerCase())}, under the ground.` : OUTSIDE[season], ...(zone?.roof ? [] : overhead(w, season)), ...facts, ...pairs].filter(Boolean).join(' ') || 'It is a quiet moment, and nobody has anything special to do.').slice(0, 600),
    hour: Math.min(24, life.hour()),
    cast: here.map((c) => {
      const p = c.project && !c.project.finished ? c.project : null;
      const liked = here.filter((x) => x !== c).map((x) => [x.id, bondOf(w, c, x.id)] as const).filter(([, much]) => much > 0.6).sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        who: c.id, name: c.record.name, note: c.record.note, mind: { ...c.record.mind }, at: at(c), feel: c.feel.until > w.now ? c.feel.is : 'calm', asleep: asleep(c),
        ...(named.has(p?.thing ?? c.dear.thing ?? '') ? { wants: p?.thing ?? c.dear.thing } : {}), ...(liked ? { likes: liked } : {}),
        ...(c.sore && here.some((x) => x.id === c.sore!.who) ? { sore: c.sore.who } : {}),
        ...(p ? { project: { gather: 'collecting things in one place', friend: `showing the world to the ${name(p.thing)}, its friend`, practise: `learning to throw and catch the ${name(p.thing)}`, seat: 'looking for the best place to sit', stash: `keeping the ${name(p.thing)} hidden` }[p.kind] } : {}),
        opinions: c.opinions.map((o) => o.text),
      };
    }),
    things,
    points,
    lately: justBefore(w.recent.filter((e) => (APPROVED.yourWord || (e.kind !== 'owner-touched' && e.kind !== 'owner-said')) && seenThere(life, e, inside)), name, w.now),
  };
}

/** Nobody has stirred for so long; from then on a scene at most so often. */
const IDLE = 60 * MINUTE, IDLE_EVERY = 15 * MINUTE;
/** Comes round every few minutes. A scene is only asked for while you watch, and when somebody is up. */
export function askForScene(life: Life): void {
  const w = life.world;
  life.later({ when: w.now + w.settings.pace.sceneMinutes * MINUTE, kind: 'ask-scene' });
  if (!mayAsk(life) || afterOn(w)) return; // nothing cuts into a big moment
  // A page that stands open on a screen with nobody in front of it would use up the month's money. After an hour without a touch or a
  // movement of the mouse, scenes are asked for much more rarely, until somebody stirs.
  if (w.owner.active !== false) delete w.owner.idleSince;
  else w.owner.idleSince ??= w.now;
  if (w.owner.idleSince !== undefined && w.now - w.owner.idleSince >= IDLE && w.now - (w.owner.askedAt ?? 0) < IDLE_EVERY) return;
  ask(life);
}

/** You have to look for so long before it counts as a visit: a glance costs nothing. */
export const ARRIVAL = 5 * SECOND;
/**
 * The guard on the extra question at a visit, because it costs money. Reloading the page or flicking between apps looks
 * like coming again: after any question so long has to pass, and there are only so many of these in 24 hours.
 */
export const ARRIVAL_GAP = 5 * MINUTE, ARRIVALS_A_DAY = 30;
/**
 * You came a few seconds ago and are still here: a scene is asked for at once, not at the next round, which most visits
 * would not live to see. An answer that was kept from before is played first, and then nothing new is asked (answers.ts).
 */
export function arrived(life: Life, came?: number): void {
  const w = life.world, { owner, now } = w;
  if (owner.came !== came || owner.active === false || life.kept || !mayAsk(life)) return;
  if (afterOn(w) && w.after!.kind !== 'return') return; // a visit still gets its scene, but not into a newcomer's first minutes
  if (now - (owner.askedAt ?? -Infinity) < ARRIVAL_GAP) return;
  const today = (owner.arrivals ?? []).filter((when) => now - when < DAY);
  if (today.length >= ARRIVALS_A_DAY || !ask(life)) return;
  owner.arrivals = [...today, now];
  // The round begins anew, or it might ask again right after this.
  w.later = w.later.filter((l) => l.kind !== 'ask-scene');
  life.later({ when: now + w.settings.pace.sceneMinutes * MINUTE, kind: 'ask-scene' });
}

function mayAsk(life: Life): boolean {
  const w = life.world;
  // One question at a time, and none while an answer still waits to be played.
  return !!life.onScene && w.owner.watching && !w.playing && !w.farewell && !w.opening && !wishComesTrue(w) && !ceremonyOn(w) && !life.night && !life.question && !life.kept;
}
/** So long whoever heard your line has for showing it, before a scene that hears it begins. A model takes longer anyway. */
export const REACTS = 4 * SECOND;
/** For your line: it counts as one of the questions of a visit, but does not wait for the gap between two. */
export function askSaid(life: Life): boolean {
  const w = life.world, { owner, now } = w;
  if (!mayAsk(life) || afterOn(w)) return false;
  // It is asked about the part of the place where the one spoken to is, wherever you look.
  const to = life.creature(w.said?.to ?? w.said?.heard?.[0]);
  const area = to ? areaAt(w.place, whereNow(to, now).at.x)?.id : areaForScene(life);
  const today = (owner.arrivals ?? []).filter((when) => now - when < DAY);
  if (today.length >= ARRIVALS_A_DAY || !ask(life, area)) return false;
  owner.arrivals = [...today, now];
  w.later = w.later.filter((l) => l.kind !== 'ask-scene');
  life.later({ when: now + w.settings.pace.sceneMinutes * MINUTE, kind: 'ask-scene' });
  return true;
}
/** True if a question went out. Nobody up: a scene somewhere else would not be seen. */
function ask(life: Life, area = areaForScene(life)): boolean {
  const situation = situationNow(life, area), up = (id: string) => { const c = life.creature(id)!; return !asleep(c) && !c.missed; };
  if (!situation.cast.some((c) => up(c.who))) return false;
  life.world.owner.askedAt = life.world.now;
  life.onScene!(situation);
  return true;
}

/**
 * Takes what was written. It is read again against this very moment, because a model needs time to answer.
 * `from` owner: the party of a goodbye. `away`: nobody watches, and it becomes a story.
 */
export function startScene(life: Life, written: unknown, { from = 'world', away = false, area = areaForScene(life) }: { from?: 'world' | 'owner'; away?: boolean; area?: string } = {}): { ok: true } | { ok: false; problems: string[] } {
  const w = life.world;
  if (w.playing || (w.farewell && from === 'world')) return { ok: false, problems: ['something else is being played'] };
  if (w.opening) return { ok: false, problems: ['an egg is opening, and everybody is watching'] };
  if (ceremonyOn(w)) return { ok: false, problems: ['a room is being opened, and everybody is watching'] };
  if (from === 'world' && wishComesTrue(w)) return { ok: false, problems: ['somebody is opening a present'] };
  const situation = situationNow(life, area);
  if (!situation.cast.length) return { ok: false, problems: ['nobody is there'] };
  const read = readScene(written, situation);
  if (!read.ok) return read;
  const { scene } = read;
  const isHere = (id?: string) => situation.cast.some((c) => c.who === id);
  const cast = [...new Set(scene.beats.flatMap((b) => [b.who, b.to, w.things.find((t) => t.id === b.to)?.heldBy]))].filter((x) => x !== undefined && isHere(x)) as string[];
  const number = ++w.count.scene;
  const because = life.note({ kind: 'scene-began', from, who: scene.beats[0].who, scene: number });
  const answers = from === 'world' && !away && situation.said ? w.said : undefined;
  const begins = answers && answers.at + REACTS > w.now ? answers.at + REACTS : undefined;
  if (answers?.asked) delete w.said; // it has been heard
  const mine = mayRepeat(w);
  if (mine) hush(w, 'scenes', number);
  w.playing = { number, scene, next: 0, cast, because, tries: 0, area, ...(mine && { mine }), ...(begins && { begins }), ...(away && { away: { began: w.now, before: lying(w), moved: [] } }) };
  if (!begins) takesOver(life, cast);
  w.playing.told = telling(life, w.playing, read.seconds, from === 'owner' && !!w.farewell ? 'farewell' : undefined);
  life.tell({ kind: 'scene', ...w.playing.told });
  life.later({ when: begins ?? w.now, kind: 'beat' });
  return { ok: true };
}
/** The story has them now: whatever each had in mind is dropped. */
function takesOver(life: Life, cast: string[]): void {
  for (const id of cast) {
    const c = life.creature(id);
    if (!c) continue;
    calmed(life, c);
    Object.assign(c, { plan: null, owed: null });
  }
}

/**
 * After the last beat the cast keeps the end of it for a while: who sulks goes on sulking, two who hugged stay sitting
 * together, who won something looks after it. Read from the last beats. Then each settles or moves on (pace.ts), and the
 * next scene is counted from here.
 */
function keepsTheEnd(life: Life, p: NonNullable<Life['world']['playing']>): void {
  const w = life.world, { luck, now } = w, calm = Math.min(1.3, calmness(w));
  let longest = 0;
  for (const id of p.cast) {
    const c = life.creature(id);
    if (!c || asleep(c) || c.carried) continue;
    const mine = p.scene.beats.findLast((b) => b.who === id), done = p.scene.beats.findLast((b) => b.to === id);
    // Empty-handed and given nothing: whoever traded or got something is not left sitting sad.
    const robbed = life.held(c) || p.scene.beats.some((b) => b.do === 'give' && b.to === id) ? undefined : p.scene.beats.findLast((b) => b.do === 'take' && life.held(life.creature(b.who)!)?.id === b.to && b.who !== id && p.scene.beats.some((x) => x.who === id && x.to === b.to));
    const hold = between(luck, 30, 90) * calm, v = (to: string | undefined) => (to && life.creature(to) ? to : undefined);
    const partner = v(mine?.to) ?? v(done?.who);
    const steps: Step[] = mine?.do === 'sulk' ? [{ do: 'sulk', to: v(mine.to), stay: hold }]
      : mine?.do === 'guard' ? [{ do: 'guard', to: mine.to, stay: hold }]
      : robbed ? [{ do: 'sit', stay: hold / 2, feel: 'sad' }, { do: 'look', to: robbed.who, how: 'secretly', stay: hold / 2 }]
      : partner ? [{ do: 'sit', stay: hold / 2 }, { do: 'look', to: partner, stay: hold / 2 }]
      : [{ do: 'wait', stay: hold }];
    c.plan = { idea: 'after a scene', steps, about: partner ?? life.held(c)?.id, till: now + hold * SECOND };
    longest = Math.max(longest, hold);
  }
  w.later = w.later.filter((l) => l.kind !== 'ask-scene');
  life.later({ when: now + longest * SECOND + w.settings.pace.sceneMinutes * MINUTE, kind: 'ask-scene' });
}

/** What the page is told as a scene begins: who is in it, where, and the line of what is going on. */
function telling(life: Life, p: Playing, seconds: number, big?: SceneNow['big']): SceneNow {
  const w = life.world, at = p.cast.map((id) => whereNow(life.creature(id)!, w.now).at.x);
  // The name of the owner is never in the news as it is: a sign stands for it until it goes to their own page (called.ts).
  const line = p.scene.upto && hide(p.scene.upto, w.called).slice(0, 90).trim();
  return {
    scene: p.number, cast: p.cast, ...(p.area && { area: p.area }), at: { x: Math.round((at.reduce((a, b) => a + b, 0) / Math.max(1, at.length)) * 100) / 100 },
    ...(line && { upto: line }), ends: Math.round(w.now + ((seconds * 0.7) / w.settings.feel.speed) * SECOND), ...(big && { big }),
  };
}

/** The next beat, together with those that happen at the same moment. */
export function playBeat(life: Life): void {
  const w = life.world, p = w.playing;
  if (!p) return;
  const again = (when: number) => life.later({ when: Math.max(when, w.now + 50), kind: 'beat' });
  const { beats } = p.scene;
  if (p.begins) {
    if (w.now < p.begins) return again(p.begins);
    delete p.begins;
    takesOver(life, p.cast);
  }
  // Somebody in it answers what you typed (talk.ts): the scene waits, and the others look at it, until it has said it.
  const aside = p.cast.map((id) => life.creature(id)).find((c) => c && answering(c));
  if (aside) {
    for (const id of p.cast) lookOn(life, life.creature(id)!, aside, w.now + 2 * SECOND);
    return again(w.now + 400);
  }
  const scared = fright(life, p);
  if (scared !== null) return again(scared);
  if (p.next >= beats.length) return endScene(life, true);

  let end = p.next + 1;
  while (end < beats.length && beats[end].with) end++;
  const now = beats.slice(p.next, end);
  // Everybody it takes finishes what they are doing first.
  const involved = now.flatMap((b) => [life.creature(b.who), life.creature(b.to ?? undefined), life.creature(life.thing(b.to)?.heldBy)]).filter((c) => c !== undefined);
  const busy = Math.max(...involved.map((c) => (w.now < actOver(c) ? actOver(c) : 0)));
  p.waiting = busy > w.now;
  if (p.waiting) return again(busy + 50);

  const moment = new Moment(situationNow(life, p.area));
  let last = w.now;
  const spoke: string[] = [];
  for (const [i, beat] of now.entries()) {
    const c = life.creature(beat.who)!, has = life.held(c);
    // Half a minute went by while a model was thinking, and somebody has picked something up: down with it first.
    if (i === 0 && beat.do === 'take' && has && has.id !== beat.to && p.tries++ < 6 && perform(life, c, { do: 'put' }, 'scene', p.because) === 'done') return again(c.act!.ends + 50);
    if (moment.problem(beat)) continue; // it was possible when the scene was written, and is not any more
    const went = perform(life, c, asStep(beat.do === 'say' && beat.words ? { ...beat, words: sayNames(life, c, beat.words) } : beat), 'scene', p.because);
    if (went === 'later' && i === 0 && p.tries++ < 6) return again(c.act!.ends + 50);
    if (went !== 'done') continue;
    moment.apply(beat);
    if (c.act!.words) spoke.push(c.id);
    last = Math.max(last, c.act!.ends);
  }
  p.tries = 0;
  p.last = p.next; // if you hold somebody up, this is where it goes on
  p.next = end;
  heardByTheStone(life, p, spoke);
  for (const id of p.cast) lookOn(life, life.creature(id)!, life.creature(now[0].who)!, last);
  again(last + 250);
}
function asStep({ who, with: together, ...step }: Beat): Step {
  void who, together;
  return step;
}
/** Who is in the scene but has no part in this beat turns to the one who has. */
function lookOn(life: Life, c: Creature, to: Creature, until: number): void {
  const { now } = life.world;
  if (c === to || asleep(c) || c.carried || walking(c, now) || (c.act && c.act.ends > now) || until - now < 1500 || (c.act && ['guard', 'hide', 'sulk'].includes(c.act.do))) return;
  const x = whereNow(to, now).at.x - whereNow(c, now).at.x;
  begin(life, c, { do: 'attend', to: to.id, takes: (until - now) / SECOND, faces: x < 0 ? 'left' : 'right' });
}

export function endScene(life: Life, works: boolean, because?: number): void {
  const w = life.world, p = w.playing;
  if (!p) return;
  w.playing = null;
  w.later = w.later.filter((l) => l.kind !== 'beat');
  life.tell({ kind: 'scene-over', scene: p.number });
  life.note({ kind: 'scene-ended', from: works ? 'scene' : 'owner', works, scene: p.number, because: because ?? p.because });
  for (const id of p.cast) {
    const c = life.creature(id);
    if (c) c.freeAt = Math.max(w.now + 1500, (c.act?.ends ?? 0) + 800);
  }
  if (!works) return;
  if (p.away) keepStory(life, p.scene, p.number, p.away);
  if (calmness(w) && !w.farewell) keepsTheEnd(life, p);
  for (const l of p.scene.leaves) {
    const c = life.creature(l.who);
    if (!c) continue;
    c.opinions = [...c.opinions.filter((o) => o.text !== l.opinion && w.now - o.since < 30 * DAY), { text: l.opinion, since: w.now }].slice(-10);
  }
}
