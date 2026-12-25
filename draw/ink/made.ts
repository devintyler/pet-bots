// Shapes that were puffed up ahead of time (surface.ts). That is most of the work of building a place, and a phone is slow
// at it, so a bigger machine does it once (home/tools/make-surfaces.ts) and sends the results along. A result is found by
// what it was made from, its outline, so one that is missing or out of date is simply not found, and is worked out here.
import type { Outline, Point } from './outline.ts';

/** What the hard part of a surface comes to: the points inside the outline, and the triangles. */
export type Inside = {
  numbers: Float32Array; // five for each point: x, y, how far from the outline, and the slope as x and y
  triangles: Uint16Array;
};

export const made = {
  known: new Map<string, Inside>(),
  keep: null as Map<string, Inside> | null, // while set, everything that is worked out is kept in it
  found: 0,
  missed: 0,
};

/**
 * The name of a surface: two sums over what it is made from. The numbers are rounded first, since two browsers may work out
 * a sine or a cosine differently in the last place.
 */
export function keyOf(o: Outline, cell: number, puff: number): string {
  let a = 0x811c9dc5 | 0, b = 0x01000193 | 0;
  const add = (v: number) => {
    const n = Math.round(v * 1e6) | 0;
    a = Math.imul(a ^ n, 0x01000193);
    b = Math.imul(b ^ (n + 0x7f4a7c15), 0x5bd1e995);
    b ^= b >>> 15;
  };
  add(o.length);
  add(cell);
  add(puff);
  for (let i = 0; i < o.length; i++) {
    const p: Point = o[i];
    add(p[0]);
    add(p[1]);
  }
  return `${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

// The file: how many, and for each its name, two counts, the points and the triangles. Every part starts at a multiple of 4.
const FIRST = 0x31667573; // "suf1"

export function pack(all: Map<string, Inside>): Uint8Array {
  const names = [...all.keys()].map((k) => new TextEncoder().encode(k));
  const even = (n: number) => (n + 3) & ~3;
  let size = 8, i = 0;
  for (const s of all.values()) size += 12 + even(names[i++].length) + s.numbers.byteLength + even(s.triangles.byteLength);
  const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
  view.setUint32(0, FIRST, true);
  view.setUint32(4, all.size, true);
  let at = 8;
  i = 0;
  for (const s of all.values()) {
    const name = names[i++];
    view.setUint32(at, name.length, true);
    view.setUint32(at + 4, s.numbers.length, true);
    view.setUint32(at + 8, s.triangles.length, true);
    bytes.set(name, (at += 12));
    at += even(name.length);
    new Float32Array(bytes.buffer, at, s.numbers.length).set(s.numbers);
    at += s.numbers.byteLength;
    new Uint16Array(bytes.buffer, at, s.triangles.length).set(s.triangles);
    at += even(s.triangles.byteLength);
  }
  return bytes;
}

/** Takes in a file of them. One that is cut short or is something else is left alone, and nothing of it is used. */
export function takeMade(file: ArrayBuffer): boolean {
  try {
    const view = new DataView(file), all: [string, Inside][] = [];
    if (view.getUint32(0, true) !== FIRST) return false;
    const even = (n: number) => (n + 3) & ~3, count = view.getUint32(4, true);
    let at = 8;
    for (let i = 0; i < count; i++) {
      const [name, numbers, triangles] = [view.getUint32(at, true), view.getUint32(at + 4, true), view.getUint32(at + 8, true)];
      const key = new TextDecoder().decode(new Uint8Array(file, (at += 12), name));
      at += even(name);
      const points = new Float32Array(file, at, numbers);
      at += numbers * 4;
      all.push([key, { numbers: points, triangles: new Uint16Array(file, at, triangles) }]);
      at += even(triangles * 2);
    }
    for (const [key, inside] of all) made.known.set(key, inside);
    return true;
  } catch {
    return false; // too short
  }
}
