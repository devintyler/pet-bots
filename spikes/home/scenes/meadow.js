// MEADOW. Two full-width lanes: the front meadow (portal ring, flower patch and log, the pond, gift stone) and the back
// meadow on a low rise (egg nest, shop, hollow tree, shelf, moss bed, signpost), with diagonal paths crossing between
// them all the way along. One short third level: the tree house on the big tree, up a ladder.
import { rng } from "../greybox.js";
import { buildWalk, inPatch, laneZ } from "../terrain.js";
import feet from "../textures/meadow/feet.js";

const x0 = -1125, x1 = 1125;
const lanes = [
  { y: 0, z: 50, front: 200, back: -90, wiggle: 32 },
  { y: 66, z: -350, front: -230, back: -720, wiggle: 70, phase: 2 },
  { y: 158.5, z: -440, from: -80, to: 250 },                                    // the tree house deck (matches the painting below)
];
const connectors = [
  { from: [0, -900], to: [1, -730] }, { from: [0, -560], to: [1, -760] }, { from: [0, -250], to: [1, -470] }, { from: [0, -80], to: [1, 130] },
  { from: [0, 200], to: [1, 330] }, { from: [0, 900], to: [1, 760] }, { from: [0, 870], to: [1, 1010] },
  { from: [0, 40], to: [1, 0], type: "hop" }, { from: [0, -760], to: [1, -840], type: "hop" },
  { from: [1, 254], to: [2, 243], type: "stairs" },                                // the painted ladder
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

// the moss bed: a standing card a little behind the back lane; a creature steps up onto its cushion
const bedX = 862, bedZ = laneZ(lanes[1], bedX) - 48;
const spurs = {
  bed: { from: [1, bedX], pts: [[bedX - 8, lanes[1].y + 26, bedZ + 3]] },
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
  { id: "bank", type: "sleep", label: "bed: moss bed", spur: "bed" },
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
// The tree house is one painting standing at the deck's depth, so the walk goes: off the back meadow to the foot of the
// painted ladder (same depth), straight up it, onto the deck.
walk.paths["C" + connectors.findIndex(c => c.type === "stairs")].splice(1, 0, [254, lanes[1].y, lanes[2].z]);
// The trails that show: the two lanes, a couple of the crossings and the way to the hollow. The other routes are walked
// across the grass.
const trails = Object.entries(walk.paths).filter(([name]) => ["L0", "L1", "C1", "C4", "hollow"].includes(name)).map(([name, pts]) =>
  ({ half: name.startsWith("L") ? 28 : 22, wear: 1, pts: (name === "hollow" ? pts.slice(0, 2) : pts).map(p => [p[0], p[2]]) }));
const onJetty = (x, z) => x > 482 && x < 622 && z > -350 && z < -20;      // nothing grows up through the planks
const onTrail = (x, z, pad) => onJetty(x, z) || trails.some(({ pts, half }) => pts.slice(1).some(([bx, bz], i) => {       // within `pad` of a trail?
  const [ax, az] = pts[i], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * u, z - az - dz * u) < half + pad; }));

// ---------------------------------------------------------------- the painted pieces (drawn by paint.js)
// An item: { s: piece name, x, y, z: where it stands, h or w: size in creature units }. `at` is the sheet pixel that
// stands there (default: bottom middle), rows of the sheet below `ground` lie flat, `sway` is how far the top moves,
// `blur` 1 is always soft, `contact` is the width of a contact shadow (hardly used). art/home/meadow/ has the sheets.
const items = [];
let r = rng(5);
const [F, M, T] = lanes;
const behind = (i, x, d) => laneZ(lanes[i], x) - d;
const pick = (list) => list[Math.floor(r() * list.length)];
// No shadows under things: a soft ellipse showing below a painted base reads as a gap, and the object floats. Only the
// offering stone has one (its flat wide bottom hides it). Others are seated with grass blades in front (seat()).
const add = (s, x, y, z, more) => {
  const item = { s, x, y, z, ...more };
  items.push(item);
  if (more.contact) items.push({ shadow: { x: x + 4, y: y + 0.8, z: z + 3, w: more.contact * 1.15, d: more.contact * 0.26 }, sort: (more.sort ?? z) - 0.5 });
  return item;
};
// Cards wider than tall that must not stand in a way. How far the point is from a set of walk lines, seen from above:
const distTo = (lines, x, z) => Math.min(...lines.map(pts => Math.min(...pts.slice(1).map(([bx, bz], i) => { const [ax, az] = pts[i], dx = bx - ax, dz = bz - az,
  u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * u, z - az - dz * u); }))));
const ways = Object.values(walk.paths).filter(pts => !pts.some(p => p[1] > 100)).map(pts => pts.map(p => [p[0], p[2]]));
// The nearest x where something `w` wide may stand: off every trail (it may clip an edge) and, if it is big, out of every
// walk-only route too, so no creature walks through a rock.
function aside(x, z, w) {
  const fits = (x) => trails.every(t => distTo([t.pts], x, z) > t.half + w * 0.4) && (w < 45 || distTo(ways, x, z) > w * 0.45 + 8);
  for (let d = 0; d <= 260; d += 6) { if (fits(x + d)) return x + d; if (fits(x - d)) return x - d; }
  return null;
}
const TINTS = ["#ffffff", "#eef6e4", "#fff4da", "#e2f0e6", "#f6ffe8"];
const plant = (s, x, y, z, h, more) => add(s, x, y, z, { h, flip: r() < 0.5, tint: pick(TINTS), ...more });
// THE COVER-UP (see README): a card's painted bottom edge is curved or ragged, so parts of it hang above the ground and
// it looks like it floats. Grass stands just in front of it, at the same depth (so it never slides off as the camera
// moves), as tall as the gap there and a little more. Columns higher than `lift` are overhangs, not base: left alone.
function skirt(it, lift, ground = it.y, thick = 1) {      // thick > 1: thin posts, so taller and closer tufts
  const f = feet[it.s], k = it.h ? it.h / f.h : it.w / f.w, flip = it.flip ? -1 : 1;
  const [ax, ay] = it.at ? [it.at[0] - f.sx, it.at[1] - f.sy] : [f.w / 2, f.h];
  const base = f.foot.map((row, i) => ({ x: it.x + ((i + 0.5) / f.foot.length * f.w - ax) * k * flip, gap: it.y + (ay - row) * k - ground, row }))
    .filter(c => c.row >= 0 && c.gap <= lift).sort((a, b) => a.x - b.x);
  if (!base.length) return;
  const sort = (it.sort ?? it.z) + 1.5;
  for (let x = base[0].x + 4; x < base[base.length - 1].x + 2;) {
    const under = base.filter(c => Math.abs(c.x - x) < 11);
    if (!under.length) { x += 9; continue; }                       // nothing touches the ground here (a tree house's span)
    const low = Math.min(0, ...under.map(c => c.gap));       // the paint may reach below the ground: cover that edge too
    const h = (Math.max(0, ...under.map(c => c.gap)) - low + 7) * 1.2 * thick + r() * 6;
    plant(pick(["tuft1", "tuft2", "tuft3"]), x, ground + low - h * 0.16, it.z + 2, h, { sway: 1.2, sort, of: it });
    if (r() < 0.14) plant(pick(["buttercups", "poppies", "bells"]), x + (r() - 0.5) * 10, ground + low - 3, it.z + 3, h * 1.15, { sway: 1.2, sort: sort + 0.5, of: it });
    x += h * (0.55 + r() * 0.3) / thick;
  }
}
const WIDE = { rocks1: 245 / 138, rocks2: 281 / 178, mushrooms: 241 / 167 };       // width per height of the solid scatter
// a rock or a clump of mushrooms, moved out of the way if need be, its foot sunk a little with grass in front
function solid(s, x, y, z, h, more) {
  const w = h * WIDE[s], at = aside(x, z, w);
  if (at === null) return;
  skirt(plant(s, at, y - h * 0.07, z, h, more), Math.min(26, h * 0.3), y);
}
const tuft = (x, y, z, h = 17 + r() * 13, more) => { if (!onTrail(x, z, 3)) plant(pick(["tuft1", "tuft2", "tuft3"]), x, y, z, h, { sway: h * 0.09, ...more }); };
const bloom = (x, y, z, h = 32 + r() * 18, kind = pick(["bells", "buttercups", "poppies"]), more) => { if (!onTrail(x, z, h * 0.45)) plant(kind, x, y, z, h, { sway: h * 0.07, ...more }); };

// ---- the far pine rows
// (in stands with gaps between them, so the painted forest and hills show through)
for (let x = -4900; x <= 4900; x += 125) if (Math.sin(x / 290) + Math.sin(x / 113) * 0.6 > -0.35) plant(pick(["pine1", "pine2"]), x + r() * 90, 30, -930 - r() * 170, 170 + r() * 170, { tint: pick(["#cfe0e4", "#d9e8e0", "#c4d8e2"]), blur: 0.45 });
for (let x = -4880; x <= 4900; x += 330) if (x < -720 || x > 260) skirt(plant(pick(["pine1", "pine2"]), x + r() * 110, M.y - 4, -745 - r() * 85, 175 + r() * 100), 16, M.y);
// a soft hedge along the far edge of the rise, so the ground never ends in a ruled line
for (let x = -2300; x <= 2300; x += 34) { const z = M.back - 4 + r() * 34, u = r(), y = M.y - 9;       // set low: their feet cover the edge itself
  if (u < 0.6) tuft(x + r() * 30, y, z, 30 + r() * 24); else if (u < 0.85) bloom(x + r() * 30, y, z, 40 + r() * 26); else solid(pick(["rocks1", "rocks2", "mushrooms"]), x, y, z, 34 + r() * 22); }

// ---- places on the rise
solid("rocks2", -640, M.y, -690, 120);
solid("rocks1", 640, M.y, -668, 93);
skirt(add("stall", -772, M.y, behind(1, -772, 74), { h: 158, at: [200, 322], lamps: [[332, 180, 30]] }), 30);
skirt(add("nest", -902, M.y, behind(1, -902, 36), { w: 88, at: [540, 310] }), 24);
// (the shelf and the log stand a little sunk)
skirt(add("shelf", 432, M.y - 2, behind(1, 432, 70), { w: 104, at: [852, 325] }), 14, M.y);
skirt(add("sign", 1100, M.y, behind(1, 1100, 30), { h: 128, at: [193, 674] }), 14);
// the bed, and its front roll again, drawn over whoever is on the cushion
const bedCard = { w: 185, fixed: true };       // a creature sits on it between the two layers: it does not turn
const bed = add("bed", bedX, M.y - 2, bedZ, bedCard);
add("bedfront", bedX, M.y - 2, bedZ, { ...bedCard, sort: bedZ + 4 });
skirt({ ...bed, sort: bedZ + 4 }, 20, M.y);
for (const [x, z, h] of [[800, behind(1, 800, 92), 40], [935, behind(1, 935, 80), 34]]) solid("mushrooms", x, M.y, z, h);
bloom(380, M.y, behind(1, 380, 80), 46, "bells"); bloom(486, M.y, behind(1, 486, 76), 40, "poppies");
bloom(-712, M.y, behind(1, -712, 90), 48, "poppies"); bloom(-850, M.y, behind(1, -850, 80), 42, "buttercups");
solid("mushrooms", -555, M.y, -520, 52); solid("mushrooms", 110, M.y, -600, 38);
for (const [x, z, k] of [[-1000, -440, "bells"], [-945, -485, "buttercups"], [-1055, -470, "bells"], [-985, -520, "poppies"], [40, -540, "buttercups"], [330, -565, "poppies"], [260, -530, "bells"], [1000, -540, "poppies"], [-430, -620, "bells"]]) bloom(x, M.y, z, 40 + r() * 22, k);

// ---- places on the front meadow
const LOG = { x: 110, z: -70 };
skirt(add("portal", -1068, 0, behind(0, -1068, 42), { h: 168, at: [852, 712], swirl: { c: [850, 547], r: 79 } }), 24);
for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.3, x = -1025 + Math.cos(a) * 112, z = laneZ(F, -1025) + 8 + Math.sin(a) * 62;
  if (Math.abs(Math.sin(a)) > 0.3) { if (i % 3) tuft(x, 0, z, 14); else solid("mushrooms", x, 0, z, 22); } }
add("stone", 1028, 0, behind(0, 1028, 40), { w: 96, at: [520, 652], contact: 100 });
bloom(960, 0, behind(0, 960, 62), 38, "buttercups"); bloom(1095, 0, behind(0, 1095, 55), 44, "bells");
// A big mossy rock where the fallen log first was. The log's grass used random numbers there, and everything scattered
// after it depends on how many: so lay the log's old cover, throw it away, and draw the rock and log from their own.
{ const n = items.length; skirt(add("log", -420, -9, laneZ(F, -420) + 125, { w: 162 }), 30, -7); items.length = n;
  const main = r; r = rng(23);
  skirt(add("rocks2", -420, -13, laneZ(F, -420) + 125, { h: 104 }), 30, -7);
  // the log: an accent in the middle of the field, clear of the trails, the walk routes and the roaming patches
  skirt(add("log", LOG.x, -6, LOG.z, { w: 162 }), 30, -4);
  r = main; }
for (const [x, dz, k, h] of [[-352, -52, "poppies", 40], [-300, -44, "bells", 36], [-480, -46, "buttercups", 36], [-405, -66, "bells", 46], [-150, -62, "buttercups", 34], [-105, -74, "bells", 38], [-200, 120, "poppies", 30], [-520, 100, "bells", 40]])
  bloom(x, 0, laneZ(F, x) + dz, h, k);

// ---- the pond: rocks and reeds round it, lily pads on it, the jetty down to it
const pond = { x: 560, z: 40, rx: 232, rz: 100, rings: [[440, 82], [668, 92], [662, -20]] };
for (const [x, z, h] of [[336, 108, 82], [742, 120, 96], [800, -14, 74], [318, -34, 66], [772, -36, 58]]) add("reeds", x, 0, z, { h, sway: 5, flip: r() < 0.5 });
solid("rocks1", 312, 0, 152, 62); solid("rocks2", 826, 0, -46, 60);
solid("rocks1", 362, 0, -68, 40); solid("rocks1", 716, 0, -72, 35);
for (const [x, z, h] of [[296, 60, 24], [830, 70, 28], [690, 142, 20], [430, 146, 18], [300, 10, 20], [820, 40, 18]]) tuft(x, 0, z, h);
bloom(285, 0, 96, 36, "buttercups"); bloom(850, 0, 96, 34, "bells");
const lily = (name, x, z, w) => items.push({ s: name, z, sort: -764, nodof: true, quad: null, ...flatPiece(name, x, 1.4, z, w) });
function flatPiece(name, x, y, z, w) {                   // a piece cut from a top view, lying down
  const [sw, sh] = { lily1: [115, 110], lily2: [118, 113], lily3: [129, 123], lily4: [131, 127] }[name], d = w / 2 * 0.95, h = w / 2;
  return { quad: [[x - h, y, z - d], [x + h, y, z - d], [x + h, y, z + d], [x - h, y, z + d]], src: [[0, 0], [sw, 0], [sw, sh], [0, sh]] };
}
lily("lily1", 440, 82, 52); lily("lily3", 668, 92, 46); lily("lily4", 662, -20, 48); lily("lily2", 720, 40, 34); lily("lily1", 392, 8, 30);

// the jetty: its painted planks laid along the walk spur (turned, so they run across the way), with its posts
for (const [z0, y0, z1, y1, x0a, x1a, u0, u1] of [[-345, 70, -190, 58, 500, 506, 505, 835], [-190, 58, -36, 32, 506, 512, 505, 835]]) {
  const quad = [[x0a, y0 - 0.5, z0], [x0a + 82, y0 - 0.5, z0], [x1a + 84, y1 - 0.5, z1], [x1a, y1 - 0.5, z1]];
  items.push({ s: "jetty", z: z1, sort: -763, nodof: true, quad, src: [[u0, 606], [u0, 668], [u1, 668], [u1, 606]] });
  // the planks' front edge, along both sides
  for (const side of [0, 1]) { const [a, b] = side ? [quad[1], quad[2]] : [quad[0], quad[3]];
    items.push({ s: "jetty", z: z1, sort: -763.5, nodof: true, tint: "#b9a58c", quad: [a, b, [b[0], b[1] - 9, b[2]], [a[0], a[1] - 9, a[2]]], src: [[u0, 676], [u1, 676], [u1, 692], [u0, 692]] }); }
}
// (just outside the planks and drawn before them, so a post goes down behind the deck instead of sitting on it)
for (const [x, y, z, h] of [[501, 26, -190, 48], [595, 26, -190, 48], [507, 0, -38, 50], [601, 0, -38, 50]]) add("jetty", x, y, z, { h, crop: [446, 614, 486, 731], sort: -764.5, fixed: true });
// the two posts on land get grass; the two in the water get ripples (pond.rings)
for (const x of [501, 595]) for (const dx of [-7, 6]) plant(pick(["tuft1", "tuft2", "tuft3"]), x + dx, 24, -188, 17 + r() * 6, { sway: 1.2, sort: -764, fixed: true });
pond.rings.push([507, -36], [601, -36]);

// ---- the tree house: one painting at the deck's depth (sheet pixel 1160, 705 stands at x 250 on the back meadow). The
// whole of it is behind a creature there; the railing alone is drawn again in front, at the very same place.
for (const [piece, sort, lit] of [["tree", T.z - 20, true], ["treefront", T.z + 1, false]])
  add(piece, 250, M.y, T.z, { fixed: true, w: 1092 * 0.37, at: [1160, 705], sort, lamps: lit ? [[651, 222, 34], [845, 325, 28, "#ffd98a"]] : undefined });
skirt(items.find(it => it.s === "tree"), 34, M.y, 1.4);                     // its posts and the foot of the ladder

// ---- the rise between the two lanes, and scatter
const onPath = (x, z) => Object.entries(walk.paths).some(([name, pts]) => !/^L/.test(name) && pts.slice(1).some((b, k) => { const a = pts[k], t = (z - a[2]) / (b[2] - a[2]);
  return t >= 0 && t <= 1 && Math.abs(a[0] + (b[0] - a[0]) * t - x) < 62; }));
for (const x of [-1080, -660, -350, 265, 700, 1095]) solid(pick(["rocks1", "rocks2"]), x + r() * 40, (F.y + M.y) / 2 - 6, (M.front + F.back) / 2, 46 + r() * 26);
for (let i = 0; i < 230; i++) { const u = r(), x = x0 - 500 + r() * 3250, y = F.y + (M.y - F.y) * u - 2, z = F.back + (M.front - F.back) * u;
  if (onPath(x, z) || onTrail(x, z, 8)) continue;
  if (i % 3) tuft(x, y, z, 14 + r() * 14); else if (i % 21) bloom(x, y, z, 24 + r() * 18); else solid("mushrooms", x, y, z, 24 + r() * 10); }
const nearLane = (i, x, z) => Math.abs(z - laneZ(lanes[i], x)) < 34;
const nearPlace = (i, x, z) => (i === 0 && x > 290 && x < 840 && z > -80) || onPath(x, z) || !clear(i, x, z) || nearLane(i, x, z) || (i === 1 && x > -560 && x < -90 && z < -440);
for (let i = 0; i < 330; i++) { const l = i % 2, x = x0 - 80 + r() * 2410, z = lanes[l].back + r() * (lanes[l].front - lanes[l].back);
  if (nearPlace(l, x, z) || onTrail(x, z, 8)) continue;
  if (i % 9 < 6) tuft(x, lanes[l].y, z, 12 + r() * 14); else if (i % 9 < 8) bloom(x, lanes[l].y, z, 20 + r() * 20); else solid(pick(["rocks1", "mushrooms"]), x, lanes[l].y, z, 16 + r() * 12); }
// small flowers all over the grass, where the painted ones used to be
for (let i = 0; i < 620; i++) { const u = r(), x = x0 - 500 + r() * 3250, l = i % 3;       // front lane, back lane, the rise
  const z = l === 2 ? F.back + (M.front - F.back) * u : lanes[l].back + r() * (lanes[l].front - lanes[l].back), y = l === 2 ? F.y + (M.y - F.y) * u - 1 : lanes[l].y;
  if ((l === 0 && x > 290 && x < 840 && z > -80) || (l < 2 && !clear(l, x, z))) continue;
  bloom(x, y, z, 10 + r() * 10); }
// path edges: little tufts leaning over the dirt
for (let x = x0 - 300; x < x1 + 300; x += 62) for (const l of [0, 1]) for (const side of [-1, 1]) {
  const px = x + r() * 40, z = laneZ(lanes[l], px) + side * (33 + r() * 9);
  if (r() < 0.55 && clear(l, px, z) && !(l === 0 && px > 300 && px < 830)) tuft(px, lanes[l].y, z, 9 + r() * 8); }
// past the walkable area, on every side, so there is never a bare edge when the view follows a creature out there
for (let i = 0; i < 300; i++) { const front = i % 2, x = front ? -3000 + r() * 6000 : (r() < 0.5 ? -1 : 1) * (x1 + 60 + r() * 2200), l = front ? F : lanes[(i >> 1) % 2], z = front ? F.front - 20 + r() * 115 : l.back + r() * (l.front - l.back);
  if (i % 9 < 6) tuft(x, l.y, z, 20 + r() * 20); else if (i % 9 < 8) bloom(x, l.y, z); else plant(pick(["pine1", "pine2", "rocks2"]), x, l.y, front ? F.front + 90 : z, 60 + r() * 60); }
// the near lip of the ground
for (let x = -2600; x <= 2600; x += 38) tuft(x + r() * 26, -6, F.front + 92 + r() * 10, 18 + r() * 16, { lip: true });

// no scattered rock or mushroom clump through the log or right in front of it (their grass may stay)
for (let i = items.length - 1; i >= 0; i--) { const it = items[i];
  if ((it.s in WIDE) && Math.abs(it.x - LOG.x) < 110 && it.z > LOG.z - 30 && it.z < LOG.z + 45) items.splice(i, 1); }

// ---- big out-of-focus pieces close to the camera
const near = (s, x, z, h, more) => add(s, x, -8, z, { h, fg: true, blur: 1, tint: "#c3d4bd", sway: h * 0.04, ...more });
near("tuft1", -1010, 188, 92); near("bells", -930, 196, 112); near("tuft2", -560, 196, 70); near("rocks2", -800, 190, 90, { sway: 0 });
near("tuft3", 112, 190, 80); near("poppies", 190, 200, 92); near("rocks1", 236, 194, 76, { sway: 0 }); near("tuft1", 870, 194, 96);
near("buttercups", 960, 200, 100); near("reeds", 1190, 190, 140); near("tuft2", -250, 205, 56); near("buttercups", -680, 205, 74);

// ---- more meadow past today's near edge. Hidden at lens 1; a longer lens brings the edge (and these) toward the camera.
for (let i = 0; i < 1100; i++) { const x = -3200 + r() * 6400, z = F.front + 100 + r() * 800;
  if (i % 7 < 5) plant(pick(["tuft1", "tuft2", "tuft3"]), x, F.y - 2, z, 12 + r() * 18, { sway: 1.4, apron: true });
  else plant(pick(["bells", "buttercups", "poppies"]), x, F.y - 2, z, 14 + r() * 18, { sway: 1.4, apron: true }); }

export default {
  id: "meadow", name: "Meadow", x0, x1, lanes, ...walk, props: [],
  camH: 265, baseY: 45, tiltFrame: 11, haze: { color: "#cfe0d8", strength: 0.3, creature: "#cfe2f2" },
  art: [tree],
  paint: {
    dir: "textures/meadow/", items, paths: trails, pond,
    sky: [[-600, "#fbeecd"], [420, "#fbeecd"], [800, "#dfe9dc"], [1300, "#b9dbe8"], [2400, "#9fcbee"], [30000, "#8fbee8"]],
    // the painted strips: centre depth, bottom and height in world units, and the colour that carries on below them
    hills: { z: -2200, y: -110, h: 720, base: "#8aab98", x: 300 },
    forest: { z: -1500, y: -190, h: 460, base: "#66786f" },
    butterflies: [[-380, 75, 20, "#ffb347"], [300, 150, -450, "#8fd3ff"], [-950, 140, -430, "#ff9ecb"], [880, 80, 30, "#fff176"]],
  },
  waters: [{ x0: 330, x1: 790, z0: -60, z1: 150, level: 0 }], water: "#8ccfd4",
  tint: { day: "#ffffff", evening: "#ffc59a", night: "#56669f" },
  glows: [],
  motes: { n: 170, color: "#fff0a0", y: [20, 300], z: [-600, 140] },
};
