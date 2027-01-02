// The home as the owner sees it. This file only ties the parts together: news come in through the room, the stage and the
// scenery are drawn through the lens, and the hand and the buttons send words back.
//
//   /home/                        the real home, from the server that sent this page
//   /home/?recording=star         a recorded piece of life, without a server (`stroll` walks through the whole glade)
//   /home/?recording=star&look    the same, as somebody who may only look. &hour=20 sets the time of day, &area=cave where it begins,
//                                 &season=summer shows another season than the real one (only here, nothing is saved)
//   &near=6 &view=sitting-back    how near the view comes, and who moves it (only here, nothing is saved; feel.near, feel.view)
//   &through=off                  scenery stays solid in front of everybody (through.ts; the setting is feel.seeThrough)
//   &keep=all                     a phone holds every area at once, as it did before (`lean` below). &lean: a PC does as a phone
//   &phone=old                    a phone, or a small window, as it looked before it got the grown interface (ui/screen.ts)
//   &memory                       what the page holds, and whether it lives through a trip to another app (memory-panel.ts)
//   &speed                        how fast this device draws it, with a test that sends its numbers (speed.ts)
import * as THREE from 'three';
import { must } from '../shared/check.ts';
import type { Stage } from '../shared/drawing.ts';
import { createStage } from '../draw/stage.ts';
import { Recording } from '../shared/messages.ts';
import type { Act, Aim } from '../shared/messages.ts';
import type { Feel } from '../shared/verbs.ts';
import { SEASONS, seasonNow } from '../shared/season.ts';
import type { Season } from '../shared/season.ts';
import type { Line } from '../shared/wind.ts';
import { FeelSettings, startingSettings } from '../shared/settings.ts';
import { Bubbles } from './bubbles.ts';
import { drawn, signNow } from './aim-signs.ts';
import { Caption } from './caption.ts';
import { Director, driftX, frame as framed } from './director.ts';
import type { Somebody, Subject, ViewMode } from './director.ts';
import { Dreams } from './dreams.ts';
import { Edge } from './edge.ts';
import { inView } from './edge-place.ts';
import type { Where } from './edge.ts';
import { Belongings, Pictures } from './together.ts';
import { Card, brushWords } from './card.ts';
import { OwnSheet, SAMPLE } from './own-sheet.ts';
import { keeperWatches, peek } from './scenery/snail.ts';
import { arrived } from './arrive.ts';
import { ShopPanel } from './shop.ts';
import { SHOP } from '../shared/shop.ts';
import { Clock } from './clock.ts';
import { Eye, sharpNear, sharpOn } from './eye.ts';
import { CLOSE_BY, Gaze, inTheMiddle } from './gaze.ts';
import { Forms } from './forms.ts';
import { eggState } from '../draw/things/egg.ts';
import { waitingEggSays } from './forms-words.ts';
import { areaAt, areasOf, groundAt, isLeap, onlyArea } from '../shared/place.ts';
import { NO_LONGER_SHY, OWNER } from '../shared/together.ts';
import { EAGER } from './scenery/portal.ts';
import { Hand } from './hand.ts';
import { answered, building, cover, ready, remember } from './loading.ts';
import { Lens, blurFor } from './lens.ts';
import { watchMemory } from './memory.ts';
import type { MemoryPanel } from './memory-panel.ts';
import { THRIFT, made, takeMade } from '../draw/ink/index.ts';
import { furnitureAt } from './furniture.ts';
import { Grown } from './grown.ts';
import { Notices } from './notices.ts';
import { Drum } from './drum.ts';
import { live } from './link.ts';
import type { Link, Listener } from './link.ts';
import { Pace, atMost, oneAtATime } from './pace.ts';
import { replay } from './replay.ts';
import { Room } from './room.ts';
import { Scenery, addArea } from './scenery/scenery.ts';
import { TREE, TREE_FIRE, inTree, roomAt } from '../shared/tree.ts';
import { shelfSpot } from './tree/hollow/inside.ts';
import { TreeVisit, onCushions } from './tree/visit.ts';
import { sceneButton } from './scenes.ts';
import { SeeThrough, wear } from './through.ts';
import type { Body } from './through.ts';
import type { SkyNow, Weather } from '../shared/sky.ts';
import { settingsForm } from './settings-form.ts';
import { signInNote } from './sign-in.ts';
import { Touches, nearest, spotsOf } from './touches.ts';
import { Words, pointOf, snowmanPoint, treeRooms } from './words.ts';
import { TalkLine, talksHere } from './talk.ts';
import { Album } from './album.ts';
import type { Named } from './words.ts';
import { mixer } from './mixer.ts';
import { readView } from './view.ts';
import type { KeptView } from './view.ts';
import { ECHOES, Sounds } from './sounds.ts';
import { letters } from './ui/creature-card.ts';
import { setHidden } from './ui/arrange.ts';
import type { Dweller } from './tree/game.ts';
import { PhoneBar, sayTo } from './ui/phone-bar.ts';
import { keyboardIs, onKind, safe, screenIs } from './ui/screen.ts';
import { Over } from './ui/over.ts';
import { SettingsChest } from './ui/settings.ts';
import { UiSounds } from './ui/sound.ts';
import { ThingPane } from './ui/thing-pane.ts';
import { Bits } from './ui/bits.ts';
import { MistAlbum } from './ui/mist.ts';
import { PopUps } from './ui/pop-ups.ts';
import { CallFlower, TopRow } from './ui/top-row.ts';
import { HollowShop } from './ui/hollow.ts';
import { KnotholeBasket } from './ui/knothole.ts';
import { fly } from './ui/fly.ts';
import { lookAt } from './ui/themes.ts';
import type { LookName } from './ui/themes.ts';
import { beyond, liftFor, slideFor } from './beside.ts';
import type { Box } from './beside.ts';
import { Toasts } from './toasting/play.ts';
import { RoomOpening } from './ceremony/play.ts';
import { bigEvent } from './tunes.ts';
import { hides } from './covers.ts';
import type { From } from './sounds.ts';
import { HeartMoments } from './heart-moment.ts';
import { MindBubbles } from './minds.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = at<HTMLCanvasElement>('picture');
const wishes = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches;
/**
 * A phone throws away a page that holds much, above all behind another app. So it holds only the area that is looked at, gives
 * its pictures back while out of sight, and lets go of its own copy of shapes that the graphics has (scenery.ts, thrift.ts).
 */
const lean = wishes.get('keep') !== 'all' && (phone || wishes.has('lean'));
THRIFT.on = lean;
let panel: MemoryPanel | null = null; // only with &memory: it is loaded at the end of this file
// Areas are built again and again then: whatever is not in the file from the server is remembered once it is worked out.
if (lean) made.keep = made.known;

// ---- the picture ----
if (wishes.has('memory')) watchMemory(); // before the renderer: it counts what is asked of the graphics
const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the lens does the last step to the screen's colours itself
// Apple's graphics take a `flat` value from the first corner of a triangle, WebGL from the last. Unless a page asks for the
// first, the browser rewrites the list of corners at every draw. All corners of our triangles agree (home/tests/phone.test.ts),
// so the picture is the same either way.
const corner = gl.getContext().getExtension('WEBGL_provoking_vertex') as { provokingVertexWEBGL(mode: number): void; FIRST_VERTEX_CONVENTION_WEBGL: number } | null;
corner?.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
const lens = new Lens(gl, phone ? { points: 38 } : {});
const pace = new Pace(Math.min(devicePixelRatio || 1, phone ? 1.75 : 2));
lens.fine = !phone; // the pixels of a phone are too small to see the difference
pace.giveUpFirst = () => lens.fine && !(lens.fine = false);
const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 80);
const scene = new THREE.Scene();
const eye = new Eye();
const clock = new Clock();
const living = createStage({ renderer: gl });
/** The rooms in the old tree, once the page has them (below): the stage needs their cushions (tree/visit.ts). */
let visit: TreeVisit | null = null;
let treeBottom = 0; // how much of the screen's bottom the row of faces takes, which the tree's door keeps clear of
const stage = onCushions(living, () => visit?.home.rooms ?? []);
const scenery = new Scenery(gl, { lean, ...(phone && { shadowPixels: 2816 }) });
const touches: Touches = new Touches({
  season: () => whichSeason(),
  sounds: {
    // What another page does in the other part of the world is not heard here.
    leaves: (x) => here(x) && sounds.noise({ what: 'leaves', id: 'finger', strength: 0.7 }, fromX(x)),
    splash: (x) => here(x) && sounds.noise({ what: 'splash', id: 'finger', strength: 0.35 }, fromX(x)),
    chime: (x, which) => here(x) && sounds.noise({ what: 'chime', id: 'finger', strength: which / 5 + 0.1 }, fromX(x)),
    knock: (x) => here(x) && sounds.knock(fromX(x)),
    click: (x, dark) => here(x) && sounds.click(fromX(x), dark),
    whoosh: (x) => here(x) && sounds.whoosh(fromX(x)),
  },
  startle: (x, z) => living.startle(x, z),
});
scene.add(scenery.group, stage.group, touches.group);

// ---- who is here, and what they do ----
const sounds = new Sounds();
let playsBehind = false; // set by the mixer: the music and the place go on when the page is out of sight
mixer(at('mixer'), (channel, level) => sounds.level(channel, level), (on) => (sounds.bubbles = on), (plays) => (playsBehind = plays));
let feel: FeelSettings = startingSettings().feel;
/** The picture of somebody or something; of whoever is an egg just now, the egg. Null while there is none yet. */
const pictureOf = (id: string): string | null => {
  const egg = room.eggOf(id);
  return stage.portrait(id, 128) ?? (egg && stage.portrait(egg, 128));
};
const bubbles = new Bubbles(at('bubbles'), pictureOf, speak, () => room.eggs.size > 0);
// ---- being told the story, and who moves the view ----
const caption = new Caption();
const director = new Director();
const dreams = new Dreams({ layer: at('bubbles'), picture: dreamPicture, murmur });
const heartMoments = new HeartMoments(at('bubbles'));
const minds = new MindBubbles(at('bubbles'), pictureOf, () => room.eggs.size > 0); // heart 9: its thoughts
const room = new Room(stage, clock, {
  welcome(news, first) {
    answered();
    bubbles.clear();
    edge.clear();
    caption.clear();
    dreams.clear();
    heartMoments.clear();
    minds.clear();
    director.forget();
    seenPresents = Math.max(0, ...(news.together?.found.map((f) => f.number) ?? []));
    if (waiting) isBack();
    scenery.place(news.place);
    visit?.news(news.tree);
    treeRooms(news.tree?.rooms.length ?? 0);
    stage.cushionsMoved();
    setSky(news.sky ?? { weather: 'clear', snowman: 0 });
    const season = seasonNow(SEASONS.find((s) => s === wishes.get('season')) ?? news.feel.season, news.when);
    scenery.season(season);
    if (first) {
      // Where most of them are; if there is nothing to choose, the first area.
      const areas = areasOf(news.place), many = (a: (typeof areas)[number]) => news.creatures.filter((c) => areaAt(news.place, c.at.x)?.id === a.id).length;
      const kept = keptView(), there = areas.find((a) => a.id === (wishes.get('area') ?? (kept?.area === TREE.area ? undefined : kept?.area)));
      const start = there ?? areas.filter((a) => a.id !== TREE.area).reduce((best, a) => (many(a) > many(best) ? a : best));
      fit(); // how far out and to the sides one may look depends on the shape of the screen
      eye.place(news.place, start.id);
      if (kept && start.id === kept.area) returnToView(kept);
      else eye.jump(news.creatures.find((c) => areaAt(news.place, c.at.x)?.id === start.id)?.at.x ?? (start.left + start.right) / 2);
    } else eye.place(news.place, eye.area);
    if (first) {
      // Loaded again in the middle of a room's opening, by somebody who was watching it: straight back in.
      const kept = keptView(), back = news.opens && kept?.area === TREE.area && Date.now() - kept.at < 60_000 ? news.opens.who : null;
      void buildAll(season).then(() => void (back && toRoom(back, false)));
    } else showArea();
    at('look').hidden = false; // a visitor sets the sound there too
    at('owners').hidden = news.may !== 'act';
    at('looker').hidden = news.may === 'act';
  },
  act: (act) => {
    bubbles.act(act);
    caption.act(act);
    dreams.act(act);
  },
  feel(now) {
    feel = own(now);
    useFeel();
    form.show(feel);
    void chest.heard();
  },
  scene(scene, playing) {
    caption.scene(scene, clock.now(), playing);
    if (scene.big) director.big(`scene ${scene.scene}`, { cast: scene.cast }, scene.ends + 30_000);
  },
  sceneOver(scene) {
    caption.over(scene, clock.now());
    director.over(`scene ${scene}`, clock.now() + 4000);
  },
  dream: (dream) => dreams.dream(dream, clock.now()),
  heard(who) {
    who.forEach((id) => living.hears(id));
    words.heard(who);
  },
  heart(who, hearts) {
    heartMoments.show(who, hearts);
    sounds.heart(hearts, from(who));
  },
  farewell(who) {
    const where = stage.where(who.id);
    const watched = eye.following === who.id || (where && Math.abs(where.middle.x - eye.is.x) < 7);
    if (!where || (director.mode === 'yours' && !watched)) return; // one looks at something else: then nothing is forced on anybody
    // The friends and the gate in one picture. The camera stays with those who stay, and lets the other one go.
    const x = where.middle.x + Math.sign(where.middle.x) * 0.9;
    if (director.mode === 'yours') eye.show(x, 0.95, eye.near);
    else director.big(`farewell ${who.id}`, { x }, clock.now() + 30_000);
    sounds.farewell();
    at('dusk').classList.add('falls');
    setTimeout(() => at('dusk').classList.remove('falls'), 60_000); // if it should never get through the gate
  },
  left(who) {
    if (!at('dusk').classList.contains('falls')) return;
    at('last-words').textContent = `${who.record.name} has left for good.`;
    at('last-words').classList.add('shown');
    setTimeout(() => {
      at('last-words').classList.remove('shown');
      at('dusk').classList.remove('falls');
    }, 9000);
  },
  changed() {
    if (room.shop) chest.sparks(!room.shop.free);
    card.refresh();
    belongings.refresh();
    forms.refresh();
  },
  sky: setSky,
  tree() {
    const was = visit?.home.rooms.length;
    visit?.news(room.tree);
    treeRooms(room.tree?.rooms.length ?? 0);
    if (was !== room.tree?.rooms.length) stage.cushionsMoved(); // the ring has grown or closed up: the cushions moved
  },
  opens: (c) => opening.begin(c),
  together() {
    card.together();
    belongings.refresh();
    presents();
  },
  // Your own finger has been answered at once: what comes back from the server about it is not played again.
  touched: ({ point, how, until }, fresh) => {
    const known = room.place?.points.find((p) => p.id === point);
    if (fresh && known && performance.now() - (touchedByMe.get(point) ?? -1e9) > ECHO) touches.touched(room.place!, known, how, !!until);
  },
  gusted: (from, to, line) => {
    if (performance.now() - gustedByMe > ECHO) blowAll(from, to, line);
  },
  lamps: () => scenery.putOut([...room.dark.keys()].flatMap((id) => {
    const point = room.place?.points.find((p) => p.id === id);
    return point ? [spotsOf(room.place!, point)[0]] : [];
  })),
});
const ECHO = 4000; // ms within which the server's word about a touch is taken to be about yours
const touchedByMe = new Map<string, number>();
let gustedByMe = -1e9;
/** A gust is seen in the scenery and felt by whoever stands in it. */
function blowAll(from: number, to: number, line?: Partial<Line>): void {
  touches.gust(from, to, line);
  living.gust(from, to, line);
}
/** What the address asks for in place of a setting, for trying it: never saved. */
function own(settings: FeelSettings): FeelSettings {
  const near = Number(wishes.get('near')), view = wishes.get('view');
  const through = wishes.get('through');
  return { ...settings, ...((through === 'on' || through === 'off') && { seeThrough: through === 'on' }), ...(near >= 4 && near <= 14 && { near }), ...((view === 'yours' || view === 'big-moments' || view === 'sitting-back') && { view }) };
}
let blur = feel.blur; // the setting, or what is just being tried out with the slider
function useFeel(): void {
  blur = feel.blur;
  eye.near = feel.near;
  who();
  season();
}
/** The season to show: by the calendar, or as chosen under "Settings". */
const whichSeason = (): Season => seasonNow(SEASONS.find((s) => s === wishes.get('season')) ?? feel.season, clock.now());
/**
 * The shapes of the place, as the server has worked them out ahead (draw/ink/made.ts), which saves most of the time of
 * building. Without them, or with old ones, what is missing is worked out here.
 */
async function fetchShapes(season: Season): Promise<void> {
  try {
    // A phone waits while the server works them out, which is still much quicker than itself. A PC takes them only if they are there.
    const answer = await fetch(`/made/surfaces-${season}${phone ? '' : '?if-ready'}`, { signal: AbortSignal.timeout(15_000) });
    if (answer.ok) takeMade(await answer.arrayBuffer());
  } catch {} // then it is built here
}
/** Rain and snow are seen by the scenery and heard out of doors. */
let weather: Weather = 'clear';
let snowmanStands = false;
function setSky(sky: SkyNow): void {
  weather = sky.weather;
  snowmanStands = sky.snowman > 0;
  scenery.sky(sky);
  hearSky();
}
function hearSky(): void {
  sounds.weather(room.place && areaAt(room.place, eye.is.x)?.roof ? 'clear' : weather);
}
// The sound of the place and the tune: both follow the view, the hour and the season, which change slowly.
setInterval(() => {
  if (!room.place) return;
  const tree = eye.area === TREE.area; // inside the old tree the outdoors is silent, and the fire is the tree's (tree/visit.ts)
  sounds.around({ hour: clock.hour(), season: whichSeason(), weather, cave: !tree && !!areaAt(room.place, eye.is.x)?.roof, x: eye.is.x, tree });
}, 1000);
/** Snow, blossom or falling leaves: by the calendar, or as chosen under "Settings". A new season is built while the page is open. */
function season(): void {
  const wish = SEASONS.find((s) => s === wishes.get('season')) ?? feel.season;
  if (!scenery.season(seasonNow(wish, clock.now())) || !eye.area || travels || preparing) return;
  // It is built anew, which takes a moment: under the veil.
  underVeil(async () => {
    made.known.clear(); // those of the season before
    await fetchShapes(whichSeason());
    if (lean) await rebuild();
    showArea();
    if (!lean) made.known.clear();
  });
}
// The first picture of a new stage portrait is slow on a phone: one at a time, and not under a moving finger.
const portrait = stage.portrait.bind(stage);
let pressed = false;
if (phone) {
  canvas.addEventListener('pointerdown', () => (pressed = true));
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => (pressed = false));
  stage.portrait = oneAtATime(portrait, 300, () => pressed);
}

// Everything is built behind the loading screen (buildAll). Only a new season can leave an area unbuilt later, if the other
// one is shown just then. A PC builds that again bit by bit; a phone, where a step is felt, when somebody goes there.
let preparing = false; // behind the loading screen: nothing is drawn meanwhile
if (!phone) setInterval(() => !document.hidden && !travels && !preparing && scenery.prepare(), 700);
/**
 * Everything that would hold the page up later is done now, in steps, so that the loading screen moves in between: both areas
 * are built and drawn once (which sends them to the graphics), and the faces of those who live here.
 */
async function buildAll(season: Season): Promise<void> {
  preparing = true;
  const breathe = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
  try {
    const expected = Number(localStorage.getItem('loading-steps')) || (lean ? 18 : 34);
    let steps = 0;
    await fetchShapes(season);
    await breathe();
    await build(() => building(Math.min(0.85, (0.85 * ++steps) / expected)));
    localStorage.setItem('loading-steps', String(steps));
    fit();
    aimCamera();
    touches.warm(true); // or the first shaken branch would hitch while its shader is made
    await warm();
    touches.warm(false);
    building(0.9);
    await Promise.race([letters(), new Promise((ok) => setTimeout(ok, 4000))]); // the card's, if they come at all
    for (const id of room.creatures.keys()) {
      portrait(id, 128);
      await breathe();
    }
  } finally {
    // A few megabytes. A lean page builds areas again and again, and keeps them.
    if (!lean) made.known.clear();
    preparing = false;
    showArea();
    panel?.built(eye.area, performance.now());
  }
}
const breathe = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
/** Builds what is not there yet, of what this page holds, in steps, so that the screen over it can move in between. */
async function build(stepped: () => void = () => {}): Promise<void> {
  // Waiting for the screen after every step would add up to a second where the steps are short: so only when some time has passed.
  let since = performance.now();
  while (scenery.prepare(eye.area)) {
    stepped();
    if (performance.now() - since < 100) continue;
    await breathe();
    since = performance.now();
  }
}
/** Draws every area that is built once, which sends it to the graphics. The one that is shown last, to set its light. */
async function warm(): Promise<void> {
  const areas = areasOf(room.place!).filter((a) => scenery.has(a.id) || (!lean && a.id === eye.area));
  for (const zone of [...areas.filter((a) => a.id !== eye.area), ...areas.filter((a) => a.id === eye.area)]) {
    scenery.show(zone.id);
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => o.frustumCulled && (hidden.push(o), (o.frustumCulled = false))); // also what is outside the picture
    scenery.update(clock.hour(), lens.look, eye.is);
    lens.draw(scene, camera);
    // Once more with everything see-through, so that the graphics has that shader ready before it is first needed.
    for (const mesh of scenery.inked()) wear(mesh, true);
    lens.draw(scene, camera);
    for (const mesh of scenery.inked()) wear(mesh, false);
    for (const o of hidden) o.frustumCulled = true;
    await breathe();
  }
}
/** The area that is shown, built anew while the veil or the loading screen is over the picture. */
async function rebuild(): Promise<void> {
  if (!room.place || scenery.has(eye.area)) return;
  const began = performance.now();
  preparing = true;
  try {
    await build();
    aimCamera();
    touches.warm(true);
    await warm();
    touches.warm(false);
  } finally {
    preparing = false;
    panel?.built(eye.area, performance.now() - began);
  }
}
/**
 * Changes the picture while the light of the portal is over it: it comes back only when the first new one has been drawn
 * (and then `done`). Building may take some seconds on a phone.
 */
let veiled = 0;
function underVeil(change: () => void | Promise<void>, done: () => void = () => {}): void {
  veiled++;
  at('veil').classList.add('on');
  setTimeout(async () => {
    try {
      await change();
    } finally {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!--veiled) at('veil').classList.remove('on');
        done();
      }));
    }
  }, 260);
}
setInterval(season, 60_000); // a new season may begin while the page is open
/** Is it in the part of the place that is shown? The others are not heard either. */
const isNear = (id: string): boolean => {
  const where = stage.where(id);
  return !where || !isLeap(where.middle, eye.is);
};
function speak(act: Act, words: string): void {
  const who = room.creatures.get(act.who);
  if (!who || !isNear(act.who)) return;
  sounds.say(words, who.record.voice, act.feel ?? who.feel, from(act.who), act.who);
  // The stone with the open mouth in the cave answers: rings and ghostly bubbles come out of it, smaller and fainter each time.
  const stone = act.words && room.place?.points.find((p) => p.id === 'echo-stone')?.at, where = stage.where(act.who)?.middle;
  if (!stone || !where || Math.hypot(where.x - stone.x, where.z - stone.z) > 1.5) return;
  sounds.echo(words, who.record.voice, act.feel ?? who.feel, from(act.who), act.who);
  const mouth = new THREE.Vector3(stone.x, groundAt(room.place!, stone.x).height + 0.36, stone.z - 0.6);
  ECHOES.forEach(({ wait }, i) => setTimeout(() => {
    const p = mouth.clone().project(camera);
    if (isLeap(stone, eye.is) || Math.abs(p.x) > 1) return;
    const again = document.createElement('div'), bubble = document.createElement('p');
    again.className = `echo echo-${i + 1}`;
    again.style.setProperty('--one', `${canvas.clientHeight / eye.tall()}px`); // so large is a length of 1 on the screen now
    Object.assign(again.style, { left: `${(p.x * 0.5 + 0.5) * canvas.clientWidth}px`, top: `${(0.5 - p.y * 0.5) * canvas.clientHeight}px` });
    bubble.textContent = words;
    again.append(...[0, 1, 2].map(() => document.createElement('i')), bubble);
    at('bubbles').append(again);
    setTimeout(() => again.remove(), 3000);
  }, wait * 1000));
}
stage.onSound = (heard) => isNear(heard.id) && sounds.noise(heard, from(heard.id), room.things.get(heard.id)?.record);
// Where a thing a creature puts away flies to (I42; draw/stage.ts): in the tree, onto its place on the shelf of the room it
// goes to (or the chest). Anywhere else, the glade or the cave, null: thrown the same way, it vanishes in sparkles at the top.
stage.awayTo = (t, from) => {
  const place = room.place, rooms = visit?.home.rooms ?? [], k = rooms.findIndex((r) => r.who === t.in && r.built);
  if (!place || !t.room || k < 0 || !inTree(from.x)) return null;
  const floor = place.patches.find((q) => q.id === TREE.area)?.height ?? 0, middle = roomAt(k, rooms.length);
  const spot = shelfSpot(giftsOf(t.in!).findIndex((g) => g.id === t.id));
  return { x: middle.x + spot.x, y: floor + spot.y, z: middle.z + spot.z };
};
const here = (x: number): boolean => !isLeap({ x }, eye.is);
/** How close by it sounds: by how far from the eye it is, so that what is at the back is a little quieter than what is in front. */
const nearAt = (z: number): number => Math.max(0.3, Math.min(1, 6 / Math.max(1, camera.position.z - z)));
/** The same for a spot of the home, for what your finger does there. */
function fromX(x: number): From {
  return { side: new THREE.Vector3(x, eye.is.y, 0).project(camera).x, near: nearAt(0) };
}
/** Where on the screen somebody is, for the ear: what happens far outside the picture is only just heard. */
function from(id: string): From {
  const where = stage.where(id);
  if (!where) return { side: 0, near: 0.5 };
  const { x } = where.middle.clone().project(camera);
  const outside = Math.max(0, Math.abs(x) - 1);
  return { side: x, near: Math.max(0.05, nearAt(where.middle.z) - outside * 0.6) };
}

// ---- two who whirl round each other ----
let heardWhirl = 0; // the one whose music plays
/** It grows dark round them, and there is music: also for whoever comes in the middle of it, but not for whoever has something else in the picture. */
function joinWhirl(): void {
  const c = room.ceremony, now = clock.now(), w = c?.whirl;
  const sees = !!c && !!w && now >= w.starts - 600 && now < w.ends && (eye.sees(c.at.x) || (heardWhirl === w.starts && areaAt(room.place!, c.at.x)?.id === eye.area));
  at('hush').classList.toggle('falls', sees);
  if (!sees || !w || heardWhirl === w.starts) return;
  heardWhirl = w.starts;
  sounds.whirl((w.starts - now) / 1000, (w.swaps - now) / 1000);
}
setInterval(joinWhirl, 200);

// ---- the connection ----
const listener: Listener = {
  news: (news) => {
    if (album.watching) return; // the room is showing a kept moment; afterwards it asks how things are now
    room.hear(news);
    if (!recording && !waiting && news.kind !== 'welcome') clock.heard(news.when);
    if (news.kind === 'welcome') void album.ask();
  },
  away: (away) => (at('away').hidden = !away),
};
let link: Link | null = null;
// Signed in: the home is asked for again, and this time it greets the owner.
signInNote(at<HTMLDetailsElement>('looker'), () => link?.afresh());
const tell: Link['tell'] = async (say) => (!album.watching && link?.tell(say)) || { ok: false, lines: [] }; // what was is not to be touched
// A question with pictures over somebody's head (questions.ts): your tap is its answer.
bubbles.answers = { may: () => room.may === 'act' && !album.watching, tell: (who, asked, pick) => void tell({ kind: 'answer', who, asked, pick }) };
const recording = wishes.get('recording');
if (recording && /^[a-z0-9-]+$/.test(recording)) {
  let file = await fetch(`./recordings/${recording}.json`); // ours, or one of the examples
  if (!file.ok) file = await fetch(`/shared/examples/recordings/${recording}.json`);
  link = replay(must(Recording, await file.json(), recording), listener, { may: wishes.has('look') ? 'look' : undefined });
} else link = live(listener);

// ---- coming back ----
// A hidden page gets no frames, but its news pile up (and a sleeping laptop loses the time as well). So after a pause nothing of
// that is played: the page asks how things are now. Usually the answer is there within a moment, in which the last picture just
// stays, and everybody goes on from where they are. Only after a long time away, or if the answer takes a while, does the loading
// screen come back.
const AWAY = { hidden: 3000, asleep: 20_000, long: 30 * 60_000 }; // ms without a frame. A visible page may just be busy
const PATIENCE = { answer: 1500, atAll: 8000, least: 1400 }; // for the answer; for good; and how long the screen stays at least
let wasHidden = document.hidden;
document.addEventListener('visibilitychange', () => (wasHidden ||= document.hidden));
let waiting = 0; // since when we have been waiting for the answer
let covered = 0; // since when the loading screen has been there again
function comeBack(gap: number): void {
  waiting = Date.now();
  room.startAfresh();
  bubbles.clear();
  edge.clear();
  if (gap > AWAY.long) coverUp();
  link?.afresh();
}
function coverUp(): void {
  if (covered) return;
  covered = Date.now();
  sounds.hush();
  at('dusk').classList.remove('falls');
  cover();
}
/** The answer is there, or there will be none: then the home is shown as it was last known. */
function isBack(): void {
  waiting = 0;
  if (covered) setTimeout(ready, Math.max(300, PATIENCE.least - (Date.now() - covered)));
  covered = 0;
}

// ---- out of sight, a lean page holds less ----
document.addEventListener('visibilitychange', () => {
  if (!lean) return;
  if (!document.hidden) return void (resized = true); // the canvas and the pictures are made again with the next frame
  scenery.release();
  lens.release();
  gl.setSize(1, 1, false);
});
// The graphics may take its memory back, behind another app above all. A lean page has no copy of the shapes then.
canvas.addEventListener('webglcontextrestored', () => {
  lens.release();
  resized = true;
  if (!lean) return scenery.release();
  scenery.lost();
  underVeil(async () => {
    await rebuild();
    showArea();
  });
});

// ---- where you were ----
const VIEW = `view${wishes.get('recording') ? `:${wishes.get('recording')}` : ''}`;
function keptView(): KeptView | null {
  try {
    return readView(localStorage.getItem(VIEW), Date.now());
  } catch {
    return null; // this browser keeps nothing
  }
}
function returnToView({ x, y, far, following, satBack: sat }: KeptView): void {
  if (sat !== undefined) (satBack = sat), who();
  if (following && room.creatures.has(following)) eye.follow(following);
  eye.restore(x, y, far);
}
function keepView(): void {
  if (!room.place || !eye.area || preparing || travels || album.watching) return;
  const { x, y, far } = eye.wants;
  const view: KeptView = { area: eye.area, x, y, far, following: eye.following ?? undefined, satBack: satBack ?? undefined, at: Date.now() };
  try {
    localStorage.setItem(VIEW, JSON.stringify(view));
  } catch {} // full, or not allowed
}
setInterval(() => !document.hidden && keepView(), 1000);
document.addEventListener('visibilitychange', () => document.hidden && keepView());
addEventListener('pagehide', keepView);

// ---- is somebody really there? ----
// An open page may be on a second screen with nobody in front of it. What happens only once waits for somebody who has touched
// something lately.
const THERE = 4 * 60_000;
let touchedAt = Date.now();
for (const sign of ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const) window.addEventListener(sign, () => {
  touchedAt = Date.now();
  link?.there(true);
}, { passive: true });
setInterval(() => link?.there(Date.now() - touchedAt < THERE), 5000);

// ---- the other side of the portal ----
/** Everything that depends on which part of the place is shown. */
function showArea(): void {
  const { place } = room, zone = place && areasOf(place).find((a) => a.id === eye.area);
  if (!zone) return;
  scenery.show(eye.area);
  const depths = onlyArea(place, zone).patches.flatMap((p) => p.corners.map((c) => c.z));
  [deep, ahead] = [0.35 - Math.min(...depths), Math.max(...depths)];
  const other = otherArea(), short = other?.name.split(' ').at(-1) ?? '';
  at('through').hidden = !other || eye.area === TREE.area; // out of the tree through its door
  at('through-name').textContent = short.replace(/^./, (x) => x.toUpperCase());
  at('through').setAttribute('aria-label', `Go to ${other?.name ?? ''}`);
  if (!album.watching) link?.shows(eye.area);
  hearSky();
}
const otherArea = () => (room.place ? (areasOf(room.place).find((a) => a.id !== eye.area && a.id !== TREE.area) ?? null) : null);
/** The ring that is in the picture, as a circle on the screen; and where it leads to. */
function ring() {
  const { place } = room, j = place?.joins.find((x) => x.by === 'portal' && x.to.x < TREE.x - 20 && x.from.x < TREE.x - 20); // the ring, not the tree's door
  if (!place || !j) return null;
  const [here, there] = areaAt(place, j.from.x)?.id === eye.area ? [j.from, j.to] : [j.to, j.from];
  const middle = new THREE.Vector3(here.x, groundAt(place, here.x).height + 0.57, here.z).project(camera), { left, top, width, height } = canvas.getBoundingClientRect();
  return { there, x: left + (middle.x * 0.5 + 0.5) * width, y: top + (0.5 - middle.y * 0.5) * height, r: (0.75 / eye.tall()) * height };
}
let travels = false;
/** To another part of the place: the picture sinks into light for a moment, and comes back over there. */
function travel(area: string, to: { x: number; y?: number; far?: number }, then = () => {}): void {
  if (travels) return;
  travels = true;
  underVeil(async () => {
    eye.enter(area, to.x, to.y, to.far);
    if (lean) await rebuild();
    showArea();
    resized = true; // the tree has a camera of its own kind: the next frame sets the game's again
    then();
  }, () => (travels = false));
}
function goThrough(): void {
  const other = otherArea(), door = ring();
  if (!other || !door) return;
  card.show(null);
  belongings.show(null);
  eye.follow(null);
  ownWay(); // so it does not take you straight back, which would build both anew
  // To somebody, if there is anybody over there; otherwise to the ring.
  const who = [...room.creatures.keys()].map((id) => stage.where(id)?.middle).find((m) => m && m.x >= other.left && m.x <= other.right);
  travel(other.id, { x: who?.x ?? door.there.x + Math.sign((other.left + other.right) / 2 - door.there.x) * 3 });
}
at('through').addEventListener('click', goThrough);
/** Held in front of the ring for a moment, somebody or something goes through it in your hand. */
let held = 0, armed = true;
function carryThrough(seconds: number): void {
  const finger = hand.finger, door = finger && ring(), inside = !!finger && !!door && Math.hypot(finger.x - door.x, finger.y - door.y) < door.r;
  if (!inside) armed = true; // it has to come out of the ring before it can go back
  held = inside && armed ? held + seconds : 0;
  EAGER.value += ((inside && armed ? 1 : 0) - EAGER.value) * (1 - Math.exp(-seconds * 6));
  const other = otherArea();
  if (held < 0.7 || !door || !other) return;
  held = 0;
  armed = false;
  sounds.noise({ what: 'portal', id: 'ring', strength: 1 }, { side: 0, near: 1 });
  ownWay();
  travel(other.id, { x: door.there.x + Math.sign((other.left + other.right) / 2 - door.there.x) * 2, far: Math.min(eye.wants.far, 9) }, () => {
    aimCamera();
    hand.through(door.there.z + 0.5);
  });
}

// ---- who moves the view ----
/** A phone held upright sits back from the start, unless the view is the owner's. The button says otherwise, for this page only. */
const upright = phone && innerHeight > innerWidth;
let satBack: boolean | null = null;
function who(): void {
  const sits = satBack ?? (feel.view === 'sitting-back' || (upright && feel.view !== 'yours'));
  const mode: ViewMode = sits ? 'sitting-back' : feel.view === 'sitting-back' ? 'big-moments' : feel.view;
  director.mode = mode;
  at('sit-back').setAttribute('aria-pressed', String(sits));
}
/**
 * You choose to go somewhere yourself: out of the tree or into it, through the ring, to somebody. That ends sitting back, until you
 * ask for it again; otherwise the view went straight back to whoever it was watching (B41). Only moving the view a little does not.
 */
function ownWay(): void {
  if (director.mode === 'sitting-back') (satBack = false), who();
  director.handed(clock.now());
}
at('who').addEventListener('click', (e) => (e.target as Element).closest('[data-who]') && ownWay(), true);
at('sit-back').addEventListener('click', () => {
  satBack = director.mode !== 'sitting-back';
  if (satBack) {
    eye.follow(null);
    moved = eye.moved;
    director.resume();
  }
  who();
  decide();
});
/** A present has been set down for you. */
let seenPresents = 0;
function presents(): void {
  for (const f of room.together?.found ?? []) {
    if (f.number <= seenPresents) continue;
    seenPresents = f.number;
    const at = f.kind === 'present' && f.thing ? room.things.get(f.thing)?.at : undefined;
    if (at) director.big(`present ${f.number}`, { x: at.x }, clock.now() + 10_000);
  }
}
/** Once a second: what there is to see, and which of it the director takes. */
function decide(): void {
  const { place } = room, now = clock.now();
  if (!place || preparing) return;
  for (const e of room.eggs.values()) if (e.called) director.big(`egg ${e.id}`, { x: e.at.x }, now + 8000);
  const opened = room.opened;
  if (opened && now - opened.when < 14_000) director.big(`egg ${opened.egg}`, { cast: [opened.who] }, opened.when + 14_000);
  const c = room.ceremony;
  if (c && now >= c.begins && now < c.until) director.big(`ceremony ${c.begins}`, { x: c.at.x }, c.until);
  const held = new Set([...room.things.values()].map((t) => t.heldBy));
  const somebody: Somebody[] = [];
  for (const [id, creature] of room.creatures) {
    const where = stage.where(id), act = room.acts.get(id), doing = act && now < act.ends ? act : undefined;
    if (!where) continue;
    somebody.push({
      id,
      x: where.middle.x,
      asleep: doing ? doing.do === 'nap' : creature.stance === 'nap' || creature.stance === 'sleep',
      walking: !!doing?.path.length && now < doing.arrives,
      holding: held.has(id) || doing?.do === 'make' || !!creature.carried,
      busyWith: !!doing?.to && room.creatures.has(doing.to) && doing.to !== id,
      speaking: bubbles.speaking(id, now),
    });
  }
  director.choose(now, { somebody, scene: room.scene, here: (x) => areaAt(place, x)?.id === eye.area || !place.areas });
}
setInterval(() => !document.hidden && decide(), 1000);
// ---- see it again ----
/** Whom a kept moment is about, for the view; null once you have moved it yourself. */
let replayed: { cast: string[]; moved: number } | null = null;
const album = new Album({
  room, stage,
  holds: (ms) => clock.behind(ms),
  speed: (rate) => clock.speed(rate),
  closeOthers: () => (card.show(null), belongings.show(null), belongings.closePanels(), forms.showEgg(null), grown.show(null), words.close(), (at('sheet').hidden = true)),
  begin() {
    if (hand.brush) takeBrush(false);
    card.show(null);
    eye.follow(null);
    at('dusk').classList.remove('falls');
    at('last-words').classList.remove('shown');
    sounds.hush();
    room.startAfresh();
    edge.clear();
    homeCovered(); // the live home is hidden while it plays
  },
  look(cast) {
    const where = cast.map((id) => room.creatures.get(id)?.at).filter((x) => x !== undefined);
    if (!where.length || !room.place) return;
    const x = where.reduce((sum, s) => sum + s.x, 0) / where.length;
    const area = areaAt(room.place, where[0].x)?.id ?? eye.area;
    const go = () => {
      eye.enter(area, x, 0.95, eye.farFor(3.6));
      if (area === TREE.area) visit?.home.whole();
      replayed = { cast, moved: eye.moved };
    };
    if (!lean || scenery.has(area)) return go(), showArea();
    underVeil(async () => {
      go();
      await rebuild();
      showArea();
    });
  },
  end() {
    replayed = null;
    at('dusk').classList.remove('falls');
    at('last-words').classList.remove('shown');
    sounds.hush();
    room.startAfresh();
    bubbles.clear();
    // A new connection, and with it a new welcome: how everything is now.
    if (recording) return link?.afresh();
    link?.close();
    link = live(listener);
    link.shows(eye.area);
    homeCovered(); // the moment is over: the new connection says it is watching, unless the settings hide it
  },
});

/** The view is not moved away from somebody who holds it, reads a card, or has asked to follow. */
const occupied = () => hand.busy || !!eye.following || !!hand.brush || words.typing || ['card', 'thing', 'egg', 'changed', 'grown', 'hearts', 'basket', 'shop', 'sheet', 'spot', 'say', 'album', 'more'].some((id) => !at(id).hidden) || travels || (opening.time !== null && !!visit?.inside); // a room that is being opened has the view
let moved = 0;
/** Whom the view that moves by itself is showing. */
let showing: readonly string[] = [];
/** Who or what is being looked at: followed, or else with an open card, or else shown by the view. */
function lookedAt(): THREE.Vector3[] {
  const opened = card.who ?? belongings.looksAt;
  const ids = eye.following ? [eye.following] : opened ? [opened] : showing;
  return ids.flatMap((id) => {
    const where = stage.where(id);
    return where && eye.sees(where.middle.x) ? [where.middle] : [];
  });
}
/** Every frame: glides to what the director has taken. */
function direct(now: number): void {
  if (eye.moved !== moved) {
    moved = eye.moved;
    director.handed(now);
    showing = []; // the view is yours again
  }
  if (replayed && replayed.moved !== eye.moved) replayed = null;
  const subject: Subject | null = album.watching ? replayed && { cast: replayed.cast.filter((id) => room.creatures.has(id)) } : director.subject, { place } = room;
  if (!subject || !place || occupied()) return;
  // Whom it shows: they are kept sharp, also after the view has stopped moving.
  if (subject === 'drift') showing = [];
  else if ('cast' in subject) showing = subject.cast;
  else showing = [...room.creatures.keys()].filter((id) => Math.abs((stage.where(id)?.middle.x ?? Infinity) - subject.x) < 2);
  const view = viewOf(subject, now);
  if (view) eye.glide(view.x, view.y, view.far);
}
function viewOf(subject: Subject, now: number): { x: number; y: number; far: number } | null {
  const { place } = room;
  if (subject === 'drift') {
    const zone = areasOf(place!).find((a) => a.id === eye.area)!;
    return { x: driftX(now, zone.left, zone.right), y: 0.9, far: 10.5 };
  }
  if ('x' in subject) return { x: subject.x, y: 0.95, far: Math.max(eye.close, eye.farFor(3.6)) };
  const first = subject.cast.find((id) => bubbles.speaking(id, now));
  const spots = [...(first ? [first] : []), ...subject.cast.filter((id) => id !== first)].flatMap((id) => {
    const w = stage.where(id);
    return w ? [{ x: w.middle.x, y: w.middle.y, height: w.height }] : [];
  });
  const big = room.scene?.big || (room.opened && now - room.opened.when < 14_000);
  return framed(spots, big ? eye.close : eye.near, (across) => eye.farFor(across), (up) => eye.farForTall(up));
}
// Sitting back, the buttons leave the picture alone until there is a touch.
let lastTouch = Date.now();
for (const sign of ['pointerdown', 'keydown', 'wheel'] as const) window.addEventListener(sign, () => (lastTouch = Date.now()), { passive: true });
window.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && (lastTouch = Date.now()), { passive: true });
setInterval(() => document.body.classList.toggle('sat-back', director.mode === 'sitting-back' && Date.now() - lastTouch > 6000 && !words.typing && ['card', 'thing', 'hearts', 'basket', 'shop', 'sheet', 'spot', 'say', 'more'].every((id) => at(id).hidden)), 500);

// ---- what somebody dreams of ----
/** The sign that stands for a point of the place in a dream: there is no picture of the scenery. */
const POINT_SIGNS: Partial<Record<string, NonNullable<Aim['sign']>>> = { water: 'water', view: 'view', portal: 'portal', nest: 'nest', gifts: 'gifts', play: 'play', hide: 'hide', shelf: 'shelf', shop: 'shop', farewell: 'gate', sleep: 'bed', bath: 'bath', open: 'stroll' };
function dreamPicture(id: string, feel: Feel): HTMLElement | null {
  const point = pointOf(room.place, id);
  if (point) {
    const box = document.createElement('span');
    box.innerHTML = drawn(signNow(POINT_SIGNS[point.kind] ?? 'stroll', room.eggs.size > 0)); // our own drawings
    return box;
  }
  const src = room.creatures.has(id) ? (living.face(id, feel, 128) ?? pictureOf(id)) : pictureOf(id);
  return src ? Object.assign(new Image(), { src, alt: '' }) : null;
}
/** Sleepy babble, very quiet: it is only talking in its sleep. */
function murmur(who: string, words: string): void {
  const creature = room.creatures.get(who);
  if (creature && isNear(who)) sounds.say(words, creature.record.voice, 'sleepy', { ...from(who), near: from(who).near * 0.6 }, who);
}

// ---- hands and buttons ----
const pictures = new Pictures(pictureOf);
/** The stall, if it is in this part of the place: the middle of the picture, or where on the screen it is. */
const stall = () => { const c = room.place?.counter; return c && !isLeap(c, eye.is) ? c : null; };
const uiSounds = new UiSounds(() => sounds.forUi);
const rowHeight = () => at('who').offsetHeight;
const hollow = new HollowShop({ sounds: uiSounds, rowHeight, close: () => belongings.closePanels(), mine: () => shop.forMe() });
const knothole = new KnotholeBasket({ sounds: uiSounds, rowHeight, close: () => belongings.closePanels() });
const shop = new ShopPanel({
  grown: hollow,
  wished,
  async gladden({ thing }, to, send) {
    peek();
    if (screenIs.grown) flyFromShop(thing, document.querySelector(`#who [data-who="${CSS.escape(to)}"]`));
    if ((await gladden(to, send)).ok) screenIs.grown ? uiSounds.bought() : sounds.bell();
  },
  room, tell, pictures, now: () => clock.now(), bell: () => sounds.bell(),
  look: () => { const c = stall(); if (c && !(screenIs.wide && card.who)) (eye.follow(null), eye.show(c.x, 1.16, 8)); },
  bought: ({ thing, kind }, to, note) => {
    peek(); // who was that?
    if (screenIs.grown && kind !== 'egg') {
      // The shop stays open beside the rest: the thing flies out of it, to whom it is for or into your basket.
      flyFromShop(thing, to && document.querySelector(`#who [data-who="${CSS.escape(to)}"]`));
      return;
    }
    if (to) {
      // Given at once: the view goes to it, also in the other part of the place, to see it. Whoever has to read a note keeps the window.
      eye.follow(to);
      if (innerWidth < 720 && !note) belongings.closePanels();
      return;
    }
    if (kind === 'egg') {
      belongings.closePanels();
      const nest = room.place?.points.find((p) => p.kind === 'nest')?.at;
      if (nest && !isLeap(nest, eye.is)) eye.show(nest.x, 0.8, eye.close);
      return;
    }
    if (innerWidth < 720) belongings.closePanels(); // no room for both
    belongings.show(thing); // whom is it for?
  },
});
/** What was bought flies out of the shop: to the face of whom it is for, or into your basket. */
function flyFromShop(thing: string, face: Element | null | '' ): void {
  const from = document.querySelector('#shop .n-shown')!.getBoundingClientRect();
  fly(stage.portrait(thing, 128), { x: from.x + from.width / 2, y: from.y + from.height * 0.9, wide: from.width * 0.7 }, face || at('basket-open'));
}
// ---- giving somebody what it wished for (I81) ----
/** Does it want this very thing? As its card says it: from the shop, your basket, the shelf or the ground. */
function wished(thing: string, who: string): boolean {
  return !!room.together?.each.some((e) => e.who === who && e.wants === thing);
}
/** Everything closes, and the view goes to this one, wherever in the home it is. Comes back when it stands in the middle. */
async function toSee(who: string): Promise<void> {
  card.show(null);
  belongings.show(null);
  belongings.closePanels();
  words.close();
  ownWay(); // or sitting back would take the view somewhere else
  const byHand = eye.byHand, busy = () => travels || preparing || !!waiting;
  const areaOf = () => { const x = stage.where(who)?.middle.x; return x === undefined || !room.place ? undefined : areaAt(room.place, x)?.id; };
  await arrived(() => {
    const area = areaOf(), middle = stage.where(who)?.middle;
    // A room is being opened, and that has the view; or you have moved it yourself meanwhile; or it is gone: nothing to wait for.
    if (opening.time !== null || eye.byHand !== byHand || !area || !middle) return true;
    if (area !== eye.area) {
      eye.follow(null);
      travel(area, area === TREE.area ? { x: TREE.x, y: 1, far: 30 } : { x: middle.x, far: eye.near }, () => area === TREE.area && visit!.home.whole());
      return false;
    }
    if (area === TREE.area) return visit!.home.bringTo(middle);
    if (eye.following !== who) return eye.follow(who), false; // the shift that a card gave the picture does not count any more (B64)
    return !eye.goes && Math.hypot(eye.is.x - eye.wants.x, eye.is.y - eye.wants.y) < 0.35 && Math.abs(eye.is.far / eye.wants.far - 1) < 0.08 && Math.abs(eye.slid.x) < 0.03;
  }, busy);
}
/**
 * First the view, then the gift: it is glad the moment it gets it, and by then the view may still be in another part of the home. Nothing
 * is paid before it is sent, and if it cannot be given any more the line in the middle says why.
 */
async function gladden(who: string, send: () => ReturnType<typeof tell>): ReturnType<typeof tell> {
  await toSee(who);
  const answer = await send();
  if (answer.why) words.note(answer.why.replace(/^./, (x) => x.toUpperCase()));
  return answer;
}
/** The snail on the stall looks after your hand. */
addEventListener('pointermove', (e) => {
  const c = stall();
  if (!c) return keeperWatches(null);
  const { left, top, width, height } = canvas.getBoundingClientRect(), to = new THREE.Vector3(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2, 0.5).unproject(camera).sub(camera.position);
  const far = (c.z - camera.position.z) / to.z;
  keeperWatches({ x: camera.position.x + to.x * far, y: camera.position.y + to.y * far });
}, { passive: true });
/** Was the stall itself tapped, and not something on it? */
function onStall(x: number, y: number): boolean {
  const c = stall(), { left, top, width, height } = canvas.getBoundingClientRect();
  if (!c || room.may !== 'act') return false;
  const [a, b] = [new THREE.Vector3(c.x - c.wide * 0.62, 0, c.z), new THREE.Vector3(c.x + c.wide * 0.62, 2.12, c.z)].map((p) => p.project(camera));
  const [px, py] = [((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2];
  return px > a.x && px < b.x && py > a.y && py < b.y;
}
/** Whom you are brushing, and how dirty it was at first: for the words in the bar. */
let brushing: { who: string | null; was: number } = { who: null, was: 0 };
function sayBrush(): void {
  const who = hand.brushed ? room.creatures.get(hand.brushed) : undefined, says = at('brush-says');
  if (brushing.who !== (who?.id ?? null)) brushing = { who: who?.id ?? null, was: who?.dirt ?? 0 };
  const words = brushWords(who?.record.name, who?.dirt ?? 0, brushing.was);
  if (says.textContent === words) return;
  says.textContent = words;
  at('brushing').classList.toggle('shines', !!who && !who.dirt && brushing.was > 0);
}
/** With the brush in your hand: rub, until you put it away. */
function takeBrush(on: boolean, who?: string): void {
  if (on) hand.brush = true;
  else hand.putBrushAway();
  brushing = { who: null, was: 0 };
  at('brushing').hidden = !on;
  document.body.classList.toggle('brushes', on);
  if (!on) return;
  belongings.closePanels();
  card.show(null);
  if (who) eye.follow(who);
}
at('brush-done').addEventListener('click', () => takeBrush(false));
addEventListener('keydown', (e) => e.key === 'Escape' && hand.brush && takeBrush(false));
const grown: Grown = new Grown({ stage, name: (id) => room.nameOf(id), opens: () => (card.show(null), belongings.show(null), belongings.closePanels(), forms.showEgg(null)) });
// ---- the grown interface of a wide screen (ui/) ----
const hourNow = () => (wishes.has('hour') ? Number(wishes.get('hour')) : clock.hour());
/** Still water under a roof, otherwise Moonvine by the hour. In the old tree it is dark, whatever the hour. */
const lookIn = (x: number): LookName => (inTree(x) ? 'night' : lookAt(hourNow(), !!room.place && !!areaAt(room.place, x)?.roof));
/** Carved wood, by the hour: the settings, and in the old tree a creature's card and the row of faces. */
const woodLook = (): 'nook' | 'nook-day' => (lookAt(hourNow(), false) === 'day' ? 'nook-day' : 'nook');
const cardLook = (x: number): LookName => (inTree(x) ? woodLook() : lookIn(x));
/** The shop and your basket are of wood everywhere: in the old tree by the hour, as the other wood there. */
const shopLook = (): LookName => (inTree(eye.is.x) ? lookAt(hourNow(), false) : lookIn(eye.is.x));
/** What lies over the home: bubbles, notices, the short lines. */
const over = new Over(uiSounds);
const tops = [new TopRow(at('corner'), uiSounds), new CallFlower(at('say-open')), new Bits(uiSounds, ['found', 'album-says', 'looker'])];
const popUps = new PopUps({ sounds: uiSounds, rowHeight, look: () => cardLook(eye.is.x), portrait: (id) => stage.portrait(id, 128), closePanels: () => belongings.closePanels() });
const mist = new MistAlbum({ sounds: uiSounds, look: () => cardLook(eye.is.x) });
/** The foot of a phone. Say is meant for whoever is followed, or else for everybody on the screen. */
const bar: PhoneBar = new PhoneBar({
  sounds: uiSounds, rowHeight, look: () => cardLook(eye.is.x),
  following: () => eye.following,
  say: (to) => toOne(to) || words.openSay(to),
});
/** One that can be talked with (nine hearts) is talked with on its card. */
function toOne(id: string | null): boolean {
  if (!talksHere(room, id)) return false;
  words.close();
  belongings.closePanels();
  card.show(id);
  at('card-talk-line').querySelector('input')!.focus();
  return true;
}
const arrangeAll = () => ([...tops, popUps, mist].forEach((one) => one.arrange(screenIs.grown)), tops[0].arrange(screenIs.wide), bar.arrange(screenIs.phone));
onKind(arrangeAll);
arrangeAll();
/** Every panel wears the place you are in, also when you go somewhere else with it open (B50); the card of a creature sees to itself (card.ts). */
setInterval(() => {
  if (!room.place) return;
  for (const one of [...tops, bar, popUps, mist]) one.look(cardLook(eye.is.x));
  for (const one of [hollow, knothole]) one.look(shopLook());
}, 400);
const pane = new ThingPane({
  sounds: uiSounds, rowHeight,
  foot: (id) => {
    const w = stage.where(id);
    if (!w || isLeap(w.middle, eye.is)) return null;
    const foot = w.middle.clone().setY(w.middle.y - w.height / 2).project(camera), top = w.middle.clone().setY(w.middle.y + w.height / 2).project(camera), { left, top: up, width, height } = canvas.getBoundingClientRect();
    return Math.abs(foot.x) > 1.02 || Math.abs(foot.y) > 1.02 ? null : { x: left + (foot.x * 0.5 + 0.5) * width, y: up + (0.5 - foot.y * 0.5) * height, wide: Math.max(34, ((top.y - foot.y) / 2) * height) };
  },
  view: () => [camera.position.x, camera.position.y, camera.position.z],
  look: (id) => cardLook(stage.where(id)?.middle.x ?? eye.is.x),
  picture: (id) => stage.portrait(id, 128),
  closeCard: () => card.show(null), close: () => belongings.shut(), spare: () => belongings.spare(),
});
/** The wood of the shop and the basket is painted ahead, one at a time, once the page has settled. */
if (screenIs.wide) [hollow, knothole].forEach((x, i) => setTimeout(() => requestIdleCallback?.(() => x.prepare(lookIn(eye.is.x)), { timeout: 4000 }), 6000 + i * 1500));
onKind(() => (belongings.show(null), belongings.closePanels())); // the next one opens in the other form
const belongings: Belongings = new Belongings({ grown: { shop: hollow, basket: knothole }, look: shopLook, pane, grownUp: () => screenIs.grown, beside: () => screenIs.wide, grew: (found) => grown.show(found), shop, room, eye, stage, tell, pictures, closeCard: () => card.show(null), sound: (id) => sounds.noise({ what: 'newcomer', id, strength: 0.5 }, from(id)), take: (id, e, back) => hand.take(id, e, back), openCard: (id) => (belongings.closePanels(), card.goTo(id)), wished, gladden });
const forms: Forms = new Forms({ room, eye, stage, clock, tell, opens: () => (card.show(null), belongings.show(null)) });
// The drum of the rhythm game at heart 8: your taps go to the world, which judges them.
// Marshmallows toasted by the fire in the old tree (world/toasting.ts): the stick, the marshmallow and their moves on this stage.
const toasts = new Toasts({ stage: living, toasting: () => room.toasting, now: () => clock.now(), bubbles, sounds, here: (id) => isNear(id), mayHelp: () => room.may === 'act' && eye.area === TREE.area, tell: (say) => void tell(say), rooms: () => visit?.home.rooms.length ?? 1, camera, canvas, layer: at('bubbles') });
scene.add(toasts.group);
Object.assign(window, { toasting: toasts }); // for scripts that try it in a browser (flames(), lastTap); nothing in the page uses it
const drum = new Drum({ room, now: () => clock.now(), tell: (say) => void tell(say), sound: (heard) => sounds.noise(heard, { side: 0, near: 1 }), portrait: (id) => pictures.of(id, ''), here: (id) => { const c = room.creatures.get(id); return !!c && !!room.place && areaAt(room.place, c.at.x)?.id === eye.area; } });
const notices = new Notices({ room, eye, stage, clock, pictures, rings: () => sounds.call(), out: (then) => (visit?.inside ? (visit.goOut(then), true) : false), toRoom });
// "Hear it" is a tap, so it may wake the sound; whoever has it switched off hears just this once.
const ownSheet = new OwnSheet({ room, tell, hear: async (voice, who) => {
  await sounds.wake();
  sounds.say(SAMPLE, voice, 'happy', { side: 0, near: 1 }, who);
  if (!soundOn) setTimeout(() => !soundOn && sounds.sleep(), 5000);
} });
/** "Its room" is on the card only if it has one. Said before the card opens, or the button would come in late (B44). */
const hasRoom = () => { const none = !card.who || !visit || visit.home.roomOf(card.who) === null; if (at('its-room').hidden !== none) at('its-room').hidden = none; };
const card: Card = new Card({ sets: ownWay, fill: () => (talking.update(), words.update(), hasRoom()), goOut: (id) => visit!.goOut(() => (eye.follow(id), card.show(id))), sounds: uiSounds, look: cardLook, own: ownSheet, room, eye, stage, tell, pictures, forms, drag: (button, id) => belongings.canBeDragged(button, id), showThing: (id, from) => (forms.showEgg(null), belongings.show(id, from)), buyFor: (thing, who) => belongings.openShopFor(thing, who), opens: () => (belongings.show(null), belongings.closeHearts(), forms.showEgg(null)) /* what stands where the card does; words.ts closes its own */, inHand: () => hand.carrying, brush: (who) => takeBrush(true, who) });
function chosen(id: string | null): void {
  album.close();
  if (album.watching) return;
  grown.show(null); // a tap on anything else
  words.close();
  const beside = screenIs.wide && !!id && room.creatures.has(id); // somebody's card has room beside the shop or your basket
  if (!beside && (!id || room.things.get(id)?.in !== SHOP)) belongings.closePanels(); // a tap into the home is a tap elsewhere for the windows at the side too; the counter's own things open the shop
  if (id && eye.following && id !== eye.following) eye.follow(null); // something else was chosen; a tap beside everything (null) leaves following as it is (B47)
  if (id && room.creatures.has(id)) {
    director.touched(id);
    dreams.pop(id);
  }
  if (id && room.is(id) === 'egg') return forms.showEgg(id);
  forms.showEgg(null);
  if (id && room.is(id) === 'thing') return belongings.tapped(id);
  belongings.show(null);
  card.show(id);
}
/** Where on the screen a spot of the home is, and how large a length is there; null if it is not in the picture. */
function screen({ x, y, z }: { x: number; y: number; z: number }): { x: number; y: number; one: number } | null {
  const p = new THREE.Vector3(x, y, z).project(camera), { left, top, width, height } = canvas.getBoundingClientRect();
  if (isLeap({ x }, eye.is) || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return null;
  return { x: left + (p.x * 0.5 + 0.5) * width, y: top + (0.5 - p.y * 0.5) * height, one: height / eye.tall() };
}
/** A lamp's paper itself, which is small: it may hang in front of the stall. */
function onLamp(x: number, y: number): boolean {
  const { place } = room;
  if (!place || room.may !== 'act') return false;
  const lamp = place.points.find((p) => {
    if (p.touch !== 'light') return false;
    const [s] = spotsOf(place, p), at = screen(s);
    return !!at && Math.hypot(at.x - x, at.y - y) < Math.max(24, 0.25 * at.one);
  });
  if (!lamp) return false;
  chosen(null);
  words.tag({ point: lamp.id });
  touch(lamp);
  return true;
}
/** A tap on the scenery: a visitor that is there, or the spot of the place that was meant. */
function onScenery(x: number, y: number): boolean {
  const { place } = room;
  if (!place || room.may !== 'act') return false;
  const visitor = nearest([...room.visitors.values()].flatMap((v) => {
    if (v.kind === 'leaf' || v.kind === 'bubble') return []; // gone before one has thought of a name
    const where = stage.where(v.id), at = where && screen(where.middle);
    return at ? [{ x: at.x, y: at.y, r: 0.22 * at.one, it: v.kind }] : [];
  }), x, y);
  if (visitor) return chosen(null), words.show({ visitor }), true;
  const man = snowmanStands ? snowmanPoint(place) : undefined;
  const point = nearest([...place.points, ...(man && !isLeap(man.at, eye.is) ? [man] : [])].filter((p) => p.kind !== 'portal').flatMap((p) => spotsOf(place, p).flatMap((s) => {
    const at = screen(s);
    return at ? [{ x: at.x, y: at.y, r: s.r * at.one, it: p }] : [];
  })), x, y);
  if (!point) return false;
  chosen(null);
  words.tag({ point: point.id } satisfies Named);
  if (point.touch) touch(point);
  if (point === man) touches.touched(place, man, 'rustle'); // it wobbles and sheds a little snow: only to be seen, nobody is told
  return true;
}
const unsure = new Map<string, number | null>();
/** Your finger on scenery that answers: it does at once, and the server hears of it. */
function touch(point: NonNullable<Room['place']>['points'][number]): void {
  const dark = point.touch === 'light' && !room.dark.has(point.id);
  // How the lamp was before the first tap that the server has not answered yet: two quick taps are taken back together.
  if (point.touch === 'light' && !unsure.has(point.id)) unsure.set(point.id, room.dark.get(point.id) ?? null);
  touchedByMe.set(point.id, performance.now());
  if (point.touch === 'light') room.lamp(point.id, dark ? clock.now() + 120_000 : null);
  touches.touched(room.place!, point, point.touch!, dark);
  tell({ kind: 'touch', point: point.id }).then(({ ok }) => {
    if (!unsure.has(point.id)) return;
    if (!ok) room.lamp(point.id, unsure.get(point.id)!);
    unsure.delete(point.id);
  });
}
function gust(from: number, to: number, line: Line): void {
  gustedByMe = performance.now();
  blowAll(from, to, line);
  tell({ kind: 'gust', from, to, ...line });
}
const talking = new TalkLine({ room, tell, who: () => card.who, follow: (id) => void (eye.following !== id && eye.follow(id)) }); // heart 9: talking, on its card
const words: Words = new Words({
  room, tell, stage, pictures,
  sign: (point) => dreamPicture(point, 'calm'),
  toWhom: (chosen, pick) => sayTo(at('say-to'), [...room.creatures.values()].map(({ id, record }) => ({ id, name: record.name, picture: () => pictures.of(id, record.name) })), chosen, (id) => toOne(id) || pick(id)),
  thing: () => belongings.looksAt,
  who: () => card.who,
  closeOthers: () => (card.show(null), belongings.show(null), belongings.closePanels(), forms.showEgg(null), grown.show(null), (at('sheet').hidden = true)),
  showThing: (id) => (card.show(null), belongings.show(id)),
  screen,
  seen: onScreen,
  spot: (point) => {
    const [at] = spotsOf(room.place!, point);
    return { ...at, y: at.y + at.r * 0.8 }; // above it, so that what happens there stays to be seen
  },
});
addEventListener('keydown', (e) => e.key === 'Escape' && words.close());
// A phone's keyboard lies over the page without making it smaller: what one types in has to move up (page.css).
const lifted = () => {
  const view = visualViewport!, keyboard = Math.max(0, innerHeight - view.height - view.offsetTop);
  document.body.style.setProperty('--keyboard', `${keyboard}px`);
  document.body.classList.toggle('typing', keyboard > 80);
  keyboardIs(keyboard); // the sheets of a phone stand on it
};
visualViewport?.addEventListener('resize', lifted);
visualViewport?.addEventListener('scroll', lifted);
const hand: Hand = new Hand({ canvas, camera, eye, stage, room, tell, chosen, gust, basket: belongings.overBasket, furniture: (x, y) => furnitureAt(room, camera, canvas, x, y), now: () => clock.now(), waitingEgg: (id) => (eggSays = { id, until: performance.now() + 3600 }), first: (x, y) => toasts.tap(x, y), takesHold: (x, y) => { const r = ring(); return !!visit?.takesHold(x, y) || (!!r && Math.hypot(x - r.x, y - r.y) < r.r); }, scenery: (x, y) => { if (visit?.inside) return chosen(null), visit.tap(x, y); /* a tap beside a card closes it in the tree as everywhere (B45) */ visit?.tap(x, y); if (onLamp(x, y)) return true; if (onStall(x, y)) return belongings.openShop(), true; if (room.may === 'act' && furnitureAt(room, camera, canvas, x, y) === 'basket') return belongings.openBasket(), true; const r = ring(); if (r && Math.hypot(x - r.x, y - r.y) < r.r) return goThrough(), true; return onScenery(x, y); }, firstTouch: () => soundOn && sounds.wake(), dropAt: (id) => visit?.landing(id) ?? null, gives: (thing, to) => void (wished(thing, to) && toSee(to)) /* it is right there: no waiting */, shy: (id) => (room.together?.pairs.find((p) => p.a === id && p.b === OWNER)?.hearts ?? 0) < NO_LONGER_SHY });
// ---- the old tree: its door, the rooms inside (tree/visit.ts) ----
/** What the owner gave this one, kept in its room, in the order of the things (its shelf, then its chest). */
const giftsOf = (who: string) => [...room.things.values()].filter((t) => t.in === who && t.room);
/** The same, without what is still flying there (I42): it is on the shelf only once it has arrived. */
const shelved = (who: string) => giftsOf(who).filter((t) => !stage.flying(t.id));
/** Everybody who has a room, as last seen. */
const lived = new Map<string, Dweller>();
visit = new TreeVisit({
  canvas, camera, travel: (...way) => (ownWay(), travel(...way)), area: () => eye.area,
  names: (who) => {
    // A nap goes on after its act is over, until the next act (waking is one): so its last act says so, or else its stance.
    const c = room.creatures.get(who), act = room.acts.get(who);
    // its record and hearts with you: from eight its drawing of you hangs on its wall (tree/hollow/drawing-of-you.ts)
    const hearts = room.together?.pairs.find((p) => p.a === who && p.b === OWNER)?.hearts ?? 0;
    if (c) lived.set(who, { name: c.record.name, asleep: false, record: c.record, hearts });
    // While it is an egg and changes, its room waits with its name on it, as it was (B62). After a reload only the name is known.
    const changes = c ? undefined : [...room.eggs.values()].find((e) => e.of?.who === who)?.of;
    if (changes) return lived.get(who) ?? { name: changes.name, asleep: false };
    return c ? { name: c.record.name, asleep: act?.do === 'nap' || c.stance === 'sleep' || c.stance === 'nap', record: c.record, hearts } : null;
  },
  gifts: (who) => shelved(who),
  showThing: (id) => (card.show(null), belongings.show(id)),
  game: () => sounds.forTree,
  carrying: () => { const who = hand.carrying, f = hand.finger; return who && f && room.may === 'act' ? { who, x: f.x, y: f.y } : null; },
  goHome: (who) => void tell({ kind: 'go-home', who }),
  through: (z) => (aimCamera(), hand.through(z)),
  creatures: () => room.creatures.keys(),
  where: (id) => stage.where(id),
  touch: (id, how, point) => stage.touch(id, how, point),
  onCreature: (x, y) => { const id = hand.under(x, y); return !!id && room.is(id) === 'creature'; },
  openRoom: (who) => void toRoom(who, room.may === 'act'),
  nameFire: () => (chosen(null), words.show({ point: TREE_FIRE })),
}, phone);
addArea(TREE.area, () => visit!.home.built());
(globalThis as { treeVisit?: unknown }).treeVisit = Object.assign(visit, { where: (id: string) => stage.where(id), camera }); // for scripts that look at the tree (as the look page's `window.tree`)
scene.add(visit.door.group);
/**
 * Into the old tree, to see this one's room opened. `opens`: you have tapped its sign, or the room, so it begins, but only once the
 * tree is in the picture. False: it could not be (and why is said).
 */
async function toRoom(who: string, opens: boolean): Promise<boolean> {
  if (travels || album.watching) return false;
  card.show(null);
  belongings.show(null);
  belongings.closePanels();
  eye.follow(null);
  ownWay();
  if (visit!.inside) visit!.home.close();
  else await new Promise<void>((there) => travel(TREE.area, { x: TREE.x, y: 1, far: 30 }, () => (visit!.home.whole(), there())));
  if (!opens) return true;
  const { ok, why } = await tell({ kind: 'open-room', who });
  if (!ok && why) words.note(why.replace(/^./, (x) => x.toUpperCase()));
  return ok;
}
// A room that is built before everybody's eyes (ceremony/play.ts), when the world says so.
const opening = new RoomOpening({ stage: living, visit, sounds, camera, now: () => clock.now(), busy: (who) => { const act = room.acts.get(who); return hand.carrying === who || (!!act?.path.length && act.arrives > clock.now()) || (!!act?.words && act.ends > clock.now()); } });
Object.assign(window, { roomOpening: opening }); // for scripts that look at it (`time`); nothing in the page uses it
// Scenes to watch, in a test home only (scenes.ts): the button stays away in the running game.
void sceneButton({ canvas, camera, where: (id) => stage.where(id), visit: () => visit, follow: (id) => (eye.follow(id), director.handed(clock.now())), owl: (kind) => void sounds.wake().then(() => sounds.owl(kind)), card: (id) => card.show(id), shop: (thing, who) => belongings.openShopFor(thing, who), opening: () => opening.time, opens: () => room.opens });
eye.inner = visit.home;
eye.insideArea = TREE.area;
at('its-room').addEventListener('click', () => {
  const k = card.who ? visit!.home.roomOf(card.who) : null;
  if (k === null) return;
  // In the tree, on a wide screen, the card stays beside the room, and the same button leads back to the fire.
  if (card.inTree && visit!.inside) {
    const into = visit!.home.focus !== k;
    into ? visit!.goIn(k) : visit!.home.close();
    return card.views(into);
  }
  card.show(null);
  visit!.goIn(k);
});
setInterval(() => (hasRoom(), card.views(!!card.who && visit!.home.focus !== null && visit!.home.focus === visit!.home.roomOf(card.who))), 400);
/** The swirl under a finger that is about to make wind. */
function showWind(): void {
  const sign = at('gusting'), finger = hand.winds;
  setHidden(sign, !finger);
  if (finger) sign.style.transform = `translate(${finger.x}px, ${finger.y}px)`;
}
/** And around the finger that has taken hold of somebody or something: it may cover the whole of it on a phone. */
function showHold(): void {
  const sign = at('gripped'), finger = hand.holds;
  setHidden(sign, !finger);
  if (finger) sign.style.transform = `translate(${finger.x}px, ${finger.y}px)`;
}
canvas.addEventListener('keydown', (e) => {
  const step = 0.12;
  if (e.key === 'ArrowLeft') eye.pan(step, 0);
  else if (e.key === 'ArrowRight') eye.pan(-step, 0);
  else if (e.key === 'ArrowUp') eye.pan(0, step);
  else if (e.key === 'ArrowDown') eye.pan(0, -step);
  else if (e.key === '+' || e.key === '=') eye.zoom(0.85);
  else if (e.key === '-') eye.zoom(1.18);
  else return;
  e.preventDefault();
});

// Sound is on unless somebody switched it off here, but the browser keeps it silent until the first touch.
let soundOn = localStorage.getItem('sound') !== 'off';
const showSound = () => at('sound').setAttribute('aria-checked', String(!soundOn)); // the switch "Mute all"
showSound();
/** `after`: ms until it is really quiet, so that the switch itself can still be heard. */
function mute(on: boolean, after = 0): void {
  soundOn = !on;
  localStorage.setItem('sound', soundOn ? 'on' : 'off');
  if (soundOn) sounds.wake();
  else setTimeout(() => soundOn || sounds.sleep(), after);
  showSound();
}
at('sound').addEventListener('click', () => mute(soundOn));

// iOS lets sound begin when a finger comes up, not when it goes down, and may stop it again at any time: every touch
// that ends, wherever it was, wakes it if it is not running.
for (const kind of ['pointerup', 'touchend', 'click', 'keydown'] as const)
  addEventListener(kind, () => soundOn && !sounds.awake && void sounds.wake(), { capture: true, passive: true });
// Said in the settings while the sound is being held back, so that a silent phone can be told apart from a quiet one.
setInterval(() => {
  const held = soundOn && !sounds.awake;
  uiSounds.prepare(); // as soon as there may be sound
  at('sound-state').hidden = !held;
  if (held) at('sound-state').textContent = `The browser is holding the sound back (${sounds.state ?? 'not started'}). Tap anywhere.`;
}, 1000);

// Out of sight all is quiet, unless this device is set to play on.
document.addEventListener('visibilitychange', () => sounds.shown(soundOn && (playsBehind || !document.hidden)));
// The tune fades out for what is big: a hatching, a transformation, a goodbye, a kept moment.
setInterval(() => {
  const goodbye = at('dusk').classList.contains('falls'), called = [...room.eggs.values()].some((e) => e.called);
  sounds.hold(bigEvent({ now: clock.now(), watching: album.watching, called, openedAt: room.opened?.when ?? null, ceremony: room.ceremony, goodbye }) || opening.quiet);
}, 300);

/** While a slider moves: how the home would be with it. Nothing is saved. */
function tryOut(key: string, to: number | string | boolean): void {
  const tried = { ...feel, [key]: to } as FeelSettings;
  if (key === 'blur') blur = tried.blur;
  else if (key === 'near') eye.near = tried.near;
  else if (key === 'storyLine' || key === 'view') return; // nothing to try out: it shows once it is saved
  else stage.feel(tried);
}
/** What was tried out goes back. */
const tryNothing = () => (stage.feel(feel), useFeel());
const form = settingsForm(
  FeelSettings,
  'feel',
  async (path, to) => {
    const { ok, why } = await tell({ kind: 'change-setting', path, to });
    if (ok) return null;
    tryNothing();
    return why ?? 'That could not be saved.';
  },
  tryOut,
  ['volume'], // each device has its own, in the mixer
);
form.show(feel);
at('form').append(form.box);
at('mixer').addEventListener('pointerdown', () => soundOn && sounds.wake()); // so that a slider is heard at once
// A tap anywhere else closes the card of somebody or of a thing. Taps into the home are the hand's (`chosen` below);
// this is for every button and panel. What belongs with a card is left alone.
document.addEventListener('click', (e) => {
  const on = e.target as Element;
  const wide = screenIs.wide, side = !!on.closest('#basket, #shop, #basket-open, #shop-open'); // on a wide screen these stand beside the card
  if (on !== canvas && !on.closest('#card, #thing, #egg, #who, #bar, #more, #name-tag, #spot, #say') && !(wide && side)) (card.show(null), belongings.show(null));
  // The windows at the side (friends, basket, shop) go the same way. Their own buttons are left alone: they open and close them.
  if (on !== canvas && !on.closest(`#hearts, #basket, #shop, #friends, #basket-open, #shop-open, #card, #thing${wide ? ', #who' : ''}`)) belongings.closePanels();
}, true);
// The settings: a chest of drawers (ui/settings.ts), or the small sheet of before. Both are #sheet to the rest of the page.
const chest: SettingsChest = new SettingsChest({
  sheet: at('sheet'), button: at('look'), mixer: at('mixer'), rowHeight, owner: () => room.may === 'act', tell, sounds: uiSounds, look: woodLook,
  sound: { muted: () => !soundOn, held: () => soundOn && !sounds.awake, mute: (on) => mute(on, 420) },
  tryOut: (key, to) => (key === null ? tryNothing() : tryOut(key, to!)),
  figure: (record) => stage.figure(record, 160),
});
onKind(() => (at('sheet').hidden = true)); // the other one has to be opened anew
at('look').addEventListener('click', () => {
  if (screenIs.grown) return chest.isOpen ? chest.close() : (belongings.closePanels(), void chest.open());
  const sheet = at('sheet');
  sheet.hidden = !sheet.hidden;
  at('look').setAttribute('aria-expanded', String(!sheet.hidden));
});
// While the live home cannot be seen, it counts as left, as when the tab is: what waits for you waits, and comes when it is
// seen again. That is while the settings fill the screen (a phone; B30) and while a kept moment plays instead (I48). The
// settings are closed in several places, so they are watched here rather than told by each.
const homeCovered = () => link?.covered(album.watching || hides((document.querySelector('#sheet .wood-pane.hollow') ?? at('sheet')).getBoundingClientRect(), innerWidth, innerHeight));
new MutationObserver(homeCovered).observe(at('sheet'), { attributes: true, attributeFilter: ['hidden'] });
addEventListener('resize', homeCovered);

/**
 * The home is drawn below every panel. So what is dragged over one is shown a second time, as a picture on top of it. For a
 * creature, of which there is only a portrait, the panels become see-through instead.
 */
function showCarried(): void {
  const ghost = at<HTMLImageElement>('carried'), finger = hand.finger, id = hand.carrying, thing = id ? room.things.get(id) : undefined;
  const somebody = !!id && !thing; // here and below: written only when it changes, or every picture of the home has the whole page styled anew (I79)
  if (document.body.classList.contains('carries-somebody') !== somebody) document.body.classList.toggle('carries-somebody', somebody);
  const on = finger && thing && document.elementFromPoint(finger.x, finger.y) !== canvas;
  const picture = on ? stage.portrait(id!, 128) : null, where = on ? stage.where(id!) : null;
  setHidden(ghost, !picture || !where);
  if (!picture || !where || !finger) return;
  if (ghost.src !== picture) ghost.src = picture;
  const edge = where.middle.clone().setY(where.middle.y + 1).project(camera).y - where.middle.clone().project(camera).y; // how much of the screen one length is
  const size = Math.max(34, ((thing!.record.size * 2.3 * edge) / 2) * canvas.clientHeight);
  ghost.style.width = ghost.style.height = `${size.toFixed(0)}px`;
  ghost.style.transform = `translate(${(finger.x - size / 2).toFixed(1)}px, ${(finger.y - size / 2).toFixed(1)}px)`;
}
/** The sign on whoever another one is held over: beside the head, on the side that the hand leaves free. */
function showOver(): void {
  const sign = at('over'), under = hand.over && stage.where(hand.over), held = hand.carrying && stage.where(hand.carrying);
  setHidden(sign, !under || !held);
  if (!under || !held) return;
  const top = under.middle.clone().setY(under.middle.y + under.height * 0.5).project(camera), side = held.middle.x > under.middle.x ? -1 : 1;
  const tall = ((top.y - under.middle.clone().project(camera).y) * canvas.clientHeight) / 2; // half of it, in pixels
  const x = (top.x * 0.5 + 0.5) * canvas.clientWidth + side * (tall * 1.2 + 22), y = (0.5 - top.y * 0.5) * canvas.clientHeight - 6;
  sign.style.transform = `translate(${Math.min(Math.max(x, 24), canvas.clientWidth - 24) - 20}px, ${Math.max(y, 24) - 20 + Math.sin(performance.now() / 110) * 3}px)`;
}

// ---- the line that says what is going on ----
function tellLine(now: number): void {
  const box = at('line');
  let line = hand.brush ? null : caption.line(now, eye.area, feel.storyLine);
  // While a moment is watched again, the panel below already says what it was: not the same words twice.
  if (album.watching && line === at('moment-line').textContent) line = null;
  box.classList.toggle('shown', !!line);
  if (!line || box.textContent === line) return;
  box.textContent = line; // from a model: only ever plain text
  // Above the round portraits, however many rows of them there are, where the screen is narrow.
  box.style.setProperty('--above', `${at('who').offsetHeight}px`);
}

// ---- out of sight ----
/** Whoever is on the screen, if only partly: the creatures that a line to all is said to. */
function onScreen(): string[] {
  return [...room.creatures.keys()].filter((id) => {
    const at = stage.where(id)?.middle;
    if (!at || isLeap(at, eye.is)) return false;
    const p = at.clone().project(camera);
    return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1.1;
  });
}
/** `off`: it is not really in view, so it has its tab at the edge and no bubble of its own (`inView`). */
function whereabouts(id: string): Where | null {
  const found = stage.where(id);
  if (!found) return null;
  const at = found.middle, p = at.clone().project(camera), elsewhere = isLeap(at, eye.is);
  const half = found.half ?? found.height / 2, side = at.clone().setX(at.x + half).project(camera);
  const top = at.clone().setY(at.y + found.height / 2).project(camera);
  if (!elsewhere && inView({ x: p.x, half: Math.abs(side.x - p.x), middle: p.y, top: top.y })) return { off: false };
  // In the other part of the place: that lies to the left or to the right of this one.
  const left = elsewhere ? at.x < eye.is.x : p.x < 0;
  return { off: true, side: left ? 'left' : 'right', y: elsewhere ? canvas.clientHeight * 0.45 : (0.5 - p.y * 0.5) * canvas.clientHeight, elsewhere };
}
const edge = new Edge({
  layer: at('edges'),
  where: whereabouts,
  portrait: pictureOf,
  eggThere: () => room.eggs.size > 0,
  name: (id) => room.nameOf(id) ?? 'Somebody',
  go(id) {
    const where = stage.where(id);
    if (!where) return;
    ownWay();
    director.touched(id);
    eye.follow(null);
    eye.show(where.middle.x, 0.95, Math.max(eye.close, eye.farFor(3.6)));
  },
  // between what hangs at the top and what stands at the bottom, whatever there is of it just now
  room() {
    const boxes = (...ids: string[]) => ids.map((id) => at(id).getBoundingClientRect()).filter((r) => r.height > 0 && r.width > 0);
    const top = Math.max(0, ...boxes('corner', 'found', 'notices', 'looker').map((r) => r.bottom));
    const line = at('line').classList.contains('shown') ? ['line'] : [], said = at('said').classList.contains('shown') ? ['said'] : [];
    const bottom = Math.min(canvas.clientHeight, ...boxes('who', 'through', ...line, ...said).map((r) => r.top));
    return { top: top + 8, bottom: bottom - 10 };
  },
});
/** A new egg that was tapped says why it does not open yet. */
let eggSays: { id: string; until: number } | null = null;
function sayEgg(): void {
  const box = at('egg-says'), egg = eggSays && room.eggs.get(eggSays.id), where = egg && stage.where(egg.id);
  const state = egg && eggState(egg, clock.now());
  if (!eggSays || !egg || !where || performance.now() > eggSays.until || (state !== 'resting' && state !== 'growing')) return setHidden(box, true);
  const spot = screen({ x: where.middle.x, y: where.middle.y + where.height * 0.75, z: where.middle.z });
  setHidden(box, !spot);
  if (!spot) return;
  const says = waitingEggSays(state, egg.about, clock.now());
  if (box.textContent !== says) box.textContent = says;
  const half = box.offsetWidth / 2 + 8;
  box.style.transform = `translate(${Math.min(Math.max(spot.x, half), innerWidth - half).toFixed(0)}px, ${Math.max(spot.y, box.offsetHeight + 60).toFixed(0)}px) translate(-50%, -100%)`;
}
/** Panels that nothing may lie over. */
const panelOpen = () => ['card', 'thing', 'egg', 'changed', 'grown', 'hearts', 'basket', 'shop', 'sheet', 'spot', 'say', 'album'].some((id) => !at(id).hidden) || document.getElementById('found')!.classList.contains('all');

// ---- seen through the scenery ----
const seeThrough = new SeeThrough();
/** Everybody who might be behind something, with what through.ts needs to know to decide. */
function bodies(now: number): Body[] {
  if (!feel.seeThrough) return []; // the open windows close
  const chosen = new Set([eye.following, card.who, belongings.looksAt]);
  const one = (id: string, kind: Body['kind'], more: Partial<Body> = {}): Body[] => {
    const where = stage.where(id);
    if (!where) return [];
    const { x, y, z } = where.middle;
    return [{ id, kind, x, y, z, height: where.height, chosen: chosen.has(id), shown: showing.includes(id), ...more }];
  };
  return [
    ...[...room.creatures].flatMap(([id, { stance }]) => {
      const act = room.acts.get(id), doing = act && now < act.ends ? act : undefined;
      // One hides until it does something else, also after the act itself is over.
      return one(id, 'creature', { asleep: doing ? doing.do === 'nap' : stance === 'nap' || stance === 'sleep', hiding: act?.do === 'hide' });
    }),
    ...[...room.eggs.keys()].flatMap((id) => one(id, 'egg')),
    ...[...room.things].flatMap(([id, thing]) => (thing.heldBy || thing.in ? [] : one(id, 'thing'))),
  ];
}

// ---- you have come close ----
const gaze = new Gaze(), trail = new Gaze(); // close by, and followed from further off
/** Whom the view is on: brought close and left there, or followed (by you, or by the view once you have pressed Sit back). */
function look(now: number): void {
  const there = !waiting && !album.watching && !hand.busy && !hand.brush && room.may === 'act' && Date.now() - touchedAt < THERE;
  const close = there && eye.is.far <= CLOSE_BY;
  const on = close ? inTheMiddle([...room.creatures.keys()].flatMap((id) => {
    const w = stage.where(id);
    if (!w || !eye.sees(w.middle.x)) return [];
    const { x, y } = above.copy(w.middle).project(camera);
    return [{ id, x, y }];
  })) : null;
  const who = gaze.update(now, on);
  if (who) void tell({ kind: 'look-at', who });
  // Sitting back counts only if you asked for it: an upright phone starts that way, and an open page earns nothing.
  const sat = satBack && director.subject && director.subject !== 'drift' && 'cast' in director.subject ? director.subject.cast[0] : null;
  const followed = trail.update(now, there && !close ? (eye.following ?? sat) : null);
  if (followed) void tell({ kind: 'look-at', who: followed, quiet: true });
}

// ---- every frame ----
function aimCamera(): void {
  aim(camera, eye.is);
}
function aim(c: THREE.PerspectiveCamera, { x, y, far }: Eye['is']): void {
  c.position.set(x, y + 0.1 * far, far); // a little from above, so that the ground can be seen
  c.lookAt(x, y, 0);
  c.updateMatrixWorld();
}
// ---- beside a panel (beside.ts) ----
let beside: Box[] = [], besideAt = 0, about: string | null = null, handAt = 0, sentAt = 0;
/** The grown panels that lie at the sides now; on a phone the sheet from below, down to the edge of the screen. */
function panelsBeside(): Box[] {
  if (!screenIs.grown || album.watching) return [];
  if (screenIs.phone) return [...document.querySelectorAll<HTMLElement>('#card.vine:not([hidden], [inert]) .v-frame, #thing.vine:not([hidden], [inert]) .v-frame, .clearing.vine:not([hidden], [inert], #more) .v-frame')].filter((e) => e.offsetWidth > 0).map((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.x - 8, y: r.y - 8, w: r.width + 16, h: innerHeight - r.y + 8 };
  });
  return [...document.querySelectorAll<HTMLElement>('#card.vine .v-frame, .panel:not(.misty), .wood-pane')].filter((e) => e.offsetWidth > 0 && !e.closest('[inert]')).map((e) => {
    const r = e.getBoundingClientRect(), more = e.matches('.v-frame, .on-wood, .wood-pane') ? 22 : 6; // bark and leaves reach over it
    return { x: r.x - more, y: r.y - more, w: r.width + 2 * more, h: r.height + 2 * more };
  });
}
/** Every frame, before the camera is used: whoever the card is about, or whom you follow, comes out from behind a panel. */
function slideBeside(time: number): void {
  if (time - besideAt > 100) (besideAt = time), (beside = panelsBeside());
  const [w, h] = [canvas.clientWidth, canvas.clientHeight], who = card.who ?? (screenIs.phone ? belongings.looksAt : null) ?? eye.following;
  if (!beside.length || travels) {
    if (about !== null && !travels) eye.byHand !== handAt ? eye.settle() : eye.inner!.nudge(-brought.x, -brought.y); // moved by you, it stays there, as far as the place goes
    brought = { x: 0, y: 0 };
    about = null;
    eye.slides = { x: 0, y: 0 };
    eye.past(0, 0);
    return;
  }
  // Sent to somebody, the view has them in the middle: what the picture was shifted by for the one before does not count any more, and
  // would put them as far beside it, up to half a screen (B64). Who is only tapped where it stands lets the picture be.
  if (eye.sent !== sentAt) [sentAt, handAt, eye.slides] = [eye.sent, eye.byHand, { x: 0, y: 0 }];
  if (who !== about || about === null) {
    [about, handAt] = [who ?? '', eye.byHand]; // another one: it may slide again
    if (who) bringNear(who);
  }
  const now = { x: eye.slides.x * w, y: eye.slides.y * h }, it = who && eye.byHand === handAt ? boxOnScreen(who) : null;
  if (it) {
    const to = screenIs.phone && !screenIs.low ? liftFor(it, beside, now, { top: safe.top + 8, h }) : slideFor(it, beside, now, { w, h });
    eye.slides = { x: to.x / w, y: to.y / h };
  }
  if (screenIs.phone && !screenIs.low) return; // from below nothing is covered at the sides
  const { left, right } = beyond(beside, { x: eye.slides.x * w, y: 0 }, w);
  eye.past(left, right);
}
/** Close up in the old tree nobody is followed: whoever the card is about may be quite out of the picture, and is brought into it. */
let brought = { x: 0, y: 0 }; // in heights of the screen; it goes back by as much
function bringNear(id: string): void {
  const it = visit?.inside && visit.home.focus === null ? boxOnScreen(id) : null, [w, h] = [canvas.clientWidth, canvas.clientHeight];
  if (!it) return;
  const x = it.x + it.w / 2, y = it.y + it.h / 2, dx = x < 0 || x > w ? w / 2 - x : 0, dy = y < 60 || y > h - rowHeight() ? h * 0.45 - y : 0;
  if (!dx && !dy) return;
  eye.inner!.nudge(dx / h, dy / h);
  brought = { x: brought.x + dx / h, y: brought.y + dy / h };
}
/**
 * Where somebody would be on the screen if the picture were not shifted, once the view has come to where it is going. While it still
 * went to somebody far off, the shift was worked out for where that one was before, and stayed: half a screen too much (B53).
 */
const resting = new THREE.PerspectiveCamera();
function boxOnScreen(id: string): Box | null {
  const found = stage.where(id);
  if (!found || isLeap(found.middle, eye.is)) return null;
  resting.copy(camera, false).clearViewOffset();
  if (!visit?.inside) aim(resting, eye.wants); // inside the tree the view is the tree's own, and moves only by your hand
  const [w, h] = [canvas.clientWidth, canvas.clientHeight], half = found.half ?? found.height / 2, at = (dx: number, dy: number) => found.middle.clone().add(new THREE.Vector3(dx, dy, 0)).project(resting);
  const [a, b] = [at(-half, found.height / 2), at(half, -found.height / 2)];
  return { x: (a.x * 0.5 + 0.5) * w, y: (0.5 - a.y * 0.5) * h, w: ((b.x - a.x) / 2) * w, h: ((a.y - b.y) / 2) * h };
}
/** The shift itself, for whatever the camera is asked from now on. */
function shift(): void {
  const { x, y } = eye.slid, [w, h] = [Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight)];
  if (x || y) camera.setViewOffset(w, h, -x * w, -y * h, w, h);
  else if (camera.view?.enabled) camera.clearViewOffset();
}
function fit(): void {
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  gl.setPixelRatio(pace.sharpness);
  gl.setSize(w, h, false);
  lens.size(canvas.width, canvas.height);
  eye.shape(w, h);
  camera.aspect = w / Math.max(1, h);
  camera.fov = eye.fov;
  camera.updateProjectionMatrix();
}
let deep = 0; // how far behind the sharp part somebody can still stand
let ahead = 0; // and how far to the front the ground reaches
let resized = true;
new ResizeObserver(() => (resized = true)).observe(canvas);

const above = new THREE.Vector3();
let focus = eye.is.far, reaches = 1.6;
let before = performance.now();
let lastFrame = Date.now();
let shown = false; // the first picture with somebody in it
const due = phone ? atMost(60) : () => true; // a phone draws at most 60 pictures a second, a PC all that its screen shows
function frame(time: number): void {
  requestAnimationFrame(frame);
  if (!due(time)) return;
  const seconds = Math.max(0, (time - before) / 1000);
  before = time;
  const gap = Date.now() - lastFrame; // by the clock on the wall: the other one may stand still while the computer sleeps
  lastFrame = Date.now();
  if (preparing) return;
  // A recording cannot say how things are now. It goes on by itself, and the stage leaves out what was missed.
  // A moment that was being watched when you went away is over.
  if (room.place && gap > (wasHidden ? AWAY.hidden : AWAY.asleep) && album.watching) album.stop();
  else if (room.place && !recording && gap > (wasHidden ? AWAY.hidden : AWAY.asleep)) comeBack(gap);
  wasHidden = document.hidden; // a last frame may still come after the page was hidden
  if (lean && document.hidden) return; // it would make again what was just given back
  if (album.still && !resized) return; // a moment that is over stands still; turning the phone draws it anew
  if (waiting && Date.now() - waiting > PATIENCE.answer) coverUp();
  if (waiting && Date.now() - waiting > PATIENCE.atAll) isBack();
  // Changing the size wipes the canvas. It happens here, just before drawing, so that no frame is ever blank.
  if (pace.frame(seconds) || resized) {
    resized = false;
    fit();
  }
  const short = Math.min(seconds, 0.1);
  const now = clock.now();
  if (!waiting) {
    room.update(now);
    hand.update(short);
    stage.update(now);
    toasts.update(short);
    opening.update(short);
  }

  const watched = eye.following ? stage.where(eye.following) : null;
  direct(now);
  eye.update(short, watched && { x: watched.middle.x, y: watched.middle.y, z: watched.middle.z, height: watched.height });
  if (eye.goes && !travels && room.place) travel(areaAt(room.place, eye.goes.x)?.id ?? eye.area, eye.goes);
  carryThrough(short);
  const { far } = eye.is;
  shift();
  aimCamera();

  const hour = wishes.has('hour') ? Number(wishes.get('hour')) : clock.hour();
  stage.light(scenery.lampHour(hour), visit?.inside ? visit.home.lamps() : []); // the lanterns belong to the scenery, which has worked out their light
  scenery.update(hour, lens.look, { x: eye.is.x - eye.slid.x * eye.tall() * camera.aspect, far });
  if (visit?.inside) treeBottom = canvas.clientHeight - (at('who').getBoundingClientRect().top || canvas.clientHeight);
  visit?.frame(short, now, hour, 56, treeBottom); // the old tree: its door outside, and inside the rooms and the camera
  slideBeside(time); // measured with the camera as it is for this picture; it shows from the next one on
  // Whoever is looked at is sharp, also at the back. (Only two numbers for the lens: it costs nothing more on a phone.)
  const depths = lookedAt().map((p) => -above.copy(p).applyMatrix4(camera.matrixWorldInverse).z);
  const usual = Math.max(1.1 + far * 0.06, deep * 0.5); // in a deep place faces can be read farther back too
  const front = camera.position.z - 0.35;
  const sharp = depths.length ? sharpOn(depths, front, usual) : sharpNear(far, camera.position.z - ahead, front + deep, { focus: front, range: usual });
  const eases = 1 - Math.exp(-short * 5);
  focus += (sharp.focus - focus) * eases;
  reaches += (sharp.range - reaches) * eases;
  lens.look.focus = focus;
  lens.look.blur = blurFor(blur, far);
  lens.look.range = reaches;
  touches.update(short);
  look(now);
  seeThrough.update(short, bodies(now), scenery.inked(), camera, canvas.width, canvas.height, pace.sharpness);
  if (visit?.inside) visit.home.lens(lens.look);
  if (room.place && !shown) living.warmUp(); // the first picture is under the loading screen: an egg's shaders are made in it (B24)
  lens.draw(scene, camera);
  if (room.place && !shown) {
    living.warmed();
    shown = true;
    requestAnimationFrame(() => requestAnimationFrame(ready)); // when it can really be seen
    // Where the browser lets a page sound by itself (it often does for one that is visited much) it begins now. Where not, it is
    // built and waits, and the first touch only has to let it go (B34).
    if (soundOn && (playsBehind || !document.hidden)) void sounds.wake();
  }

  for (const id of room.creatures.keys()) stage.dim(id, visit?.seen(id) ?? 1); // one room of the old tree opened: only whoever is in it
  const headOf = (who: string) => {
    const w = stage.where(who);
    if (!w || (visit?.seen(who) ?? 1) < 0.5) return null;
    above.copy(w.middle);
    above.y += w.height * 0.5 + 0.06;
    above.project(camera);
    return { x: (above.x * 0.5 + 0.5) * canvas.clientWidth, y: (0.5 - above.y * 0.5) * canvas.clientHeight, seen: Math.abs(above.x) < 1.05 && Math.abs(above.y) < 1.4 };
  };
  // Who has a tab at the edge (edge.ts) has no bubble squeezed against the edge as well. A dream has no tab, and stays.
  const bubbleOf = (who: string) => {
    const head = headOf(who);
    return head && whereabouts(who)?.off ? { ...head, seen: false } : head;
  };
  over.wear(screenIs.grown ? cardLook(eye.is.x) : null);
  bubbles.update(now, bubbleOf, canvas.clientWidth);
  dreams.update(now, headOf, canvas.clientWidth);
  heartMoments.update(headOf, canvas.clientWidth);
  // Its thoughts: over the one whose card is open or whom you follow, never over another bubble. Inside the tree the view is near.
  minds.update(now, room.minds, [eye.following, card.who], eye.area === eye.insideArea ? 0 : eye.is.far, (who) => bubbles.showing(who, now) || heartMoments.showing(who) || dreams.showing(who), bubbleOf, canvas.clientWidth);
  tellLine(now);
  edge.update(now, bubbles.said(now), bubbles.thoughts(), [...room.eggs.values()].filter((e) => e.ready || e.called).map((e) => e.id), panelOpen() || !!hand.carrying);
  sayEgg();
  showOver();
  showCarried();
  showWind();
  showHold();
  talking.update(); // before the words: where one can talk, the card's line to say something gives way
  words.update();
  if (hand.brush) sayBrush();
  card.update();
  bar.update();
  pane.follow();
  pictures.update();
  forms.update();
  grown.update();
  notices.update();
  drum.update();
}
// What the page holds, only with &memory in the address.
if (wishes.has('memory')) panel = (await import('./memory-panel.ts')).memoryPanel({ canvas, scenery, lean });
// How fast is this device? Only with &speed in the address. Before the first picture, so that the start is measured too.
if (wishes.has('speed')) (await import('./speed.ts')).speed({ gl, lens, pace, scenery, creatures: stage.group, room, stage, refit: () => (resized = true) });
requestAnimationFrame(frame);

// The loading screen of the next visit shows who lives here now. Whoever still sits in its egg has no portrait yet, and is left
// out. Not from a recording: its creatures do not live here.
if (!recording)
  setInterval(() => {
    if (album.watching) return;
    const faces = [...room.creatures.values()].flatMap(({ id, record }) => {
      const picture = document.hidden ? null : stage.portrait(id, 128);
      return picture ? [{ name: record.name, picture }] : [];
    });
    if (faces.length) remember(faces);
  }, 20_000);

// For looking at the page from a script (home/tools), and for the curious.
Object.assign(window, { pets: { gl, room, camera, eye, stage, clock, lens, pace, scenery, hand, sounds, blow: blowAll } });
