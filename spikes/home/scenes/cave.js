// CRYSTAL CAVE. Two full-width tiers: the floor (low nook, mushroom garden, stream with a wooden bridge or a wade) and the
// shelf above it (portal, egg nest, shelf, gift, shop, tunnel), with stairs, ledge drops and mushroom hops between them.
// A stream crosses both; on the shelf the only way over is a JUMP. One short third level: a high pocket with a moss nook.
import { rect, ell, dome, poly, prop, flat, rock, tuft, crystal, mushroom, rng } from "../greybox.js";
import { buildWalk, buildTerrain, inPatch, laneZ, APRON } from "../terrain.js";

const x0 = -1125, x1 = 1125, SX = 200;           // SX: the stream's centre line
const lanes = [
  { y: 0, z: 50, front: 200, back: -130, wiggle: 34 },
  { y: 118, z: -330, front: -130, back: -720, wiggle: 80, phase: 2 },
  { y: 244, z: -520, from: -660, to: -330 },     // the high pocket
];
const connectors = [
  { from: [0, -640], to: [1, -500], type: "stairs" }, { from: [0, -200], to: [1, -330], type: "stairs" }, { from: [0, 520], to: [1, 390], type: "stairs" }, { from: [0, 820], to: [1, 930], type: "stairs" },
  { from: [0, -60], to: [1, -20], type: "hop" }, { from: [0, -860], to: [1, -840], type: "hop" }, { from: [0, 720], to: [1, 700], type: "hop" },
  { from: [1, -720], to: [0, -760], type: "hop", oneway: true }, { from: [1, 820], to: [0, 940], type: "hop", oneway: true },
  { from: [1, SX - 85], to: [1, SX + 85], type: "hop" },            // the jump over the stream
  { from: [1, -220], to: [2, -330], type: "stairs" },
  { from: [2, -660], to: [1, -690], type: "hop" },
];
const spurs = {
  nook: { from: [2, -520], pts: [[-520, 248, -600]] },
  nook2: { from: [0, 940], pts: [[960, 3, -70]] },
  ford: { from: [0, 40], pts: [[95, 0, -75], [150, -18, -100], [250, -18, -100], [305, 0, -75], [380, 0, 50 + 34 * Math.sin(2)]] },
  nestway: { from: [1, -900], pts: [[-930, 120, -450]] },
};
const zones = [
  { id: "portal", type: "portal", label: "portal (to the pocket)", lane: 1, x: -1000 },
  { id: "nest", type: "roost", label: "roost: egg nest", spur: "nestway" },
  { id: "pool", type: "look", label: "look: blue crystals", lane: 1, x: -620 },
  { id: "shelf", type: "shelf", label: "display shelf", lane: 1, x: -100 },
  { id: "bigcrystal", type: "look", label: "look: the big crystal", lane: 1, x: 40 },
  { id: "bridgetop", type: "watch", label: "watch: the waterfall", lane: 1, x: SX - 85 },
  { id: "gift", type: "gift", label: "gift pedestal", lane: 1, x: 460 },
  { id: "shop", type: "shop", label: "shop", lane: 1, x: 620 },
  { id: "farewell", type: "farewell", label: "farewell tunnel", lane: 1, x: 1040 },
  { id: "nook", type: "sleep", label: "bed: high moss nook", spur: "nook" },
  { id: "pocket", type: "watch", label: "watch: from the high ledge", lane: 2, x: -400 },
  { id: "mush", type: "play", label: "play: mushroom garden", lane: 0, x: -340 },
  { id: "stream", type: "water", label: "water: stream ford", lane: 0, x: 380 },
  { id: "nook2", type: "sleep", label: "bed: low nook", spur: "nook2" },
  { id: "lowcorner", type: "play", label: "play: glow corner", lane: 0, x: 1050 },
];
// open roaming ground (ellipses: centre x/z, half-width, half-depth). Art must keep these clear.
const patches = [
  { id: "garden", label: "the mushroom garden", lane: 0, cx: -330, cz: 62, rx: 145, rz: 68 },
  { id: "crystals", label: "under the big crystal", lane: 1, cx: 25, cz: -285, rx: 118, rz: 85 },
  { id: "market", label: "by the shop", lane: 1, cx: 590, cz: -345, rx: 150, rz: 85 },
];
const clear = (lane, x, z) => !patches.some(p => p.lane === lane && inPatch(p, x, z, -30));     // no scatter on or right beside a patch
const walk = buildWalk({ lanes, connectors, spurs, zones, patches, x0, x1 });
// Nothing walks through the stream: both tiers are cut where it crosses, and only the floor gets a bridge.
walk.cuts = [];
for (const lane of [0, 1]) {
  const pts = walk.paths["L" + lane];
  for (let i = 0; i + 1 < pts.length; i++) if (pts[i][0] < SX && pts[i + 1][0] > SX) walk.cuts.push(["L" + lane + "@" + i, "L" + lane + "@" + (i + 1)]);
}
{
  const pts = walk.paths.L0, i = pts.findIndex(p => p[0] > SX) - 1, A = pts[i], B = pts[i + 1], z = laneZ(lanes[0], SX);
  walk.paths.bridge0 = [A, ...[[-78, 8], [-40, 30], [0, 36], [40, 30], [78, 8]].filter(([d]) => SX + d > A[0] + 4 && SX + d < B[0] - 4).map(([d, h]) => [SX + d, h, z]), B];
}
// the water zone sends the creature into the ford: aim for its middle
walk.zones.find(z => z.id === "stream").at = "ford@3";

const props = [];
const add = (...p) => props.push(...p);
const r = rng(9);
const [F, M, P] = lanes;
const STONE = ["#5d5076", "#736490", "#8e7ca6"], BLUE = ["#6fc4f0", "#a8e4ff"], PINK = ["#b98af0", "#ddc0ff"], AMBER = ["#f0ac5c", "#ffd394"];

// ---- far wall, arches, the big crystal
add(prop(0, 0, -2600, [rect(-22000, -30000, 44000, 120000, "#2a2342")], { haze: 0, nodof: true }));
const arch = (x, y, z, w, h, c) => prop(x, y, z, [dome(0, h, w, w * 0.7, c), rect(-w, -300, w * 2, h + 300, c)]);
for (let x = -5280; x <= 5200; x += 520) add(arch(x + r() * 140, 100, -1800, 150 + r() * 70, 330 + r() * 150, "#3d3360"));
for (let x = -5000; x <= 5000; x += 400) add(arch(x + r() * 140, 100, -1150, 100 + r() * 50, 200 + r() * 110, "#4a3d6c"));
add(crystal(40, 110, -900, 340, ["#cfd8ff", "#f4f0ff"]), crystal(-140, 100, -880, 180, PINK), crystal(230, 100, -870, 160, BLUE));
for (let x = -5260; x <= 5200; x += 560) add(prop(x + r() * 90, 0, -830, [poly([[-90, -100], [-45, 200], [-60, 340], [-120, 2600], [100, 2600], [40, 330], [55, 200], [110, -100]], "#4f4370")]));
const hang = (x, z, w, h, c, extra) => prop(x, 0, z, [poly([[-w * 3, 2600], [w * 3, 2600], [w * 0.5, h + 70], [0, h], [-w * 0.4, h + 95]], c)], extra);
for (let x = -5010; x <= 5000; x += 430) add(hang(x + r() * 200, -780 - r() * 60, 40 + r() * 50, 430 + r() * 260, "#564877"));

// ---- tiers, the front cut, paths
add(...buildTerrain(lanes, { 0: ["#9a8598", "#b29db0"], 1: ["#8b7896", "#a48fae"], cut: ["#41345a", "#554770", "#6f8c70"] }, { face: ["#584870"] }));
add({ x: 0, y: 0, z: 0, sort: -774, terrain: true, shapes: [poly([[-5200, M.y - 14, F.back + 0.5], [5200, M.y - 14, F.back + 0.5], [5200, M.y, F.back + 0.5], [-5200, M.y, F.back + 0.5]], "#76937a")] });
add(prop(0, 0, F.back + 1, Array.from({ length: 56 }, (_, i) => ell(-2100 + i * 77, 18 + (i * 37 % 70), 27, 11, "#67567f")), { sort: -773, terrain: true }));
for (const [name, pts] of Object.entries(walk.paths)) for (let i = 0; i + 1 < pts.length; i++) {
  if (walk.cuts.some(c => c[0] === name + "@" + i)) continue;
  if (name === "ford" || name.startsWith("bridge") || name.startsWith("C") || pts[i][1] > 200) continue;
  const [a, b] = [pts[i], pts[i + 1]], half = 24, len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / len * half, nz = (b[0] - a[0]) / len * half;
  add({ x: 0, y: 0, z: 0, sort: -770, terrain: true, shapes: [poly([[a[0] + nx, a[1] + 0.6, a[2] + nz], [b[0] + nx, b[1] + 0.6, b[2] + nz], [b[0] - nx, b[1] + 0.6, b[2] - nz], [a[0] - nx, a[1] + 0.6, a[2] - nz]], "#bba28e"),
    poly(Array.from({ length: 10 }, (_, k) => [b[0] + Math.cos(k * 0.628) * half, b[1] + 0.6, b[2] + Math.sin(k * 0.628) * half]), "#bba28e")] });
}
for (let i = 0; i < 360; i++) { const l = lanes[i % 2], x = -1900 + r() * 3800, z = l.back + r() * (l.front - l.back); add(flat(l.y + 0.3, -772, [ell(x, z, 12 + r() * 26, 4 + r() * 6, r() < 0.5 ? "#73668a" : "#b7a4bd", 0.7, 0, Math.PI * 2, 7)])); }

// ---- the stream: out of the back wall, across the shelf, over the cliff, across the floor
const strip = (y, za, zb, wa, wb) => ({ x: 0, y: 0, z: 0, sort: -765, terrain: true, shapes: [poly([[SX - wa, y, za], [SX + wa, y, za], [SX + wb, y, zb], [SX - wb, y, zb]], "#5aa7d4"), poly([[SX - wa * 0.4, y + 0.1, za], [SX + wa * 0.4, y + 0.1, za], [SX + wb * 0.5, y + 0.1, zb], [SX - wb * 0.5, y + 0.1, zb]], "#4a8fc0")] });
add(strip(M.y + 1, M.back, M.front, 40, 54), strip(F.y + 1, F.back, F.front + APRON, 64, 140));
const fall = (yTop, yBot, z, w) => ({ x: 0, y: 0, z: 0, sort: -762, terrain: true, shapes: [poly([[SX - w, yBot, z + 2], [SX + w, yBot, z + 2], [SX + w, yTop + 1, z + 2], [SX - w, yTop + 1, z + 2]], "#7fc6e8"), poly([[SX - w * 0.6, yBot, z + 3], [SX - w * 0.35, yBot, z + 3], [SX - w * 0.35, yTop, z + 3], [SX - w * 0.6, yTop, z + 3]], "#c4ecfb"), poly([[SX + w * 0.2, yBot, z + 3], [SX + w * 0.4, yBot, z + 3], [SX + w * 0.4, yTop, z + 3], [SX + w * 0.2, yTop, z + 3]], "#c4ecfb")] });
add(fall(M.y + 340, M.y, M.back, 40), fall(M.y, F.y, F.back, 54), fall(F.y, -1400, F.front + APRON, 140));
add(flat(M.y + 1.5, -760, [ell(SX, M.back + 14, 56, 15, "#d6f3ff")]), flat(1.5, -760, [ell(SX, F.back + 14, 68, 17, "#d6f3ff")]));

// ---- bridges: wooden at the bottom (front rail passes in front), stone at the top
const archPts = (a, b, y, rise, n = 14) => Array.from({ length: n + 1 }, (_, i) => [a + (b - a) * i / n, y + Math.sin(Math.PI * i / n) * rise]);
const band = (lo, hi, c) => poly([...lo, ...hi.slice().reverse()], c);
const posts = (y0, rise, h, c) => [0, 0.25, 0.5, 0.75, 1].map(u => rect(SX - 82 + 164 * u - 4, y0 + Math.sin(Math.PI * u) * rise - 4, 8, h + 4, c));
const bridge = (y, z, rail, wood) => [
  prop(0, y, z - 34, [band(archPts(SX - 100, SX + 100, -12, 38), archPts(SX - 100, SX + 100, 4, 37), wood[0]), ...posts(0, 36, rail + 8, wood[1]), band(archPts(SX - 82, SX + 82, rail, 36), archPts(SX - 82, SX + 82, rail + 7, 36), wood[2])]),
  prop(0, y, z + 34, [band(archPts(SX - 100, SX + 100, -14, 32), archPts(SX - 100, SX + 100, -2, 38), wood[2]), ...posts(-2, 36, rail - 8, wood[1]), band(archPts(SX - 82, SX + 82, rail - 13, 36), archPts(SX - 82, SX + 82, rail - 6, 36), wood[3])], { occluder: true }),
];
add(...bridge(0, laneZ(F, SX), 28, ["#8c5f3c", "#7d5236", "#a5744a", "#c08d5c"]));

// ---- stairs, their rails, the hop mushrooms
for (const [name, pts] of Object.entries(walk.paths)) {
  if (!name.startsWith("C")) continue;
  const [a, b] = pts.length > 2 ? [pts[1], pts[2]] : pts, n = 8, side = b[0] > a[0] ? -1 : 1;
  for (let i = 0; i < n; i++) { const u = (i + 0.6) / n, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u, y = a[1] + (b[1] - a[1]) * u;
    add(prop(x, a[1], pts.length > 2 ? z - 6 : z - 30, [rect(-52, -2, 104, y - a[1] + 2, "#77667f"), rect(-52, y - a[1] - 9, 104, 9, "#b4a0ae")])); }
  for (let i = 0; i <= 3; i++) { const u = i / 3, x = a[0] + (b[0] - a[0]) * u + side * 62, z = a[2] + (b[2] - a[2]) * u, y = a[1] + (b[1] - a[1]) * u, dx = (b[0] - a[0]) / 3, dy = (b[1] - a[1]) / 3;
    add(prop(x, y, z, [rect(-4, -6, 8, 40, "#7d5236"), ...(i < 3 ? [poly([[0, 28], [dx, dy + 28], [dx, dy + 35], [0, 35]], "#8c5f3c")] : []), ell(0, 36, 6, 6, "#a5744a")], { occluder: true })); }
}
const stool = (x, y, z, h) => prop(x, y, z, [rect(-13, -4, 26, h, "#e8dcc4"), rect(2, -4, 11, h, "#c9b9a0"), dome(0, h - 24, 50, 22, "#c77ad8"), ell(0, h - 4, 44, 7, "#dc9aea")], { shade: 70 });
add(stool(-40, 0, -112, 80), stool(-850, 0, -112, 80), stool(710, 0, -112, 80), stool(-676, M.y, -560, 84));
// the high pocket: a slab of rock sticking out of the back wall
add(prop(-495, 0, -600, [poly([[-230, P.y], [230, P.y], [150, P.y - 70], [60, M.y - 4], [-70, M.y - 4], [-160, P.y - 60]], "#54456e"), dome(0, P.y, 210, 150, "#4a3d66")], { sort: -640 }));
add({ x: 0, y: 0, z: 0, sort: -632, shapes: [poly([[-710, P.y - 0.5, -640], [-280, P.y - 0.5, -640], [-300, P.y - 0.5, -478], [-690, P.y - 0.5, -478]], "#9785a9")] });
add(prop(-495, 0, -478, [poly([[-195, P.y], [195, P.y], [170, P.y - 22], [-160, P.y - 26]], "#6a5a86"), rect(-195, P.y - 5, 390, 5, "#76937a")], { sort: -600 }));

// ---- nooks, portal, shelf, pedestal, tunnel, shop, nest
function nook(x, y, z) {
  add(prop(x, y, z - 36, [dome(0, 56, 94, 82, "#6a5a86"), rect(-94, -4, 188, 61, "#6a5a86"), dome(0, 50, 62, 58, "#241d38"), rect(-62, -4, 124, 55, "#241d38"), ell(0, 6, 56, 13, "#5e8a5c"), rect(-84, 60, 8, 20, "#7d5236"), ell(-80, 58, 10, 12, "#ffc870")], { shade: 210 }));
  add(prop(x, y, z + 30, [dome(-70, -4, 34, 24, STONE[2]), dome(70, -4, 34, 20, STONE[2]), dome(0, -5, 42, 11, STONE[1])], { occluder: true }));
}
nook(-520, P.y + 4, -600); nook(960, 3, -70);
const behind = (i, x, d) => laneZ(lanes[i], x) - d;
add(prop(-1065, M.y, behind(1, -1065, 70), [dome(0, 80, 66, 66, "#7fd8f0"), rect(-66, -4, 132, 85, "#7fd8f0"), dome(0, 76, 46, 48, "#d8fbff"), rect(-46, -4, 92, 81, "#d8fbff")], { shade: 150 }));
add(crystal(-1150, M.y, -520, 120, BLUE), crystal(-975, M.y, -560, 90, BLUE));
add(prop(-100, M.y, behind(1, -100, 140), [rect(-60, 30, 120, 9, "#a593a8"), rect(-60, 72, 120, 9, "#a593a8"), rect(-52, -4, 9, 84, "#77667f"), rect(43, -4, 9, 84, "#77667f"), ell(-26, 47, 9, 9, "#f0ac5c"), ell(6, 48, 8, 11, "#8fe0d0"), ell(30, 46, 8, 8, "#e88aa0"), ell(-10, 89, 10, 9, "#ddc0ff")], { shade: 130 }));
add(prop(470, M.y, behind(1, 470, 60), [rect(-24, -4, 48, 34, "#77667f"), rect(-34, 28, 68, 9, "#c3b0c0"), rect(-13, 37, 26, 22, "#b98af0"), rect(-3, 37, 6, 22, "#ffe49a"), ell(0, 62, 9, 5, "#ffe49a")], { shade: 80 }));
add(prop(1095, M.y, behind(1, 1095, 60), [dome(0, 70, 74, 80, "#8e7ca6"), rect(-74, -4, 148, 75, "#8e7ca6"), dome(0, 66, 52, 58, "#ffe9b8"), rect(-52, -4, 104, 71, "#ffe9b8")], { shade: 160 }));
add(prop(660, M.y, behind(1, 660, 85), [rect(-70, -4, 12, 112, "#7d5236"), rect(58, -4, 12, 112, "#7d5236"), poly([[-86, 92], [86, 92], [64, 134], [-64, 134]], "#c96a78"), poly([[-30, 92], [30, 92], [22, 134], [-22, 134]], "#f0d0a0"), rect(-60, -4, 120, 34, "#a5744a"), rect(-64, 30, 128, 8, "#c08d5c"), ell(-30, 46, 9, 9, "#6fc4f0"), ell(0, 47, 8, 10, "#f0ac5c"), ell(28, 45, 8, 8, "#8fd080")], { shade: 180 }));
add(prop(-930, M.y, -480, [ell(0, 11, 48, 18, "#8a6a3c"), ell(0, 16, 36, 10, "#5f4628"), ell(-12, 22, 10, 13, "#f4ecd8"), ell(10, 23, 11, 14, "#e6d8ff"), ell(0, 6, 48, 8, "#a3814c", 1, Math.PI, Math.PI * 2)], { shade: 110 }));

// ---- garden, crystals, stalagmites, rocks on the ledges
add(mushroom(-390, 0, -55, 80, "#5cc8e8", { shade: 70 }), mushroom(-318, 0, -78, 52, "#f09a5c", { shade: 46 }), mushroom(-270, 0, -48, 38, "#e8e4f4"), mushroom(-505, 0, 118, 34, "#5cc8e8", { occluder: true }));
for (const [x, i, d, s, c] of [[-820, 0, 120, 90, AMBER], [620, 0, 120, 110, PINK], [1100, 0, 80, 130, BLUE], [-1070, 1, 150, 100, PINK], [-640, 1, 110, 110, BLUE], [40, 1, 190, 140, PINK], [320, 1, 110, 80, AMBER], [1000, 1, 130, 95, PINK], [-260, 1, 200, 90, AMBER], [820, 1, 180, 100, BLUE]])
  add(crystal(x, lanes[i].y, behind(i, x, d), s, c, { shade: s }));
for (let x = -1500; x <= 1500; x += 170) add(rock(x + r() * 60, M.y, -700 - r() * 40, 110 + r() * 80, 50 + r() * 50, STONE));
for (const x of [-960, -600, -380, -200, 300, 1060])                                  // overlapping rocks on the cliff top
  add(rock(x + r() * 30, M.y - 8, M.front - 16, 66 + r() * 46, 26 + r() * 20, ["#45385e", "#57487a", "#6c5a90"], { occluder: true }));
for (let i = 0; i < 60; i++) { const l = lanes[i % 2], x = x0 + r() * 2250; if (Math.abs(x - SX) < 130) continue; const z = l.back + r() * (l.front - l.back), t = tuft(x, l.y, z, 20, 9 + r() * 8, ["#5e8a5c", "#74a46c"], { occluder: true }); if (clear(i % 2, x, z)) add(t); }
for (const x of [-750, 600]) add(prop(x, 0, 120, [poly([[-28, -6], [28, -6], [10, 50], [3, 84], [-7, 54]], "#5d5076"), poly([[2, -6], [28, -6], [10, 50], [3, 84]], "#4b3f66")], { occluder: true, shade: 70 }));

// past the walkable area, on every side, so there is never a bare edge when the view follows a creature out there
for (let i = 0; i < 260; i++) { const front = i % 2, x = front ? -3000 + r() * 6000 : (r() < 0.5 ? -1 : 1) * (x1 + 60 + r() * 2200), l = front ? F : lanes[(i >> 1) % 2], z = front ? F.front - 20 + r() * (APRON + 10) : l.back + r() * (l.front - l.back);
  if (Math.abs(x - SX) < 170) continue;
  add(i % 9 ? tuft(x, l.y, z, 20, 9 + r() * 9, ["#5e8a5c", "#74a46c"], { occluder: true }) : crystal(x, l.y - 4, z, 40 + r() * 50, i % 2 ? BLUE : PINK, { occluder: true })); }

// ---- big out-of-focus pieces close to the camera
for (const [x, s] of [[-1040, 1.1], [-560, 0.85], [-60, 0.7], [700, 0.8], [1180, 1.15]]) add(rock(x, 12, 182, 210 * s, 100 * s, ["#1f1934", "#2b2344", "#3a3056"], { occluder: true, blur: 4, haze: 0 }));
for (const [x, s, c] of [[-830, 100, BLUE], [460, 86, PINK], [950, 104, AMBER]]) add(crystal(x, 26, 172, s, c, { occluder: true, blur: 3, haze: 0 }));
for (const x of [-900, -250, 420, 1060]) add(hang(x, 120, 40 + r() * 30, 262 + r() * 40, "#1d1731", { sort: 950, occluder: true, blur: 3.5, haze: 0 }));

export default {
  id: "cave", name: "Crystal cave", x0, x1, lanes, ...walk, props,
  camH: 270, baseY: 55, haze: { color: "#6d62a8", strength: 0.42, creature: "#c6c0ee" },
  waters: [{ x0: SX - 100, x1: SX + 100, z0: -130, z1: -55, level: 0 }], water: "#8fd4f4",
  tint: { day: "#f4efff", evening: "#d8b8d8", night: "#6c68a8" },
  glows: [[40, 300, -895, 430, "#d8d0ff"], [-1065, M.y + 60, -470, 150, "#8fe3f8"], [1095, M.y + 60, -440, 140, "#ffe0a0"], [-600, P.y + 62, -634, 60, "#ffc870"], [880, 61, -105, 60, "#ffc870"],
    [-390, 60, -45, 90, "#5cc8e8"], [620, 50, -60, 90, "#c89af0"], [1100, 60, -20, 110, "#8fd8ff"], [-820, 40, -60, 80, "#ffb860"], [-640, M.y + 50, -500, 90, "#8fd8ff"], [320, M.y + 40, -420, 80, "#ffb860"]],
  motes: { n: 130, color: "#bfe4ff", y: [20, 380], z: [-600, 140] },
};
