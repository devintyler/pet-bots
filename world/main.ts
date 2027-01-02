// Starts the world and its server.
//
//   node world/main.ts 8802                             only this machine
//   node world/main.ts 8802 192.168.50.92               the home network too, for a phone
//     --name mini-pc      another name this machine is known by (can be given more than once)
//     --with selvedge     somebody moves in, if they do not live here yet: one of the examples, or a creature file
//     --place FILE        the place to live in; a name such as `corner` means one of the examples
//     --paid scenes       REAL MODELS, which cost money: Haiku (or DeepSeek) writes the scenes and looks back at night
//     --paid away         the same models also write what happens while you are away, at most five calls a day; goes with scenes
//     --paid wishes       the same models think up things that a creature may wish for, at most three calls a day; goes with scenes
//     --paid eggs         Opus makes a new creature whenever no finished egg is left in reserve; about a dollar each at most.
//     --paid forms        Opus draws new forms for those who live here: a second egg or a matching pair, rarely, about 30 cents each and
//                         a dollar at most. Without it nobody transforms.
//     --paid talk         Haiku answers when you talk with one at nine hearts: about half a hundredth of a cent a line, 1000 lines a day
//                         at most. Without it nobody talks (in a test home the pretend model does, for nothing).
//     --paid rooms        Haiku says why a creature takes the colour of its room in the old tree, once for each: about a seventieth of a
//                         cent, six calls a day at most. Without it they say plain words of the game's own (in a test home the
//                         pretend model does, for nothing).
//                         Several can be given. The limits and the pause switch are in the settings.
//     --practice-forms    forms by a pretend model, for free, to try them out. Only with a --data FOLDER of its own
//     --keys FILE         where the two keys are (.env of this checkout); read only with --paid
//     --test-hearts       the admin panel may set hearts with you (0 to 10), and scenes to watch. Only with a --data FOLDER of its own, and
//                         nothing paid but --paid talk, which then has its own small limits (models.ts)
//     --dice              scenes rolled with dice instead of a model
//     --data FOLDER       where the world is saved (data/). Finished eggs are taken from FOLDER/studio
//     --clock-is-right    start although the world was last saved over 60 days ago
//
// Without --paid a pretend model writes the scenes, for free. Finished eggs hatch in any case: they are paid for already.
import path from 'node:path';
import { parseArgs } from 'node:util';
import { mayListenOn } from '../tools/serve.ts';
import { codeMark, fillIn, followDefaults, loadCreature, loadPlace, makeLife, moveInto, newestPlace, wrongClock } from './begin.ts';
import { rollScene } from './dice/roll.ts';
import { PAYABLE, connect, testHomeRefused, wallOffset } from './models.ts';
import type { Payable } from './models.ts';
import type { Situation } from '../shared/scene.ts';
import type { Life } from './life.ts';
import { startScene } from './scenes.ts';
import { WorldServer } from './server.ts';
import { addCreature } from './state.ts';
import { Refused, Store } from './store.ts';

const HOME = path.resolve(import.meta.dirname, '../data');
const { values: ask, positionals: [port, address = '127.0.0.1'] } = parseArgs({
  allowPositionals: true,
  options: { name: { type: 'string', multiple: true, default: [] }, also: { type: 'string', multiple: true, default: [] }, with: { type: 'string', multiple: true, default: [] }, place: { type: 'string' }, dice: { type: 'boolean', default: false }, 'clock-is-right': { type: 'boolean', default: false }, 'practice-forms': { type: 'boolean', default: false }, 'test-hearts': { type: 'boolean', default: false },
    paid: { type: 'string', multiple: true, default: [] }, keys: { type: 'string', default: path.resolve(import.meta.dirname, '../.env') }, data: { type: 'string', default: HOME } },
});
const wrong = ask.paid!.find((p) => !PAYABLE.includes(p as Payable));
if (!/^\d+$/.test(port ?? '') || !mayListenOn(address) || !ask.also!.every(mayListenOn) || wrong || (ask.dice && ask.paid!.includes('scenes')) || ((ask.paid!.includes('away') || ask.paid!.includes('wishes')) && !ask.paid!.includes('scenes'))) {
  console.error('usage: node world/main.ts PORT [ADDRESS] [--also ADDRESS] [--with selvedge] [--place corner] [--dice] [--paid scenes [--paid away] [--paid wishes]] [--paid eggs] [--paid forms] [--paid talk] [--paid rooms]   (one address of this machine, not 0.0.0.0)');
  process.exit(2);
}
// What a pretend model draws is not fit for the real home, and would hang in the wardrobes there for good.
// Talking may be paid beside it: it draws nothing and keeps its own limits.
if (ask['practice-forms'] && (ask.paid!.some((p) => p !== 'talk') || path.resolve(ask.data!) === HOME)) {
  console.error('--practice-forms needs a --data FOLDER of its own, and nothing paid but --paid talk.');
  process.exit(2);
}
// Hearts set by hand are for a home to try things in: never the running game, and nothing paid there but talking (models.ts).
const refused = ask['test-hearts'] && testHomeRefused({ paid: ask.paid!, data: ask.data!, home: HOME, port: Number(port) });
if (refused) {
  console.error(refused);
  process.exit(2);
}
/** The order matters: nothing is changed before it is sure that the world is ours, that the clock is right, and that there is a copy. */
async function run(): Promise<void> {
  const store = new Store(ask.data!);
  const now = Date.now(), offset = wallOffset(now), saved = store.load();
  const wrong = saved && wrongClock(saved.now, now, ask['clock-is-right']);
  if (wrong) throw new Refused(wrong);
  try {
    const copy = store.copyBefore(codeMark(), now);
    if (copy) console.log(`The code has changed since the last start. How the world was before: ${path.join(ask.data!, 'copies', copy)}`);
  } catch (error) {
    console.error('there is no copy from before the new code, because that did not work:', error);
  }
  const world = fillIn(saved ?? makeLife({ now, offset, seed: crypto.getRandomValues(new Uint32Array(1))[0], place: ask.place }).world);
  world.settings = followDefaults(world.settings, store.touched());
  moveInto(world, ask.place ? loadPlace(ask.place) : newestPlace(world.place));
  for (const name of ask.with!) {
    const file = loadCreature(name);
    if (!world.creatures.some((c) => c.id === file.id)) addCreature(world, file);
  }

  const paid = ask.paid as Payable[];
  const { mind, away, wishes, ...eggs } = await connect({ paid, keys: ask.keys!, store, world, practice: ask['practice-forms'], testHome: ask['test-hearts'] });
  const dice = (life: Life) => (situation: Situation) => void startScene(life, rollScene(situation, life.world.count.scene + 1));
  const server = new WorldServer({ port: Number(port), address, also: ask.also, names: ask.name, store, world, ...eggs, ...(ask['test-hearts'] && { testHearts: true }), ...(ask.dice ? { onScene: dice } : { mind, away, wishes }) });
  for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.once(signal, () => {
      console.log('Stopping. If a model is answering right now, this can take up to a minute.');
      void server.stop().then(() => process.exit(server.notSaved ? 1 : 0));
    });
  const real = await server.start();
  console.log(`The world runs at http://${address}:${real}/   (Ctrl+C to stop)`);
  console.log(`You are the owner in every browser that has opened this link once; everybody else may only look:`);
  console.log(`  http://${address}:${real}/owner?key=${server.door.key}`);
  const { perMonth, paused } = world.settings.money;
  console.log(paid.length ? `PAID CALLS ARE ON for ${paid.join(' and ')}: at most $${perMonth} a month${paused ? ', but paused in the settings' : ''}.` : 'No paid calls: scenes come from a pretend model or from dice.');
}
run().catch((error) => {
  console.error(error instanceof Refused ? `Not started. ${error.message}` : error);
  process.exit(1);
});
