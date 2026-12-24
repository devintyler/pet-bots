// Small pictures of places and of what one can do there, for the thought that somebody has when it sets off (bubbles.ts). Our own
// drawings, in the ink and the colours of the page.
import type { Aim } from '../shared/messages.ts';

const INK = '#1e3b3a';
export const AIM_SIGNS: Record<NonNullable<Aim['sign']>, string> = {
  bed: '<path d="M19 14.5A8 8 0 1 1 10.500 4a6.300 6.300 0 0 0 8.500 10.500z" fill="#f3bf4b"/><path d="M15 4h4l-4 4.500h4"/>',
  water: '<path d="M3 9c2.200-2.500 4.300-2.500 6 0s4 2.500 6 0 4-2.500 6 0v9c-2 2-4 2-6 0s-4-2-6 0-4 2-6 0z" fill="#7fc3e0"/><path d="M4 14.500c2-1.800 3.500-1.800 5 0s4 1.800 6 0 3.500-1.800 5 0"/>',
  view: '<path d="M2.500 19 9 7l4 7 2.500-4 6 9z" fill="#8fb95a"/><circle cx="17.500" cy="6" r="2.500" fill="#f3bf4b"/>',
  portal: '<circle cx="12" cy="12" r="9" stroke-width="3.400" stroke-dasharray="7.600 1.800"/><circle cx="12" cy="12" r="4.600" fill="#8f7fe0" stroke="none"/>',
  nest: '<path d="M3 13h18c-.5 5-4 7-9 7s-8.500-2-9-7z" fill="#d9a55b"/><path d="M12 13c-3 0-4-2-4-4.500S10 3 12 3s4 3 4 5.500S15 13 12 13z" fill="#fff7e6"/>',
  gifts: '<path d="M4 10h16v10H4z" fill="#e0707f"/><path d="M12 10v10M4 10h16M12 10C8 9 7 4 9.500 4S12 8 12 10zm0 0c4-1 5-6 2.500-6S12 8 12 10z" fill="#f3bf4b"/>',
  play: '<circle cx="12" cy="12" r="8" fill="#ef8f5b"/><path d="M5 8.500c4 2 10 2 14 0M5 15.500c4-2 10-2 14 0M12 4v16"/>',
  hide: '<path d="M3 19c-1-5 2-7 4-7 0-4 3-6 6-5 3-1 6 2 5 5 3 1 4 4 3 7z" fill="#6f9a4e"/><circle cx="10" cy="14.500" r="1.200" fill="#1e3b3a"/><circle cx="14.500" cy="14.500" r="1.200" fill="#1e3b3a"/>',
  shelf: '<path d="M4 9 12 3l8 6z" fill="#d9572f"/><path d="M5 9v11M19 9v11M5 14h14M5 20h14"/><circle cx="9" cy="12" r="1.500" fill="#f3bf4b"/>',
  shop: '<path d="M4 10v10h16V10" fill="#f4ead6"/><path d="M3 9 5 4h14l2 5c-1 2.500-4 2.500-4.500 0-.5 2.500-4 2.500-4.500 0-.5 2.500-4 2.500-4.500 0C7 11.500 4 11.500 3 9z" fill="#e0707f"/>',
  gate: '<path d="M5 20V9c0-7 14-7 14 0v11" fill="#d9a55b"/><path d="M12 4.500V20M5 13h14"/>',
  stroll: '<ellipse cx="8" cy="8.500" rx="2.600" ry="4" fill="#d9b48a" transform="rotate(-8 8 8.500)"/><ellipse cx="7.500" cy="15.200" rx="1.700" ry="1.900" fill="#d9b48a"/><ellipse cx="16" cy="11.500" rx="2.600" ry="4" fill="#d9b48a" transform="rotate(8 16 11.500)"/><ellipse cx="16.500" cy="18.200" rx="1.700" ry="1.900" fill="#d9b48a"/>',
  make: '<path d="M14 4.500 19.500 10 9 20.500l-5.500.5.500-5.500z" fill="#f3bf4b"/><path d="m12 6.500 5.500 5.500M4.500 16.500l3.500 3.500"/>',
  dance: '<path d="M9 18V6l10-2v11"/><ellipse cx="6.700" cy="18" rx="2.600" ry="2" fill="#8f7fe0"/><ellipse cx="16.700" cy="15" rx="2.600" ry="2" fill="#8f7fe0"/>',
  sit: '<path d="M4 14c0-3 3-4 8-4s8 1 8 4-3 4-8 4-8-1-8-4z" fill="#d9a55b"/><path d="M6 17.500V21M18 17.500V21"/>',
  love: '<path d="M12 20C5 15 3 11 3 8a4.500 4.500 0 0 1 9-1.500A4.500 4.500 0 0 1 21 8c0 3-2 7-9 12z" fill="#e0506c"/>',
  give: '<path d="M4 10h16v10H4z" fill="#f3bf4b"/><path d="M12 10v10M12 10C8 9 7 4 9.500 4S12 8 12 10zm0 0c4-1 5-6 2.500-6S12 8 12 10z" fill="#e0707f"/>',
  bath: '<path d="M3 12h18l-2 8H5z" fill="#d9a55b"/><path d="M3 12c0-3 3-3.500 4-2 1-2.500 4-2.500 5 0 1-2.500 4-2.500 5 0 1-1.500 4-1 4 2z" fill="#fffdf5"/><circle cx="9" cy="4.500" r="1.800" fill="#cfeaf5"/><circle cx="15" cy="3.500" r="1.300" fill="#cfeaf5"/>',
  eat: '<path d="M4 12h16c0 5-3.500 8-8 8s-8-3-8-8z" fill="#8fa7d8"/><path d="M5.500 12c0-3 3-5 6.500-5s6.500 2 6.500 5" fill="#ef8f5b"/><path d="M10 4.500c-1-1 1-1.500 0-2.500M14 4.500c-1-1 1-1.500 0-2.500"/>',
};
export const drawn = (sign: NonNullable<Aim['sign']>): string => `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round">${AIM_SIGNS[sign]}</svg>`;

/** When the thought is to be seen, in ms after it has set off: at the beginning, and once more half way if it is a very long way. */
const FIRST = 2800, AGAIN = 2300, VERY_LONG = 11_000;
export function aimShows(starts: number, arrives: number, now: number): boolean {
  const since = now - starts, way = arrives - starts;
  if (since < 0 || now >= arrives) return false;
  return since < Math.min(FIRST, way * 0.8) || (way > VERY_LONG && Math.abs(since - way * 0.55) < AGAIN / 2);
}
