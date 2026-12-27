// Plays the first days in the real world of `world/`, from an empty home on, as fast as it goes. The owner does one thing
// only: tap an egg that is ready, at ten in the morning. Used by the tests and by practice.ts.
import path from 'node:path';
import { must } from '../../shared/check.ts';
import type { News } from '../../shared/messages.ts';
import { Recording } from '../../shared/messages.ts';
import { startingSettings } from '../../shared/settings.ts';
import { THINGS, loadPlace, loadThing } from '../../world/begin.ts';
import { Life } from '../../world/life.ts';
import { advance } from '../../world/run.ts';
import { newWorld } from '../../world/state.ts';
import { welcome } from '../../world/welcome.ts';
import type { Incubator } from '../incubator.ts';
import { nestOf, openEgg, tendNest } from '../../world/eggs.ts';

const MINUTE = 60_000;
const GLADE = path.resolve(import.meta.dirname, '../../home/places/glade.json');

export type Told = {
  hatched: { id: string; name: string; day: number }[];
  rested: boolean; // the fourth egg waited while the home was full, and could be opened once there was room
  reserve: number;
  news: number;
};

export async function firstDays({ incubator, time, log = () => {} }: { incubator: Incubator; time: { now: number }; log?: (line: string) => void }): Promise<Told> {
  const began = time.now,
    offset = -new Date(began).getTimezoneOffset();
  const life = new Life(newWorld({ now: began, offset, seed: 7, place: loadPlace(GLADE), settings: startingSettings(), creatures: [], things: THINGS.map(loadThing) })),
    w = life.world;
  w.count.news = 1; // the welcome is the first news
  const news: News[] = [welcome(life, 'page-1', 'act')];
  const hatched: Told['hatched'] = [];
  const day = () => 1 + Math.floor((time.now + offset * MINUTE) / 86_400_000) - Math.floor((began + offset * MINUTE) / 86_400_000);
  const residents = () => [...w.creatures.map((c) => c.record), ...(nestOf(w).egg ? [nestOf(w).egg!.creature.record] : [])];
  let rested = false;
  life.onHatched = (c) => void hatched.push({ id: c.id, name: c.record.name, day: day() });

  for (; day() <= 16 && !rested; time.now += 10 * MINUTE) {
    // ---- what the server will do ----
    advance(life, time.now);
    tendNest(life, () => incubator.shelf(nestOf(w).given));
    incubator.tend({ given: nestOf(w).given, residents: residents() });
    await incubator.working; // the real server does not wait for this

    // ---- what the owner does ----
    const [egg] = w.eggs;
    if (egg?.ready && life.hour() >= 10) {
      const answer = openEgg(life, egg.id);
      if (!answer.ok) throw new Error(answer.why);
      log(`day ${day()}: ${egg.id} is tapped, and hatches when everybody has come`);
    } else if (egg && !egg.ready && !egg.called && !(egg.about && time.now < egg.about)) { // not one that is still growing
      log(`day ${day()}: ${egg.id} rests in the nest, because the home is full. Now there is room for one more`);
      w.settings.world.creatures++;
      tendNest(life, () => []);
      rested = w.eggs[0].ready;
    }
    news.push(...life.news.splice(0));
  }
  // The checker reads all of it as a page would: nobody acts before hatching, and nobody is spoken of who is not here.
  const { news: checked } = must(Recording, { about: 'The first days, with a pretend Opus.', news }, 'the news of the first days');
  return { hatched, rested, reserve: incubator.shelf(nestOf(w).given).length, news: checked.length };
}
