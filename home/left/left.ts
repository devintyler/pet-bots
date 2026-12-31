// The page about everybody who was said goodbye to. The drawing comes from the same record as ever, so it looks exactly as it did.
import * as THREE from 'three';
import { createStage } from '../../draw/stage.ts';
import type { LeftHome } from '../../shared/messages.ts';
import { element } from '../settings-form.ts';
import { showLeft } from './left-box.ts';

const note = document.getElementById('note')!;
const pictures = new Map<string, HTMLImageElement>();

async function show(): Promise<void> {
  const who = await showLeft(note, document.getElementById('who')!, ({ id }) => {
    const picture = Object.assign(element('img'), { width: 128, height: 128, alt: '' });
    pictures.set(id, picture);
    return picture;
  });
  if (who.length) draw(who);
}
/** A stage that nobody sees, only to have the portraits drawn. */
function draw(who: LeftHome['who']): void {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const stage = createStage({ renderer });
  stage.place({ id: 'nowhere', name: 'Nowhere', patches: [{ id: 'ground', height: 0, corners: [{ x: -50, z: -20 }, { x: 50, z: -20 }, { x: 50, z: 20 }, { x: -50, z: 20 }] }], joins: [], blocks: [], points: [{ id: 'here', kind: 'open', at: { patch: 'ground', x: 0, z: 0 }, text: 'here' }] });
  who.forEach(({ id, record }, i) => stage.creature({ id, record, at: { patch: 'ground', x: (i % 90) - 45, z: 0 }, facing: 'right', feel: 'happy', stance: 'stand', carried: false }));
  const step = () => {
    stage.update(Date.now());
    for (const [id, picture] of pictures) {
      const drawn = stage.portrait(id, 256);
      if (!drawn) continue;
      picture.src = drawn;
      pictures.delete(id);
    }
    if (pictures.size) return void requestAnimationFrame(step);
    stage.dispose();
    renderer.dispose();
  };
  requestAnimationFrame(step);
}
show().catch((error) => {
  console.error(error);
  note.textContent = 'This list cannot be read at the moment.';
});
