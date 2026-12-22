// The walk map as a graph. Scene data gives named polylines ("main@3" = 4th point of main) and links between them.
export function buildGraph(scene) {
  const nodes = {}, ids = [];
  for (const [name, pts] of Object.entries(scene.paths)) pts.forEach((p, i) => { const id = name + "@" + i; nodes[id] = { id, x: p[0], y: p[1], z: p[2], out: [] }; ids.push(id); });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const edge = (a, b, type) => { if (!nodes[a] || !nodes[b]) throw new Error("bad link " + a + " " + b); nodes[a].out.push({ to: b, type, cost: dist(nodes[a], nodes[b]) + (type === "hop" ? 40 : 0) }); };
  const both = (a, b, type) => { edge(a, b, type); edge(b, a, type); };
  for (const [name, pts] of Object.entries(scene.paths)) for (let i = 0; i + 1 < pts.length; i++) both(name + "@" + i, name + "@" + (i + 1), "walk");
  for (const [a, b, type, way] of scene.links) way === "oneway" ? edge(a, b, type) : both(a, b, type);
  // points that sit on exactly the same spot in two paths are the same place
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (dist(nodes[ids[i]], nodes[ids[j]]) < 1) both(ids[i], ids[j], "walk");
  for (const [a, b] of (scene.cuts || []).flatMap(c => [c, [c[1], c[0]]])) nodes[a].out = nodes[a].out.filter(e => !(e.to === b && e.type === "walk"));   // e.g. a bridge replaces this stretch
  return nodes;
}
// Dijkstra; the map has a few dozen points, so no priority queue needed. Returns the steps after `from`: [{to, type}].
export function route(nodes, from, to) {
  const best = { [from]: 0 }, prev = {}, open = new Set([from]);
  while (open.size) {
    let u = null; for (const k of open) if (u === null || best[k] < best[u]) u = k;
    open.delete(u); if (u === to) break;
    for (const e of nodes[u].out) { const c = best[u] + e.cost; if (best[e.to] === undefined || c < best[e.to]) { best[e.to] = c; prev[e.to] = { from: u, type: e.type }; open.add(e.to); } }
  }
  if (best[to] === undefined) return null;
  const steps = []; for (let k = to; k !== from; k = prev[k].from) steps.unshift({ to: k, type: prev[k].type });
  return steps;
}
