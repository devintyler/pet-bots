// Where every setting has its place in the chest of drawers, and what it is called there. The limits, the steps and what a setting
// starts at are not here: they come from shared/settings.ts. A setting that is new there and has no place yet fails the test beside this.
import type { Dress } from '../settings-form.ts';

const days = (n: number) => (n === 1 ? '1 day' : `${n} days`), percent = (n: number) => `${Math.round(n * 100)} %`, hearts = (n: number) => `${n} hearts`;
const hour = (n: number) => { const m = Math.round((n % 24) * 60); return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`; };
const dollars = (n: number) => `$${n % 1 ? n.toFixed(2) : n}`, minutes = (n: number) => (n === 1 ? '1 minute' : `${n} minutes`);
const role = {
  use: { label: 'Asked first' }, backup: { label: 'Takes over when the first fails' }, tries: { label: 'Bad answers before a job moves on' },
  badJobs: { label: 'A bad spell is this many jobs passed on…' }, ofLast: { label: '…out of this many' },
  restMinutes: { label: 'How long it then rests', say: (n: number) => (n < 120 ? minutes(n) : `${Number((n / 60).toFixed(1))} hours`) },
};
const roleOf = (job: string): Record<string, Dress> => Object.fromEntries(Object.entries(role).map(([key, dress]) => [`models.${job}.${key}`, dress]));

export const DRESS: Record<string, Dress> = {
  'feel.view': { label: 'Who moves the view', about: { yours: 'It stays where you leave it.', 'big-moments': 'It goes to what should not be missed.', 'sitting-back': 'It wanders by itself, to whoever does the most.' } },
  'feel.near': { label: 'When it follows somebody', say: () => '', ends: ['close', 'far back'] },
  'feel.storyLine': { label: 'A line at the bottom says what is going on' },
  'feel.seeThrough': { label: 'What stands in front of somebody turns see-through' },
  'feel.blur': { label: 'Blur of what is near and far', say: percent },
  'feel.speed': { label: 'Speed of everything that moves', ends: ['dreamy', 'lively'] },
  'feel.softness': { label: 'Softness of bodies', say: percent },
  'feel.springiness': { label: 'Springiness of ears and tails', say: percent },
  'feel.turn': { label: 'How they turn round', words: { card: 'Like a card', round: 'The face rolls round' } },
  'feel.follow': { label: 'What follows the thing they look at', words: { record: 'As each was made', face: 'The whole face', pupils: 'Only the pupils', nothing: 'Nothing' } },
  'feel.season': { label: 'Season outside', words: { real: 'As the calendar', spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' } },
  'world.nightFrom': { label: 'Night begins', say: hour },
  'world.nightTo': { label: 'Night ends', say: hour },
  'world.weather': { label: 'Weather', note: 'Rain, snow and gusts of wind now and then.' },
  'world.creatures': { label: 'How many may live here' },
  'pace.sceneMinutes': { label: 'Time between two scenes', say: minutes },
  'pace.calm': { label: 'How long they stay with what they do', say: percent, ends: ['restless', 'calm'] },
  'pace.talk': { label: 'How much they talk', say: percent },
  'world.awayDays': { label: 'It goes on without you for', say: days, note: 'After that everyone sleeps until you are back.' },
  'world.growing': { label: 'Growing up', note: 'Small changes from how each one lives. Off: everybody is as they hatched.' },
  'world.callsYou': { label: 'What they call you', note: 'It may stay empty. The models that write are told it too.' },
  'world.saying': { label: 'Lines you may say to them in a day', say: (n) => (n ? String(n) : 'off'), note: 'What you say goes to the companies whose models write the scenes.' },
  'world.eggDays': { label: 'Between two found eggs, about', say: days },
  'world.eggHours': { label: 'Before a new one can be opened', say: (n) => (n ? `${n} hours` : 'at once'), note: 'The first three can be opened at once.' },
  'forms.afterDays': { label: 'At home before its first, about', say: days },
  'forms.hearts': { label: 'Hearts with you before one', say: hearts },
  'forms.apartDays': { label: 'Between two, in the whole home', say: days },
  'forms.againDays': { label: 'Before the same one has another', say: days },
  'forms.pairHearts': { label: 'Hearts between them before they match', say: hearts },
  'forms.pairApartDays': { label: 'Between two matching pairs', say: days },
  'forms.pairLasts': { label: 'They match for about', say: days },
  'money.perMonth': { label: 'In a month, all models together', say: dollars },
  'money.perDay': { label: 'In a day', say: dollars },
  'money.perCreature': { label: 'For one new creature or change', say: dollars },
  'money.paused': { label: 'Pause all model calls' },
  'world.sparks': { label: 'Pay with sparks' },
  ...roleOf('scenes'), ...roleOf('nights'), ...roleOf('creatures'),
};

/** In the order in which they stand in a drawer; a list with a name is folded away in it. */
export type Block = readonly string[] | { fold: string; hint: string; about?: string; paths: readonly string[] };
export const DRAWERS = {
  watch: [['feel.view', 'feel.near', 'feel.storyLine', 'feel.seeThrough', 'feel.blur']],
  move: [['feel.speed', 'feel.softness', 'feel.springiness', 'feel.turn', 'feel.follow']],
  sky: [['world.nightFrom', 'world.nightTo', 'feel.season', 'world.weather']],
  days: [['world.creatures', 'pace.sceneMinutes', 'pace.calm', 'pace.talk', 'world.awayDays', 'world.growing']],
  you: [['world.callsYou', 'world.saying']],
  eggs: [
    { fold: 'Found eggs', hint: 'a new creature', paths: ['world.eggDays', 'world.eggHours'] },
    { fold: 'Second eggs', hint: 'somebody changes', about: 'Opus draws every change, for about 30 to 40 cents. The limits under Money hold for them too. They happen only if the home was started with “--paid forms”.', paths: ['forms.afterDays', 'forms.hearts', 'forms.apartDays', 'forms.againDays'] },
    { fold: 'Two who match', hint: 'best friends', paths: ['forms.pairHearts', 'forms.pairApartDays', 'forms.pairLasts'] },
  ],
  money: [['money.perMonth', 'money.perDay', 'money.perCreature', 'money.paused']],
} as const satisfies Record<string, readonly Block[]>;
/** Not in a drawer: the quick one on top, the jobs under "Who writes", and one that nothing uses any more. */
export const ELSEWHERE = ['world.sparks', 'models.scenes', 'models.nights', 'models.creatures', 'feel.volume'] as const;
