// Where on the screen the basket and the shelf of the home are: something can be let go of there, and the basket can be tapped.
import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import { SHELF_WIDE } from '../shared/furniture.ts';
import { isLeap } from '../shared/place.ts';
import type { Room } from './room.ts';

export type Furniture = 'basket' | 'shelf';
/** How wide and how high each is, a little generous for fingers. */
const SIZE: Record<Furniture, { wide: number; low: number; high: number }> = { basket: { wide: 0.8, low: -0.05, high: 0.62 }, shelf: { wide: SHELF_WIDE + 0.2, low: 0.15, high: 1.4 } };

export function furnitureAt(room: Room, camera: PerspectiveCamera, canvas: HTMLElement, x: number, y: number): Furniture | null {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  const px = ((x - left) / width) * 2 - 1, py = 1 - ((y - top) / height) * 2;
  for (const what of ['basket', 'shelf'] as const) {
    const at = room.place?.[what];
    if (!at || isLeap(at, camera.position)) continue;
    const { wide, low, high } = SIZE[what];
    const a = new Vector3(at.x - wide / 2, low, at.z).project(camera), b = new Vector3(at.x + wide / 2, high, at.z).project(camera);
    if (px > a.x && px < b.x && py > a.y && py < b.y) return what;
  }
  return null;
}
