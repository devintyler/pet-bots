// New little pictures to choose from, for those of aim-signs.ts that are hard to read. Drawn on the same 24 by 24, with the same pen.
export const DESIGNS: Record<string, [name: string, inner: string][]> = {
  play: [
    ['Kite', '<path d="M14 2.500 21 9l-8 7-5.500-7.500z" fill="#e0707f"/><path d="M14 2.500 13 16M7.500 8.500 21 9M13 16c-1 3-4 1-5 3.500S5 21 3 21.500"/><path d="m7 17.500 2.500 2.500M9.500 17.500 7 20" stroke="#8f7fe0"/>'],
    ['Spinning top', '<path d="M4 10.500c0-5 16-5 16 0 0 3.500-5 7-8 11-3-4-8-7.500-8-11z" fill="#e0707f"/><path d="M4.500 11.500c4 2 11 2 15 0" stroke="#f3bf4b" stroke-width="2.400"/><path d="M12 6.800V2.500M9.500 2.500h5M2 17l2.500-1M22 17l-2.500-1"/>'],
    ['Balloon', '<path d="M12 2.500c4.500 0 7.500 3 7.500 7s-4.500 8-7.500 8-7.500-4-7.500-8 3-7 7.500-7z" fill="#e0506c"/><path d="m12 17.500-1.500 2h3zM12 19.500c-2 1 2 2 0 3.500"/><path d="M8 9c0-2 1.200-3.200 3-3.500" stroke="#fff7e6"/>'],
    ['Star ball, bouncing', '<circle cx="12" cy="10" r="8" fill="#6aa9e0"/><path d="m12 5 1.500 3.200 3.500.4-2.600 2.400.7 3.500-3.100-1.800-3.100 1.800.7-3.500L7 8.600l3.500-.4z" fill="#f3bf4b" stroke-width="1"/><path d="M7 21.500h10M3.500 18.500l2 1.500M20.500 18.500l-2 1.500"/>'],
  ],
  water: [
    ['Drop', '<path d="M12 2.500c4 5.500 7 9 7 12.500a7 7 0 0 1-14 0c0-3.500 3-7 7-12.500z" fill="#6aa9e0"/><path d="M8.500 15c0 2 1.500 3.500 3 3.800" stroke="#fffdf5"/>'],
    ['Fish in water', '<path d="M2.500 14c2-2 4-2 6 0s4 2 6 0 4-2 7 0v6h-19z" fill="#7fc3e0"/><path d="M6 7c3-4 8-4 10.500 0C14 11 9 11 6 7l-3 3V4z" fill="#ef8f5b"/><circle cx="13.500" cy="6.200" r="1" fill="#1e3b3a" stroke="none"/>'],
    ['Pond with reeds', '<ellipse cx="11" cy="16.500" rx="9.500" ry="5" fill="#7fc3e0"/><path d="M6 17h4M11 14.500h3"/><path d="M18 16V4M21 15V8"/><rect x="16.700" y="3" width="2.600" height="6" rx="1.300" fill="#a9713f"/>'],
  ],
  portal: [
    ['Swirl', '<circle cx="12" cy="12" r="10" fill="#8f7fe0"/><path d="M12 12c0-1.500 2.500-1.500 2.500.5 0 2.500-5 3-5.500-.5s2.500-6 5.500-5.500 5 3.500 4 7" stroke="#fffdf5" stroke-width="1.800"/>'],
    ['Stone arch, glowing', '<path d="M3 21V11C3 5.500 7 2.500 12 2.500s9 3 9 8.500v10h-4V11.500c0-3-2-5-5-5s-5 2-5 5V21z" fill="#b9b3a4"/><path d="M7 21v-9.500c0-3 2-5 5-5s5 2 5 5V21z" fill="#8f7fe0"/><path d="m12 10 .8 2.200 2.200.8-2.200.8L12 16l-.8-2.200L9 13l2.200-.8z" fill="#fffdf5" stroke="none"/>'],
    ['Ring of crystals', '<circle cx="12" cy="12" r="5.500" fill="#8f7fe0"/><path d="m12 1.500 2 3-2 2-2-2zM12 22.500l-2-3 2-2 2 2zM1.500 12l3-2 2 2-2 2zM22.500 12l-3 2-2-2 2-2z" fill="#7fe0d0"/><circle cx="12" cy="12" r="2" fill="#fffdf5" stroke="none"/>'],
  ],
  nest: [
    ['Twig nest with eggs', '<ellipse cx="8.500" cy="11" rx="3" ry="4" fill="#fff7e6"/><ellipse cx="15.500" cy="11" rx="3" ry="4" fill="#cfeaf5"/><path d="M2.500 12.500c3 3 16 3 19 0 0 6-4 9-9.500 9s-9.500-3-9.500-9z" fill="#a9713f"/><path d="M4 16c4 2 11 2 16-1M6 19c4-1 8-1 12-3M1.500 11l4 3.500M22.500 11l-4 3.500"/>'],
    ['Speckled egg', '<path d="M12 2.500c4 0 7 7 7 11.500a7 7 0 0 1-14 0c0-4.500 3-11.500 7-11.500z" fill="#fff7e6"/><circle cx="10" cy="9" r="1.400" fill="#8fb95a" stroke="none"/><circle cx="14.500" cy="13" r="1.700" fill="#8fb95a" stroke="none"/><circle cx="9.500" cy="15.500" r="1.200" fill="#8fb95a" stroke="none"/><path d="M3 20c3 2.500 15 2.500 18 0" stroke="#a9713f" stroke-width="2.600"/>'],
    ['Big straw bowl, three eggs', '<ellipse cx="6.500" cy="12" rx="2.600" ry="3.600" fill="#fff7e6"/><ellipse cx="17.500" cy="12" rx="2.600" ry="3.600" fill="#fff7e6"/><ellipse cx="12" cy="9" rx="3" ry="4.500" fill="#fff7e6"/><path d="M1.500 12.500c4 4 17 4 21 0-.5 5.500-5 9-10.500 9s-10-3.500-10.500-9z" fill="#f3bf4b"/><path d="m5 17 4 2.500M10 16.500l5 4M16 16l3 2.500M14 17l-5 3.500"/>'],
  ],
  shelf: [
    ['Board with treasures', '<path d="M2 16h20v2.500H2z" fill="#d9a55b"/><path d="M5 18.500 6 22M19 18.500 18 22"/><circle cx="6.500" cy="12.500" r="3.500" fill="#e0707f"/><path d="M11 16l1-8h2l1 8z" fill="#8fb95a"/><path d="m18.500 9 1.200 2.500 2.300.4-1.700 1.800.4 2.3h-4.400l.4-2.3-1.700-1.800 2.300-.4z" fill="#f3bf4b"/>'],
    ['Two shelves', '<path d="M3 2.500h18v19H3z" fill="#d9a55b"/><path d="M5 4.500h14v6.500H5zM5 13h14v6.500H5z" fill="#fff7e6"/><circle cx="8.500" cy="8.500" r="2.200" fill="#e0707f"/><path d="M13 11l2-5 2 5z" fill="#8fb95a"/><rect x="7" y="15" width="4" height="4.500" fill="#6aa9e0"/><circle cx="15.500" cy="17" r="2.200" fill="#f3bf4b"/>'],
    ['Jar and picture on a board', '<path d="M4 8h5v2l1.500 2v6h-8v-6L4 10z" fill="#cfeaf5"/><circle cx="6.500" cy="15" r="1.500" fill="#e0707f"/><path d="M13 6h9v12h-9z" fill="#f3bf4b"/><path d="m14.500 15.500 3-4 3 4z" fill="#8fb95a"/><path d="M1 18h22v3H1z" fill="#d9a55b"/>'],
  ],
  gate: [
    ['Open garden gate', '<path d="M3 22V5M21 22V5" stroke-width="3"/><path d="M5 8l6 2.500V21l-6-1.500z" fill="#d9a55b"/><path d="M7 9v11M9 10v10.500"/><path d="M13 20c2-3 4-3 6-7" stroke-dasharray="1 2.500" stroke-width="2"/>'],
    ['Picket gate', '<path d="M3 21V9l2-3 2 3v12zM10 21V7l2-3 2 3v14zM17 21V9l2-3 2 3v12z" fill="#fff7e6"/><path d="M2 12h20M2 17h20" stroke="#a9713f" stroke-width="2.200"/>'],
    ['Waving goodbye', '<path d="M8 13V6.500a1.500 1.500 0 0 1 3 0V11 4.500a1.500 1.500 0 0 1 3 0V11 5.500a1.500 1.500 0 0 1 3 0V12 8.500a1.500 1.500 0 0 1 3 0V15c0 4-3 6.500-6.500 6.500S8 20 4.500 14c-.8-1.800 1.500-2.800 3.500-1z" fill="#f4cfa8"/><path d="M2 5c-1 1.500-1 3 0 4.500M4.500 3.500c-.5.800-.5 1.700 0 2.500"/>'],
  ],
  sit: [
    ['Tree stump', '<path d="M5 8v10c-1 1-2 2.500-2.500 3.500 3-1 4-.5 5 0 2-1 6-1 9 0 1-.5 3-1 5 0-.5-1-1.500-2.500-2.500-3.500V8z" fill="#a9713f"/><ellipse cx="12" cy="8" rx="7" ry="3.500" fill="#f4d9a8"/><ellipse cx="12" cy="8" rx="3" ry="1.400"/>'],
    ['Cushion', '<path d="M3 9c4 1.500 14 1.500 18 0-1.500 4-1.500 6 0 10-4-1.500-14-1.500-18 0 1.500-4 1.500-6 0-10z" fill="#e0707f"/><circle cx="12" cy="14" r="1.400" fill="#f3bf4b"/>'],
    ['Little chair', '<path d="M6 3h3v10H6zM6 13h12v3H6z" fill="#d9a55b"/><path d="M7 16v6M17 16v6M9 6h-3M9 9.500h-3"/>'],
  ],
  give: [
    ['A hand offering a present', '<path d="M8 4.500h9v8H8z" fill="#f3bf4b"/><path d="M12.500 4.500v8M12.500 4.500C9.500 4 9 1.500 11 1.500s1.500 1.700 1.500 3c0-1.300-.5-3 1.500-3s1.500 2.500-1.500 3z" fill="#e0707f"/><path d="M1.500 14h4c2 0 3 1.500 5 1.500h4c2 0 2 2.500 0 2.500H11h5l4.500-3c2-1 3 1 1.500 2.500L17 21.500H5.500h-4z" fill="#f4cfa8"/>'],
    ['A flower held out', '<path d="M11 12c0 4-1 7-4 9.500" stroke="#4f8a4a" stroke-width="2"/><path d="M10 17c3-2 6-2 7-.5-2 2-5 2.500-7 .5z" fill="#8fb95a"/><circle cx="12" cy="4" r="2.800" fill="#e0707f"/><circle cx="7.500" cy="7.500" r="2.800" fill="#e0707f"/><circle cx="16.500" cy="7.500" r="2.800" fill="#e0707f"/><circle cx="9" cy="12" r="2.800" fill="#e0707f"/><circle cx="15" cy="12" r="2.800" fill="#e0707f"/><circle cx="12" cy="8.500" r="2.800" fill="#f3bf4b"/>'],
    ['Present going across', '<path d="M9 9h12v11H9z" fill="#f3bf4b"/><path d="M15 9v11M15 9c-3-.5-4-4-2-4s2 2.500 2 4c0-1.500 0-4 2-4s1 3.500-2 4z" fill="#e0707f"/><path d="M1.500 14.500h5M4 11.500l3 3-3 3" stroke-width="2"/>'],
  ],
};
