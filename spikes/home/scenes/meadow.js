// MEADOW. Two full-width lanes: the front meadow (portal ring, flower patch and log, the pond, gift stone) and the back
// meadow on a low rise (egg nest, shop, hollow tree, shelf, moss bed, signpost), with diagonal paths crossing between
// them all the way along. One short third level: the tree house on the big tree, up a ladder.
import { rect, ell, dome, poly, prop, flat, rock, tuft, flowers, rng } from "../greybox.js";
import { buildWalk, buildTerrain, inPatch, laneZ, APRON } from "../terrain.js";

const x0 = -1125, x1 = 1125;
const lanes = [
  { y: 0, z: 50, front: 200, back: -90, wiggle: 32 },
  { y: 66, z: -350, front: -230, back: -720, wiggle: 70, phase: 2 },
  { y: 200, z: -470, from: -80, to: 200 },                                      // the tree house
];
const connectors = [
  { from: [0, -900], to: [1, -730] }, { from: [0, -560], to: [1, -760] }, { from: [0, -250], to: [1, -470] }, { from: [0, -80], to: [1, 130] },
  { from: [0, 200], to: [1, 330] }, { from: [0, 900], to: [1, 760] }, { from: [0, 870], to: [1, 1010] },
  { from: [0, 40], to: [1, 0], type: "hop" }, { from: [0, -760], to: [1, -840], type: "hop" },
  { from: [1, 340], to: [2, 200], type: "stairs" },                                // the ladder
  { from: [2, -80], to: [1, -40], type: "hop", oneway: true },                  // and the quick way down
];
// The first real art piece: the cozy hollow tree (cut by piece_cutout.py into a whole `back` picture and a `front` one, the
// trunk walls, lip, roots and steps, drawn over a creature that is inside). Positions below are pixels of the source image.
// #lean=mirror or #lean=-3 (degrees, + is anticlockwise) tries the tree turned; the default is the picture as painted.
const lean = new URLSearchParams(globalThis.location?.hash.slice(1)).get("lean") || "";
const tree = { dir: "textures/meadow/tree/", x: -325, y: lanes[1].y, z: -545, s: 0.8, flip: lean === "mirror" ? -1 : 1, rot: (parseFloat(lean) || 0) * Math.PI / 180,
  anchor: [695, 695],            // this pixel (below the middle of the hollow, on the ground line of the roots) stands at x, y
  floor: [695, 636],             // where a creature's feet are inside the hollow
  backSort: -560, frontSort: -532,
  flatFrom: (px) => 750 - 28 * Math.min(1, Math.max(0, (px - 640) / 60)),    // the big front root (left), then the steps
  ridge: [430, 500, 640, 700],                    // the columns of that root: in from, full from, full to, out by
  lanterns: [[708, 515, 46], [747, 546, 40], [590, 606, 52]],                       // x, y, glow radius
  canopy: [340, 160], tip: [960, 1100, 440], vines: [[470, 355, 45], [850, 385, 55]] };   // what sways
const tx = (px) => tree.x + (px - tree.anchor[0]) * tree.s * tree.flip, ty = (py) => tree.y + (tree.anchor[1] - py) * tree.s;

const spurs = {
  jetty: { from: [1, 540], pts: [[546, 56, -190], [552, 30, -36]] },
};
const zones = [
  { id: "portal", type: "portal", label: "portal (to the pocket)", lane: 0, x: -1000 },
  { id: "flowers", type: "play", label: "play: flower patch", lane: 0, x: -420 },
  { id: "daisies", type: "look", label: "look: daisies", lane: 0, x: -150 },
  { id: "pond", type: "water", label: "water: pond", lane: 0, x: 560 },
  { id: "gift", type: "gift", label: "gift stone", lane: 0, x: 1020 },
  { id: "hilltop", type: "look", label: "look: flower hill", lane: 1, x: -960 },
  { id: "nest", type: "roost", label: "roost: egg nest", lane: 1, x: -900 },
  { id: "shop", type: "shop", label: "shop", lane: 1, x: -730 },
  { id: "hollow", type: "sleep", label: "bed: hollow tree", spur: "hollow" },
  { id: "shelf", type: "shelf", label: "display shelf", lane: 1, x: 430 },
  { id: "meadowwatch", type: "watch", label: "watch: the motes", lane: 1, x: 600 },
  { id: "bank", type: "sleep", label: "bed: moss bed", lane: 1, x: 860 },
  { id: "farewell", type: "farewell", label: "farewell spot", lane: 1, x: 1060 },
  { id: "jettyspot", type: "play", label: "play: jetty", spur: "jetty" },
  { id: "treehouse", type: "watch", label: "watch: from the tree house", lane: 2, x: 50 },
  { id: "treebed", type: "sleep", label: "bed: tree house", lane: 2, x: -40 },
];
// open roaming ground (ellipses: centre x/z, half-width, half-depth). Art must keep these clear.
const patches = [
  { id: "green", label: "the front green", lane: 0, cx: -140, cz: 80, rx: 180, rz: 75 },
  { id: "hollowfront", label: "in front of the hollow tree", lane: 1, cx: -320, cz: -365, rx: 160, rz: 90 },
  { id: "pondwater", label: "the pond", lane: 0, cx: 560, cz: 45, rx: 185, rz: 72 },
];
const clear = (lane, x, z) => !patches.some(p => p.lane === lane && inPatch(p, x, z, -30));     // no scatter on or right beside a patch
spurs.hollow = { from: [1, -310], pts: [[tx(762), tree.y, -495], [tx(735), ty(664), -522], [tx(tree.floor[0]), ty(tree.floor[1]), tree.z]] };
const walk = buildWalk({ lanes, connectors, spurs, zones, patches, x0, x1, dips: [{ lane: 0, x0: 350, x1: 770, depth: 30 }] });
walk.links.push(["jetty@2", "L0@" + walk.paths.L0.findIndex(p => p[0] === 560), "hop"]);

const props = [];
const add = (...p) => props.push(...p);
const r = rng(5);
const [F, M, T] = lanes;
const behind = (i, x, d) => laneZ(lanes[i], x) - d;

// ---- sky and the far layers
add(prop(0, 0, -2600, [rect(-22000, -200, 44000, 520, "#e2efd8"), rect(-22000, 320, 44000, 200, "#c9e4ee"), rect(-22000, 520, 44000, 300, "#a9d3ee"), rect(-22000, 820, 44000, 90000, "#8fbee8")], { haze: 0, nodof: true }));
const hill = (z, base, amp, f, ph, col) => { const pts = [[-7000, -300]]; for (let x = -7000; x <= 7000; x += 120) pts.push([x, base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph * 2) * amp * 0.35]); pts.push([7000, -300]); return prop(0, 0, z, [poly(pts, col)]); };
add(hill(-2200, 260, 80, 0.0021, 1, "#7fae8f"), hill(-1600, 180, 60, 0.0033, 4, "#5f9a72"));
const pine = (x, y, z, s, c) => prop(x, y, z, [rect(-7 * s, -30, 14 * s, 70 * s, "#6b5340"), poly([[-60 * s, 25 * s], [60 * s, 25 * s], [0, 140 * s]], c[0]), poly([[-48 * s, 80 * s], [48 * s, 80 * s], [0, 185 * s]], c[1]), poly([[-34 * s, 135 * s], [34 * s, 135 * s], [0, 225 * s]], c[2])]);
for (let x = -5100; x <= 5100; x += 170) add(pine(x + r() * 90, 50, -920 - r() * 180, 1 + r() * 0.6, ["#3f7356", "#4a8463", "#55926d"]));
for (let x = -5080; x <= 5100; x += 330) if (Math.abs(x + 200) > 350) add(pine(x + r() * 120, M.y, -740 - r() * 90, 0.9 + r() * 0.4, ["#47805a", "#539066", "#62a374"]));

// ---- ground and paths
add(...buildTerrain(lanes, { 0: ["#8fbe57", "#a5cf68"], 1: ["#80b25a", "#98c76b"], cut: ["#8a6444", "#9d7550", "#7fae54"] }, { face: ["#648c46"] }));
for (let [name, pts] of Object.entries(walk.paths)) {
  if (name === "hollow") pts = pts.slice(0, 2);                  // the path stops at the foot of the steps
  if (name === "jetty" || pts.some(p => p[1] > 150)) continue;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], half = name.startsWith("L") ? 26 : 21, len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / len * half, nz = (b[0] - a[0]) / len * half;
    const ay = Math.max(a[1], 0) + 0.6, by = Math.max(b[1], 0) + 0.6;
    add({ x: 0, y: 0, z: 0, sort: -770, terrain: true, shapes: [poly([[a[0] + nx, ay, a[2] + nz], [b[0] + nx, by, b[2] + nz], [b[0] - nx, by, b[2] - nz], [a[0] - nx, ay, a[2] - nz]], "#d2b47f"),
      poly(Array.from({ length: 10 }, (_, k) => [b[0] + Math.cos(k * 0.628) * half, by, b[2] + Math.sin(k * 0.628) * half]), "#d2b47f")] });
  }
}
for (let i = 0; i < 420; i++) { const l = lanes[i % 2], x = -1900 + r() * 3800, z = l.back + r() * (l.front - l.back); if (i % 2 === 0 && x > 330 && x < 790) continue;   // patches that shrink into the distance
  add(flat(l.y + 0.3, -772, [ell(x, z, 14 + r() * 30, 4 + r() * 6, r() < 0.5 ? "#72a248" : "#aed777", 0.8, 0, Math.PI * 2, 8)])); }

// ---- pond and jetty
add(flat(0.8, -765, [ell(560, 40, 250, 112, "#d9c690", 1, 0, Math.PI * 2, 44), ell(560, 40, 228, 96, "#4fa9c4", 1, 0, Math.PI * 2, 44), ell(580, 15, 170, 60, "#3b8fb0"), ell(440, 85, 28, 13, "#5fa04e"), ell(680, 95, 22, 11, "#5fa04e"), ell(670, -25, 24, 12, "#6fb45c")]));
add(prop(550, 0, -62, [rect(-40, -6, 8, 34, "#7d5a38"), rect(32, -6, 8, 34, "#7d5a38"), rect(-46, 22, 92, 9, "#a9804f")], { sort: -229 }));
const plank = (z, c) => { const u = (z + 190) / 154, y = 56 - 26 * u + 3; return poly([[505 + 8 * u, y + 0.4, z - 4], [588 + 8 * u, y + 0.4, z - 4], [588 + 8 * u, y + 0.4, z + 3], [505 + 8 * u, y + 0.4, z + 3]], c); };
add({ x: 0, y: 0, z: 0, sort: -764, terrain: true, shapes: [poly([[500, 70, -345], [580, 70, -345], [586, 58, -190], [506, 58, -190]], "#b98f5c"), poly([[506, 58, -190], [586, 58, -190], [598, 32, -36], [512, 32, -36]], "#b98f5c"), plank(-150, "#8f6b3f"), plank(-100, "#8f6b3f"), plank(-55, "#8f6b3f")] });
const reeds = (x, z, s) => prop(x, 0, z, [-2, -1, 0, 1, 2].flatMap(i => [rect(i * 9 * s - 1.5, -3, 3, (55 - Math.abs(i) * 9) * s, "#5c8b40"), ell(i * 9 * s, (55 - Math.abs(i) * 9) * s, 4 * s, 11 * s, "#7a5232")]), { occluder: true });
add(reeds(335, 115, 0.9), reeds(745, 118, 1.05), reeds(792, -20, 0.8), reeds(322, -30, 0.7));
add(rock(318, 0, 126, 70, 26, ["#7d8187", "#9aa0a4", "#b9bfc0"], { occluder: true, shade: 78 }), rock(808, 0, 0, 90, 40, ["#7d8187", "#9aa0a4", "#b9bfc0"], { shade: 100 }));

// ---- the big tree is art now (`tree` above); the tree house and its ladder stay greybox, to its right
const platformZ = T.z;
add(prop(60, 0, platformZ - 50, [poly([[-190, T.y - 90], [-150, T.y - 8], [-128, T.y - 8], [-170, T.y - 96]], "#6b4a30"), rect(-166, T.y - 8, 332, 8, "#8a6240"), rect(-96, T.y, 118, 92, "#a57c52"), poly([[-116, T.y + 90], [42, T.y + 90], [-37, T.y + 146]], "#c96a5a"), rect(-62, T.y, 42, 56, "#5a3f2a"), ell(10, T.y + 50, 13, 13, "#ffe49a")], { sort: platformZ - 60 }));
add({ x: 0, y: 0, z: 0, sort: platformZ - 55, shapes: [poly([[-112, T.y - 0.5, platformZ - 46], [234, T.y - 0.5, platformZ - 46], [234, T.y - 0.5, platformZ + 40], [-112, T.y - 0.5, platformZ + 40]], "#b98f5c")] });
add(prop(60, 0, platformZ + 40, [rect(-172, T.y - 15, 346, 15, "#8f6b3f")], { sort: platformZ - 8 }));
add(prop(60, 0, platformZ + 42, [rect(-168, T.y, 7, 30, "#7d5236"), rect(-30, T.y, 7, 30, "#7d5236"), rect(-170, T.y + 26, 150, 6, "#a5744a")], { occluder: true }));
{ const a = walk.paths.L1.find(p => p[0] === 340), b = [200, T.y, platformZ], dx = b[0] - a[0], dy = b[1] - a[1], z = (a[2] + b[2]) / 2 - 14;       // the ladder
  const rails = [-24, 24].map(o => poly([[a[0] + o - 3, a[1]], [a[0] + o + 3, a[1]], [b[0] + o + 3, b[1]], [b[0] + o - 3, b[1]]], "#7d5236"));
  add(prop(0, 0, z, [...rails, ...Array.from({ length: 9 }, (_, i) => rect(a[0] + dx * (i + 0.5) / 9 - 24, a[1] + dy * (i + 0.5) / 9 - 3, 48, 6, "#c08d5c"))], { sort: platformZ - 5 })); }

// ---- beds, shop, nest, shelf, signpost, portal, gift, log
add(prop(860, M.y, laneZ(M, 860) - 4, [ell(0, 3, 66, 17, "#4f7f3c"), ell(0, 6, 52, 12, "#7fae54"), ell(-30, 9, 16, 8, "#e8f0d8")], { sort: laneZ(M, 860) - 30 }));
add(prop(-770, M.y, behind(1, -770, 95), [rect(-62, -4, 124, 82, "#b59a6c"), rect(20, -4, 42, 82, "#a1875e"), dome(0, 68, 92, 66, "#5f8f48"), dome(-14, 82, 58, 44, "#77a857"), rect(-20, -4, 40, 50, "#6b4a30"), dome(0, 45, 20, 18, "#6b4a30"), ell(38, 44, 13, 13, "#ffe49a")], { shade: 150 }));
add(prop(-675, M.y, behind(1, -675, 58), [rect(-30, -4, 60, 26, "#8b6540"), rect(-36, 22, 72, 7, "#a87d50"), ell(-16, 36, 9, 9, "#e2685c"), ell(4, 37, 8, 10, "#f0c04c"), ell(21, 35, 8, 8, "#8a78d0")], { shade: 80 }));
add(prop(-900, M.y, behind(1, -900, 38), [ell(0, 10, 46, 17, "#8a6a3c"), ell(0, 15, 34, 9, "#5f4628"), ell(-13, 21, 10, 13, "#f4ecd8"), ell(8, 22, 11, 14, "#dbeaf0"), ell(0, 5, 46, 8, "#a3814c", 1, Math.PI, Math.PI * 2)], { shade: 108 }));
add(prop(430, M.y, behind(1, 430, 72), [rect(-42, -4, 84, 108, "#8a6543"), rect(10, -4, 32, 108, "#775536"), ell(0, 104, 42, 12, "#c7a270"), rect(-34, 26, 68, 30, "#4c3526"), rect(-34, 66, 68, 28, "#4c3526"), ell(-16, 34, 9, 8, "#f0c04c"), ell(14, 35, 7, 10, "#8fd0e0"), ell(-2, 74, 10, 8, "#e88aa0"), rect(14, 68, 12, 14, "#b0b7bd")], { shade: 104 }));
add(prop(1095, M.y, behind(1, 1095, 30), [rect(-4, -4, 8, 92, "#7d5a38"), poly([[-34, 62], [30, 62], [44, 75], [30, 88], [-34, 88]], "#b98f5c"), ell(0, 92, 9, 9, "#ffe49a")], { shade: 40 }));
add(prop(1025, 0, behind(0, 1025, 45), [ell(0, 6, 46, 14, "#9aa0a4"), ell(0, 11, 38, 9, "#c3c8ca"), rect(-12, 14, 24, 20, "#e2685c"), rect(-3, 14, 6, 20, "#ffe49a"), ell(-6, 37, 6, 4, "#ffe49a"), ell(6, 37, 6, 4, "#ffe49a")], { shade: 100 }));
add(prop(-1065, 0, behind(0, -1065, 45), [ell(0, 75, 58, 82, "#cfd8d4"), ell(0, 75, 44, 68, "#8fe3e8"), ell(0, 75, 28, 46, "#d8fbff"), rect(-70, -6, 140, 18, "#8d9398")], { shade: 150 }));
for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; add(prop(-1000 + Math.cos(a) * 74, 0, laneZ(F, -1000) + Math.sin(a) * 40, [rect(-4, -3, 8, 14, "#e8dcc4"), dome(0, 9, 11, 9, "#e2685c")])); }
add(prop(-420, 0, laneZ(F, -420) + 60, [rect(-78, -4, 156, 30, "#8a6240"), rect(-78, 15, 156, 11, "#a47a4f"), ell(-78, 11, 13, 16, "#c9a271"), ell(-78, 11, 7, 9, "#a47a4f"), ell(78, 11, 13, 16, "#76532f"), ell(20, 26, 16, 5, "#6f9e45")], { occluder: true, shade: 180 }));
add(flowers(-350, 0, -30, 90, "#ffb3c1"), flowers(-480, 0, -20, 70, "#ffffff"), flowers(-150, 0, 2, 90, "#ffffff"), flowers(-1000, M.y, -440, 90, "#c9a6ff"), flowers(-920, M.y, -470, 70, "#ffd86b"), flowers(40, M.y, -520, 80, "#ffd86b"), flowers(330, M.y, -560, 90, "#ffb3c1"));

// ---- things on the rise between the lanes (they overlap whatever walks behind them), and scatter
for (const x of [-1080, -660, -360, 260, 700, 1090]) add(rock(x + r() * 40, (F.y + M.y) / 2 - 6, (M.front + F.back) / 2, 90 + r() * 50, 28 + r() * 18, ["#4f8a48", "#62a052", "#80b862"], { occluder: true }));
for (let i = 0; i < 120; i++) { const l = lanes[i % 2], x = x0 - 200 + r() * 2650, z = l.back + r() * (l.front - l.back); if (i % 2 === 0 && x > 300 && x < 830 && z > -60) continue; const t = tuft(x, l.y, z, 22, 10 + r() * 9, ["#5f9440", "#72a84c"], { occluder: true }); if (clear(i % 2, x, z)) add(t); }
add(rock(-760, M.y, -690, 170, 76, ["#6f7479", "#8b9196", "#adb3b5"], { shade: 190 }), rock(640, M.y, -660, 130, 58, ["#6f7479", "#8b9196", "#adb3b5"], { shade: 150 }));

// tufts and blooms on the rise itself, so it reads as a slope going away
for (let i = 0; i < 70; i++) { const u = r(), x = x0 - 300 + r() * 2850, y = F.y + (M.y - F.y) * u, z = F.back + (M.front - F.back) * u;
  const onPath = Object.entries(walk.paths).some(([name, pts]) => !/^L/.test(name) && pts.slice(1).some((b, k) => { const a = pts[k], t = (z - a[2]) / (b[2] - a[2]);
    return t >= 0 && t <= 1 && Math.abs(a[0] + (b[0] - a[0]) * t - x) < 70; }));
  if (onPath) continue;
  add(i % 4 ? tuft(x, y, z, 20, 9 + r() * 8, ["#558a3a", "#669c46"], { occluder: true }) : flowers(x, y, z, 40, ["#ffffff", "#ffd86b", "#ffb3c1"][i % 3])); }

// past the walkable area, on every side, so there is never a bare edge when the view follows a creature out there
for (let i = 0; i < 260; i++) { const front = i % 2, x = front ? -3000 + r() * 6000 : (r() < 0.5 ? -1 : 1) * (x1 + 60 + r() * 2200), l = front ? F : lanes[(i >> 1) % 2], z = front ? F.front - 20 + r() * (APRON + 10) : l.back + r() * (l.front - l.back);
  add(i % 7 ? tuft(x, l.y, z, 22, 10 + r() * 10, ["#5f9440", "#72a84c"], { occluder: true }) : flowers(x, l.y, z, 44, ["#ffffff", "#ffd86b", "#ffb3c1"][i % 3])); }

// ---- big out-of-focus pieces close to the camera
for (const [x, z, s] of [[-1010, 180, 1.1], [-560, 190, 0.8], [110, 186, 1], [270, 178, 0.75], [860, 188, 1.15], [1220, 176, 1]])
  add(tuft(x, 22, z, 150 * s, 92 * s, ["#2f5f2c", "#3d7335", "#4d8a40"], { occluder: true, blur: 4, haze: 0 }));
add(rock(-800, 2, 184, 190, 80, ["#4b5054", "#62676b", "#7c8286"], { occluder: true, blur: 4 }), rock(220, -2, 190, 170, 74, ["#4b5054", "#62676b", "#7c8286"], { occluder: true, blur: 4 }));
for (const x of [-980, 480, 1120]) add(prop(x, 0, 110, [ell(0, 345, 120, 58, "#2c5e33"), ell(-46, 313, 62, 34, "#376f3b"), ell(58, 319, 54, 30, "#2c5e33"), ell(-20, 363, 70, 34, "#47854a")], { sort: 950, occluder: true, blur: 3.5, haze: 0 }));

export default {
  id: "meadow", name: "Meadow", x0, x1, lanes, ...walk, props,
  camH: 265, baseY: 45, tiltFrame: 11, haze: { color: "#bcd9e4", strength: 0.34, creature: "#cfe2f2" },
  art: [tree],
  waters: [{ x0: 330, x1: 790, z0: -60, z1: 150, level: 0 }], water: "#7fc9de",
  tint: { day: "#ffffff", evening: "#ffc59a", night: "#56669f" },
  glows: [[-732, 110, -470, 55, "#ffe49a"], [70, 250, -515, 60, "#ffe49a"], [1095, 158, -340, 55, "#ffe49a"], [-1065, 75, 0, 130, "#8fe3e8"]],
  motes: { n: 170, color: "#fff0a0", y: [20, 300], z: [-600, 140] },
};
