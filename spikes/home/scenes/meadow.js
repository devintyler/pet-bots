// MEADOW. Left to right: portal ring, shop hut, the hollow tree (sleep) with the egg nest, a flower play patch behind a
// fallen log, the pond (waded through, or walked around on the bank behind), gift stone, farewell signpost.
// Two lines of walking: "main" in front (y 0) and "back" on a low bank (y 28), joined by ramps, steps and two hop points.
import { poly, rect, ell, dome, prop, flat, rock, tuft, flowers, ribbon, rng } from "../greybox.js";

const BANK = 62;
const paths = {
  main:  [[-1070, 0, 40], [-900, 0, 55], [-690, 0, 35], [-520, 0, 60], [-330, 0, 40], [-120, 0, 55], [60, 0, 35], [200, 0, 40], [300, 0, 20]],
  pond:  [[300, 0, 20], [370, -18, 10], [470, -30, 20], [580, -30, -10], [680, -18, 0], [760, 0, 25]],
  east:  [[760, 0, 25], [880, 0, 50], [980, 0, 30], [1070, 0, 40]],
  back:  [[-860, BANK, -160], [-660, BANK, -150], [-480, BANK, -140], [-330, BANK, -135], [-160, BANK, -150], [0, BANK, -140], [190, BANK, -165], [330, BANK, -175], [520, BANK, -185], [700, BANK, -170], [870, BANK, -140]],
  hollow: [[-330, BANK, -135], [-335, BANK + 4, -215]],
  jetty: [[520, BANK, -185], [525, BANK - 8, -105]],
};
const links = [
  ["main@0", "back@0", "ramp"], ["main@4", "back@3", "steps"], ["main@6", "back@5", "hop"], ["main@8", "back@7", "ramp"], ["back@10", "east@1", "ramp"],
  ["jetty@1", "pond@3", "hop"],            // splash down off the jetty (and back up)
];
const zones = [
  { id: "portal", type: "portal", label: "portal (to the pocket)", at: "main@0", w: 120 },
  { id: "shop", type: "shop", label: "shop", at: "back@1", w: 130 },
  { id: "hollow", type: "sleep", label: "sleep: hollow tree", at: "hollow@1", w: 100 },
  { id: "nest", type: "roost", label: "roost: egg nest", at: "back@4", w: 90 },
  { id: "flowers", type: "play", label: "play: flower patch", at: "main@5", w: 150 },
  { id: "shelf", type: "shelf", label: "display shelf", at: "back@6", w: 100 },
  { id: "pond", type: "water", label: "water: pond", at: "pond@2", w: 300 },
  { id: "jettyspot", type: "play", label: "play: jetty", at: "jetty@1", w: 80 },
  { id: "gift", type: "gift", label: "gift stone", at: "east@2", w: 90 },
  { id: "bank", type: "sleep", label: "sleep: sunny bank", at: "back@10", w: 100 },
  { id: "farewell", type: "farewell", label: "farewell spot", at: "east@3", w: 90 },
];

const props = [];
const add = (...p) => props.push(...p);
const r = rng(5);

// ---- sky, far hills, mid forest (real depth, so they parallax by themselves)
const hill = (z, base, amp, f, ph, col) => { const pts = [[-3200, -200]]; for (let x = -3200; x <= 3200; x += 80) pts.push([x, base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph * 2) * amp * 0.35]); pts.push([3200, -200]); return prop(0, 0, z, [poly(pts, col)]); };
add(prop(0, 0, -1500, [rect(-6000, -600, 12000, 700, "#d9ecd2"), rect(-6000, 100, 12000, 180, "#c4e3ee"), rect(-6000, 280, 12000, 220, "#a9d3ee"), rect(-6000, 500, 12000, 6000, "#93c2e8")]));
add(hill(-1100, 190, 60, 0.0031, 1, "#a8c9b8"), hill(-800, 120, 45, 0.0047, 4, "#86b597"), hill(-520, 70, 26, 0.008, 2, "#669a72"));
const pine = (x, z, s, c) => prop(x, 20, z, [rect(-7 * s, -20, 14 * s, 60 * s, "#6b5340"), poly([[-60 * s, 25 * s], [60 * s, 25 * s], [0, 140 * s]], c[0]), poly([[-48 * s, 80 * s], [48 * s, 80 * s], [0, 185 * s]], c[1]), poly([[-34 * s, 135 * s], [34 * s, 135 * s], [0, 225 * s]], c[2])]);
for (let x = -1500; x <= 1500; x += 190) if (x < 250 || x > 800) add(pine(x + r() * 90, -430 - r() * 80, 0.9 + r() * 0.5, ["#4c8062", "#569070", "#62a07c"]));

// ---- the ground: low meadow, the raised bank behind, the soil cut along the front edge
add(flat(0, -420, [rect(-1800, -110, 3600, 300, "#8cbb5c")]));
add(prop(0, 0, -110, [rect(-1800, -4, 3600, BANK + 4, "#7a9c4c"), rect(-1800, -4, 3600, 9, "#66854a")], { sort: -419 }));
add(flat(BANK, -418, [rect(-1800, -420, 3600, 310, "#9cc766")]));
add(prop(0, 0, 190, [rect(-1800, -1500, 3600, 1500, "#8a6444"), rect(-1800, -26, 3600, 26, "#9d7550"), rect(-1800, -6, 3600, 8, "#7fae54")], { sort: 900 }));
for (const k of ["main", "east", "back"]) add(ribbon(paths[k], 24, "#d6bd8a", k === "back" ? BANK + 0.3 : 0.3, -415));
add(ribbon(paths.hollow, 18, "#c9ad7c", BANK + 0.4, -414));

// ---- pond: basin, water, lily pads, jetty
add(flat(0.6, -410, [ell(530, -5, 245, 95, "#d9c690", 1, 0, Math.PI * 2, 40), ell(530, -5, 225, 82, "#4fa9c4", 1, 0, Math.PI * 2, 40), ell(550, -20, 160, 52, "#3b8fb0"), ell(430, 35, 26, 11, "#5fa04e"), ell(640, 45, 20, 9, "#5fa04e"), ell(630, -55, 24, 10, "#6fb45c")]));
add(prop(522, 0, -135, [rect(-44, BANK - 14, 88, 9, "#a9804f"), rect(-40, -6, 8, BANK - 4, "#7d5a38"), rect(32, -6, 8, BANK - 4, "#7d5a38")], { sort: -200 }));
add(flat(BANK - 7.5, -199, [rect(484, -190, 80, 100, "#b98f5c"), rect(484, -168, 80, 4, "#96703f"), rect(484, -143, 80, 4, "#96703f"), rect(484, -118, 80, 4, "#96703f")]));
const reeds = (x, z, s) => prop(x, 0, z, [-2, -1, 0, 1, 2].flatMap(i => [rect(i * 9 * s - 1.5, -3, 3, (55 - Math.abs(i) * 9) * s, "#5c8b40"), ell(i * 9 * s, (55 - Math.abs(i) * 9) * s, 4 * s, 11 * s, "#7a5232")]), { occluder: true });
add(reeds(350, 62, 0.9), reeds(718, 66, 1.05), reeds(748, -75, 0.8), reeds(300, -70, 0.7));
add(rock(322, 0, 70, 70, 24, ["#7d8187", "#9aa0a4", "#b9bfc0"], { occluder: true }), rock(775, 0, -45, 90, 40, ["#7d8187", "#9aa0a4", "#b9bfc0"]));

// ---- the hollow tree: trunk and dark hollow behind the sleeper, root lip in front of it
add(prop(-335, BANK, -250, [
  poly([[-150, -4], [-100, 60], [-92, 170], [-190, 255], [-130, 265], [-40, 205], [-30, 340], [40, 340], [50, 210], [150, 270], [200, 255], [95, 170], [100, 60], [155, -4]], "#7b5639"),
  poly([[20, -4], [100, -4], [155, -4], [100, 60], [95, 170], [150, 240], [50, 190], [40, 340], [20, 340]], "#6a4930"),
  dome(0, 62, 66, 62, "#3a2a25"), rect(-66, -4, 132, 67, "#3a2a25"), dome(0, 40, 44, 44, "#4a342c"), ell(-30, 92, 7, 9, "#ffd97a"), ell(32, 84, 7, 9, "#ffd97a"),
  ell(0, 8, 52, 12, "#7e9c48")], { sort: -240 }));
add(prop(-335, BANK, -196, [poly([[-135, -6], [-78, 26], [-58, 12], [-46, -6]], "#8a6342"), poly([[46, -6], [60, 14], [84, 30], [140, -6]], "#8a6342"), dome(0, -6, 58, 30, "#6f8c40"), dome(-22, -6, 26, 26, "#7e9c48")], { sort: -196, occluder: true }));
const leaves = (cx, cy, z, rx, ry, col) => prop(cx, 0, z, [ell(0, cy, rx, ry, col[0]), ell(-rx * 0.18, cy + ry * 0.2, rx * 0.7, ry * 0.68, col[1]), ell(-rx * 0.28, cy + ry * 0.38, rx * 0.34, ry * 0.34, col[2])], { sort: -238 });
add(leaves(-500, 318, -250, 160, 92, ["#4d8a46", "#63a552", "#86c062"]), leaves(-170, 326, -250, 175, 96, ["#4d8a46", "#63a552", "#86c062"]), leaves(-335, 372, -250, 180, 90, ["#57954a", "#6fb056", "#93c968"]));

// ---- shop hut, nest, shelf stump
add(prop(-690, BANK, -215, [rect(-62, -4, 124, 82, "#b59a6c"), rect(20, -4, 42, 82, "#a1875e"), dome(0, 68, 92, 66, "#5f8f48"), dome(-14, 82, 58, 44, "#77a857"), rect(-20, -4, 40, 50, "#6b4a30"), dome(0, 45, 20, 18, "#6b4a30"), ell(38, 44, 13, 13, "#ffe49a")]));
add(prop(-610, BANK, -190, [rect(-30, -4, 60, 26, "#8b6540"), rect(-36, 22, 72, 7, "#a87d50"), ell(-16, 36, 9, 9, "#e2685c"), ell(4, 37, 8, 10, "#f0c04c"), ell(21, 35, 8, 8, "#8a78d0")]));
add(prop(-160, BANK, -185, [ell(0, 10, 46, 17, "#8a6a3c"), ell(0, 15, 34, 9, "#5f4628"), ell(-13, 21, 10, 13, "#f4ecd8"), ell(8, 22, 11, 14, "#dbeaf0"), ell(0, 5, 46, 8, "#a3814c", 1, Math.PI, Math.PI * 2)]));
add(prop(195, BANK, -210, [rect(-42, -4, 84, 108, "#8a6543"), rect(10, -4, 32, 108, "#775536"), ell(0, 104, 42, 12, "#c7a270"), rect(-34, 26, 68, 30, "#4c3526"), rect(-34, 66, 68, 28, "#4c3526"), ell(-16, 34, 9, 8, "#f0c04c"), ell(14, 35, 7, 10, "#8fd0e0"), ell(-2, 74, 10, 8, "#e88aa0"), rect(14, 68, 12, 14, "#b0b7bd")]));

// ---- play patch with the fallen log in front of it, gift stone, farewell post, portal ring
add(flowers(-60, 0, -20, 90, "#ffb3c1"), flowers(-200, 0, 5, 70, "#ffffff"), flowers(-100, BANK, -215, 80, "#c9a6ff"), flowers(30, 0, 105, 70, "#ffd86b", { occluder: true }));
add(prop(-150, 0, 92, [rect(-78, -4, 156, 34, "#8a6240"), rect(-78, 18, 156, 12, "#a47a4f"), ell(-78, 13, 13, 17, "#c9a271"), ell(-78, 13, 7, 9, "#a47a4f"), ell(78, 13, 13, 17, "#76532f"), ell(20, 30, 16, 5, "#6f9e45")], { occluder: true }));
add(prop(980, 0, 5, [ell(0, 6, 46, 14, "#9aa0a4"), ell(0, 11, 38, 9, "#c3c8ca"), rect(-12, 14, 24, 20, "#e2685c"), rect(-3, 14, 6, 20, "#ffe49a"), ell(-6, 37, 6, 4, "#ffe49a"), ell(6, 37, 6, 4, "#ffe49a")]));
add(prop(1095, 0, -10, [rect(-4, -4, 8, 92, "#7d5a38"), poly([[-34, 62], [30, 62], [44, 75], [30, 88], [-34, 88]], "#b98f5c"), ell(0, 92, 9, 9, "#ffe49a")]));
add(prop(-1075, 0, -5, [ell(0, 75, 58, 82, "#cfd8d4"), ell(0, 75, 44, 68, "#8fe3e8"), ell(0, 75, 28, 46, "#d8fbff"), rect(-70, -6, 140, 18, "#8d9398")]));
for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; add(prop(-1070 + Math.cos(a) * 70, 0, 40 + Math.sin(a) * 34, [rect(-4, -3, 8, 14, "#e8dcc4"), dome(0, 9, 11, 9, "#e2685c")])); }

// ---- scatter: bushes behind, tufts and rocks, and the big foreground plants that pass in front
for (let x = -1150; x <= 1150; x += 165) if (Math.abs(x + 335) > 190 && Math.abs(x - 530) > 270 && Math.abs(x + 690) > 100) add(rock(x + r() * 60, BANK, -270 - r() * 40, 120 + r() * 60, 55 + r() * 25, ["#4f8a48", "#62a052", "#80b862"]));
for (let i = 0; i < 70; i++) { const x = -1150 + r() * 2300, z = -100 + r() * 250; if (x > 280 && x < 790 && z < 100 && z > -100) continue; add(tuft(x, 0, z, 22, 10 + r() * 9, ["#5f9440", "#72a84c"], { occluder: true })); }
for (const x of [-960, -610, -255, 130, 250, 850, 1020]) add(tuft(x, 0, 125 + r() * 20, 90, 48 + r() * 22, ["#4a7f3a", "#3d6d33", "#5a9246"], { occluder: true }));
for (const x of [-790, -420, 190, 915]) add(rock(x, 0, 120, 100 + r() * 40, 30 + r() * 14, ["#6f7479", "#8b9196", "#adb3b5"], { occluder: true }), flowers(x + 55, 0, 135, 50, "#8fa8ff", { occluder: true }));
for (const x of [-1118, 1128]) add(prop(x, 0, 215, [rect(-11, -700, 22, 1100, "#5a4030"), ell(0, 400, 120, 80, "#356e3a"), ell(-30, 425, 76, 48, "#478446")], { sort: 950, occluder: true }));

export default {
  id: "meadow", name: "Meadow", x0: -1125, x1: 1125, paths, links, zones, props,
  water: "#7fc9de",
  tint: { day: "#ffffff", evening: "#ffc59a", night: "#56669f" },
  glows: [[-365, 120, -235, 60, "#ffd97a"], [-303, 112, -235, 60, "#ffd97a"], [-652, 72, -210, 55, "#ffe49a"], [1095, 92, -10, 55, "#ffe49a"], [-1075, 75, -5, 130, "#8fe3e8"]],
  motes: { n: 140, color: "#fff0a0", y: [8, 190], z: [-220, 120] },
};
