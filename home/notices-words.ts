// What there is to notice right now, from what the page knows. Without a screen, so that a test can ask it.
import type { Room } from './room.ts';

export type Notice = { key: string; text: string; at: { x: number }; pictures: string[]; urgent: boolean; soon?: number }; // soon: so many seconds until it begins
const LATELY = 12_000; // ms after a hatching in which one may still come and see

export function noticesNow(room: Pick<Room, 'ceremony' | 'creatures' | 'eggs' | 'opened' | 'place'>, now: number, owner: boolean): Notice[] {
  const { ceremony: c, creatures, eggs, opened } = room, list: Notice[] = [];
  const name = (id: string) => creatures.get(id)?.record.name ?? [...eggs.values()].find((e) => e.of?.who === id)?.of?.name ?? 'Somebody';
  if (c && now < c.until) {
    const here = c.who.filter((id) => creatures.has(id));
    const soon = now < c.begins, names = c.who.map(name).join(' and ');
    const text = c.what === 'matching' ? (soon ? `${names} are up to something` : `Something is happening with ${names}!`) : soon ? `${names} is about to wrap itself up` : `${names} is wrapping itself up!`;
    list.push({ key: `${c.what} ${c.who.join()}`, at: c.at, pictures: here, urgent: true, text, ...(soon && { soon: Math.ceil((c.begins - now) / 1000) }) });
  }
  for (const e of eggs.values()) {
    if (e.called) list.push({ key: `opens ${e.id}`, at: e.at, pictures: [e.id], urgent: true, text: e.of ? `${e.of.name} is coming out!` : 'An egg is hatching!' });
    else if (e.ready && owner) list.push({ key: `ready ${e.id}`, at: e.at, pictures: [e.id], urgent: false, text: e.of ? `${e.of.name} is ready to come out` : 'An egg is ready to hatch' });
  }
  // The same sign as before, or it would ring twice.
  if (opened && now < opened.when + LATELY) list.push({ key: `opens ${opened.egg}`, at: opened.at, pictures: [], urgent: true, text: opened.again ? `${name(opened.who)} is coming out!` : 'An egg is hatching!' });
  return list;
}
