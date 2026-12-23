// Runs in a Firefox without a window (see ../studio.ts). Gets a record behind the # of its address, draws one picture of
// it with twelve tiles, puts it through everything there is, and reports the picture and what went wrong.
import { Color, HalfFloatType, OrthographicCamera, Scene, WebGLRenderTarget, WebGLRenderer } from 'three';
import { Finish } from '../../draw/ink/index.ts';
import { report, reportMistakes } from '../../draw/look/report.ts';
import { soak } from '../../draw/soak/soak.ts';
import { LivingStage } from '../../draw/stage.ts';
import { must } from '../../shared/check.ts';
import { CreatureRecord } from '../../shared/creature.ts';
import { ItemRecord } from '../../shared/item.ts';
import { Act, CreatureNow, EggNow, ThingNow } from '../../shared/messages.ts';
import type { Feel } from '../../shared/verbs.ts';
import { COLUMNS, ROWS, TILE } from '../size.ts';

reportMistakes();
const asked = JSON.parse(decodeURIComponent(location.hash.slice(1)));
const record = must(CreatureRecord, asked.record, 'the record'),
  partner = must(CreatureRecord, asked.partner, 'the partner');
const plum = must(ItemRecord, await (await fetch('/shared/examples/items/bouncing-plum.json')).json(), 'the plum');
const NOON = 1_800_000_000_000;
const problems = new Set<string>();

const canvas = document.createElement('canvas'),
  renderer = new WebGLRenderer({ canvas, preserveDrawingBuffer: true }),
  finish = new Finish(),
  paper = new Color(0.72, 0.8, 0.72);
renderer.autoClear = false;
const here = (x = 0) => ({ patch: 'path', x, z: 0 });

type Tile = { label: string; feel?: Feel; back?: true; stance?: 'sit' | 'nap'; holds?: true; walks?: true };
const TILES: Tile[] = [
  { label: 'standing' }, { label: 'facing the other way', back: true }, { label: 'walking', walks: true }, { label: 'sitting', stance: 'sit' },
  { label: 'asleep', stance: 'nap' }, { label: 'holding something', holds: true }, { label: 'happy', feel: 'happy' }, { label: 'sad', feel: 'sad' },
  { label: 'surprised', feel: 'surprised' }, { label: 'cross', feel: 'cross' }, { label: 'shy', feel: 'shy' }, { label: 'in love', feel: 'love' },
];

/** Brings somebody to the moment that a tile shows. */
function pose({ feel = 'calm', back, stance, holds, walks }: Tile): LivingStage {
  const stage = new LivingStage();
  stage.light(14, []);
  stage.creature(must(CreatureNow, { id: 'one', record, at: here(), facing: back ? 'left' : 'right', feel, stance: stance ?? 'stand' }, 'one'));
  if (holds) stage.thing(must(ThingNow, { id: 'plum', record: plum, heldBy: 'one' }, 'plum'));
  stage.update(NOON);
  if (walks) stage.act(must(Act, { act: 1, who: 'one', do: 'go', path: [here(-0.45), here(0.45)], starts: NOON + 200, arrives: NOON + 2200, ends: NOON + 3000 }, 'go'));
  const until = NOON + (walks ? 1200 : 1500); // before anybody gets restless
  for (let t = NOON; t < until; t += 16) stage.update(t);
  stage.update(until);
  return stage;
}

// ---- how much has to fit: everybody is shown as large as possible, and never cut off ----
let wide = 0.7,
  high = 1.3;
for (const tile of TILES) {
  const stage = pose(tile),
    { positions } = stage.parts().actors[0].view.drawing;
  for (let i = 0; i < positions.length; i += 3) {
    wide = Math.max(wide, Math.abs(positions[i]));
    high = Math.max(high, positions[i + 1]);
  }
  stage.dispose();
}
const FLOOR = 0.24;
const VIEW = Math.min(4, Math.max(2 * wide + 0.12, high + FLOOR + 0.22)); // what a tile shows, in the measure of the home

function camera(x: number): OrthographicCamera {
  const c = new OrthographicCamera(x - VIEW / 2, x + VIEW / 2, VIEW - FLOOR, -FLOOR, -10, 10);
  c.position.set(0, 0.4, 3);
  c.rotation.x = -0.13; // a little from above, as in the home
  return c;
}
const sheet = document.createElement('canvas'),
  pen = sheet.getContext('2d')!;
sheet.width = COLUMNS * TILE;
sheet.height = ROWS * TILE;
// the cells that are left when the first tile has taken two by two
const cells = Array.from({ length: COLUMNS * ROWS }, (_, i) => [i % COLUMNS, Math.floor(i / COLUMNS)]).filter(([x, y]) => x > 1 || y > 1);
TILES.forEach((tile, i) => {
  const size = i ? TILE : 2 * TILE,
    [x, y] = i ? cells[i - 1] : [0, 0];
  const stage = pose(tile),
    scene = new Scene().add(stage.group);
  renderer.setSize(size, size, false);
  finish.resize(size, size);
  renderer.setRenderTarget(finish.target);
  renderer.setClearColor(paper, 1);
  renderer.clear();
  renderer.render(scene, camera(stage.parts().actors[0].mover.root.x));
  finish.show(renderer);
  pen.drawImage(canvas, x * TILE, y * TILE);
  pen.strokeStyle = '#9fb3a2';
  pen.strokeRect(x * TILE + 0.5, y * TILE + 0.5, size - 1, size - 1);
  pen.fillStyle = '#1e3b3a';
  pen.font = '600 19px sans-serif';
  pen.fillText(tile.label, x * TILE + 11, y * TILE + 25);
  stage.dispose();
});

// ---- the soak test: every verb, feeling and touch, and hatching; then every pixel ----
const strip = (text: string) => (text.startsWith(`${record.name}: `) ? text.slice(record.name.length + 2) : text);
for (const p of soak(record, partner).problems) problems.add(strip(p));
pixels();
await report({ png: sheet.toDataURL('image/png'), text: JSON.stringify([...problems]) });

/** A pixel that is no number, or below zero, is a black hole on the screen. Numbers in `soak` cannot see those. */
function pixels(): void {
  const S = 160,
    target = new WebGLRenderTarget(S, S, { type: HalfFloatType }),
    seen = new Uint16Array(S * S * 4);
  const stage = new LivingStage(),
    scene = new Scene().add(stage.group),
    eye = camera(0);
  stage.light(20, []);
  stage.creature(must(CreatureNow, { id: 'one', record, at: here() }, 'one'));
  stage.egg(must(EggNow, { id: 'egg', at: here(0.7), main: record.colors.main, accent: record.colors.accent, ready: true }, 'egg'));
  let now = NOON;
  const shoot = (doing: string, ms: number, every: number) => {
    for (const end = now + ms; now < end; ) {
      stage.update((now += every));
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.readRenderTargetPixels(target, 0, 0, S, S, seen);
      // in these small floats 0x7c00 and up is endless or no number, and the highest bit is the sign
      if (seen.some((v) => (v & 0x7c00) === 0x7c00 || v > 0x9000)) return void problems.add(`${doing}: it has pixels that cannot be shown`);
    }
  };
  for (const feel of ['calm', 'joy', 'love', 'shy', 'cross', 'sad', 'scared', 'sleepy'] as const) {
    stage.creature(must(CreatureNow, { id: 'one', record, at: here(), feel }, 'one'));
    shoot(feel, 420, 70);
  }
  stage.act(must(Act, { act: 1, who: 'one', do: 'wait', faces: 'left', path: [], starts: now, arrives: now, ends: now + 700 }, 'turning'));
  shoot('turning round', 700, 70);
  stage.act(must(Act, { act: 2, who: 'one', do: 'nap', path: [], starts: now, arrives: now, ends: now + 2400 }, 'nap'));
  shoot('asleep', 2400, 100);
  stage.gone('one');
  stage.hatch('egg', must(CreatureNow, { id: 'one', record, at: here() }, 'one'), now);
  shoot('hatching', 13_000, 200);
  stage.dispose();
}
