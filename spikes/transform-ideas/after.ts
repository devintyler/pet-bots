// The "after" forms on the page, written by hand (by the session, not by a paid model): only what changes, on top of the old
// record. `null` takes a part away. What a job `keeps` may not be in here: `afterOf` refuses it, so the promise holds.
import { must } from '../../shared/check.ts';
import { CreatureRecord } from '../../shared/creature.ts';
import { JOBS, loadRecord } from './ideas.ts';

type Changes = { [K in keyof CreatureRecord]?: unknown };
const leaf = (color: string, more: object) => ({ on: 'body', behind: true, mat: 'leaf', tip: 'point', color, ...more });

const CHANGES: Record<string, Changes> = {
  'second-egg': {
    note: 'It stopped whirling one evening and found that it had feet. Now it walks from friend to friend in its coat of leaves, and there is always something nice in the pockets.',
    body: { plan: 'biped', shape: 'bell', tall: 1.05, size: 1.16 },
    head: { shape: 'round', size: 1.12 },
    colors: { main: '#f1dfae', second: '#fbf0cf', accent: '#c4432b', fade: '#c9743a', hands: '#d8a868', paws: '#8a4f2c' },
    pattern: [{ kind: 'swirls', color: '#c8925a', scale: 1.1, where: 'body' }],
    neck: { kind: 'leaves', size: 1.35, color: '#c4432b' },
    own: [
      { on: 'head', at: 0, len: 0.8, widths: [0.06, 0.16, 0.24, 0.17, 0.02], curl: 24, count: 5, spread: 112, color: '#c4432b', mat: 'leaf', tip: 'point', wobble: 0.45 },
      { on: 'head', at: 0, len: 0.56, widths: [0.06, 0.15, 0.2, 0.13, 0.02], curl: -20, count: 4, spread: 84, color: '#e39a2e', mat: 'leaf', tip: 'point', wobble: 0.55 },
      leaf('#b0552f', { at: 122, len: 1.25, widths: [0.12, 0.3, 0.4, 0.28, 0.03], curl: 34, both: true, wobble: 0.6 }),
      leaf('#e39a2e', { at: 92, len: 1, widths: [0.1, 0.25, 0.33, 0.22, 0.02], curl: 44, both: true, wobble: 0.6 }),
    ],
    arms: 'mitten', armLength: 1, legs: 'boot', legLength: 0.95,
    moves: { weight: 0.35, bounce: 0.5, tempo: 0.45, gait: 'step' },
    mind: { bold: 0.6, cheer: 0.85, curious: 0.7 },
  },
  feeling: {
    colors: { main: '#5a5fa6', second: '#aeb8f2', accent: '#ffe14a', fade: '#8a6cc4' },
    top: { kind: 'cloudlet', size: 1.4, color: '#8f98dc' },
    heart: { kind: 'star', size: 0.8, color: '#ffe14a' },
    own: [
      { on: 'body', at: 180, len: 1, widths: [0.07, 0.13, 0.07, 0.1, 0], curl: 26, count: 5, spread: 96, color: '#ffc21a', mat: 'horn', tip: 'point', wobble: 0.3 },
      { on: 'body', at: 0, len: 0.85, widths: [0.09, 0.14, 0.07, 0.1, 0], curl: 34, count: 6, spread: 190, color: '#ffd23a', mat: 'horn', tip: 'point', wobble: 0.2 },
    ],
    moves: { weight: 0.3, bounce: 0.75, tempo: 0.95 },
    mind: { bold: 1, cheer: 0.6, curious: 0.4 },
  },
  'pair-steepwell': {
    note: 'A teapot with a bit of moon in it. It has forgiven everybody by now, and pours best after dark.',
    colors: { main: '#8fb8d6', second: '#f4ead6', accent: '#ffd877', fade: '#6f97c4' },
    heart: { kind: 'moon', size: 1.15, color: '#ffd877' },
    ears: { kind: 'feather', size: 1.05, color: '#b08a7c' },
    own: [
      { on: 'body', at: 78, len: 0.75, widths: [0.26, 0.18, 0.13, 0.17], curl: -58, color: '#8fb8d6', mat: 'glaze', wobble: 0.1 },
      { on: 'body', at: -82, len: 1.35, widths: [0.09, 0.1, 0.1, 0.09], curl: 235, color: '#ffd877', mat: 'glaze', wobble: 0.1 },
      { on: 'head', at: 0, len: 0.16, widths: [0.34, 0.3], color: '#ffd877', tip: 'ball', tipSize: 0.11, tipColor: '#f4ead6', wobble: 0 },
    ],
  },
  'pair-selvedge': {
    note: 'It wears a lid now, so that the moonlight stays warm. When it lifts it, somebody is always just coming with a cup.',
    colors: { main: '#efe4d2', second: '#8fb8d6', accent: '#ffd877', fade: '#a9c8de', hands: '#8fb8d6', paws: '#8fb8d6' },
    ears: { kind: 'feather', size: 1.1, color: '#8fb8d6' },
    own: [
      { on: 'body', at: 64, len: 1.9, widths: [0.18, 0.42, 0.66, 0.78, 0.7, 0.4], curl: 28, both: true, color: '#8fb8d6', mat: 'glaze', wobble: 0.3 },
      { on: 'body', at: 114, len: 1.25, widths: [0.16, 0.36, 0.52, 0.5, 0.28], curl: 20, both: true, color: '#f4ead6', mat: 'glaze', wobble: 0.45 },
      { on: 'head', at: 0, len: 0.16, widths: [0.34, 0.3], color: '#ffd877', tip: 'ball', tipSize: 0.11, tipColor: '#f4ead6', wobble: 0 },
    ],
  },
  journey: {
    note: 'It charged at a whole mountain, and the mountain gave in. One horn has turned to crystal; the other one is still soft, but now it shines.',
    skin: 'gem',
    colors: { main: '#4d7fb0', second: '#c8b6ff', accent: '#7ff0e0', fade: '#8f74d6', paws: '#c8b6ff' },
    pattern: [{ kind: 'cracks', color: '#a9f2ea', scale: 1, where: 'body' }],
    tail: { kind: 'long', size: 0.95, color: '#8f74d6' },
    own: [
      { on: 'head', at: -34, len: 1.15, widths: [0.24, 0.25, 0.2, 0.14, 0.03], curl: 12, behind: false, color: '#b79cff', mat: 'gem', tip: 'point', tipColor: '#7ff0e0', wobble: 0 },
      { on: 'head', at: 38, len: 1.6, widths: [0.23, 0.22, 0.2, 0.17, 0.13, 0.1, 0.06], curl: 155, behind: false, color: '#9fe6e6', mat: 'glow', tip: 'round', tipSize: 0.6, tipColor: '#c8b6ff', wobble: 0.6 },
      { on: 'body', at: -28, len: 0.62, widths: [0.14, 0.17, 0.12, 0], count: 4, spread: 74, color: '#8ff0e4', mat: 'gem', tip: 'point', wobble: 0 },
    ],
  },
  treasure: {
    note: 'It carried a borrowed star for so long that the star stopped being borrowed. On dark evenings the others sit a little closer to it.',
    colors: { main: '#e2b877', second: '#fff3c8', accent: '#d9572f', fade: '#a8683c', hands: '#c98a4e' },
    heart: { kind: 'star', size: 1.2, color: '#ffe98a' },
    pattern: [{ kind: 'bands', color: '#c8925a', scale: 1, where: 'body' }],
    own: [
      { on: 'body', at: 4, len: 0.95, widths: [0.05, 0.08, 0.19, 0.24, 0.15, 0.04], curl: 85, count: 3, spread: 84, color: '#d9572f', mat: 'leaf', tip: 'star', tipSize: 0.2, tipColor: '#ffd35e', tipMat: 'glow', wobble: 0.7 },
      { on: 'body', at: -8, len: 0.72, widths: [0.05, 0.07, 0.16, 0.2, 0.12, 0.02], curl: 85, count: 2, spread: 50, color: '#f0ad3a', mat: 'leaf', tip: 'point', wobble: 0.85 },
      { on: 'body', at: -84, len: 0.55, widths: [0.04, 0.06, 0.15, 0.18, 0.11, 0.02], curl: 70, color: '#c8803f', mat: 'leaf', tip: 'point', wobble: 0.9 },
      { on: 'body', at: 80, len: 0.55, widths: [0.04, 0.06, 0.15, 0.18, 0.11, 0.02], curl: 70, color: '#c8803f', mat: 'leaf', tip: 'point', wobble: 0.9 },
    ],
  },
};

export const beforeOf = (id: string): CreatureRecord => {
  const job = JOBS.find((j) => j.id === id)!;
  return must(CreatureRecord, loadRecord(job.who), job.who);
};
export function afterOf(id: string): CreatureRecord {
  const { keeps } = JOBS.find((j) => j.id === id)!, changes = CHANGES[id];
  const broken = keeps.filter((k) => k in changes);
  if (broken.length) throw new Error(`${id} promises to keep ${broken.join(', ')}`);
  const whole = Object.fromEntries(Object.entries({ ...beforeOf(id), ...changes }).filter(([, v]) => v !== null));
  return must(CreatureRecord, whole, `${id}, after`); // strict: a value that would need repair is a mistake of ours
}
