// The soak test for what the graphics card makes of it: draws many creatures in many states and looks at every pixel for
// one that cannot be shown (not a number, endless, below zero). On the screen such a pixel is a black hole.
//
//   node draw/look/firefox.ts "/draw/soak/pixels.html?dice=60"
import { Group, HalfFloatType, OrthographicCamera, Scene, WebGLRenderTarget, WebGLRenderer } from 'three';
import { must } from '../../shared/check.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import { ItemRecord } from '../../shared/item.ts';
import { Act, CreatureNow, EggNow, ThingNow } from '../../shared/messages.ts';
import { FEELS } from '../../shared/verbs.ts';
import { report, reportMistakes } from '../look/report.ts';
import { createStage } from '../stage.ts';
import { roll } from './dice.ts';

reportMistakes();
const S = 160,
  T = 1_800_000_000_000;
const get = async (path: string) => (await fetch(path)).json();
const liked = (await get('/draw/look/favourites.json')).map((f: { record: CreatureRecord }) => f.record);
const records: CreatureRecord[] = [...liked, ...Array.from({ length: Number(new URLSearchParams(location.search).get('dice') ?? 30) }, (_, i) => roll(2000 + i))];
const items = await Promise.all(['borrowed-star', 'bouncing-plum', 'jar-of-evening', 'moon-biscuit', 'paper-boat', 'very-good-rock'].map(async (n) => must(ItemRecord, await get(`/shared/examples/items/${n}.json`), n)));

const renderer = new WebGLRenderer(),
  target = new WebGLRenderTarget(S, S, { type: HalfFloatType }),
  pixels = new Uint16Array(S * S * 4),
  camera = new OrthographicCamera(-1.1, 1.1, 1.9, -0.3, -10, 10);
const problems = new Set<string>();
let pictures = 0;
const at = (x: number, z = 0) => ({ patch: 'path', x, z });

records.forEach((record, n) => {
  const stage = createStage(),
    scene = new Scene().add(new Group().add(stage.group));
  stage.light((n * 5.3) % 24, []);
  stage.creature(must(CreatureNow, { id: 'one', record, at: at(0) }, 'one'));
  stage.thing(must(ThingNow, { id: 'thing', record: items[n % items.length], heldBy: 'one' }, 'thing'));
  stage.egg(must(EggNow, { id: 'egg', at: at(0.7, -0.5), main: record.colors.main, accent: record.colors.accent, ready: true }, 'egg'));
  let now = T;
  const shoot = (doing: string, ms: number, every = 70) => {
    for (const end = now + ms; now < end; ) {
      stage.update((now += every));
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, S, S, pixels);
      pictures++;
      // in these small floats, 0x7c00 and up is endless or not a number, and the highest bit is the sign
      for (let i = 0; i < pixels.length; i++) {
        const endless = (pixels[i] & 0x7c00) === 0x7c00;
        if (endless || pixels[i] > 0x9000) return void problems.add(`${record.name}: ${doing}: a pixel ${endless ? 'that is no number' : 'below zero'} at ${(i >> 2) % S}, ${((i >> 2) / S) | 0}`);
      }
    }
  };
  let number = 0;
  const act = (what: Act['do'], ms: number, more = {}) => {
    stage.act(must(Act, { act: ++number, who: 'one', do: what, path: [], starts: now, arrives: now, ends: now + ms, ...more }, what));
    shoot(what, ms);
  };
  shoot('standing', 200);
  for (const feel of FEELS) {
    stage.creature(must(CreatureNow, { id: 'one', record, at: at(0), feel }, 'one'));
    shoot(feel, 420);
  }
  act('wait', 700, { faces: 'left' }); // edge-on in the middle
  act('laugh', 500);
  act('hide', 500);
  act('nap', 2400);
  stage.gone('one');
  stage.hatch('egg', must(CreatureNow, { id: 'one', record, at: at(0) }, 'one'), now);
  shoot('hatching', 13_000, 160);
  stage.dispose();
});
report({ text: `${records.length} creatures, ${pictures} pictures of ${S} by ${S}.\n${problems.size ? [...problems].join('\n') : 'Every pixel can be shown.'}` });
