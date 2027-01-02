// What there is to notice right now, from what the page knows. Without a screen, so that a test can ask it.
import type { Room } from './room.ts';

import { endOf } from '../shared/ceremony.ts';
import { TREE } from '../shared/tree.ts';

// room: a tap leads into the old tree, to the room of this one, and `opens` it (only you can). again: put away, it comes back after a while
// soon: so many seconds until it begins. seen: shown also while the spot is in the picture
export type Notice = { key: string; text: string; at: { x: number }; pictures: string[]; urgent: boolean; soon?: number; seen?: boolean; room?: { who: string; opens: boolean }; again?: boolean };
const LATELY = 12_000; // ms after a hatching in which one may still come and see

export function noticesNow(room: Pick<Room, 'ceremony' | 'creatures' | 'eggs' | 'opened' | 'place'> & Partial<Pick<Room, 'acts' | 'tree' | 'opens'>>, now: number, owner: boolean): Notice[] {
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
  // Heart 4: somebody asks you to throw a thing for it (as long as it asks, and only you can throw). Easy to miss otherwise.
  if (owner)
    for (const k of creatures.values())
      if (k.invites && now < k.invites.until) list.push({ key: `throw ${k.id}`, at: k.at, pictures: [k.id], urgent: false, seen: true, text: `${k.record.name} wants you to throw!` });
  // Heart 8: somebody hops you a rhythm, or waits for you to tap it back (the drum, drum.ts). From its first hop, so that you get there in time.
  if (owner)
    for (const k of creatures.values()) {
      const hops = room.acts?.get(k.id), playing = (k.rhythm && now < k.rhythm.until) || (hops?.beats && now < hops.ends + 2000);
      if (playing) list.push({ key: `rhythm ${k.id}`, at: k.at, pictures: [k.id], urgent: false, seen: true, text: `${k.record.name} wants you to copy its hops!` });
    }
  // A room in the old tree waits for you to open it, for as long as it takes; or it is being built just now, and you look at something else.
  const waits = owner ? room.tree?.rooms.find((r) => r.ready !== undefined) : undefined;
  if (waits && creatures.has(waits.who)) list.push({ key: `room ${waits.who} ${waits.ready}`, at: { x: TREE.x }, pictures: [waits.who], urgent: false, seen: true, again: true, room: { who: waits.who, opens: true }, text: `${name(waits.who)}’s room is ready` });
  if (room.opens && now < endOf(room.opens)) list.push({ key: `builds ${room.opens.who} ${room.opens.starts}`, at: { x: TREE.x }, pictures: [room.opens.who], urgent: true, room: { who: room.opens.who, opens: false }, text: `${name(room.opens.who)}’s room is being built!` });
  // The same sign as before, or it would ring twice.
  if (opened && now < opened.when + LATELY) list.push({ key: `opens ${opened.egg}`, at: opened.at, pictures: [], urgent: true, text: opened.again ? `${name(opened.who)} is coming out!` : 'An egg is hatching!' });
  return list;
}
