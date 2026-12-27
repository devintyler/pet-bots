// Small pictures of places and of what one can do there, for the thought that somebody has when it sets off (bubbles.ts). Our own
// drawings, in the ink and the colours of the page.
import type { Aim } from '../shared/messages.ts';

const INK = '#1e3b3a';
/** Every sign the world may send, and the nest without an egg, which only the page knows about. */
export type Sign = NonNullable<Aim['sign']> | 'empty-nest';
/** Which picture to show. The world says 'nest' either way; with no egg in it, an egg would be wrong. */
export const signNow = (sign: NonNullable<Aim['sign']>, eggThere: boolean): Sign => (sign === 'nest' && !eggThere ? 'empty-nest' : sign);
export const AIM_SIGNS: Record<Sign, string> = {
  bed: '<path d="M19 14.5A8 8 0 1 1 10.500 4a6.300 6.300 0 0 0 8.500 10.500z" fill="#f3bf4b"/><path d="M15 4h4l-4 4.500h4"/>',
  water: '<ellipse cx="11" cy="16.500" rx="9.500" ry="5" fill="#7fc3e0"/><path d="M6 17h4M11 14.500h3"/><path d="M18 16V4M21 15V8"/><rect x="16.700" y="3" width="2.600" height="6" rx="1.300" fill="#a9713f"/>',
  view: '<path d="M2.500 19 9 7l4 7 2.500-4 6 9z" fill="#8fb95a"/><circle cx="17.500" cy="6" r="2.500" fill="#f3bf4b"/>',
  portal: '<path d="M3 21V11C3 5.500 7 2.500 12 2.500s9 3 9 8.500v10h-4V11.500c0-3-2-5-5-5s-5 2-5 5V21z" fill="#b9b3a4"/><path d="M7 21v-9.500c0-3 2-5 5-5s5 2 5 5V21z" fill="#8f7fe0"/><path d="m12 10 .8 2.200 2.200.8-2.200.8L12 16l-.8-2.200L9 13l2.200-.8z" fill="#fffdf5" stroke="none"/>',
  nest: '<path d="M12 2.500c4 0 7 7 7 11.500a7 7 0 0 1-14 0c0-4.500 3-11.500 7-11.500z" fill="#fff7e6"/><circle cx="10" cy="9" r="1.400" fill="#8fb95a" stroke="none"/><circle cx="14.500" cy="13" r="1.700" fill="#8fb95a" stroke="none"/><circle cx="9.500" cy="15.500" r="1.200" fill="#8fb95a" stroke="none"/><path d="M7.500 21.500c2 1.200 7 1.200 9 0" stroke="#a9713f" stroke-width="1.800"/>',
  gifts: '<path d="M4 10h16v10H4z" fill="#e0707f"/><path d="M12 10v10M4 10h16M12 10C8 9 7 4 9.500 4S12 8 12 10zm0 0c4-1 5-6 2.500-6S12 8 12 10z" fill="#f3bf4b"/>',
  play: '<circle cx="17.500" cy="7" r="4.500" fill="#e0707f"/><path d="M2 8c3 0 4 6 4.500 13C8 13 11 9 13.500 9" stroke-dasharray="1.500 2.500" stroke-width="1.800"/><path d="M3 22h7"/>',
  hide: '<path d="M7 13c0-9 10-9 10 0z" fill="#e9a7b8"/><circle cx="10" cy="10" r="1.100" fill="#1e3b3a" stroke="none"/><circle cx="14" cy="10" r="1.100" fill="#1e3b3a" stroke="none"/><path d="M2 21c-1-5 2-8 5-7.500 1-2 4-2 5 0 1-2 4-2 5 0 3-.5 6 2.500 5 7.500z" fill="#6f9a4e"/>',
  shelf: '<path d="M3 2.500h18v19H3z" fill="#d9a55b"/><path d="M5 4.500h14v6.500H5zM5 13h14v6.500H5z" fill="#fff7e6"/><circle cx="8.500" cy="8.500" r="2.200" fill="#e0707f"/><path d="M13 11l2-5 2 5z" fill="#8fb95a"/><rect x="7" y="15" width="4" height="4.500" fill="#6aa9e0"/><circle cx="15.500" cy="17" r="2.200" fill="#f3bf4b"/>',
  shop: '<path d="M4 10v10h16V10" fill="#f4ead6"/><path d="M3 9 5 4h14l2 5c-1 2.500-4 2.500-4.500 0-.5 2.500-4 2.500-4.500 0-.5 2.500-4 2.500-4.500 0C7 11.500 4 11.500 3 9z" fill="#e0707f"/>',
  gate: '<path d="M3 21V9l2-3 2 3v12zM10 21V7l2-3 2 3v14zM17 21V9l2-3 2 3v12z" fill="#fff7e6"/><path d="M2 12h20M2 17h20" stroke="#a9713f" stroke-width="2.200"/>',
  stroll: '<ellipse cx="8" cy="8.500" rx="2.600" ry="4" fill="#d9b48a" transform="rotate(-8 8 8.500)"/><ellipse cx="7.500" cy="15.200" rx="1.700" ry="1.900" fill="#d9b48a"/><ellipse cx="16" cy="11.500" rx="2.600" ry="4" fill="#d9b48a" transform="rotate(8 16 11.500)"/><ellipse cx="16.500" cy="18.200" rx="1.700" ry="1.900" fill="#d9b48a"/>',
  make: '<path d="M14 4.500 19.500 10 9 20.500l-5.500.5.500-5.500z" fill="#f3bf4b"/><path d="M4 15.500 9 20.500l-5.500.5z" fill="#f4d9a8"/><path d="m3.500 21 .2-2.300 2.100 2.100z" fill="#1e3b3a"/><path d="M14 4.500 16.500 2C18 .8 22.700 5.500 21.500 7.500L19.500 10z" fill="#e0707f"/><path d="m12.500 6 5.500 5.500" stroke="#8fa7d8" stroke-width="2.500"/>',
  dance: '<path d="M9 18V6l10-2v11"/><ellipse cx="6.700" cy="18" rx="2.600" ry="2" fill="#8f7fe0"/><ellipse cx="16.700" cy="15" rx="2.600" ry="2" fill="#8f7fe0"/>',
  sit: '<path d="M6 3h3v10H6zM6 13h12v3H6z" fill="#d9a55b"/><path d="M7 16v6M17 16v6M9 6h-3M9 9.500h-3"/>',
  love: '<path d="M12 20C5 15 3 11 3 8a4.500 4.500 0 0 1 9-1.500A4.500 4.500 0 0 1 21 8c0 3-2 7-9 12z" fill="#e0506c"/>',
  give: '<path d="M8 4.500h9v8H8z" fill="#f3bf4b"/><path d="M12.500 4.500v8M12.500 4.500C9.500 4 9 1.500 11 1.500s1.500 1.700 1.500 3c0-1.300-.5-3 1.500-3s1.500 2.500-1.500 3z" fill="#e0707f"/><path d="M1.500 14h4c2 0 3 1.500 5 1.500h4c2 0 2 2.500 0 2.500H11h5l4.500-3c2-1 3 1 1.500 2.500L17 21.500H5.500h-4z" fill="#f4cfa8"/>',
  bath: '<path d="M3 12h18l-2 8H5z" fill="#d9a55b"/><path d="M3 12c0-3 3-3.500 4-2 1-2.500 4-2.500 5 0 1-2.500 4-2.500 5 0 1-1.500 4-1 4 2z" fill="#fffdf5"/><circle cx="9" cy="4.500" r="1.800" fill="#cfeaf5"/><circle cx="15" cy="3.500" r="1.300" fill="#cfeaf5"/>',
  eat: '<path d="M12 3a9 9 0 1 0 9 9c-2 .5-3.500-.5-3.500-2.500-2.500.5-4-1.500-3-3.500-1.500 0-3-1-2.500-3z" fill="#d9a55b"/><g fill="#6b4226" stroke="none"><circle cx="8" cy="9" r="1.500"/><circle cx="13" cy="13" r="1.600"/><circle cx="8.500" cy="15.500" r="1.300"/><circle cx="16" cy="16.500" r="1.200"/></g><circle cx="20" cy="5" r="1" fill="#d9a55b"/>',
  'empty-nest': '<path d="M3 14h18c-.5 4-4 6.500-9 6.500S3.500 18 3 14z" fill="#a9713f"/><path d="M4.500 17c4 1.500 11 1.500 15 0"/><path d="M9 14c-1-6 3-11 9-11.500 0 6-3 10-9 11.500z" fill="#cfeaf5"/><path d="M9 14 15 6"/>',
};
export const drawn = (sign: Sign): string => `<svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round">${AIM_SIGNS[sign]}</svg>`;

/** When the thought is to be seen, in ms after it has set off: at the beginning, and once more half way if it is a very long way. */
const FIRST = 2800, AGAIN = 2300, VERY_LONG = 11_000;
export function aimShows(starts: number, arrives: number, now: number): boolean {
  const since = now - starts, way = arrives - starts;
  if (since < 0 || now >= arrives) return false;
  return since < Math.min(FIRST, way * 0.8) || (way > VERY_LONG && Math.abs(since - way * 0.55) < AGAIN / 2);
}
