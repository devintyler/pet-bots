// The adjustable settings, with their limits, what they start at, and a line for the admin panel. The panel can be built
// from this file: every setting carries its kind, its limits (`is`) and its text (`about`).
//
// Not here, on purpose: keys, exact model names and prices (they are in `mind/`), and the limits that protect the drawing
// and the saved data.
import { about, also, check, nameOrNothing, number, object, oneOf, whole, yesNo } from './check.ts';
import type { Result, Typed } from './check.ts';
import { SEASON_WISHES } from './season.ts';

/** Short names. Which exact version is meant, and what it costs, is known in one place: `mind/`. */
export const MODELS = ['haiku', 'deepseek', 'opus'] as const;
export type ModelName = (typeof MODELS)[number];

/**
 * Which model does a job, and who takes over when it cannot.
 *
 * "DeepSeek, with Haiku as the backup" is written: { "use": "deepseek", "backup": "haiku" }. It works in two steps.
 *
 * 1. One job. Ask `use`. An answer counts as bad if it does not come (down, too slow, refused) or if the checker refuses
 *    it (for a scene: `readScene` says no). After `tries` bad answers the job goes to `backup`, which also gets `tries`.
 *    If that fails too, nothing is made: habits carry on, and nobody watching sees an error.
 * 2. A bad spell. If `badJobs` of the last `ofLast` jobs had to go to the backup, `use` rests: for `restMinutes` every
 *    job goes straight to the backup. Then `use` is asked again, with a clean slate.
 *
 * Money is not a reason to switch. If the budget is reached or calls are paused, nobody is asked, the backup included.
 * Code cannot tell a dull scene from a good one: if a model writes dull ones, the owner swaps `use` and `backup` here.
 */
const role = (use: ModelName, backup: ModelName | 'nobody') =>
  also(
    object({
      use: about('Asked first', oneOf(MODELS, use)),
      backup: about('Takes over when the first fails', oneOf([...MODELS, 'nobody'], backup)),
      tries: about('Bad answers before the job moves on', whole(1, 3, 2)),
      badJobs: about('A bad spell is this many jobs passed on…', whole(1, 20, 3)),
      ofLast: about('…out of this many', whole(1, 50, 10)),
      restMinutes: about('How long it then rests', whole(5, 1440, 60)),
    }),
    (r, problem) => {
      if (r.use === r.backup) problem('the backup is the same model');
      if (r.badJobs > r.ofLast) problem('badJobs cannot be more than ofLast');
    },
  );

/** How it all moves and sounds. This is the part that every open page gets. */
export const FeelSettings = object({
  speed: about('Speed of everything that moves', number(0.4, 1.3, 0.7)),
  turn: about('Turning around: a card flip, or the face rolls round', oneOf(['card', 'round'], 'card')),
  follow: about('What follows what they look at; "record" = as each creature is made', oneOf(['record', 'face', 'pupils', 'nothing'], 'record')),
  softness: about('Softness of bodies', number(0, 1.6, 1)),
  springiness: about('Springiness of ears and tails', number(0, 1, 0.35)),
  blur: about('Blur of near and far', number(0, 1, 0.15)),
  season: about('Season outside; "real" follows the calendar', oneOf(SEASON_WISHES, 'real')),
  volume: about('Sound volume', number(0, 1, 1)),
  music: about('Music volume, under the sound volume; 0 is none', number(0, 1, 0.4)),
  near: about('How near the view comes when it follows', number(4, 14, 9)), // the smaller, the nearer
  storyLine: about('A line at the bottom says what is going on', yesNo(true)),
  view: about('Who moves the view; "big moments" = it goes to what should not be missed', oneOf(['yours', 'big-moments', 'sitting-back'], 'big-moments')),
  seeThrough: about('Scenery in front of somebody turns see-through', yesNo(true)),
});
export type FeelSettings = Typed<typeof FeelSettings>;

export const Settings = also(
  object({
    money: object({
      perMonth: about('Dollars a month for all models together', number(0, 100, 30)),
      perDay: about('Dollars a day', number(0, 20, 3)),
      perCreature: about('Dollars for one new creature or transformation', number(0, 5, 1)),
      paused: about('Pause all model calls', yesNo(false)),
    }),
    models: object({
      scenes: about('Everyday scenes', role('deepseek', 'haiku')),
      nights: about('Looking back at night', role('haiku', 'deepseek')),
      creatures: about('New creatures and transformations', role('opus', 'nobody')), // must be able to look at pictures
    }),
    world: object({
      // Private: it stays in the saved world, and only the owner's own pages and the models get to see it.
      callsYou: about('What they call you. It may stay empty. The models are told it too', nameOrNothing(20)),
      saying: about('Lines you may say to them in a day; 0 switches it off. Your words go to the companies whose models write the scenes', whole(0, 20, 5)),
      creatures: about('Creatures at home', whole(1, 12, 3)),
      awayDays: about('Days it goes on without you before everyone sleeps', whole(0, 14, 3)),
      nightFrom: about('Night begins (hour)', number(0, 24, 23)),
      nightTo: about('Night ends (hour)', number(0, 24, 7)),
      eggDays: about('Days between found eggs, about', number(1, 60, 7)),
      eggHours: about('Hours a new egg takes before it can be opened (the first three take none)', number(0, 96, 24)),
      weather: about('Rain, snow and gusts of wind now and then', yesNo(true)),
      sparks: about('Sparks: the shop costs some. Off: everything in it is free, and the ones you have are kept', yesNo(true)),
      growing: about('Growing up: small changes from how each one lives. Off: everybody is as they hatched', yesNo(true)),
    }),
    forms: object({
      afterDays: about('Days at home before a first second egg, about', number(1, 60, 7)),
      hearts: about('Hearts with you before a second egg', number(0.5, 5, 3)),
      apartDays: about('Days between two second eggs, for the whole home', number(1, 60, 3)),
      againDays: about('Days before the same one can have another', number(2, 120, 10)),
      pairHearts: about('Hearts between two best friends before they match', number(1, 5, 2.5)),
      pairApartDays: about('Days between two matching pairs', number(1, 60, 4)),
      pairLasts: about('Days for which two match, about', number(0.5, 14, 3)),
    }),
    pace: object({
      sceneMinutes: about('Minutes between scenes', number(0.5, 60, 6)),
      calm: about('How long they stay with what they are doing', number(0, 1, 0.6)), // 0: as before there was such a setting
      talk: about('How much they talk', number(0, 1, 0.5)),
    }),
    feel: FeelSettings,
  }),
  (s, problem) => {
    if (s.money.perDay > s.money.perMonth) problem('money.perDay is more than money.perMonth');
    if (s.world.nightFrom === s.world.nightTo) problem('the night begins and ends at the same hour');
  },
);
export type Settings = Typed<typeof Settings>;

export function startingSettings(): Settings {
  const r = check(Settings, {});
  if (!r.ok) throw new Error(r.problems.join('\n'));
  return r.value;
}

/** Gives new settings with one of them changed, such as `money.perMonth`; or says why that is not possible. */
export function changeSetting(settings: Settings, path: string, to: unknown): Result<Settings> {
  const next = structuredClone(settings);
  const keys = path.split('.');
  const last = keys.pop()!;
  let group: any = next;
  for (const key of keys) group = group && Object.hasOwn(group, key) ? group[key] : undefined;
  if (typeof group !== 'object' || !Object.hasOwn(group, last)) return { ok: false, problems: [`there is no setting ${path}`] };
  group[last] = to;
  return check(Settings, next);
}
