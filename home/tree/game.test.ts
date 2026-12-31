// The tree in the game, without a picture: cushions for the stage, the view inside moved by the hand only, and the rooms
// as the look draws them, with the moment of the third heart.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Stage } from '../../shared/drawing.ts';
import type { Place } from '../../shared/place.ts';
import { TREE, cushionAt } from '../../shared/tree.ts';
import type { RoomNow } from '../../shared/tree.ts';
import { Eye } from '../eye.ts';
import { onCushions } from './visit.ts';

const room = (who: string, built = true): RoomNow => ({ who, built, wall: '#8fcfc0', pattern: 'dots', rug: '#c4584f', cushion: '#f4d27a', cushionKind: 'round', since: 1, home: false, ...(built && { lit: 2 }) });
const place = { id: 'p', name: 'p', patches: [{ id: TREE.area, height: 0.06, corners: [] }, { id: 'glade', height: 0, corners: [] }] } as unknown as Place;

test('whoever stands on a cushion in the tree is told to the stage as standing on it, a little higher', () => {
  const told: { place?: Place; spots: { patch: string }[] } = { spots: [] };
  const stage = { place: (p: Place) => (told.place = p), creature: (c: { at: { patch: string } }) => told.spots.push(c.at), act: (a: { path: { patch: string }[] }) => told.spots.push(...a.path), group: 'kept' } as unknown as Stage;
  let rooms = [room('a'), room('b', false)];
  const s = onCushions(stage, () => rooms);
  s.place(place);
  assert.deepEqual(told.place!.patches.map((p) => [p.id, Math.round(p.height * 100) / 100]), [[TREE.area, 0.06], ['glade', 0], ['cushion-0', 0.58], ['cushion-1', 0.58]]);
  const on = cushionAt(1, 2);
  s.creature({ at: { patch: TREE.area, ...on } } as never);
  s.act({ path: [{ patch: TREE.area, x: TREE.x, z: TREE.door - 0.8 }, { patch: TREE.area, ...on }] } as never);
  assert.deepEqual(told.spots.map((p) => p.patch), ['cushion-1', TREE.area, 'cushion-1']);
  assert.equal((s as unknown as { group: string }).group, 'kept', 'everything else is the stage itself');
  rooms = [room('a'), room('b'), room('c')];
  s.cushionsMoved();
  assert.equal(told.place!.patches.filter((p) => p.id.startsWith('cushion')).length, 3);
});

test('let go of over its lit room, it comes down on the cushion, not on the floor under it (I30)', () => {
  const down: { patch: string }[] = [];
  const stage = { place: () => {}, release: (_id: string, _speed: unknown, at: { patch: string }) => down.push(at), carry: (_id: string, _p: unknown, over: { patch: string } | null) => over && down.push(over) } as unknown as Stage;
  const s = onCushions(stage, () => [room('a'), room('b')]);
  s.release('b', null as never, { patch: TREE.area, ...cushionAt(1, 2) });
  s.release('b', null as never, { patch: TREE.area, x: TREE.x, z: TREE.door - 0.8 });
  s.carry('b', null, { patch: TREE.area, ...cushionAt(0, 2) });
  assert.deepEqual(down.map((p) => p.patch), ['cushion-1', TREE.area, 'cushion-0']);
});

test('inside the tree the hand moves the tree\'s view, and nothing moves it by itself', () => {
  const eye = new Eye(), moves: string[] = [];
  eye.inner = { pan: (dx, dy, once) => moves.push(`pan ${dx} ${dy} ${once}`), zoomBy: (by) => moves.push(`zoom ${by}`), fling: (x, y, once) => moves.push(`fling ${x} ${y} ${once}`), stop: () => moves.push('stop'), past: () => {}, nudge: () => {} };
  eye.insideArea = TREE.area;
  eye.area = TREE.area;
  const before = { ...eye.wants };
  eye.pan(0.1, 0, true);
  eye.fling(1, 0);
  eye.zoom(0.8);
  eye.glide(TREE.x + 3, 1, 9);
  assert.deepEqual(moves, ['pan 0.1 0 true', 'fling 1 0 true', 'zoom 0.8']);
  assert.deepEqual(eye.wants, before);
  eye.area = 'glade';
  eye.pan(0.1, 0);
  assert.equal(moves.length, 3, 'in the glade the eye moves itself');
});
