// What one sees while the page loads: the creatures at home (their pictures from the last visit), a line about the place, and
// a bar. This file is small and comes first, so that it is there before everything else.
//
// The bar is honest as far as that is possible: it counts the files that have come and compares with how many there were last
// time. The last part is for the world's answer and for growing the trees.
//
// Only creatures that could be SEEN here are remembered. Nothing about eggs: who is in one is a secret.
export type Face = { name: string; picture: string };

const FACES = 'loading-faces';
const FILES = 'loading-files';
const LINES = [
  'The lanterns are being lit…', 'Somebody is raking the leaves into a heap again…', 'The pond is being filled with sky…', 'The old tree stretches its branches…', 'The mushrooms are lining up in a ring…',
  'The butterflies are looking for their wings…', 'The waterfall is practising…', 'The moss is being fluffed up…', 'The flags on the tree house are being ironed…', 'The toadstool tries its bounce…', 'The reeds whisper about you…', 'The great crystal is yawning…', 'The stone ring hums to itself…', 'The cave is counting its echoes…',
];
/** Lines about those who live here. Their names come from a model, so they are only ever set as plain text. */
const ABOUT = [
  (n: string) => `${n} is looking for the best seat…`, (n: string) => `${n} has heard you coming…`, (n: string) => `${n} pretends not to be waiting…`, (n: string) => `${n} is shaking the water off…`, (n: string) => `${n} says it is nearly ready…`,
];
/** One line of each kind in turn, so that names come up often. `luck` gives numbers from 0 to 1. */
export function nextLine(names: string[], turn: number, luck: () => number): string {
  const one = <T>(all: readonly T[]) => all[Math.min(all.length - 1, Math.floor(luck() * all.length))];
  return names.length && turn % 2 ? one(ABOUT)(one(names)) : one(LINES);
}
/** How far the bar is, 0 to 1: files make up most of it, then the world has answered, then the first picture is there. */
export function howFar(files: number, expected: number, step: 'files' | 'answered' | 'ready'): number {
  if (step !== 'files') return step === 'ready' ? 1 : 0.92;
  return 0.86 * Math.min(1, files / Math.max(1, expected));
}

const inBrowser = typeof document !== 'undefined' && !!document.getElementById('loading');
const kept = <T>(key: string, or: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') as T;
  } catch {
    return or;
  }
};
const keep = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {} // full, or not allowed: then there are no pictures next time
};
/** For the next visit. */
export const remember = (faces: Face[]): void => keep(FACES, faces.slice(0, 6));

let step: Parameters<typeof howFar>[2] = 'files';
let files = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const at = (id: string) => document.getElementById(id)!;
const expected = inBrowser ? Number(kept(FILES, 130)) || 130 : 130;
const showBar = () => {
  const part = howFar(files, expected, step);
  at('loading-bar').style.transform = `scaleX(${part.toFixed(3)})`;
  at('loading').setAttribute('aria-valuenow', String(Math.round(part * 100)));
};

/** Who hops up and down, and what is said. */
function liven(): void {
  const faces = kept<Face[]>(FACES, []).filter((f) => typeof f?.name === 'string' && /^data:image\/png/.test(f.picture));
  at('loading-faces').replaceChildren(...faces.map((f, i) => {
    const img = Object.assign(new Image(), { src: f.picture, alt: '' });
    img.style.animationDelay = `${-i * 0.37}s`;
    return img;
  }));
  at('loading').classList.toggle('nobody', !faces.length);
  let turn = Math.floor(Math.random() * 2);
  const say = () => (at('loading-line').textContent = nextLine(faces.map((f) => f.name), turn++, Math.random));
  say();
  clearInterval(timer);
  timer = setInterval(say, 2600);
}
if (inBrowser) {
  liven();
  new PerformanceObserver((list) => {
    files += list.getEntries().length;
    if (step === 'files') showBar();
  }).observe({ type: 'resource', buffered: true });
}
/** The world has answered: now the place is built. */
export function answered(): void {
  if (!inBrowser || step !== 'files') return;
  step = 'answered';
  keep(FILES, files);
  showBar();
}
/** The picture is there: the screen fades away. */
export function ready(): void {
  if (!inBrowser) return;
  step = 'ready';
  showBar();
  at('loading').classList.add('done');
  clearTimeout(gone);
  gone = setTimeout(() => {
    at('loading').hidden = true;
    clearInterval(timer);
  }, 1200);
}
let gone: ReturnType<typeof setTimeout> | undefined;
/** Back after a long time: the same screen once more, without the bar. */
export function cover(): void {
  if (!inBrowser) return;
  clearTimeout(gone);
  liven();
  at('loading').hidden = false;
  at('loading').classList.add('back');
  at('loading').classList.remove('done');
}
