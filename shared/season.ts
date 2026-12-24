// The season outside. The world and the page both ask here, so that they always agree.
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
/** What the owner can set: the real season, or always the same one, to have a look at it. */
export const SEASON_WISHES = ['real', ...SEASONS] as const;

/** By months, north of the equator: winter is December, January and February. */
export function seasonNow(wish: (typeof SEASON_WISHES)[number], now: number): Season {
  if (wish !== 'real') return wish;
  const month = new Date(now).getUTCMonth(); // 0 is January; a few hours more or less do not matter
  return (['winter', 'spring', 'summer', 'autumn'] as const)[Math.floor(((month + 1) % 12) / 3)];
}
