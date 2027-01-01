// Many small pictures of the stage on one sheet, for looking at it without a screen (draw/look/firefox.ts).
//   sheet.html?who=beware,selvedge&do=calm,nap,walk        a row for each creature, a column for each thing they do
//   sheet.html?film=turn&who=beware                        one after the other, to see a movement
import { Color, Group, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { ItemRecord } from '../../shared/item.ts';
import { Act, CreatureNow, ThingNow } from '../../shared/messages.ts';
import { FeelSettings } from '../../shared/settings.ts';
import { FEELS } from '../../shared/verbs.ts';
import type { Feel } from '../../shared/verbs.ts';
import { Finish } from '../ink/index.ts';
import { createStage } from '../stage.ts';
import { report, reportMistakes } from './report.ts';

reportMistakes();
const ask = new URLSearchParams(location.search);
const get = async (path: string) => (await fetch(`/shared/examples/${path}.json`)).json();
const names = (ask.get('who') ?? 'beware,selvedge,steepwell,thunderpuff').split(',');
const plan = ask.get('plan');
const records = await Promise.all(names.map(async (n) => must(CreatureFile, await get(`creatures/${n}`), n).record));
const plum = must(ItemRecord, await get('items/bouncing-plum'), 'plum');

const film = ask.get('film'),
  frames = Number(ask.get('frames') ?? 12),
  every = Number(ask.get('every') ?? 60),
  first = Number(ask.get('from') ?? 0),
  hour = Number(ask.get('hour') ?? 14);
const doing = film ? Array.from({ length: frames }, () => film) : (ask.get('do') ?? 'calm,back,go,sit,nap,hold,happy,sad,cross,shy').split(',');
const S = Number(ask.get('size') ?? 220),
  VIEW = Number(ask.get('view') ?? 1.9);

const canvas = document.createElement('canvas'),
  renderer = new WebGLRenderer({ canvas, preserveDrawingBuffer: true }),
  finish = new Finish();
renderer.autoClear = false;
renderer.setSize(S, S, false);
finish.resize(S, S);
const sheet = document.createElement('canvas'),
  pen = sheet.getContext('2d')!;
sheet.width = S * doing.length;
sheet.height = S * records.length;
pen.font = '13px sans-serif';

const T = 1_800_000_000_000;
let kept: ReturnType<typeof createStage> | null = null; // to the end: with its last user a shader is thrown away, and every picture would make it again
records.forEach((given, row) => {
  const record = plan ? { ...given, body: { ...given.body, plan: plan as typeof given.body.plan } } : given;
  doing.forEach((what, col) => {
    const stage = createStage(),
      scene = new Scene().add(new Group().add(stage.group));
    stage.feel(must(FeelSettings, { turn: ask.get('turn') ?? 'card', springiness: Number(ask.get('spring') ?? 0.35) }, 'feel'));
    stage.light(hour, []);
    const at = (x: number) => ({ patch: 'path', x, z: 0 });
    const feel: Feel = (FEELS as readonly string[]).includes(what) ? (what as Feel) : 'calm';
    // `busy-play` and the like: the pastimes
    const [doWhat, pastime] = what.split('-'), holds = ['hold', 'give', 'show', 'toss', 'kick', 'put'].includes(what) || pastime === 'play' || pastime === 'study';
    stage.creature(must(CreatureNow, { id: 'one', record, at: at(0), facing: what === 'back' ? 'left' : 'right', feel, stance: what === 'nap' || what === 'sit' ? what : 'stand' }, 'one'));
    if (holds) stage.thing(must(ThingNow, { id: 'plum', record: plum, heldBy: 'one' }, 'plum'));
    if (what === 'take' || pastime === 'tend') stage.thing(must(ThingNow, { id: 'plum', record: plum, at: at(0.5) }, 'plum'));
    stage.update(T);
    const verb = !['calm', 'back', 'hold', 'turn', 'sit', 'nap'].includes(what) && feel === 'calm';
    let start = T + 200;
    if (verb) {
      const far = what === 'go' ? 0.9 : 0;
      stage.act(must(Act, { act: 1, who: 'one', do: doWhat, how: pastime ?? ask.get('how') ?? undefined, to: what === 'take' || pastime === 'tend' ? 'plum' : undefined, path: far ? [at(-far / 2), at(far / 2)] : [], starts: start, arrives: start + far * 2200, ends: start + far * 2200 + Number(ask.get('long') ?? 4000) }, what));
      if (what === 'take') setTimeout(() => {}, 0);
    }
    if (what === 'turn') stage.act(must(Act, { act: 1, who: 'one', do: 'wait', faces: 'left', path: [], starts: start, arrives: start, ends: start + 3000 }, what));
    const until = film ? start + first + col * every : start + Number(ask.get('at') ?? (what === 'go' ? 1000 : 2600));
    for (let t = T; t < until; t += 16) {
      if (what === 'take' && t > start + 500 && t < start + 520) stage.thing(must(ThingNow, { id: 'plum', record: plum, heldBy: 'one' }, 'plum'));
      stage.update(t);
    }
    stage.update(until);
    const mid = what === 'go' ? stage.where('one')!.middle : new Vector3();
    const camera = new OrthographicCamera(mid.x - VIEW / 2, mid.x + VIEW / 2, VIEW - 0.3, -0.3, -10, 10);
    camera.position.set(0, 0.55, 3);
    camera.rotation.x = -0.18;
    renderer.setRenderTarget(finish.target);
    renderer.setClearColor(new Color(0.72, 0.8, 0.72), 1);
    renderer.clear();
    renderer.render(scene, camera);
    finish.show(renderer);
    pen.drawImage(canvas, col * S, row * S);
    pen.fillText(film ? `${first + col * every} ms` : what, col * S + 6, row * S + 14);
    if (kept) stage.dispose();
    else kept = stage;
  });
});
report({ png: sheet.toDataURL('image/png') });
