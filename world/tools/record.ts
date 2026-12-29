// Saves a real piece of life as a `Recording`, for building the page without a server.
//
//   node world/tools/record.ts FILE --about "Ten minutes of ..." [--minutes 10] [--seed 1] [--hour 10] [--with selvedge] [--dice]
//   ... --egg thunderpuff        an egg lies in the nest, and is tapped after eight seconds
//   ... --goodbye beware         you say goodbye to somebody after four seconds
//   ... --area cave              everybody begins in the cave, and that is where you look
//   ... --forms                 thunderpuff goes through a second egg (a day of it in half a minute), and then steepwell and selvedge match.
//                               The looks are the ones in shared/examples/wardrobes/
//   ... --match                 only steepwell and selvedge, who match
//   ... --after 300              begins five minutes into its life
//   ... --calm 0                 as the home was before there was a `pace.calm`: for a before and an after
//   ... --moment touch          everybody near the middle of the glade, and one after the other: a branch, the blossom, the
//                               lamp, the bush, the puddle, the round door, a gust
//   ... --moment jealous        you stroke one for half a minute: the others come between, and go back and forth between
//                               trying to be seen and sulking. After two minutes you stroke one of them
//   ... --moment fell-out       one is shoved roughly by a friend, comes to you about it, and after a while you stroke it
//   ... --moment left-alone     you come back after a whole day: one has felt it. After a while you stroke it
//   ... --moment names          somebody brings what it has made and asks for a name, you give it; you name the willow too
//   ... --moment said           you say a line to one, and a scene answers it (with --dice)
//   ... --moment all            you say a line to all on your screen, and a scene answers it (with --dice)
//   ... --moment wind           everybody stands about, two near and one asleep farther on, and you make a gust
//   ... --moment want           at the shop it sees a thing that it would love to have, and says so; you buy it and give it
//   ... --moment growing        a new egg lies in the nest, grows for twenty seconds, is ready, and is tapped
//   ... --grown                  begins after sixteen days with you, so that somebody has grown and you are shown it
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { must } from '../../shared/check.ts';
import { Wardrobe } from '../../shared/forms.ts';
import { Recording } from '../../shared/messages.ts';
import { loadCreature, makeLife } from '../begin.ts';
import { setBond } from '../bonds.ts';
import { OWNER } from '../../shared/together.ts';
import { rollScene } from '../dice/roll.ts';
import { openEgg, tendNest } from '../eggs.ts';
import { sayGoodbye } from '../farewell.ts';
import { tendForms, tryForm } from '../forms.ts';
import type { Drawer } from '../forms.ts';
import { giveThing, letGoOf, ownerWatches, pet } from '../owner.ts';
import { buy } from '../shop.ts';
import { IDEAS, View } from '../ideas.ts';
import { beginWant } from '../wants.ts';
import { perform } from '../acts.ts';
import { walking } from '../life.ts';
import { giveName } from '../names.ts';
import { say } from '../saying.ts';
import { gust, touch } from '../touched.ts';
import { advance } from '../run.ts';
import { startScene } from '../scenes.ts';
import { DAY, MINUTE, SECOND, somewhere } from '../state.ts';
import { areaAt } from '../../shared/place.ts';
import { freeSpot } from '../walk.ts';
import { welcome } from '../welcome.ts';

const { values: ask, positionals: [file] } = parseArgs({
  allowPositionals: true,
  options: { area: { type: 'string' }, about: { type: 'string' }, minutes: { type: 'string', default: '10' }, seed: { type: 'string', default: '1' }, hour: { type: 'string', default: '10' }, place: { type: 'string', default: 'home/places/glade-deep.json' }, with: { type: 'string', multiple: true, default: [] }, dice: { type: 'boolean', default: false }, forms: { type: 'boolean', default: false }, grown: { type: 'boolean', default: false }, match: { type: 'boolean', default: false }, egg: { type: 'string' }, goodbye: { type: 'string' }, after: { type: 'string', default: '0' }, calm: { type: 'string' }, moment: { type: 'string' } },
});
if (!file || !ask.about) {
  console.error('usage: node world/tools/record.ts FILE --about "What it shows"');
  process.exit(2);
}
const life = makeLife({ now: Date.UTC(2027, 0, 1, Number(ask.hour)), seed: Number(ask.seed), place: ask.place, creatures: ['steepwell', ...ask.with!] });
const w = life.world;
if (ask.calm !== undefined) Object.assign(w.settings.pace, { calm: Number(ask.calm), ...(Number(ask.calm) === 0 && { sceneMinutes: 3 }) });
if (ask.dice) life.onScene = (situation) => void startScene(life, rollScene(situation, w.count.scene + 1));
ownerWatches(life, true, ask.area);
if (ask.area) for (const c of w.creatures) c.at = freeSpot(w.place, somewhere(w, w.place.points.filter((p) => areaAt(w.place, p.at.x)?.id === ask.area)[0].at.x), w.creatures.map((o) => ({ ...o.at, r: 0.7, flat: 2 })));
if (ask.egg) {
  const creature = loadCreature(ask.egg);
  w.settings.world.creatures = Math.max(w.settings.world.creatures, w.creatures.length + 1);
  w.nest = { egg: { id: 'egg-1', creature }, given: [creature.id], foundAt: w.now, hatchedAt: null, stretch: 1 };
  tendNest(life, () => []);
  life.news = [];
}
if (ask.grown) {
  for (const a of w.creatures) for (const b of w.creatures) if (a !== b) setBond(w, a, b.id, 0.9);
  for (let day = 0; day < 16; day++) {
    for (const c of w.creatures) for (let i = 0; i < 6; i++) pet(life, c.id);
    advance(life, w.now + 5 * MINUTE);
    ownerWatches(life, false);
    advance(life, w.now + DAY - 5 * MINUTE);
    ownerWatches(life, true, ask.area);
  }
}
// The new moments of round 2 start with everybody standing together near the front, so that one sees it.
if (ask.moment) {
  // No scene of your visit meanwhile: it would be in the way of what is to be seen.
  const scenes = life.onScene;
  life.onScene = null;
  advance(life, w.now + 30 * SECOND);
  life.onScene = scenes;
  w.creatures.forEach((c, i) => Object.assign(c, { at: { patch: 'glade', x: -1.4 + i * 1.5, z: 0.7 }, act: null, plan: null, stance: 'stand', freeAt: w.now + 2000 + i * 700 }));
}
// Upset and wanting you (upset.ts): everybody has a heart for you.
if (['jealous', 'fell-out', 'left-alone'].includes(ask.moment ?? '')) for (const c of w.creatures) setBond(w, c, OWNER, 0.45);
if (ask.moment === 'left-alone') {
  setBond(w, w.creatures.at(-1)!, OWNER, 0.7); // the fondest one is who feels it
  ownerWatches(life, false);
  advance(life, w.now + DAY);
  // Everybody where it can be seen, and you look at the glade.
  w.creatures.forEach((c, i) => Object.assign(c, { at: { patch: 'glade', x: -1.4 + i * 1.5, z: 0.7 }, act: null, plan: null }));
  ownerWatches(life, true, 'glade');
}
// Life before the recording begins, for instance until something worth seeing is near.
advance(life, w.now + Number(ask.after) * SECOND);
life.news = [];
const first = welcome(life, 'page-1', 'act');
w.count.news = first.number;
const until = w.now + Number(ask.minutes) * MINUTE;
if (ask.egg) {
  advance(life, w.now + 8 * SECOND);
  openEgg(life, 'egg-1');
}
if (ask.goodbye) {
  advance(life, w.now + 4 * SECOND);
  sayGoodbye(life, ask.goodbye);
}
if (ask.forms || ask.match) {
  // Looks that were drawn and looked at long ago, instead of a model.
  const drawer: Drawer = {
    tend: ({ who }) => ({ state: 'ready', forms: who.map((name) => {
      const { id, record } = must(Wardrobe, JSON.parse(fs.readFileSync(new URL(`../../shared/examples/wardrobes/${name}.json`, import.meta.url), 'utf8')), name).forms.at(-1)!;
      return { id, record, looked: { by: 'session' as const, at: 1_797_940_800_000 } };
    }) }),
  };
  const goOn = (done: () => unknown) => {
    for (const end = w.now + 5 * MINUTE; !done(); tendForms(life, drawer)) {
      if (w.now > end) throw new Error('it does not go on');
      advance(life, w.now + 250);
    }
  };
  if (ask.forms) {
    tryForm(life, 'thunderpuff', undefined, true);
    goOn(() => w.forms?.wrapped);
    w.forms!.wrapped!.ready = w.now + 25 * SECOND;
    w.later = w.later.filter((l) => l.kind !== 'forms'); // it is planned anew, for that moment
    goOn(() => w.now > w.forms!.wrapped!.ready + 6 * SECOND);
    openEgg(life, w.forms!.wrapped!.egg);
    goOn(() => life.creature('thunderpuff') && !w.opening);
    advance(life, w.now + 20 * SECOND);
  } else advance(life, w.now + 8 * SECOND);
  setBond(w, life.creature('steepwell')!, 'selvedge', 0.85);
  tryForm(life, 'steepwell', 'selvedge', true);
  goOn(() => w.forms?.pair && !w.forms.matching);
}
const wait = (seconds: number) => advance(life, w.now + seconds * SECOND);
const [first_, second] = w.creatures;
/** Your hand on it for a few seconds, and what follows. */
function stroked(who: string): void {
  pet(life, who);
  wait(3);
  letGoOf(life, who);
  wait(20);
}
if (ask.moment === 'touch') {
  // Whoever is to answer is brought near first; a page shows that as a step.
  for (const id of ['willow', 'moss-bed', 'lamp-post', 'bush', 'puddle', 'loft']) {
    const c = w.creatures[w.count.act % w.creatures.length], point = w.place.points.find((p) => p.id === id)!;
    perform(life, c, { do: 'go', at: freeSpot(w.place, { patch: 'glade', x: point.at.x + 0.7, z: 0.6 }, []), how: 'hurried' }, 'habit');
    c.plan = null;
    while (walking(c, w.now)) wait(1);
    wait(2);
    touch(life, id);
    wait(9);
  }
  gust(life, -2, 2);
  wait(10);
} else if (ask.moment === 'jealous') {
  for (let t = 0; t < 12; t++) {
    pet(life, first_.id);
    wait(2.5);
  }
  letGoOf(life, first_.id);
  wait(100);
  stroked(second.id);
} else if (ask.moment === 'fell-out') {
  const shoved = perform(life, first_, { do: 'bump', to: second.id, how: 'rough' }, 'habit');
  if (shoved !== 'done') throw new Error(`the shove: ${shoved}`);
  wait(100);
  if (!second.upset) throw new Error('nobody is upset');
  stroked(second.id);
} else if (ask.moment === 'left-alone') {
  wait(100);
  stroked(w.creatures.at(-1)!.id);
} else if (ask.moment === 'names') {
  const plum = life.thing('plum')!;
  Object.assign(plum, { at: undefined, heldBy: first_.id });
  life.tellThing(plum);
  w.toName = { who: first_.id, thing: 'plum', at: w.now };
  first_.freeAt = w.now;
  wait(20);
  giveName(life, 'plum', 'Gustav');
  wait(5);
  giveName(life, 'willow', 'the curtain');
  wait(20);
} else if (ask.moment === 'wind') {
  Object.assign(w.creatures.at(-1)!, { stance: 'sleep', freeAt: w.now + DAY });
  w.later = [];
  wait(2);
  gust(life, -2.5, 2.5);
  wait(20);
} else if (ask.moment === 'growing') {
  w.nest = { egg: { id: 'egg-4', creature: loadCreature('thunderpuff') }, given: ['a', 'b', 'c', 'thunderpuff'], foundAt: w.now, hatchedAt: null, stretch: 1 };
  w.settings.world.creatures = w.creatures.length + 1;
  w.incubating = { egg: 'egg-4', since: w.now, about: w.now + 20 * SECOND };
  for (let i = 0; i < 24; i++) {
    tendNest(life, () => []);
    wait(1);
  }
  openEgg(life, 'egg-4');
  wait(30);
} else if (ask.moment === 'want') {
  w.shop.has = 100;
  const thing = w.shop.goods.find((g) => g.kind === 'odd')!.thing;
  beginWant(life, first_, thing);
  Object.assign(first_, { lastTime: {}, plan: { idea: 'still wants', steps: IDEAS['still wants'].steps(new View(life, first_))! }, freeAt: w.now });
  wait(25);
  const bought = buy(life, thing);
  if (!bought.ok) throw new Error(bought.why);
  wait(3);
  const given = giveThing(life, thing, first_.id);
  if (!given.ok) throw new Error(given.why);
  wait(60);
} else if (ask.moment === 'all') {
  const answer = say(life, 'what a day', undefined, w.creatures.map((c) => c.id));
  if (!answer.ok) throw new Error(answer.why);
  wait(30);
} else if (ask.moment === 'said') {
  life.thing('plum')!.at = { patch: 'glade', x: 3, z: 0.9 };
  life.tellThing(life.thing('plum')!);
  wait(3);
  const answer = say(life, 'go and find the plum', first_.id);
  if (!answer.ok) throw new Error(answer.why);
  wait(45);
}
advance(life, ask.moment ? w.now : ask.forms || ask.match ? w.now + Number(ask.minutes) * MINUTE : until);
const recording = must(Recording, JSON.parse(JSON.stringify({ about: ask.about, news: [first, ...life.news] })), file);
// One line for each news: short, and still possible to read and compare.
fs.writeFileSync(file, `{\n"about": ${JSON.stringify(recording.about)},\n"news": [\n${recording.news.map((n) => JSON.stringify(n)).join(',\n')}\n]\n}\n`);
console.log(`${file}: ${recording.news.length} news, ${(fs.statSync(file).size / 1024).toFixed(0)} kB`);
