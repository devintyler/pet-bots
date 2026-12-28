// Mock-ups of the ring of rooms inside the old tree, for docs/reviews/2026-12-28-tree-home.md.
// Not game code and not final art: plain SVG, turned into PNG files by a browser.
//   node docs/img/tree-home/make.mjs        (needs `firefox` on the path; it runs without a window, with a throwaway profile)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const WHO = [
  ['Mim', '#e8a04c'], ['Beware', '#6fb3c9'], ['Pip', '#c98bd0'], ['Odd', '#9ac46a'], ['Tuft', '#e57f7f'], ['Sol', '#f0cf5a'],
  ['Nib', '#7f95e0'], ['Fen', '#58b89a'], ['Roo', '#d99a6c'], ['Ash', '#b6b6c8'], ['Lum', '#f3a6c0'], ['Wick', '#a0d4d8'],
];
const INK = '#2a1c14';

/** A stand-in for a creature: the game draws the real ones. */
function blob(x, y, s, color, asleep = false) {
  const eye = asleep
    ? `<path d="M${x - s * 0.42} ${y - s * 0.1}q${s * 0.12} ${s * 0.12} ${s * 0.24} 0M${x + s * 0.18} ${y - s * 0.1}q${s * 0.12} ${s * 0.12} ${s * 0.24} 0" fill="none" stroke="${INK}" stroke-width="${s * 0.08}" stroke-linecap="round"/>`
    : `<circle cx="${x - s * 0.3}" cy="${y - s * 0.12}" r="${s * 0.11}" fill="${INK}"/><circle cx="${x + s * 0.3}" cy="${y - s * 0.12}" r="${s * 0.11}" fill="${INK}"/>`;
  return `<ellipse cx="${x - s * 0.55}" cy="${y - s * 0.75}" rx="${s * 0.22}" ry="${s * 0.36}" fill="${color}" stroke="${INK}" stroke-width="${s * 0.09}"/>
    <ellipse cx="${x + s * 0.55}" cy="${y - s * 0.75}" rx="${s * 0.22}" ry="${s * 0.36}" fill="${color}" stroke="${INK}" stroke-width="${s * 0.09}"/>
    <ellipse cx="${x}" cy="${y}" rx="${s}" ry="${s * 0.86}" fill="${color}" stroke="${INK}" stroke-width="${s * 0.09}"/>${eye}`;
}

/** A small hammer and saw: this room is being built. */
function tools(x, y, k) {
  return `<g transform="translate(${x} ${y}) scale(${k})" stroke="#e6d3b8" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <g transform="translate(-13 2) rotate(-25)"><path d="M0 -8v26" stroke-width="4.5"/><rect x="-11" y="-17" width="22" height="10" rx="2.5" fill="#e6d3b8" stroke-width="2"/></g>
    <g transform="translate(13 2) rotate(25)"><path d="M-6 -16h9l3 30h-12z" stroke-width="2.5" fill="#8a7362"/><path d="M6 -13l4 2.5-4 2.5 4 2.5-4 2.5 4 2.5-4 2.5 4 2.5-4 2.5" stroke-width="1.8"/><rect x="-7" y="-27" width="12" height="11" rx="4" stroke-width="3"/></g>
  </g>`;
}

// One size for a room at full zoom, in points on the screen, and the gaps: between two rooms, and the door's place in the circle.
const ROOM = 60, BETWEEN = 8, DOOR = 34;
/** Seen at a slant, a little higher than the glade is: a circle on the floor is this much as tall as it is wide. */
const SLANT = 0.56;
/**
 * The circle on which `n` rooms and the door stand shoulder to shoulder: as small as it can be, but never so small that the
 * fire has no room in the middle. A room and the door each take the angle their width needs at that radius; with up to
 * three rooms there is circle to spare, and they keep together at the back.
 */
function tight(n) {
  const least = ROOM + 34, angle = (half, r) => 2 * Math.asin(Math.min(1, half / r));
  const around = (r) => n * angle(ROOM + BETWEEN / 2, r) + angle(DOOR, r);
  let lo = least, hi = 2000;
  if (around(least) <= 2 * Math.PI) hi = least; // room to spare
  else for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (around(mid) > 2 * Math.PI) lo = mid; else hi = mid; }
  const r = hi, step = angle(ROOM + BETWEEN / 2, r);
  // From the back (-90 degrees), half to each side; the door is at the front.
  return { r, angles: Array.from({ length: n }, (_, i) => -Math.PI / 2 + (i - (n - 1) / 2) * step) };
}
export const sizes = (n, w, h) => {
  const { r } = tight(n), wide = (w / 2 - 8) / (r + ROOM + 4), tall = (h - 250) / ((r + ROOM) * 2 * SLANT + ROOM * 1.5), zoom = Math.min(1, wide, tall);
  return { zoom, across: Math.round(2 * ROOM * zoom), deep: Math.round(2 * ROOM * zoom * SLANT) };
};

/** The fire that is always lit, on a ring of stones. */
function fire(x, y, k) {
  const flame = (dx, hgt, wid, c) => `<path d="M${x + dx * k} ${y - 4 * k}c${-wid * k} ${-hgt * 0.3 * k} ${-wid * 0.3 * k} ${-hgt * 0.7 * k} 0 ${-hgt * k}c${wid * 0.5 * k} ${hgt * 0.4 * k} ${wid * k} ${hgt * 0.6 * k} 0 ${hgt * k}z" fill="${c}" stroke="${INK}" stroke-width="${c === '#ff9a3c' ? 2.2 : 0}" stroke-linejoin="round"/>`;
  return `<ellipse cx="${x}" cy="${y}" rx="${40 * k}" ry="${40 * k * SLANT}" fill="#5a4a44" stroke="${INK}" stroke-width="2.5"/>
    ${[-30, -15, 0, 15, 30].map((dx, i) => `<ellipse cx="${x + dx * k}" cy="${y + (i === 2 ? 17 : i % 4 === 0 ? 8 : 14) * k * SLANT * 1.2}" rx="${9 * k}" ry="${6 * k}" fill="#9a8c84" stroke="${INK}" stroke-width="2"/>`).join('')}
    <path d="M${x - 20 * k} ${y - 2 * k}l${40 * k} ${-6 * k}M${x - 18 * k} ${y - 8 * k}l${38 * k} ${7 * k}" stroke="#6b3f24" stroke-width="${7 * k}" stroke-linecap="round"/>
    ${flame(-9, 40, 15, '#ff9a3c')}${flame(9, 52, 17, '#ff9a3c')}${flame(0, 34, 11, '#ffd76a')}`;
}

/**
 * The ring, seen at a slant from the side of the door. `rooms`: one entry each, { dark } for a room that is still being built,
 * { gold } for a golden one, { away } if its owner is out in the glade just now, { asleep }.
 * A room is a round floor with a low rim. Those at the back have their wall standing; those at the sides and the front have
 * it cut low, so that nobody hides who is behind.
 */
function ring({ w, h, rooms, title, note }) {
  const n = rooms.length, { r, angles } = tight(n), { zoom, across, deep } = sizes(n, w, h);
  const R = r * zoom, cx = w / 2, cy = 120 + ROOM * 1.5 * zoom + (h - 250 - ROOM * 1.5 * zoom) / 2;
  // A little larger towards the front, as things are when seen at a slant.
  const spot = (a) => ({ x: cx + R * Math.cos(a) * (1 + 0.04 * Math.sin(a)), y: cy + R * Math.sin(a) * SLANT, k: zoom * (0.97 + 0.07 * Math.sin(a)), back: -Math.sin(a) });
  const one = (room, i) => {
    const [name, color] = WHO[i], p = spot(angles[i]), rx = ROOM * p.k, ry = rx * SLANT, dark = room.dark;
    const wallUp = Math.max(0.12, Math.min(1, p.back * 1.25)) * rx * 1.15; // only the far walls stand
    const wall = `<path d="M${p.x - rx} ${p.y}v${-wallUp}a${rx} ${ry} 0 0 1 ${2 * rx} 0v${wallUp}a${rx} ${ry} 0 0 0 ${-2 * rx} 0z" fill="${dark ? '#33241b' : color}" stroke="${INK}" stroke-width="2.5" ${dark ? 'stroke-dasharray="5 5"' : ''}/>
      ${dark || wallUp < rx * 0.5 ? '' : `<circle cx="${p.x + rx * 0.5}" cy="${p.y - ry - wallUp * 0.3}" r="${rx * 0.16}" fill="#bfe3c4" stroke="${INK}" stroke-width="2"/>`}`;
    const glow = dark ? '' : `<ellipse cx="${p.x}" cy="${p.y}" rx="${rx * 1.25}" ry="${ry * 1.35}" fill="${room.gold ? '#ffd76a' : color}" opacity="0.22"/>`;
    const floor = `<ellipse cx="${p.x}" cy="${p.y}" rx="${rx}" ry="${ry}" fill="${dark ? '#2b1e17' : '#fff4dc'}" stroke="${room.gold ? '#ffd24a' : INK}" stroke-width="${room.gold ? 5 : 3}" ${dark ? 'stroke-dasharray="6 6"' : ''}/>
      ${room.gold ? `<ellipse cx="${p.x}" cy="${p.y}" rx="${rx + 3}" ry="${ry + 3}" fill="none" stroke="${INK}" stroke-width="1.5"/>` : ''}
      ${dark ? '' : `<ellipse cx="${p.x}" cy="${p.y}" rx="${rx * 0.86}" ry="${ry * 0.86}" fill="${color}" opacity="0.5"/>`}`;
    const s = rx * 0.4;
    const inside = dark ? tools(p.x, p.y - s * 0.7, rx / 52)
      : room.away ? `<ellipse cx="${p.x}" cy="${p.y}" rx="${rx * 0.4}" ry="${ry * 0.35}" fill="${INK}" opacity="0.2"/>`
        : blob(p.x, p.y - s * 0.72, s, color, room.asleep);
    const star = room.gold ? `<path transform="translate(${p.x + rx * 0.62} ${p.y - s * 0.4}) scale(${rx / 62})" d="M0 -12 3.5 -4 12 -4 5 2 8 11 0 5.5 -8 11 -5 2 -12 -4 -3.5 -4z" fill="#ffd24a" stroke="${INK}" stroke-width="2"/>` : '';
    // Its name: on the wall of a room at the back, like a sign over a door; beside the floor, towards the fire, for a room at the
    // side of a large ring (where the next room stands right in front of it); and below the floor for the rest.
    const size = Math.max(10, Math.min(14, rx * 0.28)), wide = name.length * size * 0.62 + 12, side = Math.cos(angles[i]);
    const at = p.back > 0.45 ? { x: p.x, y: p.y - ry - wallUp + size * 0.2 }
      : n >= 8 && p.back > -0.45 ? { x: p.x - Math.sign(side) * (rx + wide / 2 + 3), y: p.y - size * 0.6 }
        : { x: p.x, y: p.y + ry - size * 0.75 };
    const plate = `<rect x="${at.x - wide / 2}" y="${at.y}" width="${wide}" height="${size + 7}" rx="${(size + 7) / 2}" fill="${dark ? '#2b1e17' : '#fff4dc'}" stroke="${INK}" stroke-width="1.8"/>
      <text x="${at.x}" y="${at.y + size * 1.13}" text-anchor="middle" font-size="${size}" font-weight="600" fill="${dark ? '#b39a86' : INK}">${name}</text>`;
    return { y: p.y, svg: glow + wall + floor + inside + star, plate };
  };
  // Whatever is farther back is drawn first.
  const drawn = rooms.map(one), hole = (r - ROOM) * zoom - 4; // the fire is as large as the middle allows
  const all = [...drawn, { y: cy - 4, svg: fire(cx, cy, Math.max(0.5, Math.min(1, hole / 42))) }].sort((a, b) => a.y - b.y).map((x) => x.svg).join('') + drawn.map((x) => x.plate).join('');
  const fx = R + (ROOM + 12) * zoom, fy = fx * SLANT, up = Math.min(cy - 78, fy + ROOM * 2.4 * zoom), door = { x: cx, y: cy + R * SLANT, k: zoom * 1.04 };
  const dw = DOOR * door.k;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" font-family="DejaVu Sans, sans-serif">
    <defs>
      <radialGradient id="wood" cx="50%" cy="46%" r="70%"><stop offset="0" stop-color="#4a3323"/><stop offset="1" stop-color="#21150f"/></radialGradient>
      <radialGradient id="lamp" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.85"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
      <linearGradient id="trunk" x1="0" x2="1"><stop offset="0" stop-color="#3b281c"/><stop offset="0.5" stop-color="#6b4a33"/><stop offset="1" stop-color="#3b281c"/></linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#wood)"/>
    <!-- the inside of the trunk: its far wall, and the floor -->
    <path d="M${cx - fx} ${cy}v${-up}a${fx} ${fy} 0 0 1 ${2 * fx} 0v${up}z" fill="url(#trunk)" stroke="${INK}" stroke-width="3"/>
    ${[-0.8, -0.55, -0.28, 0, 0.28, 0.55, 0.8].map((k) => `<path d="M${cx + fx * k} ${cy - up - fy * Math.sqrt(1 - k * k) + 6}v${up - 4}" stroke="#2c1d15" stroke-width="2" opacity="0.45"/>`).join('')}
    <ellipse cx="${cx}" cy="${cy}" rx="${fx}" ry="${fy}" fill="#8c6746" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${Math.max(R * 0.9, 70)}" ry="${Math.max(R * 0.9, 70) * SLANT}" fill="url(#lamp)"/>
    <path d="M${door.x - dw * 0.8} ${door.y + ROOM * door.k * SLANT + 10}l${-dw * 0.5} ${-ROOM * door.k * SLANT * 1.5}h${dw * 2.6}l${-dw * 0.5} ${ROOM * door.k * SLANT * 1.5}z" fill="#d9f0d2" opacity="0.55"/>
    ${all}
    <!-- the door, in the last place of the circle: seen from inside, so only its posts and the step -->
    <path d="M${door.x - dw} ${door.y + ROOM * door.k * SLANT + 12}h${dw * 2}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
    <path d="M${door.x - dw} ${door.y + ROOM * door.k * SLANT + 12}h${dw * 2}" stroke="#bfe3c4" stroke-width="5" stroke-linecap="round"/>
    <path d="M${door.x - dw} ${door.y + ROOM * door.k * SLANT + 12}v${-20 * door.k}M${door.x + dw} ${door.y + ROOM * door.k * SLANT + 12}v${-20 * door.k}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <text x="${door.x}" y="${door.y + ROOM * door.k * SLANT + 34}" text-anchor="middle" font-size="13" font-weight="600" fill="#fbe9cf">the door, out to the glade</text>
    <text x="${w / 2}" y="34" text-anchor="middle" font-size="18" font-weight="700" fill="#fbe9cf">${title}</text>
    <text x="${w / 2}" y="56" text-anchor="middle" font-size="12.5" fill="#e3c9a8">${note}</text>
    <text x="${w / 2}" y="${h - 16}" text-anchor="middle" font-size="12" fill="#c9ad8c">a room's floor: ${across} by ${deep} points${zoom < 1 ? ` (the view stepped back to ${Math.round(zoom * 100)}%)` : ''}</text>
  </svg>`;
}

/** One room, close up, on a phone held upright: the same slant, with its far wall standing. */
function room() {
  const w = 390, h = 750, [name, color] = WHO[0], cx = w / 2, cy = 430, rx = 176, ry = rx * SLANT, up = 215;
  const thing = (x, y, c, shape) => shape === 'o' ? `<circle cx="${x}" cy="${y}" r="11" fill="${c}" stroke="${INK}" stroke-width="2.5"/>`
    : shape === 's' ? `<rect x="${x - 10}" y="${y - 11}" width="20" height="22" rx="5" fill="${c}" stroke="${INK}" stroke-width="2.5"/>`
      : `<path d="M${x} ${y - 13} ${x + 12} ${y + 10} ${x - 12} ${y + 10}z" fill="${c}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const label = (x, y, text, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="12" fill="#fbe9cf">${text}</text>`;
  const line = (d) => `<path d="${d}" fill="none" stroke="#fbe9cf" stroke-width="1.5" stroke-dasharray="3 4"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" font-family="DejaVu Sans, sans-serif">
    <defs>
      <radialGradient id="wood" cx="50%" cy="44%" r="75%"><stop offset="0" stop-color="#4a3323"/><stop offset="1" stop-color="#21150f"/></radialGradient>
      <linearGradient id="wall" x1="0" x2="1"><stop offset="0" stop-color="${color}"/><stop offset="0.5" stop-color="#fff1d2"/><stop offset="1" stop-color="${color}"/></linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#wood)"/>
    <text x="${cx}" y="38" text-anchor="middle" font-size="18" font-weight="700" fill="#fbe9cf">${name}'s room</text>
    <text x="${cx}" y="60" text-anchor="middle" font-size="12.5" fill="#e3c9a8">a tap on a room in the ring comes this close</text>
    <!-- the far wall, standing; the near wall is cut low -->
    <path d="M${cx - rx} ${cy}v${-up}a${rx} ${ry} 0 0 1 ${2 * rx} 0v${up}z" fill="url(#wall)" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#a9825c" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="${cx + 6}" cy="${cy + 8}" rx="104" ry="${104 * SLANT * 0.8}" fill="${color}" opacity="0.8" stroke="${INK}" stroke-width="2.5"/>
    <!-- the window, with the glade outside -->
    <circle cx="${cx + 70}" cy="${cy - up - 20}" r="36" fill="#bfe3c4" stroke="${INK}" stroke-width="3"/>
    <path d="M${cx + 34} ${cy - up - 20}h72M${cx + 70} ${cy - up - 56}v72" stroke="${INK}" stroke-width="2.5"/>
    <path d="M${cx + 40} ${cy - up - 4}q14 -20 30 -6q14 -14 30 4" fill="#7fb06d" opacity="0.8"/>
    <!-- the shelf with what the owner gave -->
    <path d="M${cx - 150} ${cy - up + 6}h118M${cx - 150} ${cy - up + 58}h118" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    ${thing(cx - 128, cy - up - 8, '#e57f7f', 'o')}${thing(cx - 96, cy - up - 8, '#7f95e0', 's')}${thing(cx - 62, cy - up - 8, '#f0cf5a', 't')}
    ${thing(cx - 128, cy - up + 44, '#9ac46a', 's')}${thing(cx - 96, cy - up + 44, '#c98bd0', 'o')}
    <rect x="${cx - 146}" y="${cy - 120}" width="70" height="34" rx="6" fill="#8c6746" stroke="${INK}" stroke-width="2.5"/>
    <text x="${cx - 111}" y="${cy - 98}" text-anchor="middle" font-size="12" font-weight="600" fill="#fbe9cf">+ 3</text>
    <!-- the bed -->
    <ellipse cx="${cx - 92}" cy="${cy - 4}" rx="52" ry="19" fill="#7d9a57" stroke="${INK}" stroke-width="2.5"/>
    <ellipse cx="${cx - 92}" cy="${cy - 10}" rx="40" ry="11" fill="#a9c47d"/>
    <!-- the golden thing, on its stand -->
    <rect x="${cx + 92}" y="${cy - 52}" width="34" height="44" rx="4" fill="#8c6746" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="${cx + 109}" cy="${cy - 72}" r="30" fill="#ffd76a" opacity="0.35"/>
    <path transform="translate(${cx + 109} ${cy - 72}) scale(1.25)" d="M0 -12 3.5 -4 12 -4 5 2 8 11 0 5.5 -8 11 -5 2 -12 -4 -3.5 -4z" fill="#ffd24a" stroke="${INK}" stroke-width="2"/>
    ${blob(cx + 6, cy + 4, 38, color)}
    <!-- what it thinks: only from heart 9, and only while it is looked at -->
    <circle cx="${cx + 38}" cy="${cy - 52}" r="5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="${cx + 50}" cy="${cy - 70}" r="8" fill="#fff" stroke="${INK}" stroke-width="2"/>
    <ellipse cx="${cx + 30}" cy="${cy - 104}" rx="34" ry="24" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
    ${thing(cx + 30, cy - 103, '#b04a7a', 'o')}
    <!-- the near wall, cut low -->
    <path d="M${cx - rx} ${cy}a${rx} ${ry} 0 0 0 ${2 * rx} 0v14a${rx} ${ry} 0 0 1 ${-2 * rx} 0z" fill="${color}" stroke="${INK}" stroke-width="3"/>
    ${label(16, 96, 'what you gave it; the chest holds the rest')}
    ${line(`M70 102q-6 40 -8 ${cy - up - 130}`)}
    ${label(w - 14, 118, 'its window on the glade', 'end')}
    ${line(`M${w - 80} 124q-20 20 -30 ${cy - up - 180}`)}
    ${label(16, cy + 132, 'its bed')}
    ${line(`M40 ${cy + 118}q20 -50 46 -108`)}
    ${label(w - 14, cy + 132, 'the golden thing: it never leaves', 'end')}
    ${line(`M${w - 60} ${cy + 118}q-10 -60 -18 -150`)}
    ${label(cx, cy + 158, 'walls, rug and light are the colour it picked', 'middle')}
    <rect x="14" y="${h - 132}" width="${w - 28}" height="118" rx="14" fill="#fff4dc" stroke="${INK}" stroke-width="2.5"/>
    <text x="32" y="${h - 100}" font-size="17" font-weight="700" fill="${INK}">${name}</text>
    <text x="32" y="${h - 80}" font-size="12.5" fill="#5a4636">Sits and thinks of the plum.</text>
    ${['Back to the ring', 'Brush', 'Say…', 'Come out'].map((t, i) => `<rect x="${28 + i * 84}" y="${h - 62}" width="78" height="32" rx="10" fill="#f6dfb4" stroke="${INK}" stroke-width="2"/><text x="${67 + i * 84}" y="${h - 42}" text-anchor="middle" font-size="${i ? 12 : 9.5}" fill="${INK}">${t}</text>`).join('')}
  </svg>`;
}

const lit = (n, more = {}) => Array.from({ length: n }, (_, i) => ({ ...(more[i] ?? {}) }));
const phone = (rooms, note) => ({ w: 390, h: 750, svg: () => ring({ w: 390, h: 750, rooms, title: 'Inside the old tree', note }) });
const PICTURES = {
  'ring-1-phone': phone(lit(1), 'one room: the first to reach three hearts'),
  'ring-2-phone': phone(lit(2, { 1: { dark: true } }), 'two live here; the second room is being built'),
  'ring-4-phone': phone(lit(4, { 1: { away: true }, 3: { dark: true } }), 'four; one is out in the glade, one room is being built'),
  'ring-7-phone': phone(lit(7, { 2: { asleep: true }, 5: { away: true } }), 'seven'),
  'ring-12-phone': phone(lit(12, { 0: { gold: true }, 2: { asleep: true }, 4: { away: true }, 7: { asleep: true }, 9: { away: true }, 11: { dark: true } }), 'twelve, on a phone held upright'),
  'ring-12-pc': { w: 1280, h: 720, svg: () => ring({ w: 1280, h: 720, rooms: lit(12, { 0: { gold: true }, 2: { asleep: true }, 4: { away: true }, 7: { asleep: true }, 9: { away: true }, 11: { dark: true } }), title: 'Inside the old tree', note: 'twelve, on a PC' }) },
  'room-phone': { w: 390, h: 750, svg: room },
};
for (const n of [1, 2, 3, 4, 5, 7, 9, 12]) console.log(n, 'rooms: phone', sizes(n, 390, 750), 'pc', sizes(n, 1280, 720));

// Drawn at twice the size (two pixels to a point), so that it is sharp on a phone.
const profile = mkdtempSync(path.join(tmpdir(), 'tree-home-'));
for (const [name, { w, h, svg }] of Object.entries(PICTURES)) {
  const page = path.join(profile, `${name}.html`);
  writeFileSync(page, `<!doctype html><body style="margin:0;overflow:hidden">${svg()}</body>`);
  execFileSync('firefox', ['--headless', '--no-remote', '--profile', profile, `--window-size=${w * 2},${h * 2}`, '--screenshot', path.join(here, `${name}.png`), `file://${page}`], { stdio: 'ignore' });
}
rmSync(profile, { recursive: true, force: true });
