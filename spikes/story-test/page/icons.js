// Small round portraits for the bubbles, drawn once by the same code that draws the scene.
import * as THREE from 'three';
import { Creature } from '../../visual-test/src/creature.js';
import { Item, ITEMS, Egg } from '../../visual-test/src/items.js';
import { TILE_LIGHT } from '../../visual-test/src/world.js';
import { LIGHT } from '../../visual-test/src/shader.js';
import { ITEM } from '../play/stage.js';

export const EGG_RECORD = {
  name: 'Somebody', note: '', body: { plan: 'blob', shape: 'egg' }, skin: 'smooth',
  colors: { main: '#e9b7a4', second: '#fbeee2', accent: '#d9778a' }, pattern: [{ kind: 'spots', color: '#fbeee2' }],
};
const PX = 144;

export function makeIcons(renderer, post, records, things) {
  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50),
    look = { ...post.look, vignette: 0, grain: 0, bloom: 0.2 },
    out = {};
  LIGHT.uShadowOn.value = 0;
  TILE_LIGHT();
  renderer.setPixelRatio(1);
  renderer.setSize(PX, PX, false);
  post.setSize(PX, PX);
  const shoot = (id, object, x, y, half) => {
    scene.add(object);
    Object.assign(cam, { left: x - half, right: x + half, top: y + half, bottom: y - half });
    cam.position.z = 20;
    cam.updateProjectionMatrix();
    renderer.setRenderTarget(post.main);
    renderer.setClearColor(0xf4f1e4, 1);
    renderer.clear();
    renderer.render(scene, cam);
    post.finish(cam, false, look);
    out[id] = renderer.domElement.toDataURL('image/png');
    object.removeFromParent();
  };
  for (const [id, record] of Object.entries(records)) {
    const c = new Creature(record);
    c.auto = false;
    for (let i = 0; i < 60; i++) c.update(1 / 60);
    const headed = c.rig.hosted === 'head',
      half = headed ? c.rig.headH * 0.95 : c.height * 0.62;
    shoot(id, c.group, headed ? c.rig.headS.x + 0.03 : 0.03, c.hoverY + (headed ? c.rig.headS.y + c.rig.headH * 0.5 : c.height * 0.55), half);
    c.dispose();
  }
  for (const id of things) {
    const t = new Item(ITEMS[ITEM[id]]);
    t.y = t.r;
    t.present();
    shoot(id, t.mesh, 0, t.r, t.r * 1.5);
    t.dispose();
  }
  const egg = new Egg(new Creature(EGG_RECORD));
  Object.assign(egg, { x: 0, y: 0, z: 0 });
  egg.update(0.01);
  egg.present();
  shoot('egg', egg.group, 0, egg.H / 2, egg.H * 0.68);
  LIGHT.uShadowOn.value = 1;
  return out;
}

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const line = (d, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
const MARK = {
  love: svg('<path d="M12 21C5 15 2 11.500 2 7.800A5 5 0 0 1 12 6a5 5 0 0 1 10 1.800C22 11.500 19 15 12 21z" fill="#d8405c"/>'),
  sad: svg('<path d="M12 2c4 6 6 9 6 12.500a6 6 0 0 1-12 0C6 11 8 8 12 2z" fill="#4f9fd8"/>'),
  yes: svg(line('M4 13l5 6L20 5', '#4c9a4e')),
  no: svg(line('M5 5l14 14M19 5L5 19', '#c8324d')),
  ask: '<b>?</b>',
  wow: '<b>!</b>',
};
export function bubbleHTML(b, icons) {
  const img = (id) => (id ? `<img src="${icons[id]}" alt="">` : '');
  if (!b.about) return MARK[b.mark];
  if (b.mark === 'mine') return img(b.c.id) + '<i>+</i>' + img(b.about);
  if (b.mark === 'no') return `<span class="crossed">${img(b.about)}${MARK.no}</span>`;
  return img(b.about) + (MARK[b.mark] ?? '');
}
