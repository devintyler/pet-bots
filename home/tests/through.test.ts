// The see-through windows: who gets one, how it opens and closes, and which scenery wears the see-through shader.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { THROUGH, WINDOWS, inkMaterial } from '../../draw/ink/index.ts';
import { SeeThrough, counts } from '../through.ts';
import type { Body } from '../through.ts';

const body = (more: Partial<Body> = {}): Body => ({ id: 'a', x: 0, y: 0.5, z: -1, height: 0.8, kind: 'creature', ...more });

test('who is awake counts; sleepers and things only when looked at; who hides stays a secret', () => {
  assert.ok(counts(body()));
  assert.ok(counts(body({ kind: 'egg' })));
  assert.equal(counts(body({ asleep: true })), 0);
  assert.ok(counts(body({ asleep: true, shown: true })));
  assert.equal(counts(body({ kind: 'thing' })), 0);
  assert.ok(counts(body({ kind: 'thing', chosen: true })));
  assert.equal(counts(body({ hiding: true })), 0);
  assert.equal(counts(body({ hiding: true, shown: true })), 0, 'the view going there does not give it away');
  assert.ok(counts(body({ hiding: true, chosen: true })), 'the owner followed or tapped it');
});

const picture = () => {
  const camera = new THREE.PerspectiveCamera(24, 16 / 9, 0.5, 80);
  camera.position.set(0, 1.5, 8);
  camera.lookAt(0, 0.7, 0);
  camera.updateMatrixWorld();
  const piece = (z: number, x = 0) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.5).translate(x, 0.75, z), inkMaterial());
    mesh.updateMatrixWorld();
    return mesh;
  };
  const through = new SeeThrough();
  const step = (bodies: Body[], meshes: THREE.Mesh[] = [], times = 1) => {
    for (let i = 0; i < times; i++) through.update(1 / 60, bodies, meshes, camera, 1280, 720, 1);
  };
  return { piece, step, open: () => THROUGH.uBehind.value.map((b) => b.z) };
};
const wears = (mesh: THREE.Mesh) => !!(mesh.material as THREE.ShaderMaterial).defines.THROUGH;

test('a window comes and goes softly, and only scenery in front of somebody wears the see-through shader', () => {
  const { piece, step, open } = picture();
  const front = piece(0), behind = piece(-2), aside = piece(0, 6), solid = front.material;
  const all = [front, behind, aside];
  step([body()], all);
  assert.ok(open()[0] > 0 && open()[0] < 0.2, 'not at once');
  step([body()], all, 120);
  assert.ok(open()[0] > 0.99);
  assert.deepEqual(all.map(wears), [true, false, false]);

  step([body({ asleep: true })], all);
  assert.ok(open()[0] > 0.8, 'it closes slowly too');
  step([body({ asleep: true })], all, 120);
  assert.equal(open()[0], 0);
  assert.equal(front.material, solid, 'its own material again');
});

test('there are never more windows than the shader has, and the chosen one gets one first', () => {
  const { step, open } = picture();
  const many = Array.from({ length: WINDOWS + 4 }, (_, i) => body({ id: `c${i}`, x: i * 0.15 }));
  many.push(body({ id: 'mine', x: 2.5, chosen: true }));
  step(many, [], 120);
  assert.equal(open().filter((k) => k > 0.99).length, WINDOWS);
  step([body({ id: 'mine', x: 2.5, chosen: true })], [], 120);
  assert.equal(open().filter((k) => k > 0).length, 1);
});

test('a strip with nothing large in it never wears the see-through shader', () => {
  const { piece, step } = picture();
  const bush = piece(0), tree = piece(0);
  bush.userData.large = null;
  step([body()], [bush, tree], 120);
  assert.deepEqual([bush, tree].map(wears), [false, true]);
});
