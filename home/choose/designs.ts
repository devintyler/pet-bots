// Second round of little pictures for those of aim-signs.ts that are still hard to read. Same 24 by 24, same pen.
export const DESIGNS: Record<string, [name: string, inner: string][]> = {
  play: [
    ['Jumping for joy', '<path d="M7 12c0-7 10-7 10 0 0 4-2 5.500-5 5.500S7 16 7 12z" fill="#e9a7b8"/><path d="M8 9.500 4 5.500M16 9.500l4-4M9.500 17 8 20M14.500 17 16 20"/><circle cx="10.200" cy="11" r=".9" fill="#1e3b3a" stroke="none"/><circle cx="13.800" cy="11" r=".9" fill="#1e3b3a" stroke="none"/><path d="M10.500 13.500q1.500 1.500 3 0M5 22.500h4M15 22.500h4"/>'],
    ['Ball bouncing along', '<circle cx="17.500" cy="7" r="4.500" fill="#e0707f"/><path d="M2 8c3 0 4 6 4.500 13C8 13 11 9 13.500 9" stroke-dasharray="1.500 2.500" stroke-width="1.800"/><path d="M3 22h7"/>'],
    ['Kicking a ball', '<path d="M3 3h5l1 10 5 2c2 1 2 4-.5 4H5z" fill="#8f7fe0"/><circle cx="18.500" cy="14.500" r="4" fill="#f3bf4b"/><path d="M17 7.500 18 5M21 8.500l1.500-2M15 20l-2 2"/>'],
    ['Tossing a ball up', '<circle cx="12" cy="5.500" r="4" fill="#6aa9e0"/><path d="M6 13V9M4 11l2-2 2 2M18 13V9M16 11l2-2 2 2"/><path d="M2 15c2.500-1 3.500.5 5 1.500h9c2 0 2 2.500 0 2.500h-4.500 4.500l4-2.500c2-1 3 .5 1.500 2L17.500 22h-11L2 20z" fill="#f4cfa8"/>'],
  ],
  hide: [
    ['Peeking over a bush', '<path d="M7 13c0-9 10-9 10 0z" fill="#e9a7b8"/><circle cx="10" cy="10" r="1.100" fill="#1e3b3a" stroke="none"/><circle cx="14" cy="10" r="1.100" fill="#1e3b3a" stroke="none"/><path d="M2 21c-1-5 2-8 5-7.500 1-2 4-2 5 0 1-2 4-2 5 0 3-.5 6 2.500 5 7.500z" fill="#6f9a4e"/>'],
    ['Peeking round a tree', '<path d="M14 9c8 0 8 12 0 12z" fill="#e9a7b8"/><circle cx="16.500" cy="13" r="1.200" fill="#1e3b3a" stroke="none"/><path d="M6 2h8v20H6z" fill="#a9713f"/><path d="M9 6v5M11 14v4"/>'],
    ['Peeking out of a box', '<path d="M6 13c0-8 12-8 12 0z" fill="#e9a7b8"/><circle cx="9.500" cy="10.500" r="1.200" fill="#1e3b3a" stroke="none"/><circle cx="14.500" cy="10.500" r="1.200" fill="#1e3b3a" stroke="none"/><path d="M4 7.500 17 2.500l1.500 3.500-13 5z" fill="#d9a55b"/><path d="M4 13h16v9H4z" fill="#d9a55b"/><path d="M12 13v4"/>'],
  ],
  stroll: [
    ['The two swapped', '<ellipse cx="16" cy="8.500" rx="2.600" ry="4" fill="#d9b48a" transform="rotate(8 16 8.500)"/><ellipse cx="16.500" cy="15.200" rx="1.700" ry="1.900" fill="#d9b48a"/><ellipse cx="8" cy="11.500" rx="2.600" ry="4" fill="#d9b48a" transform="rotate(-8 8 11.500)"/><ellipse cx="7.500" cy="18.200" rx="1.700" ry="1.900" fill="#d9b48a"/>'],
    ['Bare feet with toes', '<g fill="#d9b48a"><path d="M5 8c3-2 6 0 5 4-1 2-.5 3-.5 4.500 0 2.500-4 2.500-4 0C5.500 13 3 10 5 8zM14.500 12c3-2 6 0 5 3.500-1 2-.5 2.500-.5 4 0 3-4 3-4 0 0-2.500-2-5.500-.5-7.500z"/><circle cx="9.500" cy="4.500" r="1.500"/><circle cx="6.500" cy="4.500" r="1.100"/><circle cx="4" cy="6" r=".9"/><circle cx="14.500" cy="8.500" r="1.500"/><circle cx="17.500" cy="8.500" r="1.100"/><circle cx="20" cy="10" r=".9"/></g>'],
    ['Boots walking', '<path d="M4 3h5v8c3 0 4.500 1 4.500 3.500H4z" fill="#e0707f"/><path d="M13 9h5v8c3 0 4.500 1 4.500 3.500H13z" fill="#e0707f"/><path d="M1.500 18h5M2.500 21.500h7"/>'],
  ],
  eat: [
    ['Bitten apple', '<path d="M12 7c3-2.500 6-1.500 7.500.5-3 0-3.500 4-.5 5-1 5-4 9.500-7 8-3 1.500-8-3-8-8.500C4 7 8.500 4.500 12 7z" fill="#e0506c"/><path d="M12 7c0-2 .5-3.500 2-4.500"/><path d="M12.500 4c-2-2.500-4.500-2-5.500-1 1 2 3.500 2.500 5.500 1z" fill="#8fb95a"/>'],
    ['Bitten cookie', '<path d="M12 3a9 9 0 1 0 9 9c-2 .5-3.500-.5-3.500-2.500-2.500.5-4-1.500-3-3.500-1.500 0-3-1-2.500-3z" fill="#d9a55b"/><g fill="#6b4226" stroke="none"><circle cx="8" cy="9" r="1.500"/><circle cx="13" cy="13" r="1.600"/><circle cx="8.500" cy="15.500" r="1.300"/><circle cx="16" cy="16.500" r="1.200"/></g><circle cx="20" cy="5" r="1" fill="#d9a55b"/>'],
    ['Cupcake', '<path d="M5 13h14l-2 8.500H7z" fill="#8fa7d8"/><path d="M9.500 13.500 10 21M14.500 13.500 14 21"/><path d="M4 13c-1-3 2-4.500 3.500-4C7.500 5.500 16.500 5.500 16.500 9c1.500-.5 4.500 1 3.500 4z" fill="#f4a9bd"/><circle cx="12" cy="4.500" r="2.200" fill="#e0506c"/>'],
    ['Bowl and spoon', '<path d="M2 12h16c0 5-3.500 9-8 9s-8-4-8-9z" fill="#8fa7d8"/><path d="M4 12c0-3 2.500-4 4-3 1-2.500 5-2.500 5.500 0 2-.5 3 1 3 3z" fill="#f3bf4b"/><path d="m15.500 9 4-4"/><ellipse cx="20.500" cy="4" rx="2" ry="3" transform="rotate(45 20.500 4)" fill="#fff7e6"/>'],
  ],
  make: [
    ['Pencil in its colours', '<path d="M14 4.500 19.500 10 9 20.500l-5.500.5.500-5.500z" fill="#f3bf4b"/><path d="M4 15.500 9 20.500l-5.500.5z" fill="#f4d9a8"/><path d="m3.500 21 .2-2.300 2.100 2.100z" fill="#1e3b3a"/><path d="M14 4.500 16.500 2C18 .8 22.700 5.500 21.500 7.500L19.500 10z" fill="#e0707f"/><path d="m12.500 6 5.500 5.500" stroke="#8fa7d8" stroke-width="2.500"/>'],
    ['Paintbrush and stroke', '<path d="m21.500 2.500-10 8 2.500 2.500z" fill="#d9a55b"/><path d="M11.500 10.500 14 13c-1 4-5 5-8 4 2-1 1-6 5.500-6.500z" fill="#e0707f"/><path d="M2.500 21c3-3 6 1 9-.5s5-2.500 9-1" stroke="#6aa9e0" stroke-width="3"/>'],
    ['Scissors and paper', '<path d="M3 3h11v13H3z" fill="#fff7e6"/><path d="m6 9 3-3 3 3-3 3z" fill="#e0707f"/><path d="m10 11 9 8M19 11l-9 8"/><circle cx="20" cy="20" r="2.500" fill="#8f7fe0"/><circle cx="9" cy="20" r="2.500" fill="#8f7fe0"/>'],
  ],
  dance: [
    ['Dancer', '<circle cx="13" cy="5" r="3.500" fill="#e9a7b8"/><path d="M11.500 8.500 10 15" stroke-width="4.500" stroke="#8f7fe0"/><path d="M11 10 6 8 4 3.500M12.500 10.500l5 1L21 7M10 15l-2 4-4 2M10.500 15l5 1.500 1 5.500"/>'],
    ['Twirling skirt', '<circle cx="12" cy="5" r="3" fill="#f4cfa8"/><path d="M10 8.500h4l6 9c-4 2-12 2-16 0z" fill="#8f7fe0"/><path d="M10 9 5 6M14 9l5-3M10 19v3M14 19l2 2.500M1.500 14c-1 3 0 5 2 6M22.500 14c1 3 0 5-2 6"/>'],
    ['Dancing shoes', '<path d="M2 11c3 0 4-3 6-3 0 3 3 3.500 3 5.500-3 1.500-7 1-9-2.500z" fill="#e0707f" transform="rotate(-18 6 12)"/><path d="M13 17c3 0 4-3 6-3 0 3 3 3.500 3 5.500-3 1.500-7 1-9-2.500z" fill="#e0707f" transform="rotate(14 18 17)"/><path d="M15 9V3l6-1v5.500"/><circle cx="13.500" cy="9" r="1.700" fill="#8f7fe0"/><circle cx="19.500" cy="7.800" r="1.700" fill="#8f7fe0"/><path d="M3 20c2 2 5 2 7 0"/>'],
  ],
  'empty-nest': [
    ['Twig nest', '<path d="M3 11c0-4 18-4 18 0 0 5-4 8.500-9 8.500S3 16 3 11z" fill="#a9713f"/><ellipse cx="12" cy="11" rx="6.500" ry="2.300" fill="#6b4226"/><path d="M4.500 15c4 2 10 2 15-1M7 18c3-1 7-1 10-3M2 9.500 6 12M22 9.500 18 12"/>'],
    ['Straw ring from above', '<ellipse cx="12" cy="13" rx="10" ry="7.500" fill="#f3bf4b"/><ellipse cx="12" cy="12" rx="5.500" ry="3.500" fill="#a9713f"/><path d="m3 11 4 6M8 19l8-1.500M17 17.500l4-6M6 7.500l6-1.500M14 6.500l6 4"/>'],
    ['Nest with a feather', '<path d="M3 14h18c-.5 4-4 6.500-9 6.500S3.500 18 3 14z" fill="#a9713f"/><path d="M4.500 17c4 1.500 11 1.500 15 0"/><path d="M9 14c-1-6 3-11 9-11.500 0 6-3 10-9 11.500z" fill="#cfeaf5"/><path d="M9 14 15 6"/>'],
  ],
};
