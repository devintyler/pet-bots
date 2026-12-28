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
/**
 * The circle on which `n` rooms and the door stand shoulder to shoulder: as small as it can be. A room and the door each take the
 * angle their width needs at that radius; with one or two rooms there is circle to spare, and they keep together at the top.
 */
function tight(n) {
  const least = n === 1 ? 50 : n === 2 ? 70 : ROOM + 20, angle = (half, r) => 2 * Math.asin(Math.min(1, half / r));
  const around = (r) => n * angle(ROOM + BETWEEN / 2, r) + angle(DOOR, r);
  let lo = least, hi = 2000;
  if (around(least) <= 2 * Math.PI) hi = least; // room to spare
  else for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (around(mid) > 2 * Math.PI) lo = mid; else hi = mid; }
  const r = hi, step = angle(ROOM + BETWEEN / 2, r);
  // From the top (-90 degrees), half to each side.
  return { r, angles: Array.from({ length: n }, (_, i) => -Math.PI / 2 + (i - (n - 1) / 2) * step) };
}
export const sizes = (n, w, h) => { const { r } = tight(n), zoom = Math.min(1, (Math.min(w / 2 - 10, (h - 190) / 2)) / (r + ROOM + 6)); return { zoom, across: Math.round(2 * ROOM * zoom) }; };

/**
 * The ring. `rooms`: one entry each, { dark } for a room that is still being built, { gold } for a golden one, { away } if its
 * owner is out in the glade just now, { asleep }.
 */
function ring({ w, h, rooms, title, note }) {
  const n = rooms.length, { r, angles } = tight(n), { zoom, across } = sizes(n, w, h);
  const cx = w / 2, cy = 96 + (h - 190) / 2, R = r * zoom, pod = ROOM * zoom, lamp = Math.min(R - pod - 8 * zoom, 46); // with one or two rooms there is no room for it: only its light
  const spot = (a, far = R) => ({ x: cx + far * Math.cos(a), y: cy + far * Math.sin(a) });
  const door = spot(Math.PI / 2);
  const podsSvg = rooms.map((room, i) => {
    const [, color] = WHO[i], p = spot(angles[i]), dark = room.dark;
    const glow = dark ? '' : `<circle cx="${p.x}" cy="${p.y}" r="${pod * 1.3}" fill="${room.gold ? '#ffd76a' : color}" opacity="0.2"/>`;
    const rim = room.gold ? `<circle cx="${p.x}" cy="${p.y}" r="${pod + 3.5}" fill="none" stroke="#ffd24a" stroke-width="4"/>` : '';
    const inside = dark ? tools(p.x, p.y - pod * 0.08, pod / 44)
      : room.away ? `<ellipse cx="${p.x}" cy="${p.y + pod * 0.42}" rx="${pod * 0.5}" ry="${pod * 0.16}" fill="${INK}" opacity="0.25"/>`
        : blob(p.x, p.y + pod * 0.12, pod * 0.42, color, room.asleep);
    const star = room.gold ? `<path transform="translate(${p.x + pod * 0.55} ${p.y - pod * 0.5}) scale(${pod / 60})" d="M0 -12 3.5 -4 12 -4 5 2 8 11 0 5.5 -8 11 -5 2 -12 -4 -3.5 -4z" fill="#ffd24a" stroke="${INK}" stroke-width="2"/>` : '';
    return `${glow}<circle cx="${p.x}" cy="${p.y}" r="${pod}" fill="${dark ? '#2b1e17' : '#fff4dc'}" stroke="${INK}" stroke-width="3" ${dark ? 'stroke-dasharray="6 6"' : ''}/>
      ${dark ? '' : `<circle cx="${p.x}" cy="${p.y}" r="${pod - 5}" fill="${color}" opacity="0.45"/>`}${rim}${inside}${star}`;
  }).join('');
  // Names on small plates at the lower edge of each room, drawn last so that no neighbour covers them.
  const names = rooms.map((room, i) => {
    const [name] = WHO[i], p = spot(angles[i]), size = Math.max(11, Math.min(15, pod * 0.3)), wide = name.length * size * 0.62 + 14;
    return `<rect x="${p.x - wide / 2}" y="${p.y + pod - size * 0.9}" width="${wide}" height="${size + 8}" rx="${(size + 8) / 2}" fill="${room.dark ? '#2b1e17' : '#fff4dc'}" stroke="${INK}" stroke-width="2"/>
      <text x="${p.x}" y="${p.y + pod + size * 0.28}" text-anchor="middle" font-size="${size}" font-weight="600" fill="${room.dark ? '#b39a86' : INK}">${name}</text>`;
  }).join('');
  const dw = DOOR * zoom * 0.8;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" font-family="DejaVu Sans, sans-serif">
    <defs>
      <radialGradient id="wood" cx="50%" cy="46%" r="70%"><stop offset="0" stop-color="#6b4a33"/><stop offset="1" stop-color="#2c1d15"/></radialGradient>
      <radialGradient id="lamp" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe9a8" stop-opacity="0.95"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#wood)"/>
    ${[1.12, 1.3, 1.5, 1.72].map((k) => `<circle cx="${cx}" cy="${cy}" r="${(R + pod) * k}" fill="none" stroke="#1f140e" stroke-width="2" opacity="0.3"/>`).join('')}
    <circle cx="${cx}" cy="${cy}" r="${R + pod + 7}" fill="#5d4130" stroke="${INK}" stroke-width="3"/>
    <circle cx="${cx}" cy="${cy}" r="${Math.max(lamp * 2.6, R, 60)}" fill="url(#lamp)"/>
    ${lamp >= 10 ? `<circle cx="${cx}" cy="${cy}" r="${lamp}" fill="#ffd98a" stroke="${INK}" stroke-width="2.5"/>` : ''}
    ${podsSvg}
    ${names}
    <path d="M${door.x - dw} ${door.y + pod + 9}v${-pod - dw * 0.4}a${dw} ${dw} 0 0 1 ${dw * 2} 0v${pod + dw * 0.4}z" fill="#bfe3c4" stroke="${INK}" stroke-width="3"/>
    <text x="${door.x}" y="${door.y + pod + 30}" text-anchor="middle" font-size="13" font-weight="600" fill="#fbe9cf">the door, out to the glade</text>
    <text x="${w / 2}" y="34" text-anchor="middle" font-size="18" font-weight="700" fill="#fbe9cf">${title}</text>
    <text x="${w / 2}" y="56" text-anchor="middle" font-size="12.5" fill="#e3c9a8">${note}</text>
    <text x="${w / 2}" y="${h - 16}" text-anchor="middle" font-size="12" fill="#c9ad8c">a room: ${across} points across${zoom < 1 ? ` (the view stepped back to ${Math.round(zoom * 100)}%)` : ''}</text>
  </svg>`;
}

/** One room, close up, on a phone held upright. */
function room() {
  const w = 390, h = 750, [name, color] = WHO[0], cx = w / 2, cy = 330, R = 172;
  const thing = (x, y, c, shape) => shape === 'o' ? `<circle cx="${x}" cy="${y}" r="11" fill="${c}" stroke="${INK}" stroke-width="2.5"/>`
    : shape === 's' ? `<rect x="${x - 10}" y="${y - 11}" width="20" height="22" rx="5" fill="${c}" stroke="${INK}" stroke-width="2.5"/>`
      : `<path d="M${x} ${y - 13} ${x + 12} ${y + 10} ${x - 12} ${y + 10}z" fill="${c}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const label = (x, y, text, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="12" fill="#fbe9cf">${text}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" font-family="DejaVu Sans, sans-serif">
    <defs>
      <radialGradient id="wood" cx="50%" cy="44%" r="75%"><stop offset="0" stop-color="#6b4a33"/><stop offset="1" stop-color="#2c1d15"/></radialGradient>
      <radialGradient id="wall" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#fff1d2"/><stop offset="1" stop-color="${color}"/></radialGradient>
      <clipPath id="in"><circle cx="${cx}" cy="${cy}" r="${R - 4}"/></clipPath>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#wood)"/>
    <text x="${cx}" y="38" text-anchor="middle" font-size="18" font-weight="700" fill="#fbe9cf">${name}'s room</text>
    <text x="${cx}" y="60" text-anchor="middle" font-size="12.5" fill="#e3c9a8">a tap on a room in the ring opens it</text>
    <circle cx="${cx}" cy="${cy}" r="${R + 10}" fill="#8c6746" stroke="${INK}" stroke-width="3"/>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#wall)" stroke="${INK}" stroke-width="3"/>
    <g clip-path="url(#in)">
      <rect x="0" y="${cy + 70}" width="${w}" height="200" fill="#a9825c"/>
      <path d="M0 ${cy + 70}h${w}" stroke="${INK}" stroke-width="3"/>
      <ellipse cx="${cx + 8}" cy="${cy + 112}" rx="96" ry="22" fill="${color}" opacity="0.75" stroke="${INK}" stroke-width="2.5"/>
      <!-- the window, with the glade outside -->
      <circle cx="${cx + 84}" cy="${cy - 62}" r="38" fill="#bfe3c4" stroke="${INK}" stroke-width="3"/>
      <path d="M${cx + 46} ${cy - 62}h76M${cx + 84} ${cy - 100}v76" stroke="${INK}" stroke-width="2.5"/>
      <path d="M${cx + 52} ${cy - 44}q16 -22 32 -6q14 -16 32 4" fill="#7fb06d" stroke="none" opacity="0.8"/>
      <!-- the shelf with what the owner gave -->
      <path d="M${cx - 150} ${cy - 30}h120M${cx - 150} ${cy + 22}h120" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      ${thing(cx - 128, cy - 44, '#e57f7f', 'o')}${thing(cx - 96, cy - 44, '#7f95e0', 's')}${thing(cx - 62, cy - 44, '#f0cf5a', 't')}
      ${thing(cx - 128, cy + 8, '#9ac46a', 's')}${thing(cx - 96, cy + 8, '#c98bd0', 'o')}
      <!-- the bed -->
      <ellipse cx="${cx - 88}" cy="${cy + 92}" rx="50" ry="17" fill="#7d9a57" stroke="${INK}" stroke-width="2.5"/>
      <ellipse cx="${cx - 88}" cy="${cy + 86}" rx="38" ry="10" fill="#a9c47d"/>
      <!-- the golden thing, on its stand -->
      <rect x="${cx + 92}" y="${cy + 34}" width="34" height="38" rx="4" fill="#8c6746" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="${cx + 109}" cy="${cy + 16}" r="30" fill="#ffd76a" opacity="0.35"/>
      <path transform="translate(${cx + 109} ${cy + 16}) scale(1.25)" d="M0 -12 3.5 -4 12 -4 5 2 8 11 0 5.5 -8 11 -5 2 -12 -4 -3.5 -4z" fill="#ffd24a" stroke="${INK}" stroke-width="2"/>
      <!-- the lamp -->
      <path d="M${cx} ${cy - R}v40" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="${cx}" cy="${cy - R + 52}" r="26" fill="#ffe9a8" opacity="0.5"/>
      <circle cx="${cx}" cy="${cy - R + 52}" r="12" fill="#ffd98a" stroke="${INK}" stroke-width="2.5"/>
    </g>
    ${blob(cx + 8, cy + 76, 36, color)}
    <!-- what it thinks: only from heart 9, and only while it is looked at -->
    <circle cx="${cx + 36}" cy="${cy + 22}" r="5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="${cx + 48}" cy="${cy + 6}" r="8" fill="#fff" stroke="${INK}" stroke-width="2"/>
    <ellipse cx="${cx + 34}" cy="${cy - 26}" rx="34" ry="24" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
    ${thing(cx + 34, cy - 25, '#b04a7a', 'o')}
    ${label(18, cy - 196, 'what you gave it:')}${label(18, cy - 180, 'only it takes these out')}
    <path d="M70 ${cy - 172}q10 60 28 108" fill="none" stroke="#fbe9cf" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${label(w - 16, cy - 196, 'its window', 'end')}${label(w - 16, cy - 180, 'on the glade', 'end')}
    <path d="M${w - 50} ${cy - 172}q-20 30 -46 62" fill="none" stroke="#fbe9cf" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${label(22, cy + 212, 'its bed')}
    <path d="M58 ${cy + 198}q20 -40 36 -86" fill="none" stroke="#fbe9cf" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${label(w - 16, cy + 212, 'the golden thing, at ten hearts:', 'end')}${label(w - 16, cy + 228, 'it never leaves the room', 'end')}
    <path d="M${w - 70} ${cy + 198}q-6 -70 -14 -150" fill="none" stroke="#fbe9cf" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${label(cx, cy + 250, 'the walls, the rug and the lamp light are the colour it picked', 'middle')}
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
for (const n of [1, 2, 3, 4, 5, 7, 9, 12]) console.log(n, 'rooms: phone', sizes(n, 390, 750).across, 'pc', sizes(n, 1280, 720).across);

// Drawn at twice the size (two pixels to a point), so that it is sharp on a phone.
const profile = mkdtempSync(path.join(tmpdir(), 'tree-home-'));
for (const [name, { w, h, svg }] of Object.entries(PICTURES)) {
  const page = path.join(profile, `${name}.html`);
  writeFileSync(page, `<!doctype html><body style="margin:0;overflow:hidden">${svg()}</body>`);
  execFileSync('firefox', ['--headless', '--no-remote', '--profile', profile, `--window-size=${w * 2},${h * 2}`, '--screenshot', path.join(here, `${name}.png`), `file://${page}`], { stdio: 'ignore' });
}
rmSync(profile, { recursive: true, force: true });
