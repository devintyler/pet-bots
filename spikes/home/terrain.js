// From a scene's data (2 or 3 lanes, plus the connectors between them) make the walk map and the ground.
// A lane: { y, z, front, back, wiggle } - height, centre depth, the flat ground's two edges, how much the path meanders in depth.
// A lane with { from, to } is a short raised area (a platform or ledge); the scene draws it, and it gets no ground of its own.
// A connector between lane i and i+1: { from: [lane, x], to: [lane, x], type: "ramp" | "stairs" | "hop" }.
// A spur leaves a lane toward something: { from: [lane, x], pts: [[x, y, z], ...] }.
import { poly } from "./greybox.js";

export function laneZ(lane, x) { return lane.z + (lane.wiggle || 0) * Math.sin(x / 190 + (lane.phase || 0)); }

// An open patch: an ellipse { lane, cx, cz, rx, rz } on one tier where creatures roam freely. It is convex, so a straight
// line between two points inside it stays inside. `margin` shrinks it (or grows it, if negative).
export function inPatch(p, x, z, margin = 0) { return ((x - p.cx) / (p.rx - margin)) ** 2 + ((z - p.cz) / (p.rz - margin)) ** 2 <= 1; }

export function buildWalk({ lanes, connectors, spurs = {}, zones, dips = [], patches = [], x0, x1 }) {
  const ends = lanes.map(l => [l.from ?? x0 + 50, l.to ?? x1 - 50]);
  const xs = ends.map(e => new Set(e));
  ends.forEach(([a, b], i) => { for (let x = a; x < b; x += 150) xs[i].add(x); });
  for (const c of connectors) { xs[c.from[0]].add(c.from[1]); xs[c.to[0]].add(c.to[1]); }
  for (const s of Object.values(spurs)) xs[s.from[0]].add(s.from[1]);
  for (const z of zones) if (z.lane !== undefined) xs[z.lane].add(z.x);
  for (const d of dips) for (const x of [d.x0, d.x0 + 60, d.x1 - 60, d.x1]) xs[d.lane].add(x);
  for (const p of patches) {          // a path point near each end of the stretch of lane inside the patch: in and out happens there
    const inside = []; for (let x = p.cx - p.rx; x <= p.cx + p.rx; x += 4) if (inPatch(p, x, laneZ(lanes[p.lane], x), 4)) inside.push(Math.round(x));
    if (inside.length) { xs[p.lane].add(inside[0]); xs[p.lane].add(inside[inside.length - 1]); }
  }
  const paths = {}, sorted = xs.map(s => [...s].sort((a, b) => a - b));
  const yAt = (i, x) => { let y = lanes[i].y; for (const d of dips) if (d.lane === i && x > d.x0 && x < d.x1) y -= d.depth * Math.min(1, (x - d.x0) / 60, (d.x1 - x) / 60); return y; };
  const point = (i, x) => [x, yAt(i, x), laneZ(lanes[i], x)];
  lanes.forEach((_, i) => paths["L" + i] = sorted[i].map(x => point(i, x)));
  const id = (i, x) => "L" + i + "@" + sorted[i].indexOf(x);
  const links = [];
  connectors.forEach((c, k) => {
    const [i, xa] = c.from, [j, xb] = c.to;
    if (c.type === "hop") { links.push([id(i, xa), id(j, xb), "hop", c.oneway ? "oneway" : undefined]); return; }
    const a = point(i, xa), b = point(j, xb), lo = lanes[i], hi = lanes[j];
    if (lanes[j].from !== undefined) { paths["C" + k] = [a, b]; return; }             // a ladder or steps straight up to a platform
    // two extra points where the ground bends, so feet stay on the slope (or stairs) instead of cutting through it
    const za = c.type === "stairs" ? lo.back + 75 : lo.back, zb = c.type === "stairs" ? hi.front - 12 : hi.front;
    const at = (z, y) => [a[0] + (b[0] - a[0]) * (a[2] - z) / (a[2] - b[2]), y, z];
    paths["C" + k] = [a, at(za, lo.y), at(zb, hi.y), b];
  });
  for (const [name, s] of Object.entries(spurs)) paths[name] = [point(...s.from), ...s.pts];
  return {
    paths, links,
    patches: patches.map(p => ({ ...p, ground: (x) => yAt(p.lane, x),
      gates: paths["L" + p.lane].flatMap((q, i) => inPatch(p, q[0], q[2]) ? ["L" + p.lane + "@" + i] : []) })),
    zones: zones.map(z => ({ ...z, at: z.lane !== undefined ? id(z.lane, z.x) : z.spur + "@" + (paths[z.spur].length - 1) })),
  };
}

// flat ground per lane and the slope (or cliff, when the two edges share a depth) up to the next one
const mix = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

export const APRON = 100;
export function buildTerrain(all, colors, { face, x = 5200, sort = -790 }) {
  const lanes = all.filter(l => l.from === undefined);
  const quad = (z0, y0, z1, y1, c) => poly([[-x, y0, z0], [x, y0, z0], [x, y1, z1], [-x, y1, z1]], c);
  const out = [];
  const add = (shapes, s) => out.push({ x: 0, y: 0, z: 0, sort: s, shapes, terrain: true });
  for (let i = lanes.length - 1, k = 0; i >= 0; i--) {
    const l = lanes[i], c = colors[i];
    add([quad(l.front, l.y, l.back, l.y, c[0]), quad(l.front + (i ? 0 : APRON), l.y, l.front + (i ? -14 : APRON - 14), l.y, c[1])], sort + k++);
    if (i > 0) { // the rise between two tiers, in bands from the lower ground's colour to the face colour, so it reads as a slope
      const below = lanes[i - 1], N = 6;
      add(Array.from({ length: N }, (_, j) => { const u = j / N, v = (j + 1) / N, at = t => [below.back + (l.front - below.back) * t, below.y + (l.y - below.y) * t];
        return quad(...at(u), ...at(v), mix(colors[i - 1][0], face[i - 1], v)); }), sort + k++);
    }
  }
  // Past the front lane the ground runs on toward the camera (follow mode can look that far down), then the soil cut.
  const f = lanes[0], edge = f.front + APRON;
  add([quad(edge, f.y, f.front - 1, f.y, colors[0][0])], sort + 8);
  add([quad(edge, f.y - 1400, edge, f.y, colors.cut[0]), quad(edge + 0.5, f.y - 30, edge + 0.5, f.y, colors.cut[1]), quad(edge + 1, f.y - 7, edge + 1, f.y + 1, colors.cut[2])], sort + 9);
  return out;
}
