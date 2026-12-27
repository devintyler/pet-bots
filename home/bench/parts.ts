// Can a phone hold a third and a fourth part of the world? `/home/bench/?parts=3` (or 4) builds the glade two (or three) times
// beside the cave, keeps all of them as the game would, draws each for a while, and then asks you to leave for another app and
// come back. It says how long building took, how long a picture takes, and whether the page lived through it.
import * as THREE from 'three';
import { LIGHT, hourLook, takeMade } from '../../draw/ink/index.ts';
import { must } from '../../shared/check.ts';
import { Place, areasOf } from '../../shared/place.ts';
import { Lens } from '../lens.ts';
import { Scenery } from '../scenery/scenery.ts';

const KEPT = 'parts-bench'; // what was measured so far, in case the phone throws the page away
const PICTURES = 180;

type Part = { name: string; area: string; scenery: Scenery; built: number; frame?: { usual: number; slow: number } };
type Result = { id: string; agent: string; parts: number; at: string; built: number[]; fetched: number; frames: { usual: number; slow: number }[]; left: boolean; survived?: string };

const paint = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
const tenth = (n: number) => Math.round(n * 10) / 10;

export function parts(count: number, button: HTMLButtonElement, text: HTMLElement, bar: HTMLProgressElement): void {
  const send = (result: Result) => fetch('/speed-result', { method: 'POST', body: JSON.stringify([result]) }).then((a) => a.ok, () => false);
  const say = (result: Result, sent: boolean) => {
    const frames = result.frames.map((f) => `${f.usual} ms (slowest tenth ${f.slow})`).join(', ');
    text.textContent = `${result.parts} parts: built in ${result.built.map((s) => s.toFixed(1)).join(' + ')} s. A picture took ${frames || 'not measured'}. ${result.survived ?? ''} ${sent ? 'The numbers have arrived.' : 'Please take a screenshot.'}`;
  };
  // Did it begin before and never finish? Then the page was thrown away on the way.
  const before = localStorage.getItem(KEPT);
  if (before) {
    const result = JSON.parse(before) as Result;
    result.survived = result.left ? 'It did NOT survive going to another app: the phone threw the page away.' : 'It did NOT survive: the page was loaded anew while it built or drew.';
    localStorage.removeItem(KEPT);
    void send(result).then((sent) => say(result, sent));
    button.textContent = 'Measure again';
  } else button.textContent = `Build ${count} parts (a minute or two)`;

  button.addEventListener('click', async () => {
    button.hidden = true;
    const result: Result = { id: `parts-${count}-${new Date().toISOString().replace(/[:.]/g, '-')}`, agent: navigator.userAgent, parts: count, at: new Date().toISOString(), built: [], fetched: 0, frames: [], left: false };
    const keep = () => localStorage.setItem(KEPT, JSON.stringify(result));
    keep();

    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:55vh;margin-top:12px';
    document.body.append(canvas);
    const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    let lost = false;
    canvas.addEventListener('webglcontextlost', () => (lost = true));
    const lens = new Lens(gl, { points: 38 });
    const sharpness = Math.min(devicePixelRatio || 1, 1.75), camera = new THREE.PerspectiveCamera(24, 1, 0.5, 80), scene = new THREE.Scene();
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    gl.setPixelRatio(sharpness);
    gl.setSize(w, h, false);
    lens.size(canvas.width, canvas.height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    text.textContent = 'Fetching the shapes…';
    const began = performance.now(), answer = await fetch('/made/surfaces-winter');
    if (answer.ok) takeMade(await answer.arrayBuffer());
    result.fetched = tenth((performance.now() - began) / 1000);
    const place = must(Place, await (await fetch('../places/glade-deep.json')).json(), 'the deep glade');
    const [glade, cave] = areasOf(place);

    const draw = (part: Part, x: number, time: number) => {
      const zone = part.area === cave.id ? cave : glade;
      const at = (zone.left + zone.right) / 2 + x, far = 10.5;
      camera.position.set(at, 0.95 + 0.1 * far, far);
      camera.lookAt(at, 0.95, 0);
      camera.updateMatrixWorld();
      LIGHT.uTime.value = time / 1000;
      part.scenery.update(14, lens.look, { x: at, far });
      lens.look.focus = far;
      lens.draw(scene, camera);
    };
    const show = (part: Part) => {
      scene.clear();
      part.scenery.show(part.area);
      scene.add(part.scenery.group);
    };

    const all: Part[] = [];
    for (let i = 0; i < count; i++) {
      const area = i === count - 1 ? cave.id : glade.id, name = i === count - 1 ? 'the cave' : `glade ${i + 1}`;
      text.textContent = `Building ${name}, part ${i + 1} of ${count}. The picture stands still meanwhile.`;
      bar.value = i / (count * 2);
      await paint();
      const scenery = new Scenery(gl, { shadowPixels: 2816 }), t = performance.now();
      scenery.place(place);
      scenery.season('winter');
      const part: Part = { name, area, scenery, built: 0 };
      all.push(part);
      show(part);
      hourLook(14);
      draw(part, 0, 0); // and sent to the graphics, as behind the loading screen
      part.built = tenth((performance.now() - t) / 1000);
      result.built.push(part.built);
      keep();
    }
    for (const [i, part] of all.entries()) {
      text.textContent = `Drawing ${part.name}…`;
      show(part);
      const gaps: number[] = [];
      let last = 0;
      await new Promise<void>((done) => requestAnimationFrame(function each(time) {
        if (last) gaps.push(time - last);
        last = time;
        draw(part, Math.sin(gaps.length / 40) * 6, time);
        if (gaps.length < PICTURES) requestAnimationFrame(each);
        else done();
      }));
      gaps.sort((a, b) => a - b);
      result.frames.push({ usual: tenth(gaps[Math.floor(gaps.length / 2)]), slow: tenth(gaps[Math.floor(gaps.length * 0.9)]) });
      bar.value = (count + i + 1) / (count * 2);
      keep();
    }

    text.textContent = 'Now go to another app for ten seconds or so (the camera is a good one), then come back.';
    document.addEventListener('visibilitychange', async () => {
      if (document.hidden) {
        result.left = true;
        return keep();
      }
      if (!result.left || result.survived) return;
      await paint();
      // Every part is drawn once more: what the phone took back would be missed now.
      const t = performance.now();
      for (const part of all) {
        show(part);
        draw(part, 0, t);
        await paint();
      }
      result.survived = lost || gl.getContext().isContextLost() ? 'It did NOT survive going to another app: the picture was taken away.' : `It survived going to another app, and all parts were drawn again in ${tenth((performance.now() - t) / 1000)} s.`;
      localStorage.removeItem(KEPT);
      say(result, await send(result));
    });
  });
}
