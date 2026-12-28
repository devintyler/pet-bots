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

/** Points on an ellipse, evenly spaced along the line, leaving a gap at the bottom for the way out. */
function along(cx, cy, rx, ry, n, gap) {
  const steps = 2000, pts = [];
  let len = 0, last = null;
  const from = Math.PI / 2 + gap / 2, to = Math.PI / 2 + 2 * Math.PI - gap / 2; // bottom is 90 degrees: y grows downward
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps, p = { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) };
    if (last) len += Math.hypot(p.x - last.x, p.y - last.y);
    pts.push({ ...p, len });
    last = p;
  }
  const at = (d) => pts.find((p) => p.len >= d) ?? pts[pts.length - 1];
  return { total: len, spots: Array.from({ length: n }, (_, i) => at(((i + 0.5) * len) / n)), line: pts };
}

/**
 * The ring. `rooms`: one entry each, { dark } for a room nobody has earned yet, { gold } for a golden one, { away } if its
 * owner is out in the glade just now.
 */
function ring({ w, h, rooms, title, note, tall }) {
  const n = rooms.length, cx = w / 2, cy = h * (tall ? 0.47 : 0.5), gap = 0.95;
  const most = Math.min(w / 2 - 26, tall ? 170 : 300); // how far the ring may reach sideways
  // The ring is as large as its rooms need, and no larger; on a phone held upright it grows taller than wide.
  const want = (n * 118) / (2 * Math.PI - gap); // the radius at which rooms of full size touch
  const r0 = Math.max(122, want); // never so small that the lamp in the middle has no room
  let rx = Math.min(r0, most - 40), ry = tall ? Math.min(r0 * r0 / rx, h * 0.33) : rx;
  if (!tall) ry = rx = Math.min(r0, h * 0.36);
  const a = along(cx, cy, rx, ry, n, gap), pod = Math.max(26, Math.min(52, (a.total / n) * 0.44));
  const hall = Math.min(92, Math.max(30, Math.min(rx, ry) - pod - 22));
  const linePath = a.line.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
  const door = { x: cx, y: cy + ry + 6 };
  const podsSvg = rooms.map((room, i) => {
    const [name, color] = WHO[i], p = a.spots[i], dark = room.dark;
    const wall = dark ? '#3a2a20' : color, glow = dark ? '' : `<circle cx="${p.x}" cy="${p.y}" r="${pod * 1.35}" fill="${room.gold ? '#ffd76a' : color}" opacity="0.22"/>`;
    const rim = room.gold ? `<circle cx="${p.x}" cy="${p.y}" r="${pod + 4}" fill="none" stroke="#ffd24a" stroke-width="4"/>` : '';
    const inside = dark
      ? `<text x="${p.x}" y="${p.y + pod * 0.16}" text-anchor="middle" font-size="${pod * 0.5}" fill="#6d5646">?</text>`
      : room.away
        ? `<ellipse cx="${p.x}" cy="${p.y + pod * 0.42}" rx="${pod * 0.5}" ry="${pod * 0.16}" fill="${INK}" opacity="0.25"/>`
        : blob(p.x, p.y + pod * 0.12, pod * 0.42, color, room.asleep);
    const star = room.gold ? `<path transform="translate(${p.x + pod * 0.55} ${p.y - pod * 0.5}) scale(${pod / 60})" d="M0 -12 3.5 -4 12 -4 5 2 8 11 0 5.5 -8 11 -5 2 -12 -4 -3.5 -4z" fill="#ffd24a" stroke="${INK}" stroke-width="2"/>` : '';
    return `${glow}<circle cx="${p.x}" cy="${p.y}" r="${pod}" fill="${dark ? '#2b1e17' : '#fff4dc'}" stroke="${INK}" stroke-width="3" ${dark ? 'stroke-dasharray="6 6"' : ''}/>
      ${dark ? '' : `<circle cx="${p.x}" cy="${p.y}" r="${pod - 5}" fill="${wall}" opacity="0.45"/>`}${rim}${inside}${star}`;
  }).join('');
  // Names on small plates at the lower edge of each room, drawn last so that no neighbour covers them.
  const names = rooms.map((room, i) => {
    const [name] = WHO[i], p = a.spots[i], size = Math.max(11, Math.min(15, pod * 0.3)), text = room.dark ? `${name}: not yet` : name, wide = text.length * size * 0.62 + 14;
    return `<rect x="${p.x - wide / 2}" y="${p.y + pod - size * 0.9}" width="${wide}" height="${size + 8}" rx="${(size + 8) / 2}" fill="${room.dark ? '#2b1e17' : '#fff4dc'}" stroke="${INK}" stroke-width="2"/>
      <text x="${p.x}" y="${p.y + pod + size * 0.28}" text-anchor="middle" font-size="${size}" font-weight="600" fill="${room.dark ? '#b39a86' : INK}">${text}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" font-family="DejaVu Sans, sans-serif">
    <defs>
      <radialGradient id="wood" cx="50%" cy="46%" r="70%"><stop offset="0" stop-color="#6b4a33"/><stop offset="1" stop-color="#2c1d15"/></radialGradient>
      <radialGradient id="lamp" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe9a8" stop-opacity="0.95"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#wood)"/>
    ${[0.62, 0.78, 0.94, 1.1].map((k) => `<ellipse cx="${cx}" cy="${cy}" rx="${(rx + pod) * k + 40}" ry="${(ry + pod) * k + 40}" fill="none" stroke="#1f140e" stroke-width="2" opacity="0.35"/>`).join('')}
    <path d="${linePath}" fill="none" stroke="#8c6746" stroke-width="${pod * 0.7}" stroke-linecap="round" opacity="0.9"/>
    <path d="${linePath}" fill="none" stroke="#b08a63" stroke-width="${pod * 0.38}" stroke-linecap="round" opacity="0.9"/>
    <circle cx="${cx}" cy="${cy}" r="${hall * 1.5}" fill="url(#lamp)"/>
    <circle cx="${cx}" cy="${cy}" r="${hall}" fill="#8c6746" stroke="${INK}" stroke-width="3"/>
    <circle cx="${cx}" cy="${cy}" r="${hall * 0.36}" fill="#ffd98a" stroke="${INK}" stroke-width="2.5"/>
    <text x="${cx}" y="${cy + hall * 0.36 + 16}" text-anchor="middle" font-size="11" fill="#fbe9cf">the lamp</text>
    ${podsSvg}
    ${names}
    <path d="M${door.x - 30} ${door.y + 40}v-34a30 30 0 0 1 60 0v34z" fill="#bfe3c4" stroke="${INK}" stroke-width="3"/>
    <text x="${door.x}" y="${door.y + 60}" text-anchor="middle" font-size="13" font-weight="600" fill="#fbe9cf">out to the glade</text>
    <text x="${w / 2}" y="34" text-anchor="middle" font-size="18" font-weight="700" fill="#fbe9cf">${title}</text>
    <text x="${w / 2}" y="56" text-anchor="middle" font-size="12.5" fill="#e3c9a8">${note}</text>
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
const PICTURES = {
  'ring-1-phone': { w: 390, h: 750, svg: () => ring({ w: 390, h: 750, tall: true, rooms: lit(1), title: 'Inside the old tree', note: 'one room: the first to reach three hearts' }) },
  'ring-4-phone': { w: 390, h: 750, svg: () => ring({ w: 390, h: 750, tall: true, rooms: lit(4, { 1: { away: true }, 3: { dark: true } }), title: 'Inside the old tree', note: 'four live here; an option: a dark room until three hearts' }) },
  'ring-12-phone': { w: 390, h: 750, svg: () => ring({ w: 390, h: 750, tall: true, rooms: lit(12, { 0: { gold: true }, 2: { asleep: true }, 4: { away: true }, 7: { asleep: true }, 9: { away: true }, 11: { dark: true } }), title: 'Inside the old tree', note: 'twelve, on a phone held upright' }) },
  'ring-12-pc': { w: 1280, h: 720, svg: () => ring({ w: 1280, h: 720, tall: false, rooms: lit(12, { 0: { gold: true }, 2: { asleep: true }, 4: { away: true }, 7: { asleep: true }, 9: { away: true }, 11: { dark: true } }), title: 'Inside the old tree', note: 'twelve, on a PC' }) },
  'room-phone': { w: 390, h: 750, svg: room },
};

// Drawn at twice the size (two pixels to a point), so that it is sharp on a phone.
const profile = mkdtempSync(path.join(tmpdir(), 'tree-home-'));
for (const [name, { w, h, svg }] of Object.entries(PICTURES)) {
  const page = path.join(profile, `${name}.html`);
  writeFileSync(page, `<!doctype html><body style="margin:0;overflow:hidden">${svg()}</body>`);
  execFileSync('firefox', ['--headless', '--no-remote', '--profile', profile, `--window-size=${w * 2},${h * 2}`, '--screenshot', path.join(here, `${name}.png`), `file://${page}`], { stdio: 'ignore' });
}
rmSync(profile, { recursive: true, force: true });
