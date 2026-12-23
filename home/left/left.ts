// The page about everybody who was said goodbye to: a picture, the name, how long it lived here and its last words. The
// drawing comes from the same record as ever, so it looks exactly as it did.
import * as THREE from 'three';
import { createStage } from '../../draw/stage.ts';
import { must } from '../../shared/check.ts';
import { LeftHome } from '../../shared/messages.ts';
import { element } from '../settings-form.ts';

const DAY = 86_400_000;
const note = document.getElementById('note')!;
const pictures = new Map<string, HTMLImageElement>();

const date = (at: number) => new Date(at).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
function stayed(came: number | undefined, left: number): string {
  if (came === undefined) return `Left on ${date(left)}.`;
  const days = Math.max(1, Math.round((left - came) / DAY));
  return `Lived here for ${days} day${days > 1 ? 's' : ''}, and left on ${date(left)}.`;
}

async function show(): Promise<void> {
  const reply = await fetch('/left');
  if (!reply.ok) return void (note.textContent = reply.status === 403 ? 'Only the owner can see this.' : 'The home cannot be reached at the moment.');
  const { who } = must(LeftHome, await reply.json(), 'who has left');
  note.textContent = who.length ? 'They are not forgotten.' : 'Nobody has left. Everybody who ever lived here is at home.';
  for (const { id, record, came, left, words } of [...who].reverse()) {
    const box = element('section', 'group');
    const picture = Object.assign(element('img'), { width: 128, height: 128, alt: '' });
    pictures.set(id, picture);
    box.append(picture, element('h2', '', record.name), element('p', '', record.note), element('p', '', stayed(came, left)), ...(words ? [element('p', '', `“${words}”`)] : []));
    document.getElementById('who')!.append(box);
  }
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
