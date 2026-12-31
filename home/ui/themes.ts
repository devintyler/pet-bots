// The looks of the interface, by where and when it is: Moonvine by night and by day (the same vine), Still water in the cave, where
// the leaves are slivers of crystal, and the Nook, wood in lamplight, by night and by day. The colours that text and panes need are in ui.css, under the same names.
import { TAU, glow, leaf, mix, see, sheet } from './paint.ts';
import type { Brush, Sheet } from './paint.ts';

export const LOOKS = ['day', 'night', 'cave', 'nook', 'nook-day'] as const;
export type LookName = (typeof LOOKS)[number];
/** Moonvine's night begins and ends at these hours, about when the sky does (home/ground.ts). */
export const NIGHT = { from: 19.5, to: 6 } as const;
export const lookAt = (hour: number, cave: boolean): LookName => (cave ? 'cave' : hour >= NIGHT.from || hour < NIGHT.to ? 'night' : 'day');

type Three = readonly [string, string, string];
export type Theme = {
  name: LookName;
  day: boolean;
  water: boolean;
  /** The three kinds of leaves (or crystals), a flower, and a shut bud. */
  leaves: readonly Sheet[];
  flower: Sheet;
  bud: Sheet;
  sparks: readonly [string, string];
  stem: readonly [string, string];
  /** The light round a flower, and round whoever is chosen. */
  glow: string;
  chosen: string;
  button: { plain: readonly [string, string]; rim: readonly [string, string]; inner: string; halo: string; main: Three; yes: Three; bad: Three };
  /** A heart: its light, its body, its shadow, its edge; and the outline of one still to come. */
  heart: { full: readonly [string, string, string, string]; empty: string; halo: string };
  /** The bud that opens (`bloom` in pieces.ts): how many petals, their colours when shut and when open. */
  bloom: { petals: number; shut: Three; open: Three; line: string; leaf: readonly [string, string]; long: number; wide: number };
};

/** A flower with five petals. `core` draws its middle. */
function fivePetals(colours: readonly (readonly [number, string])[], line: string, notch: boolean, core: (g: Brush) => void): Sheet {
  const R = 17.5;
  return sheet(44, 44, (g) => {
    g.translate(22, 22);
    for (let i = 0; i < 5; i++) {
      g.save();
      g.rotate((i * TAU) / 5 + 0.1);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-13.5, -6, -11.5, -R, -1.5, -R);
      if (notch) g.quadraticCurveTo(0, -R + 3, 1.5, -R);
      else g.lineTo(1.5, -R);
      g.bezierCurveTo(11.5, -R, 13.5, -6, 0, 0);
      const body = g.createRadialGradient(0, 0, 1, 0, -6, R * 0.9);
      for (const [at, colour] of colours) body.addColorStop(at, colour);
      g.fillStyle = body;
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.7)';
      g.lineWidth = 0.5;
      g.stroke();
      g.strokeStyle = line;
      g.lineWidth = 0.6;
      for (const a of [-0.22, 0, 0.22]) {
        g.beginPath();
        g.moveTo(0, -3);
        g.quadraticCurveTo(a * 18, -8, a * 26, -R * 0.78);
        g.stroke();
      }
      g.restore();
    }
    core(g);
  }, 4);
}
/** A sliver of crystal: two faces, the left one brighter. */
function shard(colour: string, w = 9, h = 40): Sheet {
  return sheet(w + 6, h + 5, (g) => {
    g.translate(w / 2 + 3, h + 2);
    const half = w / 2, shoulder = -h + w;
    const face = (corners: readonly (readonly [number, number])[], much: number) => {
      g.beginPath();
      for (const [x, y] of corners) g.lineTo(x, y);
      g.closePath();
      const body = g.createLinearGradient(0, 0, 0, -h);
      body.addColorStop(0, see(mix(colour, '#1b3a60', 0.5), much * 0.75));
      body.addColorStop(0.7, see(colour, much));
      body.addColorStop(1, see(mix(colour, '#ffffff', 0.8), much));
      g.fillStyle = body;
      g.fill();
    };
    face([[-half, 0], [-half, shoulder + half * 0.6], [-half * 0.2, -h], [-half * 0.1, 0]], 0.92);
    face([[-half * 0.1, 0], [-half * 0.2, -h], [half, shoulder], [half, 0]], 0.66);
    g.strokeStyle = 'rgba(255,255,255,.72)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(-half, 0);
    g.lineTo(-half, shoulder + half * 0.6);
    g.lineTo(-half * 0.2, -h);
    g.lineTo(half, shoulder);
    g.moveTo(-half * 0.2, -h);
    g.lineTo(-half * 0.1, -1);
    g.stroke();
  }, 4);
}
function shutBud(top: string, foot: string, leaves: string): Sheet {
  return sheet(26, 40, (g) => {
    g.beginPath();
    g.moveTo(13, 2);
    g.bezierCurveTo(25, 14, 23, 29, 13, 33);
    g.bezierCurveTo(3, 29, 1, 14, 13, 2);
    const body = g.createLinearGradient(4, 0, 22, 34);
    body.addColorStop(0, top);
    body.addColorStop(1, foot);
    g.fillStyle = body;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(13, 3);
    g.quadraticCurveTo(7, 16, 15, 32);
    g.moveTo(13, 3);
    g.quadraticCurveTo(20, 14, 17, 30);
    g.stroke();
    g.fillStyle = leaves;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(13, 38);
      g.quadraticCurveTo(13 + s * 12, 32, 13 + s * 8, 21);
      g.quadraticCurveTo(13 + s * 3, 27, 13, 38);
      g.fill();
    }
  }, 4);
}

const night = (): Theme => ({
  name: 'night', day: false, water: false,
  leaves: [leaf(26, 38, '#123c3e', '#2c7268', '#8fd6b8', 'heart'), leaf(20, 34, '#0f3440', '#286a72', '#86cfd0', 'heart'), leaf(15, 33, '#1b4238', '#478464', '#c0e7a4', 'slim')],
  flower: fivePetals([[0, '#fff6c9'], [0.3, '#f2f6ff'], [0.75, '#cfdcff'], [1, '#a9b8f2']], 'rgba(150,150,232,.45)', false, (g) => {
    const light = g.createRadialGradient(0, 0, 0, 0, 0, 6);
    light.addColorStop(0, '#fffbe0');
    light.addColorStop(1, 'rgba(255,226,130,0)');
    g.fillStyle = light;
    g.fillRect(-7, -7, 14, 14);
  }),
  bud: shutBud('#dbe5ff', '#6d8fc0', '#4d8f80'),
  sparks: ['#dfeaff', '#fff0b8'], stem: ['#173a3a', '#5f9c86'], glow: '#9fc0ff', chosen: '#a9ccff',
  button: {
    plain: ['rgba(158,226,214,.30)', 'rgba(52,124,140,.36)'], rim: ['rgba(226,255,246,.9)', 'rgba(130,206,206,.22)'], inner: '#9fe6dc', halo: '#a9ccff',
    main: ['#fbfdff', '#c5dcff', '#8fb2ec'], yes: ['#f2fbea', '#b9e3c4', '#7dbb9c'], bad: ['#a33b4c', '#7a2338', '#561528'],
  },
  heart: { full: ['#fff3f2', '#ffc3cd', '#e8839c', '#ffe3e6'], empty: 'rgba(255,214,222,.72)', halo: '#ff9fb4' },
  bloom: { petals: 5, shut: ['#e6edff', '#8ea9d6', '#58799f'], open: ['#fff6cf', '#eef2ff', '#b3c1f5'], line: 'rgba(120,125,215,.5)', leaf: ['#2c6a62', '#7fc2a4'], long: 25, wide: 12.5 },
});

const day = (): Theme => ({
  name: 'day', day: true, water: false,
  leaves: [leaf(26, 38, '#3d6b3a', '#77a552', '#d6e99a', 'heart'), leaf(19, 34, '#4a7a48', '#86b062', '#e2efae', 'oval'), leaf(15, 33, '#58803f', '#9cbd62', '#eef4bd', 'slim')],
  flower: fivePetals([[0, '#fff7d8'], [0.32, '#fff6f0'], [0.68, '#fbccc8'], [1, '#e58a92']], 'rgba(214,120,120,.3)', true, (g) => {
    stamens(g, 3.4, 1.3, 0.95, 'rgba(190,150,50,.7)', '#e9b23e', 0.5);
    g.fillStyle = '#c9d27a';
    g.beginPath();
    g.arc(0, 0, 1.8, 0, TAU);
    g.fill();
  }),
  bud: shutBud('#ffe3dc', '#e39a98', '#7ca350'),
  sparks: ['#fff3bd', '#ffd9d2'], stem: ['#55713a', '#a5bd6a'], glow: '#ffe39a', chosen: '#ffe08a',
  button: {
    plain: ['rgba(255,255,250,.96)', 'rgba(222,236,200,.92)'], rim: ['rgba(255,255,255,1)', 'rgba(138,168,104,.55)'], inner: '#fff2b8', halo: '#ffd777',
    main: ['#fff8da', '#ffdf8f', '#efb552'], yes: ['#f9ffe6', '#cfe59a', '#94bd62'], bad: ['#b64a4f', '#942f3b', '#74202f'],
  },
  heart: { full: ['#e8808f', '#c23f5c', '#8f1f3f', '#7a1a35'], empty: '#8f4a5c', halo: '#ffc9a8' }, // deep, to read on the pale card
  bloom: { petals: 5, shut: ['#ffe9e2', '#ee9a9c', '#cf6a78'], open: ['#fff3d2', '#fcd3cf', '#e88f98'], line: 'rgba(200,90,105,.42)', leaf: ['#587f3a', '#a9c86c'], long: 25, wide: 12.5 },
});

const cave = (): Theme => {
  const tuft = ['#9fd8f4', '#f0bfe0', '#c3b0f6', '#a9ecdc', '#9fd8f4'].map((c, i) => shard(c, 8, [24, 34, 46, 32, 22][i]));
  document.documentElement.style.setProperty('--water', `url(${stillWater().toDataURL('image/jpeg', 0.9)})`); // the panes in ui.css
  return {
    name: 'cave', day: false, water: true,
    leaves: [shard('#9fd8f4'), shard('#c3b0f6', 8, 36), shard('#a9ecdc', 7, 30)],
    flower: sheet(64, 60, (g) => tuft.forEach((c, i) => {
      g.save();
      g.translate(32 + (i - 2) * 5, 52);
      g.rotate((i - 2) * 0.36);
      g.drawImage(c, -c.w / 2, -c.h, c.w, c.h);
      g.restore();
    }), 4),
    bud: sheet(26, 40, (g) => {
      const pearl = g.createRadialGradient(10, 20, 1, 13, 24, 14);
      pearl.addColorStop(0, '#ffffff');
      pearl.addColorStop(0.3, '#ffe0ea');
      pearl.addColorStop(1, '#e58cb0');
      g.fillStyle = pearl;
      g.beginPath();
      g.moveTo(13, 3);
      g.bezierCurveTo(16, 13, 24, 18, 24, 26);
      g.arc(13, 26, 11, 0, Math.PI);
      g.bezierCurveTo(2, 18, 10, 13, 13, 3);
      g.fill();
    }, 4),
    sparks: ['#c9fbff', '#f2d4ff'], stem: ['#5f9fb4', '#9fdbe6'], glow: '#bfe8ff', chosen: '#9ff0fa',
    button: {
      plain: ['rgba(190,246,250,.27)', 'rgba(70,160,190,.32)'], rim: ['rgba(235,255,255,.95)', 'rgba(140,220,236,.22)'], inner: '#a8f2f6', halo: '#8fe9f4',
      main: ['#f7ffff', '#b8f1f5', '#68c4da'], yes: ['#fff4fa', '#efc6e8', '#b592dc'], bad: ['#a83f63', '#7a2549', '#561836'],
    },
    heart: { full: ['#ffffff', '#ffd0dc', '#ee92b2', '#fff2f6'], empty: 'rgba(255,214,222,.72)', halo: '#ff9fb4' },
    bloom: { petals: 8, shut: ['#ffdbe8', '#f08db6', '#d0588f'], open: ['#ffffff', '#bfeaf8', '#a893ea'], line: 'rgba(255,255,255,.75)', leaf: ['#5f9fb4', '#9fdbe6'], long: 27, wide: 7.5 },
  };
};
/** Wood in lamplight: amber buttons, and the ivy of the hour. Light adds up on it by day too, because the wood is dark. */
const nook = (): Theme => ({
  ...themeOf('night'), name: 'nook', stem: ['#31431f', '#7f9a4c'], sparks: ['#ffd79a', '#fff0c4'], glow: '#ffb765', chosen: '#ffcf7a',
  leaves: [leaf(26, 38, '#2f5228', '#5f8a42', '#c3dc8a', 'heart'), leaf(20, 34, '#33512c', '#6d9247', '#cfe08e', 'heart'), leaf(15, 33, '#3d5a2c', '#7d9d4c', '#dbe79c', 'slim')],
  button: {
    plain: ['rgba(255,216,158,.22)', 'rgba(128,74,36,.5)'], rim: ['rgba(255,238,204,.92)', 'rgba(224,164,104,.26)'], inner: '#ffc27a', halo: '#ffb565',
    main: ['#fff6dc', '#ffd68c', '#e49a45'], yes: ['#fff3cf', '#ffcf80', '#df9340'], bad: ['#a33b4c', '#7a2338', '#561528'],
  },
});
const nookDay = (): Theme => ({
  ...nook(), name: 'nook-day', leaves: themeOf('day').leaves, flower: themeOf('day').flower, bud: themeOf('day').bud, bloom: themeOf('day').bloom, stem: ['#4c6332', '#9ab45e'],
  button: {
    plain: ['rgba(255,226,176,.28)', 'rgba(150,94,50,.52)'], rim: ['rgba(255,246,222,.95)', 'rgba(240,190,130,.3)'], inner: '#ffd798', halo: '#ffcf85',
    main: ['#fffbe8', '#ffe2a0', '#efb258'], yes: ['#fffae2', '#ffdf98', '#eeae52'], bad: ['#b64a4f', '#942f3b', '#74202f'],
  },
});
/** Stamens round the middle of a flower: a fine thread each, with a dot of pollen. `long`, `more`: the shortest, and what each third adds. */
export function stamens(g: Brush, long: number, more: number, dot: number, line: string, pollen: string, wide = 0.6): void {
  for (let i = 0; i < 13; i++) {
    const a = (i * TAU) / 13, r = long + (i % 3) * more, x = Math.cos(a) * r, y = Math.sin(a) * r;
    g.strokeStyle = line;
    g.lineWidth = wide;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(x, y);
    g.stroke();
    g.fillStyle = pollen;
    g.beginPath();
    g.arc(x, y, dot, 0, TAU);
    g.fill();
  }
}
/** Deep, quiet water with a net of light on its ground: worked out once, as a picture for the panes. */
function stillWater(): Sheet {
  const W = 640, H = 760;
  return sheet(W, H, (g) => {
    const deep = g.createLinearGradient(0, 0, W * 0.3, H);
    deep.addColorStop(0, '#2b6479');
    deep.addColorStop(0.35, '#164459');
    deep.addColorStop(1, '#123750');
    g.fillStyle = deep;
    g.fillRect(0, 0, W, H);
    glow(g, W * 0.9, 0, 300, '#caa8ff', 0.35);
    glow(g, 0, H, 320, '#6fd8e8', 0.28);
    // The net is soft, so it is worked out at half the size (a quarter of the time) and drawn larger.
    const net = sheet(W / 2, H / 2, (q) => {
      const dots = q.createImageData(W / 2, H / 2);
      for (let y = 0; y < H / 2; y++)
        for (let x = 0; x < W / 2; x++) {
          let u = x * 0.042, v = y * 0.054, light = 0;
          for (let k = 0; k < 4; k++) {
            const a = u + Math.cos(v * 1.3 + k * 1.7) * 1.1, b = v + Math.sin(u * 1.2 - k * 2.1) * 1.1;
            light += 1 / (0.09 + Math.abs(Math.sin(a + k) * Math.cos(b * 0.9 + k * 0.6)));
            [u, v] = [a, b];
          }
          dots.data.set([150, 236, 236, Math.max(0, light - 7) ** 1.25 * 1.6], (y * (W / 2) + x) * 4);
        }
      q.putImageData(dots, 0, 0);
    }, 1);
    g.globalCompositeOperation = 'screen';
    g.globalAlpha = 0.3;
    g.drawImage(net, 0, 0, W, H);
  }, 1);
}

const painted = new Map<LookName, Theme>();
/** A look, with its leaves and flowers painted: the first time it is asked for, and then kept. */
export function themeOf(name: LookName): Theme {
  let t = painted.get(name);
  if (!t) painted.set(name, (t = { day, night, cave, nook, 'nook-day': nookDay }[name]()));
  return t;
}
