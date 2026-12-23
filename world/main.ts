// Starts the world and its server.
//
//   node world/main.ts 8802                             only this machine
//   node world/main.ts 8802 192.168.50.92               the home network too, for a phone
//     --name mini-pc      another name this machine is known by (can be given more than once)
//     --with selvedge     somebody moves in, if they do not live here yet: one of the examples, or a creature file
//     --place FILE        the place to live in; a name such as `corner` means one of the examples
//     --dice              scenes rolled with dice, every few minutes. Off in the owner's round
//     --data FOLDER       where the world is saved (data/)
import path from 'node:path';
import { parseArgs } from 'node:util';
import { mayListenOn } from '../tools/serve.ts';
import { loadCreature, loadPlace, makeLife } from './begin.ts';
import { rollScene } from './dice/roll.ts';
import { startScene } from './scenes.ts';
import { WorldServer } from './server.ts';
import { addCreature, nearThings } from './state.ts';
import { Store } from './store.ts';
import { freeSpot } from './walk.ts';

const { values: ask, positionals: [port, address = '127.0.0.1'] } = parseArgs({
  allowPositionals: true,
  options: { name: { type: 'string', multiple: true, default: [] }, with: { type: 'string', multiple: true, default: [] }, place: { type: 'string' }, dice: { type: 'boolean', default: false }, data: { type: 'string', default: path.resolve(import.meta.dirname, '../data') } },
});
if (!/^\d+$/.test(port ?? '') || !mayListenOn(address)) {
  console.error('usage: node world/main.ts PORT [ADDRESS] [--with selvedge] [--place corner] [--dice]   (one address of this machine, not 0.0.0.0)');
  process.exit(2);
}
const store = new Store(ask.data!);
const now = Date.now(), offset = -new Date(now).getTimezoneOffset();
const world = store.load() ?? makeLife({ now, offset, seed: crypto.getRandomValues(new Uint32Array(1))[0], place: ask.place }).world;

if (ask.place) {
  // Moving house: everybody and everything finds a spot in the new place.
  const place = loadPlace(ask.place);
  if (JSON.stringify(place) !== JSON.stringify(world.place)) {
    world.place = place;
    for (const c of world.creatures) Object.assign(c, { at: freeSpot(place, c.at, []), act: null, plan: null, project: null, dear: { ...c.dear, point: place.points[0].id } });
    for (const t of world.things) if (t.at) t.at = freeSpot(place, t.at, nearThings(world, t.id));
    world.playing = null;
    world.later = [];
  }
}
for (const name of ask.with!) {
  const file = loadCreature(name);
  if (!world.creatures.some((c) => c.id === file.id)) addCreature(world, file);
}

const server = new WorldServer({ port: Number(port), address, names: ask.name, store, world, onScene: (life) => (ask.dice ? (situation) => void startScene(life, rollScene(situation, life.world.count.scene + 1)) : null) });
const real = await server.start();
console.log(`The world runs at http://${address}:${real}/   (Ctrl+C to stop)`);
console.log(`You are the owner in every browser that has opened this link once; everybody else may only look:`);
console.log(`  http://${address}:${real}/owner?key=${server.door.key}`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void server.stop().then(() => process.exit(0)));
