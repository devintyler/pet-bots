// A sheet of where the hands go: a row for each creature, a column for each movement and each way it faces. It is for
// looking at arms that cross the body (B55), on any screen:
//   arms.html?hands=mouth,cross&faces=right,left,watcher,turn&who=steepwell,beware
//   arms.html?hands=mouth&film=turn                     the turn, one picture after the other
//   arms.html?hands=mouth&film=rise                     the hands on their way there and back
// `faces`: right and left look ahead, `quarter` a little to you, `watcher` looks out of the picture at you, `behind` over its shoulder, `turn` is in the
// middle of a turn. `records=ADDRESS`: a file with a list of records instead of the examples.
import { Color, Group, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { must } from '../../shared/check.ts';
import { CreatureFile, CreatureRecord } from '../../shared/creature.ts';
import { CreatureNow } from '../../shared/messages.ts';
import type { Hands } from '../motion/feelings.ts';
import { Finish } from '../ink/index.ts';
import { createStage } from '../stage.ts';
import { report, reportMistakes } from './report.ts';

reportMistakes();
const ask = new URLSearchParams(location.search);
const list = (name: string, or: string) => (ask.get(name) ?? or).split(',');
const get = async (address: string) => (await fetch(address)).json();
const from = ask.get('records');
const records: CreatureRecord[] = from
  ? ((await get(from)) as unknown[]).map((r) => must(CreatureRecord, r, 'a record'))
  : await Promise.all(list('who', 'steepwell,beware,thunderpuff').map(async (n) => must(CreatureFile, await get(`/shared/examples/creatures/${n}.json`), n).record));
const only = ask.get('only')?.split(',');
const shown = only ? records.filter((r) => only.includes(r.name.toLowerCase())) : records;

type Cell = { name: string; hands: Hands; face: string; settle: number; after: number; down?: boolean };
const film = ask.get('film'), frames = Number(ask.get('frames') ?? 12), every = Number(ask.get('every') ?? 45);
const cells: Cell[] = list('hands', 'mouth,cross,belly,heart,eyes').flatMap((h): Cell[] => {
  const hands = h as Hands;
  if (film === 'turn') return Array.from({ length: frames }, (_, i) => ({ name: `${h} ${i * every}`, hands, face: 'turn', settle: 2600, after: i * every }));
  // up for half of the film, and down again in the other half
  if (film === 'rise') return Array.from({ length: frames }, (_, i) => ({ name: `${h} ${i * every}`, hands, face: ask.get('face') ?? 'right', settle: 0, after: Math.min(i, frames / 2) * every, down: i > frames / 2, ...(i > frames / 2 && { settle: (i - frames / 2) * every }) }));
  return list('faces', 'right,left,watcher,turn').map((face) => ({ name: `${h} ${face}`, hands, face, settle: 2600, after: face === 'turn' ? Number(ask.get('after') ?? 190) : 0 }));
});

const S = Number(ask.get('size') ?? 200), VIEW = Number(ask.get('view') ?? 1.5);
const canvas = document.createElement('canvas'), renderer = new WebGLRenderer({ canvas, preserveDrawingBuffer: true }), finish = new Finish();
renderer.autoClear = false;
renderer.setSize(S, S, false);
finish.resize(S, S);
const sheet = document.createElement('canvas'), pen = sheet.getContext('2d')!;
sheet.width = S * cells.length;
sheet.height = S * shown.length;
pen.font = '12px sans-serif';

const T = 1_800_000_000_000;
// Kept to the end: with its last user a shader is thrown away, and every picture would have to make all of them again.
const kept: ReturnType<typeof createStage>[] = [];
const spent = { build: 0, move: 0, draw: 0 };
shown.forEach((record, row) =>
  cells.forEach((cell, col) => {
    const began = performance.now();
    const stage = createStage(), scene = new Scene().add(new Group().add(stage.group));
    stage.light(14, []);
    stage.creature(must(CreatureNow, { id: 'one', record, at: { patch: 'path', x: 0, z: 0 }, facing: cell.face === 'left' ? 'left' : 'right', feel: 'calm', stance: ask.get('stance') ?? 'stand' }, 'one'));
    stage.update(T);
    const m = stage.parts().actors[0].mover;
    const built = performance.now();
    let now = T;
    const play = (ms: number) => {
      for (const end = now + ms; now < end; ) stage.update((now = Math.min(end, now + 16)));
    };
    play(300);
    const look = { watcher: { x: 0, y: 0.5, z: 5 }, behind: { x: -3, y: 0.5, z: 0.5 }, quarter: { x: 1, y: 0.5, z: 1 } }[cell.face];
    // in the layer over all others, so that nothing it does by itself comes in between
    const want = (hands: Hands) => (m.layers.reflex.ask = { hands, look: () => look ?? { x: 3 * m.facing, y: 0.5, z: 1 } });
    want(cell.hands);
    if (cell.down) play(cell.after), want('down'), play(cell.settle);
    else {
      play(cell.settle);
      if (cell.face === 'turn') m.turn.to(-1);
      play(cell.after);
    }
    const moved = performance.now();
    const camera = new OrthographicCamera(-VIEW / 2, VIEW / 2, VIEW - 0.2, -0.2, -10, 10);
    camera.position.set(0, 0.3, 3);
    camera.rotation.x = -0.12;
    renderer.setRenderTarget(finish.target);
    renderer.setClearColor(new Color(0.72, 0.8, 0.72), 1);
    renderer.clear();
    renderer.render(scene, camera);
    finish.show(renderer);
    pen.drawImage(canvas, col * S, row * S);
    pen.fillText(`${record.name.slice(0, 11)} ${cell.name}`, col * S + 4, row * S + 13);
    kept.length ? stage.dispose() : kept.push(stage);
    spent.build += built - began, spent.move += moved - built, spent.draw += performance.now() - moved;
  }),
);
report({ text: Object.entries(spent).map(([what, ms]) => `${what} ${(ms / 1000).toFixed(1)} s`).join(', '), png: sheet.toDataURL('image/png') });
