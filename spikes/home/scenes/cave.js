// CRYSTAL CAVE. Two tiers. Lower: egg nest, a mushroom garden (play), the stream with an arched bridge (or a ford in
// front of it), shop, a second nook. Upper (y 118): portal arch, sleeping nook, shelf, gift pedestal, farewell tunnel.
// Up and down: stairs at both ends, a one-way drop off a ledge, and two hops up a giant mushroom.
import { poly, rect, ell, dome, prop, flat, rock, tuft, crystal, mushroom, ribbon, rng } from "../greybox.js";

const UP = 118;
const paths = {
  low_w:  [[-1070, 0, 50], [-850, 0, 30], [-640, 0, 45], [-430, 0, 25], [-240, 0, 50], [-90, 0, 20], [50, 0, 0], [110, 0, -30]],
  bridge: [[110, 0, -30], [145, 22, -40], [200, 34, -40], [255, 22, -40], [290, 0, -30]],
  ford:   [[50, 0, 0], [96, 0, 82], [142, -26, 90], [252, -26, 90], [304, 0, 82], [360, 0, 45]],
  low_e:  [[290, 0, -30], [360, 0, 45], [520, 0, 30], [680, 0, 55], [850, 0, 35], [1070, 0, 45]],
  up_w:   [[-1060, UP, -250], [-880, UP, -235], [-700, UP, -240], [-520, UP, -225], [-330, UP, -245], [-150, UP, -225], [40, UP, -240], [120, UP, -235]],
  up_e:   [[280, UP, -235], [420, UP, -240], [600, UP, -225], [780, UP, -245], [940, UP, -235], [1070, UP, -245]],
  stair_w: [[-640, 0, 45], [-600, 8, -30], [-520, UP, -180], [-520, UP, -225]],
  stair_e: [[850, 0, 35], [815, 8, -30], [770, UP, -185], [780, UP, -245]],
  cap:    [[-90, 58, -95]],
  nook:   [[-330, UP, -245], [-330, UP + 4, -305]],
  nook2:  [[850, 0, 35], [930, 3, -100]],
};
const links = [
  ["low_e@0", "low_e@1", "walk"],
  ["up_w@5", "low_w@4", "hop", "oneway"],                     // drop off the ledge
  ["low_w@5", "cap@0", "hop"], ["cap@0", "up_w@5", "hop"],    // up (or down) by the mushroom
  ["up_w@7", "up_e@0", "hop"],                                // over the waterfall gap
];
const zones = [
  { id: "portal", type: "portal", label: "portal (to the pocket)", at: "up_w@0", w: 110 },
  { id: "nook", type: "sleep", label: "sleep: moss nook", at: "nook@1", w: 110 },
  { id: "nest", type: "roost", label: "roost: egg nest", at: "low_w@1", w: 90 },
  { id: "mush", type: "play", label: "play: mushroom garden", at: "low_w@3", w: 150 },
  { id: "stream", type: "water", label: "water: stream ford", at: "ford@3", w: 180 },
  { id: "bridgetop", type: "play", label: "play: bridge", at: "bridge@2", w: 130 },
  { id: "shelf", type: "shelf", label: "display shelf", at: "up_w@6", w: 100 },
  { id: "shop", type: "shop", label: "shop", at: "low_e@3", w: 130 },
  { id: "nook2", type: "sleep", label: "sleep: low nook", at: "nook2@1", w: 100 },
  { id: "gift", type: "gift", label: "gift pedestal", at: "up_e@2", w: 90 },
  { id: "farewell", type: "farewell", label: "farewell tunnel", at: "up_e@5", w: 100 },
  { id: "crystals", type: "play", label: "play: crystal corner", at: "low_e@5", w: 110 },
];

const props = [];
const add = (...p) => props.push(...p);
const r = rng(9);
const STONE = ["#5d5076", "#736490", "#8e7ca6"], BLUE = ["#6fc4f0", "#a8e4ff"], PINK = ["#b98af0", "#ddc0ff"], AMBER = ["#f0ac5c", "#ffd394"];

// ---- back wall, far pillars, the big crystal
add(prop(0, 0, -1100, [rect(-6000, -1500, 12000, 7000, "#2f2848")]));
const arch = (x, z, w, h, c) => prop(x, 0, z, [dome(0, h, w, w * 0.7, c), rect(-w, -100, w * 2, h + 100, c)]);
for (let x = -1500; x <= 1500; x += 420) add(arch(x + r() * 120, -900, 110 + r() * 50, 220 + r() * 90, "#43385f"));
add(crystal(20, 60, -620, 330, ["#cfd8ff", "#f4f0ff"]), crystal(-140, 50, -600, 170, PINK), crystal(180, 50, -590, 150, BLUE));
for (let x = -1350; x <= 1350; x += 300) add(prop(x + r() * 90, 0, -520, [poly([[-90, -100], [-45, 120], [-60, 260], [-110, 700], [90, 700], [40, 250], [55, 120], [110, -100]], "#4f4370")]));
const hang = (x, z, w, h, c, extra) => prop(x, 0, z, [poly([[-w, 900], [w, 900], [w * 0.5, h + 60], [0, h], [-w * 0.4, h + 80]], c)], extra);
for (let x = -1250; x <= 1250; x += 140) add(hang(x + r() * 80, -450 - r() * 60, 30 + r() * 30, 300 + r() * 90, "#594b7a"));
for (let x = -1100; x <= 1100; x += 320) add(prop(x + r() * 100, 340 + r() * 60, -440, [poly([[0, -46], [13, -12], [8, 24], [-9, 24], [-13, -10]], BLUE[0]), poly([[0, -46], [13, -12], [8, 24], [0, 24]], BLUE[1])]));

// ---- tiers: upper shelf, its cliff face, lower floor, the front cut
add(flat(UP, -430, [rect(-1800, -430, 3600, 250, "#80708f")]));
add(prop(0, 0, -180, [rect(-1800, -4, 3600, UP + 4, "#5c4c72"), rect(-1800, UP - 14, 3600, 14, "#76937a"), ...Array.from({ length: 46 }, (_, i) => ell(-1750 + i * 77, 20 + (i * 37 % 70), 26, 11, "#66557d"))], { sort: -429 }));
add(flat(0, -428, [rect(-1800, -180, 3600, 340, "#9a8598")]));
add(prop(0, 0, 190, [rect(-1800, -1500, 3600, 1500, "#41345a"), rect(-1800, -22, 3600, 22, "#554770"), rect(-1800, -5, 3600, 7, "#6f8c70")], { sort: 900 }));
for (const k of ["low_w", "low_e"]) add(ribbon(paths[k], 24, "#b9a08c", 0.3, -415));
add(ribbon(paths.up_w, 20, "#a593a8", UP + 0.3, -416), ribbon(paths.up_e, 20, "#a593a8", UP + 0.3, -416));

// ---- the stream: falls off the upper shelf, runs to the front edge
add(prop(200, 0, -179, [rect(-48, 0, 96, UP, "#7fc6e8"), rect(-30, 0, 14, UP, "#c4ecfb"), rect(10, 0, 8, UP, "#c4ecfb")], { sort: -413 }));
add(flat(UP + 0.8, -414, [rect(150, -430, 100, 252, "#5aa7d4")]));
add(flat(0.6, -412, [poly([[150, -180], [250, -180], [262, -60], [300, 40], [318, 190], [88, 190], [112, 40], [140, -60]], "#5aa7d4"), poly([[175, -180], [225, -180], [240, -30], [262, 80], [270, 190], [160, 190], [165, 60], [172, -40]], "#4a8fc0"), ell(200, -165, 55, 16, "#d6f3ff")]));
add(prop(200, 0, 190.5, [rect(-112, -1500, 230, 1500, "#5aa7d4"), rect(-60, -900, 18, 900, "#8fd0ee")], { sort: 901 }));

// ---- bridge: deck and back rail behind a walker, front rail in front
const archPts = (x0, x1, y, rise, n = 14) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y + Math.sin(Math.PI * i / n) * rise]);
const band = (lo, hi, c) => poly([...lo, ...hi.slice().reverse()], c);
const posts = (y0, rise, h) => [0, 0.25, 0.5, 0.75, 1].map(u => rect(118 + 164 * u - 4, y0 + Math.sin(Math.PI * u) * rise - 4, 8, h + 4, "#7d5236"));
add(prop(0, 0, -68, [band(archPts(105, 295, -12, 36), archPts(105, 295, 3, 37), "#8c5f3c"), ...posts(0, 34, 34), band(archPts(118, 282, 30, 34), archPts(118, 282, 37, 34), "#a5744a")], { sort: -75 }));
add(flat(0.9, -74.9, [rect(106, -68, 188, 8, "#6e4a30")]));
add(prop(0, 0, -12, [band(archPts(105, 295, -14, 30), archPts(105, 295, -2, 36), "#a5744a"), ...posts(-2, 34, 18), band(archPts(118, 282, 13, 34), archPts(118, 282, 20, 34), "#c08d5c")], { sort: -10, occluder: true }));

// ---- stairs: treads and risers in front of the cliff, rail posts on the outer side
for (const k of ["stair_w", "stair_e"]) {
  const [, a, b] = paths[k], n = 7;
  for (let i = 0; i < n; i++) {
    const u = (i + 1) / n, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u, y = a[1] + (b[1] - a[1]) * u;
    add(prop(x, 0, z, [rect(-58, -4, 116, y + 4, "#77667f"), rect(-58, y - 9, 116, 9, "#b4a0ae")], { sort: -300 + i * -1 }));
  }
  const side = k === "stair_w" ? -1 : 1;
  for (let i = 0; i <= 3; i++) { const u = i / 3, x = a[0] + (b[0] - a[0]) * u + side * 66, z = a[2] + (b[2] - a[2]) * u, y = a[1] + (b[1] - a[1]) * u; const dx = (b[0] - a[0]) / 3, dy = (b[1] - a[1]) / 3, rail = i < 3 ? [poly([[0, 28], [dx, dy + 28], [dx, dy + 35], [0, 35]], "#8c5f3c")] : [];
    add(prop(x, y, z, [rect(-4, -y, 8, y + 34, "#7d5236"), ...rail, ell(0, 36, 6, 6, "#a5744a")], { occluder: true })); }
}

// ---- the hop mushroom, the drop ledge
add(prop(-90, 0, -105, [rect(-13, -4, 26, 58, "#e8dcc4"), rect(2, -4, 11, 58, "#c9b9a0"), dome(0, 34, 52, 24, "#c77ad8"), ell(0, 54, 46, 7, "#dc9aea")], { sort: -110 }));
add(prop(-150, 0, -181, [poly([[-46, UP], [46, UP], [20, UP - 34], [-20, UP - 30]], "#8e7ca6")], { sort: -405 }));

// ---- nooks: dark mouth behind the sleeper, a low lip of rock in front
function nook(x, y, z) {
  add(prop(x, y, z - 38, [dome(0, 56, 94, 82, "#6a5a86"), rect(-94, -4, 188, 61, "#6a5a86"), dome(0, 50, 62, 58, "#241d38"), rect(-62, -4, 124, 55, "#241d38"), ell(0, 7, 52, 11, "#5e8a5c"), rect(-84, 60, 8, 20, "#7d5236"), ell(-80, 58, 10, 12, "#ffc870")], { sort: z - 38 }));
  add(prop(x, y, z + 22, [dome(-66, -4, 34, 24, STONE[2]), dome(66, -4, 34, 20, STONE[2]), dome(0, -4, 40, 11, STONE[1])], { occluder: true }));
}
nook(-330, UP + 4, -305); nook(930, 3, -100);

// ---- portal, shelf, gift, farewell, shop, nest
add(prop(-1065, UP, -290, [dome(0, 80, 66, 66, "#7fd8f0"), rect(-66, -4, 132, 85, "#7fd8f0"), dome(0, 76, 46, 48, "#d8fbff"), rect(-46, -4, 92, 81, "#d8fbff"), crystal(0, 0, 0, 1, BLUE).shapes[0]]));
add(crystal(-1140, UP, -270, 120, BLUE), crystal(-985, UP, -285, 90, BLUE));
add(prop(40, UP, -300, [rect(-60, 30, 120, 9, "#a593a8"), rect(-60, 72, 120, 9, "#a593a8"), rect(-52, -4, 9, 84, "#77667f"), rect(43, -4, 9, 84, "#77667f"), ell(-26, 47, 9, 9, "#f0ac5c"), ell(6, 48, 8, 11, "#8fe0d0"), ell(30, 46, 8, 8, "#e88aa0"), ell(-10, 89, 10, 9, "#ddc0ff")]));
add(prop(600, UP, -270, [rect(-24, -4, 48, 34, "#77667f"), rect(-34, 28, 68, 9, "#c3b0c0"), rect(-13, 37, 26, 22, "#b98af0"), rect(-3, 37, 6, 22, "#ffe49a"), ell(0, 62, 9, 5, "#ffe49a")]));
add(prop(1085, UP, -280, [dome(0, 70, 74, 80, "#8e7ca6"), rect(-74, -4, 148, 75, "#8e7ca6"), dome(0, 66, 52, 58, "#ffe9b8"), rect(-52, -4, 104, 71, "#ffe9b8")]));
add(prop(690, 0, -95, [rect(-70, -4, 12, 112, "#7d5236"), rect(58, -4, 12, 112, "#7d5236"), poly([[-86, 92], [86, 92], [64, 134], [-64, 134]], "#c96a78"), poly([[-30, 92], [30, 92], [22, 134], [-22, 134]], "#f0d0a0"), rect(-60, -4, 120, 34, "#a5744a"), rect(-64, 30, 128, 8, "#c08d5c"), ell(-30, 46, 9, 9, "#6fc4f0"), ell(0, 47, 8, 10, "#f0ac5c"), ell(28, 45, 8, 8, "#8fd080")]));
add(prop(-850, 0, -35, [ell(0, 11, 48, 18, "#8a6a3c"), ell(0, 16, 36, 10, "#5f4628"), ell(-12, 22, 10, 13, "#f4ecd8"), ell(10, 23, 11, 14, "#e6d8ff"), ell(0, 6, 48, 8, "#a3814c", 1, Math.PI, Math.PI * 2)]));

// ---- garden, scattered crystals, front occluders
add(mushroom(-500, 0, -70, 80, "#5cc8e8"), mushroom(-440, 0, -100, 52, "#f09a5c"), mushroom(-385, 0, -55, 38, "#e8e4f4"), mushroom(-470, 0, 90, 34, "#5cc8e8", { occluder: true }));
for (const [x, y, z, s, c] of [[-740, 0, -130, 90, AMBER], [-20, 0, -140, 60, BLUE], [420, 0, -130, 110, PINK], [1040, 0, -100, 130, BLUE], [-1010, 0, -110, 100, PINK], [-820, UP, -330, 80, AMBER], [-160, UP, -340, 100, BLUE], [360, UP, -320, 70, PINK], [880, UP, -330, 95, AMBER]]) add(crystal(x, y, z, s, c));
for (let x = -1100; x <= 1100; x += 150) add(rock(x + r() * 60, UP, -390, 90 + r() * 60, 40 + r() * 40, STONE));
for (const x of [-960, -700, -310, 60, 480, 800, 1000]) add(rock(x, 0, 122 + r() * 18, 90 + r() * 50, 30 + r() * 20, ["#45385e", "#57487a", "#6c5a90"], { occluder: true }));
for (const [x, s, c] of [[-1040, 84, BLUE], [-590, 56, PINK], [380, 62, BLUE], [930, 78, AMBER]]) add(crystal(x, 0, 135, s, c, { occluder: true }));
for (let i = 0; i < 30; i++) { const x = -1100 + r() * 2200; if (x > 60 && x < 340) continue; add(tuft(x, 0, -150 + r() * 290, 20, 9 + r() * 8, ["#5e8a5c", "#74a46c"], { occluder: true })); }
// stalagmite columns standing in front of the lower walk, and hanging rock very close to the camera
for (const x of [-750, -200, 600]) add(prop(x, 0, 105, [poly([[-28, -6], [28, -6], [10, 50], [3, 84], [-7, 54]], "#5d5076"), poly([[2, -6], [28, -6], [10, 50], [3, 84]], "#4b3f66")], { occluder: true }));
for (const x of [-870, -180, 520, 1010]) add(hang(x, 200, 45 + r() * 30, 270 + r() * 40, "#2b2342", { sort: 950, occluder: true }));

export default {
  id: "cave", name: "Crystal cave", x0: -1125, x1: 1125, paths, links, zones, props,
  water: "#8fd4f4",
  tint: { day: "#f4efff", evening: "#d8b8d8", night: "#6c68a8" },
  glows: [[20, 230, -610, 420, "#d8d0ff"], [-1065, UP + 60, -285, 150, "#8fe3f8"], [1085, UP + 60, -275, 140, "#ffe0a0"], [-410, UP + 62, -340, 60, "#ffc870"], [850, 61, -135, 60, "#ffc870"],
    [-500, 60, -70, 90, "#5cc8e8"], [420, 50, -130, 90, "#c89af0"], [1040, 60, -100, 110, "#8fd8ff"], [-740, 40, -130, 80, "#ffb860"], [-160, UP + 40, -340, 90, "#8fd8ff"], [880, UP + 40, -330, 80, "#ffb860"], [-1040, 40, 135, 80, "#8fd8ff"]],
  motes: { n: 110, color: "#bfe4ff", y: [10, 280], z: [-330, 120] },
};
