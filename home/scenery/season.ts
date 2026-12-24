// The colours of the four seasons, for everything that grows. `paintFor` is called before a place is built: from then on grass,
// leaves and moss come out in the colours of that season, and in winter the moss on stones, roofs and branches is snow.
import { colourOf } from '../../draw/ink/index.ts';
import type { Colour, HourLook } from '../../draw/ink/index.ts';
import type { Season } from '../../shared/season.ts';

type Green = { deep: Colour; mid: Colour; light: Colour; moss: Colour; teal: Colour };
const green = (deep: string, mid: string, light: string, moss: string, teal: string): Green => ({ deep: colourOf(deep), mid: colourOf(mid), light: colourOf(light), moss: colourOf(moss), teal: colourOf(teal) });
const GREENS: Record<Season, Green> = {
  spring: green('#4a7f42', '#74b053', '#b4db74', '#86b352', '#4f9078'),
  summer: green('#3f6b3c', '#5f9148', '#8fb95a', '#6f9145', '#3d7268'),
  autumn: green('#6a6b38', '#97893f', '#d2b356', '#8d8443', '#66734d'),
  winter: green('#46695f', '#7f9f98', '#d3e2e4', '#eef4fa', '#4b7a78'),
};
/** What everything that grows is drawn with now. */
export const GREEN: Green = { ...GREENS.summer };

export type Look = {
  crown: string[]; // the old tree and the willow
  blossom: string[]; // the tree over the nest
  maple: string[];
  fallen: string[]; // what lies under it, and in the heap one can jump into
  daisy: string[]; bell: string[]; poppy: string[];
  ground: [string, string, string]; // dark, middle and pale grass, as light values for the shaders
};
const LOOKS: Record<Season, Look> = {
  spring: {
    crown: ['#8cc45a', '#6fae4e', '#b7dc74'], blossom: ['#f0a9c0', '#f7cbd8'], maple: ['#fbe6ee', '#f4bed2'], fallen: ['#f7cbd8', '#f0a9c0', '#fdeef2'],
    daisy: ['#fffaf0', '#f9d3e2', '#ffe98f'], bell: ['#8f9cec', '#e59ac8'], poppy: ['#f0788c', '#f7c24e'], ground: ['.110,.235,.055', '.270,.420,.100', '.46,.52,.16'],
  },
  summer: {
    crown: ['#4f8a42', '#35683a', '#77a94c'], blossom: ['#558f45', '#73a850'], maple: ['#3f7f45', '#5b974b'], fallen: ['#c9b45c', '#a9bf62', '#dcc873'],
    daisy: ['#fbf3e2', '#f7e6f2', '#ffdf8a'], bell: ['#8f8fe0', '#a78be0'], poppy: ['#e8764f', '#e98fae'], ground: ['.105,.205,.052', '.235,.345,.085', '.40,.44,.13'],
  },
  autumn: {
    crown: ['#d9963c', '#b5652f', '#e6bd58'], blossom: ['#d9774a', '#eba55c'], maple: ['#dd8a35', '#c9553a'], fallen: ['#dd8a35', '#c9553a', '#e3b04a'],
    daisy: ['#f6dfae', '#e0a0a8', '#eeb052'], bell: ['#a0688f', '#8a5f9c'], poppy: ['#c9553a', '#dd8a35'], ground: ['.150,.150,.045', '.330,.290,.085', '.52,.40,.13'],
  },
  winter: {
    crown: ['#4d7a6c', '#3d655c', '#5f8f7c'], blossom: ['#e3ecf8', '#c7d8ee'], maple: ['#456f66', '#557f72'], fallen: ['#eef4fb', '#dbe7f5', '#ffffff'],
    daisy: ['#ffffff', '#eaf0fd', '#fae6ee'], bell: ['#b3c4ee', '#d7dcf7'], poppy: ['#cf4257', '#f4d9e4'], ground: ['.44,.52,.64', '.60,.67,.77', '.68,.73,.80'],
  },
};
export const now: { season: Season; look: Look } = { season: 'summer', look: LOOKS.summer };
export function paintFor(season: Season): void {
  Object.assign(GREEN, GREENS[season]);
  Object.assign(now, { season, look: LOOKS[season] });
}

/** The light of the season: cool and bright over snow, golden in autumn. By how much each colour is multiplied. */
const LIGHTS: Record<Season, { sun: number[]; sky: number[]; ground: number[]; mist: number[]; warmth: number }> = {
  spring: { sun: [1, 1.01, 1], sky: [1.01, 1.02, 1], ground: [1, 1.05, 1], mist: [1, 1.01, 1], warmth: 0 },
  summer: { sun: [1.08, 1.03, 0.92], sky: [1, 1, 1], ground: [1, 1, 1], mist: [1, 1, 1], warmth: 0 },
  autumn: { sun: [1.06, 0.97, 0.86], sky: [1.02, 0.98, 0.95], ground: [1.08, 0.95, 0.85], mist: [1.05, 0.97, 0.88], warmth: 0.08 },
  winter: { sun: [0.86, 0.88, 0.96], sky: [0.95, 1.01, 1.12], ground: [1.25, 1.32, 1.75], mist: [0.98, 1.02, 1.12], warmth: -0.04 }, // the snow throws light back up
};
export function inSeason(h: HourLook, season: Season): HourLook {
  const l = LIGHTS[season], by = (c: number[], k: number[]) => c.map((v, i) => v * k[i]);
  return { ...h, sunColor: by(h.sunColor, l.sun), sky: by(h.sky, l.sky), ground: by(h.ground, l.ground), mist: by(h.mist, l.mist), skyLow: by(h.skyLow, l.mist), skyTop: by(h.skyTop, l.sky), warmth: h.warmth + l.warmth };
}
