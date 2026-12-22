// THROWAWAY SPIKE (home greybox): the two rigged creatures living in a flat-shaded home. Units are creature units.
// Everything is drawn without a depth buffer, back to front: each thing has a depth ("sort"), and a creature's sort is
// its z, so occluders and passing creatures need no special cases.
import * as THREE from "./vendor/three.module.min.js";
import jellyRig from "./creature_jelly.js";
import catRig from "./creature_cat.js";
import meadow from "./scenes/meadow.js";
import cave from "./scenes/cave.js";
import { buildGraph } from "./walkmap.js";
import { Creature, Meetings } from "./brain.js";
import { buildPaint } from "./paint.js";

const hash = new URLSearchParams(location.hash.slice(1));
addEventListener("hashchange", () => location.reload());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SCENES = { meadow, cave };
const data = SCENES[hash.get("scene") || localStorage.getItem("homeScene")] || meadow;
localStorage.setItem("homeScene", data.id);

// publish.py sets a new version each time, so a reload never mixes old files with new ones (the modules have an import map)
const V = window.__V, bust = (url) => V && !/^(data|blob):/.test(url) ? url + "?v=" + V : url;
const get = (url) => fetch(bust(url));
THREE.DefaultLoadingManager.setURLModifier(bust);                 // every texture

const ZREF = -220, FAR_DIST = 700, NEAR_DIST = 560, CAM_H = data.camH, MIN_H = 170;      // the camera, see below

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById("gl");
// antialiasing is the costliest thing on a big canvas (the mini pc's graphics drop from 60 to ~42 fps at 1080p), so big ones go without
const bigCanvas = innerWidth * innerHeight * Math.min(window.devicePixelRatio || 1, 2) ** 2 > 1.6e6;
// (the painted meadow has its own soft edges, so it goes without too)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: hash.has("aa") ? hash.get("aa") === "1" : !bigCanvas && !data.paint, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.localClippingEnabled = true;                    // for wading: the creature is cut off at the water line
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera();                // its projection is set by hand, see applyCamera()
scene.add(new THREE.AmbientLight(0xfff0e0, 2.3)); const keyL = new THREE.DirectionalLight(0xffd9a0, 1.8); keyL.position.set(55, 80, 100); scene.add(keyL);

const orderOf = (sort) => Math.floor((sort + 3000) * 10) * 1000;      // room for 1000 layers inside one depth step
const mat = (extra) => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide, ...extra });

// The two camera settings (both remembered). The owner's choice is lens 2, turn 6; lens 1 and turn 0 is the earlier view. lens: how many times farther back the
// camera is, with a field of view narrowed to match, so flat things on the ground skew that much less toward the edges.
// turn: the most (degrees) that a standing card turns toward the camera as it goes off centre (paint.js).
const setting = (k, ls, lo, hi, d) => { const v = parseFloat(hash.get(k) ?? localStorage.getItem(ls)); return Number.isFinite(v) ? clamp(v, lo, hi) : d; };
let lens = setting("lens", "homeLens", 1, 4, 2), turn = setting("turn", "homeTurn", 0, 20, 6);
const LOOK = Math.atan((CAM_H - data.baseY) / FAR_DIST) + 6 * Math.PI / 180;      // how steeply the usual view looks down
// the usual view's camera height (lens back along the same line of sight): what laid-down paint is measured from
const usualH = () => data.baseY + lens * FAR_DIST * Math.tan(LOOK);

// ---------------------------------------------------------------- the scene
// Distance haze: the farther a point is, the more it takes the colour of the air (per vertex, so the ground fades too).
// How strong it is, is one shared number that grows as the camera zooms in.
const air = new THREE.Color(data.haze.color), hazeK = { value: data.haze.strength };
const farness = (z) => Math.pow(clamp((60 - z) / 1900, 0, 1), 0.8);
const haze = { of: (z) => hash.has("nohaze") ? 0 : hazeK.value * farness(z) };
const swayTime = { value: 0 };                             // leaves and vines of art pieces
const swayAt = (w, x, t) => [w * (3.2 * Math.sin(t * 0.9 + x * 0.011) + 1.1 * Math.sin(t * 2.1 + x * 0.047)), w * 1.4 * Math.sin(t * 1.3 + x * 0.031)];
const propMat = (map, far, sways) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  defines: { ...(map ? { MAP: 1 } : {}), ...(sways ? { SWAY: 1 } : {}) }, uniforms: { map: { value: map }, air: { value: air }, hazeK, alpha: { value: 1 }, farAll: { value: far }, swayTime },
  vertexShader: `attribute vec4 tint; attribute float far; uniform float farAll; varying vec4 vC; varying float vF; varying vec2 vUv;
    #ifdef SWAY
    attribute float sway; uniform float swayTime;
    #endif
    void main(){ vC = tint; vF = max(far, farAll); vUv = uv; vec3 p = position;
    #ifdef SWAY
      p.x += sway * (3.2 * sin(swayTime * 0.9 + position.x * 0.011) + 1.1 * sin(swayTime * 2.1 + position.x * 0.047));   // same as swayAt()
      p.y += sway * 1.4 * sin(swayTime * 1.3 + position.x * 0.031);
    #endif
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform sampler2D map; uniform vec3 air; uniform float hazeK, alpha; varying vec4 vC; varying float vF; varying vec2 vUv;
    void main(){
    #ifdef MAP
      vec4 c = texture2D(map, vUv);
    #else
      vec4 c = vC;
    #endif
      gl_FragColor = vec4(mix(c.rgb, air, clamp(vF * hazeK, 0.0, 0.92)), c.a * alpha);
      #include <colorspace_fragment>
    }` });
const hazeless = (p) => p.haze === 0 || hash.has("nohaze");
function buildSharp(p) {
  const pos = [], col = [], far = [], c = new THREE.Color();
  for (const s of p.shapes) {
    const v = s.pts.map(q => q.length === 3 ? q : p.flat ? [q[0], 0, q[1]] : [q[0], q[1], 0]); c.set(s.c);
    const tris = s.pts[0].length === 3 ? v.slice(2).map((_, i) => [0, i + 1, i + 2]) : THREE.ShapeUtils.triangulateShape(s.pts.map(([a, b]) => new THREE.Vector2(a, b)), []);
    for (const tri of tris) for (const i of tri) { pos.push(...v[i]); col.push(c.r, c.g, c.b, s.a ?? 1); far.push(hazeless(p) ? 0 : farness(p.z + v[i][2])); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("tint", new THREE.Float32BufferAttribute(col, 4)); g.setAttribute("far", new THREE.Float32BufferAttribute(far, 1));
  const m = new THREE.Mesh(g, propMat(null, 0)); m.position.set(p.x, p.y, p.z); m.renderOrder = orderOf(p.sort ?? p.z); m.frustumCulled = false; return m;
}
// an out-of-focus copy, drawn once into a small blurred texture (cheap at run time: it is one textured quad)
function buildBlurred(p, blur) {
  const all = p.shapes.flatMap(s => s.pts), pad = blur * 3;
  const x0 = Math.min(...all.map(q => q[0])) - pad, x1 = Math.max(...all.map(q => q[0])) + pad, y0 = Math.min(...all.map(q => q[1])) - pad, y1 = Math.max(...all.map(q => q[1])) + pad;
  const res = Math.min(2 / blur, 1024 / Math.max(x1 - x0, y1 - y0));          // no more pixels than the blur leaves visible
  const c = document.createElement("canvas"); c.width = Math.max(2, Math.ceil((x1 - x0) * res)); c.height = Math.max(2, Math.ceil((y1 - y0) * res));
  const g = c.getContext("2d"); if ("filter" in g) g.filter = `blur(${(blur * res).toFixed(2)}px)`;
  for (const s of p.shapes) { g.globalAlpha = s.a ?? 1; g.fillStyle = s.c; g.beginPath(); s.pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"]((x - x0) * res, (y1 - y) * res)); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0); geo.setAttribute("far", new THREE.Float32BufferAttribute(new Float32Array(4), 1)); geo.setAttribute("tint", new THREE.Float32BufferAttribute(new Float32Array(16), 4));
  const m = new THREE.Mesh(geo, propMat(t, hazeless(p) ? 0 : farness(p.z))); m.position.set(p.x + (x0 + x1) / 2, p.y + (y0 + y1) / 2, p.z); m.renderOrder = orderOf(p.sort ?? p.z); return m;
}
const groundBack = data.lanes.filter(l => l.from === undefined).at(-1);           // where the ground ends and the backdrop starts
groundBack.z = groundBack.back;
// Each standing prop has a picture for normal viewing and a blurrier one; focusProps() crossfades between them.
const focusList = [];
const tiltList = [];                                        // pieces that have to shift a little when the camera tilts
for (const p of data.props) {
  const flatThing = p.terrain || p.flat || p.shapes[0].pts[0].length === 3, dof = !flatThing && !p.nodof && !hash.has("nodof");
  const base = dof ? p.blur ?? (p.z < -850 && p.z > -1400 ? Math.min(5, 1.5 + (-p.z - 850) / 150) : 0) : 0;       // very far, or right at the lens: soft at any zoom
  const near = base ? buildBlurred(p, base) : buildSharp(p); scene.add(near); const meshes = [near];
  if (dof) { const soft = buildBlurred(p, base ? base * 2.2 : 6); soft.visible = false; scene.add(soft); meshes.push(soft);
    const pts = p.shapes.flatMap(s => s.pts), xs = pts.map(q => p.x + q[0]), ys = pts.map(q => p.y + q[1]);
    focusList.push({ z: p.z, near, soft, always: p.z > 150, front: p.z > 100 && { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }, clear: null }); }
  const kind = p.terrain || p.flat ? null : p.z < groundBack.z ? "far" : p.sort === 950 ? "hanging" : p.z > 150 && p.y > 3 ? "front" : null;
  if (kind) for (const m of meshes) tiltList.push({ m, kind, z: p.z, y: m.position.y, foot: p.y });
}
// would this foreground piece cover the followed creature? (both boxes as they appear on the middle lane's depth)
function covers(f, c) {
  const H = camH(), k = sizeAt(f.z), kc = sizeAt(c.z), x = view.cx + (c.x - view.cx) * kc, y = H + (c.y + 50 - H) * kc, b = f.front;
  return view.cx + (b.x0 - view.cx) * k < x + 50 * kc && view.cx + (b.x1 - view.cx) * k > x - 50 * kc && H + (b.y0 - H) * k < y + 55 * kc && H + (b.y1 - H) * k > y - 55 * kc;
}
function focusProps(zoom, focusZ) {
  const c = followed();
  for (const f of focusList) {
    const off = f.always ? 1 : clamp((Math.abs(f.z - focusZ) - 110) / 420, 0, 1), w = zoom * off;          // farther from the creature, blurrier
    if (f.front) { const want = c && f.z > c.z && covers(f, c) ? 0.15 : 1; f.clear = f.clear === null ? want : f.clear + (want - f.clear) * 0.12; }    // thins out of the followed creature's way
    f.soft.visible = w > 0.02; f.near.visible = w < 0.98;
    f.soft.material.uniforms.alpha.value = Math.min(1, w * 2) * (f.clear ?? 1); f.near.material.uniforms.alpha.value = Math.min(1, (1 - w) * 2) * (f.clear ?? 1);
  }
}

function canvasTex(wu, hu, draw, px = 10) {
  const c = document.createElement("canvas"); c.width = Math.ceil(wu * px); c.height = Math.ceil(hu * px);
  const g = c.getContext("2d"); g.translate(c.width / 2, c.height / 2); g.scale(px, px); draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const radial = (stops) => canvasTex(20, 20, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 10); for (const [o, c] of stops) r.addColorStop(o, c); g.fillStyle = r; g.fillRect(-10, -10, 20, 20); }, 8);
const ORDER_TINT = 9e7, ORDER_GLOW = 9.1e7, ORDER_FX = 9.2e7;

const contactTex = radial([[0, "rgba(15,20,40,.6)"], [0.55, "rgba(15,20,40,.34)"], [1, "rgba(15,20,40,0)"]]);
const flatShadow = (tex) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat({ map: tex })); m.rotation.x = -Math.PI / 2; m.frustumCulled = false; scene.add(m); return m; };
if (!hash.has("noshade")) for (const p of data.props) if (p.shade) { const m = flatShadow(contactTex); m.position.set(p.x + 4, p.y + 0.8, p.z + 3); m.scale.set(p.shade * 1.15, p.shade * 0.42, 1); m.renderOrder = orderOf((p.sort ?? p.z) - 0.5); }

// lighting: one multiply wash over the world, then the light sources added on top
const tint = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, uniforms: { c: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }" }));
tint.renderOrder = ORDER_TINT; tint.frustumCulled = false; scene.add(tint);
const glowTex = radial([[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,.4)"], [1, "rgba(255,255,255,0)"]]);
const glows = data.glows.map(([x, y, z, r, c]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), mat({ map: glowTex, color: c, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.renderOrder = ORDER_GLOW; scene.add(m); return m; });
const farGlows = data.glows.map(([, y, z], i) => [glows[i], y, z]).filter(g => g[2] < groundBack.back);
function setTime(v) {                                   // 0 day, 0.5 evening, 1 night
  const hex = (s) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  const [a, b, u] = v < 0.5 ? [data.tint.day, data.tint.evening, v * 2] : [data.tint.evening, data.tint.night, v * 2 - 1];
  const A = hex(a), B = hex(b); tint.material.uniforms.c.value.set(...A.map((x, i) => x + (B[i] - x) * u));
  tint.visible = A.some((x, i) => x + (B[i] - x) * u < 0.999);      // by day it multiplies by white: skip the full-screen pass
  const base = data.id === "cave" ? 0.3 : 0.06; for (const g of glows) g.material.opacity = base + (0.75 - base) * v;
}

// drifting motes / fireflies (rig spike's shader, spread over the whole world)
const flyUniforms = { uTime: { value: 0 }, uPx: { value: 1 }, uC: { value: new THREE.Color(data.motes.color) } };
{ const n = data.motes.n, P = new Float32Array(n * 3), A = new Float32Array(n * 4); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, M = data.motes;
  for (let i = 0; i < n; i++) { P.set([data.x0 + r() * (data.x1 - data.x0), M.y[0] + r() * (M.y[1] - M.y[0]), M.z[0] + r() * (M.z[1] - M.z[0])], i * 3); A.set([r() * 6.28, 0.3 + r() * 0.9, 2 + r() * 3, r()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aS", new THREE.BufferAttribute(A, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: flyUniforms,
    vertexShader: `attribute vec4 aS; uniform float uTime, uPx; varying float vA; void main(){ vec3 p = position; float t = uTime*aS.y;
      p.x += sin(t + aS.x)*14.0 + sin(t*0.37 + aS.x*3.0)*9.0; p.y += sin(t*0.8 + aS.x*2.0)*7.0; p.z += cos(t*0.6 + aS.x)*10.0;
      vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aS.z * uPx * 1400.0 / -mv.z; vA = 0.25 + 0.6 * pow(0.5 + 0.5*sin(uTime*(1.2+aS.w*1.5) + aS.x*5.0), 2.0); }`,
    fragmentShader: `uniform vec3 uC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5)*2.0; float a = pow(max(0.0, 1.0 - d), 2.0) * vA; gl_FragColor = vec4(uC*a, a); }` }));
  m.renderOrder = ORDER_GLOW; m.frustumCulled = false; scene.add(m); }

// The painting's roots, steps and pebbles lie on the ground. Upright with the trunk they slide across the road as the
// camera moves, so they are bent toward the camera. Every point stays on the line of sight it had from the usual view
// (camera over the piece, tilt +6, zoomed out), so from there nothing stretches; only how far along that line it sits
// changes, which is what decides how it moves against the ground when the camera moves. From the row `art.flatFrom(px)`
// down, where the painting touches the road, it lies on the ground.
// angle 0: flat from the ground line down, a sharp fold. 60: the big root (art.ridge) leaves the trunk higher up and
// comes down to the ground in one long curve. Above 60 the ends lift too; 90 is the plain upright card.
function rootBender(art, info, group) {
  const s = art.s, G = art.anchor[1], meshes = [];
  let H0, dCard;                                                                   // the usual view, at this lens
  const onGround = (py) => py > G ? dCard * (H0 - art.y) / (H0 - art.y - (G - py) * s) : dCard;      // distance from the camera
  const bend = ({ mesh, rest }, angle) => {
    H0 = usualH(); dCard = lens * FAR_DIST + ZREF - art.z;
    const pos = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv;
    const curve = ramp(0, 60, angle), lift = ramp(60, 90, angle);
    for (let i = 0; i < pos.count; i++) {
      const px = uv.getX(i) * info.w - info.pad, py = (1 - uv.getY(i)) * info.h - info.pad, F = art.flatFrom(px);
      const [a, b, c, d0] = art.ridge, join = G - 90 * curve * ramp(a, b, px) * (1 - ramp(c, d0, px));
      let d = onGround(py);
      if (py < F) d += (dCard + (onGround(F) - dCard) * ramp(join, F, py) - d) * curve;
      d += (dCard - d) * lift;
      const X = group.position.x + rest[i * 3] * art.flip, Y = group.position.y + rest[i * 3 + 1], u = d / dCard;
      pos.setXYZ(i, (art.x + (X - art.x) * u - group.position.x) * art.flip, H0 + (Y - H0) * u - group.position.y, lens * FAR_DIST + ZREF - d - art.z);
    }
    pos.needsUpdate = true;
  };
  return { add: (...m) => meshes.push(...m.map(mesh => ({ mesh, rest: Float32Array.from(mesh.geometry.attributes.position.array) }))), apply: (angle) => meshes.forEach(m => bend(m, angle)) };
}

// ---------------------------------------------------------------- art pieces (painted, cut into layers by piece_cutout.py)
const lanterns = [], specks = [], roots = [];
const storedAngle = parseFloat(hash.get("rootangle") ?? localStorage.getItem("homeRootAngle2"));             // new key: the old default may be stored
let rootAngle = Number.isFinite(storedAngle) ? clamp(storedAngle, 0, 90) : 42;
const bendRoots = () => roots.forEach(f => f(rootAngle));
const ramp = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
for (const art of data.art || []) {
  const info = await (await get(art.dir + "piece.json")).json(), P = info.pad, s = art.s;
  const load = async (name) => { const t = await new THREE.TextureLoader().loadAsync(art.dir + name + ".png"); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  // the group turns and mirrors about the hollow's floor, so a creature's spot stays put
  const [ax, ay] = art.anchor, [fx, fy] = art.floor, group = new THREE.Group();
  group.position.set(art.x + (fx - ax) * s * art.flip, art.y + (ay - fy) * s, art.z); group.scale.x = art.flip; group.rotation.z = art.rot; scene.add(group);
  const local = (px, py) => [(px - fx) * s, (fy - py) * s];
  const swayWeight = (px, py) => Math.max(ramp(art.canopy[0], art.canopy[1], py), py < art.tip[2] ? ramp(art.tip[0], art.tip[1], px) : 0,
    ...art.vines.map(([x, y, r]) => 0.6 * Math.exp(-((px - x) ** 2 + (py - y) ** 2) / (r * r))));
  // the rows of a layer between two source-image rows, as a grid that carries its own part of the texture
  const layer = (map, sort, from, to, parent, down = 44) => {
    const top = from + P, h = to - from, g = new THREE.PlaneGeometry(info.w * s, h * s, 72, down); g.translate(...local(info.w / 2 - P, from + h / 2), 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (top + (1 - uv.getY(i)) * h) / info.h);
    const n = g.attributes.position.count, sway = new Float32Array(n);
    for (let i = 0; i < n; i++) sway[i] = swayWeight(uv.getX(i) * info.w - P, (1 - uv.getY(i)) * info.h - P);
    g.setAttribute("sway", new THREE.BufferAttribute(sway, 1)); g.setAttribute("far", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const m = new THREE.Mesh(g, propMat(map, hash.has("nohaze") ? 0 : 0.5 * farness(art.z), true)); m.renderOrder = orderOf(sort); m.frustumCulled = false; parent.add(m); return m;
  };
  // the part below the ground line is its own strip: it lies under any creature and is never blurred, like the ground
  const G = art.anchor[1], bottom = info.h - P, bender = rootBender(art, info, group);
  for (const [name, sort] of [["back", art.backSort], ["front", art.frontSort]]) {
    const map = await load(name), near = layer(map, sort, -P, G, group, 96), soft = layer(await load(name + "_soft"), sort, -P, G, group, 96); soft.visible = false;
    if (!hash.has("nodof")) focusList.push({ z: art.z, near, soft, always: false, front: false, clear: null });
    bender.add(near, soft);
    if (name === "back") bender.add(layer(map, art.backSort + 0.2, G, bottom, group, 32));
  }
  roots.push(bender.apply);
  if (!hash.has("noshade")) { const m = flatShadow(contactTex); m.position.set(art.x, art.y + 0.8, art.z + 40); m.scale.set(620 * s, 170 * s, 1); m.renderOrder = orderOf(art.backSort - 0.5); m.material.opacity = 0.75; }
  const lamp = (parent, px, py, r, color) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), mat({ map: glowTex, color, blending: THREE.AdditiveBlending }));
    m.position.set(...local(px, py), 0); m.renderOrder = ORDER_GLOW; parent.add(m); return m; };
  for (const [px, py, r] of art.lanterns) lanterns.push({ m: lamp(group, px, py, r * s, "#ffc960"), ph: px * 0.37 });
  for (const [x, y] of info.specks) { const px = x - P, py = y - P, m = lamp(group, px, py, 9, "#e8ff8a"); specks.push({ m, at: local(px, py), w: swayWeight(px, py), ph: px * 0.17 + py * 0.29 }); }
}
bendRoots();
// ---------------------------------------------------------------- painted scenery (paint.js): ground, sky and loose pieces
const paint = data.paint && await buildPaint({ data, scene, hash, get, orderOf, farness, hazeK, air, swayTime, ZREF, FAR_DIST, groundBack, tiltList, renderer, glowTex,
  camH0: usualH, lens: () => lens, CAM_H });
// the draw orders paint.js has to leave room for: each creature (from its shadow up) and the tree's layers
const artCuts = (data.art || []).flatMap(a => [a.backSort - 0.5, a.backSort, a.frontSort]).map(orderOf);
function paintFrame(t) {
  if (!paint) return;
  paint.update({ t, dist: DIST, zoomed, focusZ, camH: camH(), camH1: camH1(), tilt, lipZ: lipZ(), turn: turn * Math.PI / 180, cx: view.cx, halfW: view.h * aspect() / 2, night: +($("tod").value || 0), followed: followed(), covers,
    cuts: [...artCuts, ...actors.map(a => orderOf(a.sim.z) + a.sim.index * 300 - 1)] });
}
function animateArt(t) {
  swayTime.value = t; const night = +($("tod").value || 0);
  for (const l of lanterns) { const f = 0.86 + 0.09 * Math.sin(t * 7.3 + l.ph) + 0.05 * Math.sin(t * 17.9 + l.ph * 3); l.m.material.opacity = (0.3 + 0.55 * night) * f; l.m.scale.setScalar(0.93 + 0.08 * f); }
  for (const p of specks) { const [dx, dy] = swayAt(p.w, p.at[0], t); p.m.position.set(p.at[0] + dx, p.at[1] + dy, 0); p.m.material.opacity = (0.12 + 0.8 * Math.max(0, Math.sin(t * 1.3 + p.ph)) ** 3) * (0.55 + 0.45 * night); }
}

// ---------------------------------------------------------------- particles (hearts, z's, sparks, splash drops)
const ptex = {
  heart: canvasTex(16, 16, g => { g.fillStyle = "#ff6f91"; g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, -2, -4, -8, 0, -3.5); g.bezierCurveTo(4, -8, 8, -2, 0, 5); g.fill(); }, 16),
  z: canvasTex(12, 12, g => { g.fillStyle = "#e4edff"; g.font = "bold 10px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 2.2; g.strokeStyle = "#3a4480"; g.strokeText("z", 0, 0); g.fillText("z", 0, 0); }, 16),
  spark: radial([[0, "#fff"], [0.4, "#fff4a8"], [0.75, "rgba(255,244,168,0)"]]),
  drop: radial([[0, "#fff"], [0.55, "#cdf0ff"], [0.7, "rgba(205,240,255,0)"]]),
};
const sprites = Array.from({ length: 90 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex.heart, transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = ORDER_FX; s.visible = false; scene.add(s); return s; });

// ---------------------------------------------------------------- creatures: the rig spike's builders, one instance each
// rig/main.js's own baseline, then the creature's defaults, then the owner's tuned settings file
const DEF = { armK: 120, armC: 7, armRest: 0.37, armSwing: 1.5, shoulderY: 445, armInset: 0, walkLean: 1.5, leanSpeed: 1.0, jelly: 0.4, jellyK: 115, jellyC: 4.5, stepLift: 2.8, orbGlow: 1.0, orbSize: 0.7, orbShift: 14, orbY: 0,
  squash: 0.55, anticip: 0.30, hopH: 36, gravity: 430, turnDur: 0.30, walkSpeed: 45, walkYaw: 0.08, turnStyle: "card", flipThick: 3, flipLift: 3 };
const world = { scene: data, nodes: buildGraph(data), creatures: [], pace: 1, tempo: 0.6, together: 0.4, ignoreAfter: 60 };
const shadowTex = radial([[0, "rgba(20,25,45,.62)"], [0.55, "rgba(20,25,45,.3)"], [1, "rgba(20,25,45,0)"]]);
const loader = new THREE.TextureLoader();

// Lying down is its own drawing (one whole-body image per creature), swapped in with a quick soft squash.
// Until that art exists, textures/lie/lie.json is empty and a clearly marked grey shape stands in.
const lieArt = await (await get("textures/lie/lie.json")).json();
async function makeLying(id, S) {
  const art = lieArt[id];
  let tex, w, h;
  if (art) {
    tex = await new Promise((res, rej) => loader.load("textures/lie/" + art.file, res, undefined, rej)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    w = id === "cat" ? 96 : 68;                       // world units: about the same bulk as standing
    h = w * tex.image.height / tex.image.width;
  } else {
    w = 104; h = 58;
    tex = canvasTex(w, h, g => {
      g.fillStyle = "#a9a9ae"; g.strokeStyle = "#4c4c52"; g.lineWidth = 1.6; g.setLineDash([4, 2.5]);
      g.beginPath(); g.ellipse(10, 9, 40, 18, 0, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(-28, 8, 21, 19, -0.25, 0, 7); g.fill(); g.stroke();       // the resting head
      g.fillStyle = "#222228"; g.textAlign = "center"; g.font = "bold 8px sans-serif"; g.fillText("LYING " + id.toUpperCase(), 12, 6); g.font = "6.5px sans-serif"; g.fillText("placeholder art", 12, 15);
    }, 8);
  }
  if (!art) { w *= 0.7; h *= 0.7; }                                     // the placeholder is painted larger than it shows
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);                  // pivot on the ground
  const m = new THREE.Mesh(geo, mat({ map: tex })); m.visible = false; m.frustumCulled = false; scene.add(m);
  // the jelly's glowing orb is not part of the drawing (lie_cutout.py paints it out): the live one goes in its place,
  // the same disc and halo at the same size and glow as when it stands (numbers as in creature_jelly.js)
  let orb = null;
  if (art?.glow && id === "jelly") {
    const man = await (await get("textures/manifest.json")).json(), d = man.parts.orb.w * 70 / man.parts.body.h;
    const map = await new Promise((res, rej) => loader.load("textures/orb.png", res, undefined, rej)); map.colorSpace = THREE.SRGBColorSpace;
    const haloMap = canvasTex(20, 20, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 10); r.addColorStop(0, "rgba(255,236,150,.95)"); r.addColorStop(.28, "rgba(255,214,120,.5)"); r.addColorStop(.6, "rgba(255,190,100,.14)"); r.addColorStop(1, "rgba(255,180,90,0)"); g.fillStyle = r; g.fillRect(-10, -10, 20, 20); }, 32);
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(d, d), mat({ map })), halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat({ map: haloMap, blending: THREE.AdditiveBlending }));
    for (const o of [disc, halo]) { o.position.set((art.glow[0] - 0.5) * w, (1 - art.glow[1]) * h, 0); o.frustumCulled = false; m.add(o); }
    disc.material.opacity = 0.9;
    orb = (t, order) => {
      const pulse = 1 + 0.06 * Math.sin(t * 2.2) + 0.03 * Math.sin(t * 5.3), glow = S.orbGlow * 0.7 * (0.85 + 0.15 * Math.sin(t * 2.2));
      const hs = 38 * S.orbSize * (0.9 + 0.1 * pulse) * (0.7 + 0.5 * S.orbGlow);
      disc.scale.set(S.orbSize * pulse, S.orbSize * pulse, 1); halo.scale.set(hs, hs, 1); halo.material.opacity = clamp(0.55 * glow, 0, 1);
      disc.renderOrder = order + 1; halo.renderOrder = order + 2;
    };
  }
  return { orb, m, w, h, flip: art ? (art.faces === "right" ? 1 : -1) : 0 };                 // 0: never mirrored (the placeholder has words on it)
}

async function makeActor(RIG, settingsFile, index, seed) {
  const S = { ...DEF, ...RIG.defaults, ...await (await get(settingsFile)).json() };
  const MAN = await (await get(RIG.textures + "manifest.json")).json();
  const T = {};
  const load = (f) => new Promise((res, rej) => loader.load(RIG.textures + f, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; res(t); }, undefined, rej));
  await Promise.all([...Object.entries(MAN.parts).map(async ([k, v]) => T[k] = await load(v.file)), ...Object.entries(MAN.faces).map(async ([k, v]) => T["face_" + k] = await load(v.file))]);
  const root = new THREE.Group(), lean = new THREE.Group(), squash = new THREE.Group(), mir = new THREE.Group(), tintables = [];
  root.add(lean); lean.add(squash); squash.add(mir); scene.add(root);
  const reg = (mesh) => { tintables.push([mesh.material, new THREE.Color(mesh.material.color)]); return mesh; };
  function gridMesh(map, x0, y0, w, h, cols, rows, order) {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { pos.push(x0 + w * i / cols, y0 + h * j / rows, 0); uv.push(i / cols, j / rows); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = reg(new THREE.Mesh(g, mat({ map }))); m.renderOrder = order; m.frustumCulled = false; m.userData.rest = Float32Array.from(pos); mir.add(m); return m;
  }
  const rig = await RIG.build({ THREE, S, MAN, T, mir, reg, tintables, canvasTex, gridMesh, clamp });
  // one clip plane per creature; parked far below except while wading
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
  root.traverse(o => { if (o.material) o.material.clippingPlanes = [clip]; });
  const shadow = flatShadow(shadowTex), core = flatShadow(contactTex);      // a soft wide one and a tight dark one under the feet
  // water around a wader: a see-through lip and two spreading rings
  const water = new THREE.Group(); scene.add(water);
  const wm = (geo, color, opacity) => { const m = new THREE.Mesh(geo, mat({ color, opacity })); m.rotation.x = -Math.PI / 2; water.add(m); return m; };
  const lip = wm(new THREE.CircleGeometry(1, 32, Math.PI, Math.PI), data.water, 0.75), rings = [0, 1].map(() => wm(new THREE.RingGeometry(0.93, 1, 40), "#ffffff", 0.6));
  const sim = new Creature(RIG.id, index, S, world, seed);
  const lie = await makeLying(RIG.id, S);
  return { sim, S, rig, root, lean, squash, mir, tintables, clip, shadow, core, water, lip, rings, lie };
}
const seed = parseInt(hash.get("seed") || (hash.has("t") || hash.has("film") ? "7" : String(Date.now() % 100000)), 10);
// who lives here: one creature to start with (the game starts that way), or both
const who = ["jelly", "cat", "both"].includes(hash.get("who")) ? hash.get("who") : localStorage.getItem("homeWho") || "jelly";
const actors = [];
for (const [RIG, file, k] of [[jellyRig, "settings.json", 7919], [catRig, "settings.cat.json", 104729]]) if (who === "both" || who === RIG.id) actors.push(await makeActor(RIG, file, actors.length, seed * k + 17));
world.creatures = actors.map(a => a.sim);
const meetings = new Meetings(world);
if (hash.has("meet")) { meetings.chance = 1; meetings.cool = 0; }          // for stills
{ // where they start (#at=jelly:main@3,cat:pond@2 and #go=jelly:zoneid stage a still)
  const at = Object.fromEntries((hash.get("at") || "").split(",").filter(Boolean).map(s => s.split(":")));
  const go = Object.fromEntries((hash.get("go") || "").split(",").filter(Boolean).map(s => s.split(":")));
  const mid = data.id === "cave" ? ["mush", "shop"] : ["flowers", "shelf"];
  const nodeOf = (id) => data.zones.find(z => z.id === id)?.at || id;
  world.creatures.forEach((c) => { const i = c.id === "cat" ? 1 : 0; c.place(nodeOf(at[c.id] || mid[i])); c.dir = c.faceDir = i ? -1 : 1; c.yaw = c.dir * c.S.walkYaw; });
  world.creatures.forEach(c => { if (!go[c.id]) return; const p = data.patches.find(p => p.id === go[c.id]), z = p ? c.patchZone(p) : data.zones.find(z => z.id === go[c.id]); if (z) c.goZone(z); else { c.goTo(go[c.id]); c.doing = "going"; } });
  if (hash.has("still")) world.creatures.forEach(c => c.acts = [["idle", 1e9]]);
  for (const id of (hash.get("sit") || "").split(",")) { const c = world.creatures.find(c => c.id === id); if (c) c.acts = [["idle", 1e9, { sit: true }]]; }        // #sit=jelly,cat
  for (const [k, d] of [["left", -1], ["right", 1]]) for (const id of (hash.get(k) || "").split(",")) { const c = world.creatures.find(c => c.id === id); if (c) { c.dir = c.faceDir = d; c.yaw = d * c.S.walkYaw; } } }

// ---------------------------------------------------------------- pose -> meshes (rig spike's applyPose, placed in the world)
const stored = (k) => { const v = parseFloat(hash.get(k) ?? localStorage.getItem(k)); return Number.isFinite(v) ? v : 1; };
const sitSettings = { squash: stored("sitSquash"), reach: stored("sitReach") };
const FOOT = { jelly: -10, cat: 15 };                       // sitting: degrees the leg tilts up from straight forward
const footKey = (id) => "sitAngle" + id[0].toUpperCase() + id.slice(1);
const footAngle = Object.fromEntries(Object.entries(FOOT).map(([id, d]) => { const v = parseFloat(hash.get(footKey(id)) ?? localStorage.getItem(footKey(id))); return [id, Number.isFinite(v) ? v : d]; }));
const depthTint = new THREE.Color(data.haze.creature);
function applyActor(a) {
  const { sim, rig, root, S } = a, P = sim.pose(), shown = 1 - sim.vanish;
  // lying down and getting up: the standing rig squashes flat, the lying drawing pops up out of that squash (and back)
  const L = P.lie, down = L >= 0.5, sink = clamp(L * 2, 0, 1), rise = clamp(L * 2 - 1, 0, 1), pop = down ? 0.6 + 0.4 * rise + Math.sin(Math.PI * rise) * 0.14 : 1;
  root.position.set(P.x, sim.y + P.h + P.bob, sim.z); root.rotation.y = P.yaw; root.scale.setScalar(Math.max(0.001, shown)); root.visible = shown > 0.01 && !down;
  a.lean.rotation.z = rig.leanZ(P);
  a.mir.scale.x = sim.faceDir;
  S.sitSquash = sitSettings.squash; S.sitReach = sitSettings.reach; S.sitAngle = footAngle[sim.id];
  const zs = 1 + (S.flipThick / 28 - 1) * Math.min(1, P.f * 3), sz = P.sz * zs;
  a.squash.scale.set(P.sx * (1 + 0.35 * sink), P.sy * (1 - 0.45 * sink), sz);
  for (const m of rig.flipEdges) { m.visible = P.f > 0.02; const T = S.flipThick * Math.min(1, P.f * 4) / sz; m.position.z = -T * m.userData.k / 5; }
  rig.apply(sim, P, P.face);
  const lit = 0.9 + 0.1 * Math.cos(P.yaw - 0.7), far = clamp(haze.of(sim.z) * 2.2, 0, 1), T = depthTint;
  const r = lit * (1 + (T.r - 1) * far), g = lit * 0.97 * (1 + (T.g - 1) * far), b = lit * 0.9 * (1 + (T.b - 1) * far);
  for (const [m, base] of a.tintables) m.color.setRGB(base.r * r, base.g * g, base.b * b);
  const bed = a.lie.m, breathe = Math.sin(sim.time * 1.15);
  bed.visible = down && shown > 0.01; bed.material.color.setRGB(r, g, b);
  bed.position.set(P.x, sim.y - 3, sim.z); bed.scale.set((sim.faceDir * a.lie.flip || 1) * (2 - pop) * (1 - 0.008 * breathe), pop * (1 + 0.035 * breathe), 1);
  bed.renderOrder = orderOf(sim.z) + sim.index * 300 + 150;
  a.lie.orb?.(sim.time, bed.renderOrder);
  // draw order: move this creature's own layering up to its depth (the rig may reset a part's renderOrder each frame)
  const order = orderOf(sim.z) + sim.index * 300;
  root.traverse(o => { if (!o.isMesh) return; if (o.renderOrder < 1000) o.userData.base = o.renderOrder; o.renderOrder = order + o.userData.base; });
  const water = sim.water, wet = !!water;
  a.clip.constant = wet ? -water.level : 1e6;                              // cut at the water line
  a.water.visible = wet && shown > 0.5;
  if (a.water.visible) {
    a.water.position.set(P.x, water.level + 0.9, sim.z); const w = rig.shadowW * 0.72;
    a.lip.scale.set(w, 14, 1); a.lip.renderOrder = order + 200;
    a.rings.forEach((ring, i) => { const u = (sim.time * 0.55 + i * 0.5) % 1; ring.scale.set(w * (0.95 + u * 0.8), 16 * (0.95 + u * 0.8), 1); ring.material.opacity = 0.7 * (1 - u); ring.renderOrder = order + 201 + i; });
  }
  const jump = sim.seg && sim.seg.type === "hop" && sim.seg.air;
  const h = clamp(1 - P.h / 80, 0.3, 1), wide = down ? a.lie.w * 0.95 : rig.shadowW;
  for (const [m, w, d, o] of [[a.shadow, 1.25, 34, 1], [a.core, 0.8, 15, 0.9]]) {
    m.visible = !wet && shown > 0.5 && !hash.has("noshade");
    m.position.set(P.x + 3, sim.y + 0.9, sim.z + 2); m.scale.set(wide * w * h * (0.9 + 0.1 * P.sx), d * h, 1);
    m.material.opacity = o * (0.3 + 0.7 * h) * (jump ? 0.3 : 1); m.renderOrder = order - 1;
  }
}
function applyParticles() {
  let k = 0;
  for (const c of world.creatures) for (const p of c.parts) {
    if (k >= sprites.length) break;
    const s = sprites[k++], a = 1 - p.age / p.life; s.visible = true; s.material.map = ptex[p.type]; s.material.opacity = clamp(a * 1.4, 0, 1);
    const sz = p.type === "heart" ? 9 + (1 - a) * 4 : p.type === "z" ? 9 + p.age * 4 : p.type === "drop" ? 7 : 5 * a + 2;
    s.scale.set(sz, sz, 1); s.position.set(p.x, p.y + (p.type === "drop" ? 0 : actors[c.index].rig.lift), p.z + 8);
  }
  for (; k < sprites.length; k++) sprites[k].visible = false;
}

// ---------------------------------------------------------------- camera
// The camera looks level (cards stay upright) from above the ground. What it shows is a window on the middle lane's depth:
// centre (cx, cy) and height h. Panning moves the camera sideways, which gives true parallax; zooming and vertical framing
// only change the projection, so the perspective never changes and the point under the pointer can stay put.
let DIST = FAR_DIST * lens, zoomed = 0, focusZ = ZREF;               // zoomed: 0 at the normal view, 1 close up
const sizeAt = (z) => DIST / (DIST - (z - ZREF));                                  // how big something at depth z looks (1 = middle lane)
const frontSize = () => sizeAt(data.lanes[0].z + (data.lanes[0].wiggle || 0));
// Camera tilt, in extra degrees of looking down. The camera is raised but keeps looking level, and the picture is slid to
// frame the same spot (like a shift lens). So cut-outs stay flat-on and on their feet, and only the ground opens up.
let tilt = clamp(parseFloat(hash.get("tilt") ?? localStorage.getItem("homeTilt") ?? 6) || 0, 0, 12);
// A longer lens is the same view from `lens` times as far along the same line of sight. So "today's camera" is always
// DIST / lens away at height camH1(), and the real one is that offset from the base point, times lens.
const dist1 = () => DIST / lens;
const size1 = (z) => dist1() / (dist1() - (z - ZREF));
const camH1 = (d = dist1()) => tilt ? data.baseY + d * Math.tan(Math.atan((CAM_H - data.baseY) / d) + tilt * Math.PI / 180) : CAM_H;
const camH = () => data.baseY + lens * (camH1() - data.baseY);
const edgeSeen = () => camH() + (groundBack.y - camH()) * sizeAt(groundBack.back);        // where the ground's far edge shows
const edgeSeen1 = () => camH1() + (groundBack.y - camH1()) * size1(groundBack.back);      // ... and where it shows today
// how far the view is slid up so the far edge, and with it the sky, stays where it is at lens 1
const lensLift = () => { const h1 = camH1(FAR_DIST), k1 = FAR_DIST / (FAR_DIST - (groundBack.back - ZREF)), h = data.baseY + lens * (h1 - data.baseY), d = lens * FAR_DIST, k = d / (d - (groundBack.back - ZREF));
  return h + (groundBack.y - h) * k - h1 - (groundBack.y - h1) * k1; };
// The near edge of the ground: moved toward the camera with a longer lens, so it shows where it does today (300).
function lipZ() {
  const F = data.lanes[0], z0 = F.front + 100, h1 = camH1(FAR_DIST), h = data.baseY + lens * (h1 - data.baseY), k1 = FAR_DIST / (FAR_DIST - (z0 - ZREF));
  return lens === 1 ? z0 : ZREF + lens * FAR_DIST * (1 - 1 / (1 + (h1 - F.y) * (k1 - 1) / (h - F.y)));
}
// something far behind the ground stays seated on its far edge (tilt and lens both move the camera up)
const seat = (z) => (camH() - CAM_H) + (CAM_H - groundBack.y) * size1(groundBack.back) / size1(z) - (camH() - groundBack.y) * sizeAt(groundBack.back) / sizeAt(z);
function tiltProps() {
  const rise = camH() - CAM_H, rise1 = camH1() - CAM_H;
  for (const t of tiltList) {
    if (t.kind === "backdrop" || t.kind === "sky") {      // the painted sky and far strips: moved back with the lens, so they look as today
      const k = size1(t.z), tilted = t.kind === "sky" ? 0 : -rise1 * (size1(groundBack.back) / k - 1);
      t.m.position.z = t.mz + (ZREF - lens * (ZREF - t.z)) - t.z;
      t.m.position.y = t.y + tilted + ((camH1() - camH()) * (1 - k) + edgeSeen() - edgeSeen1()) / k;
      continue;
    }
    const k = sizeAt(t.z);
    t.m.position.y = t.kind === "far" ? t.y + seat(t.z)
      : t.kind === "hanging" ? t.y - rise * (1 - 1 / k)                                      // overhead leaves stay where they were on screen
      : t.y - t.foot * tilt / 12;                                                            // near pieces settle onto the ground
  }
  for (const [m, y, z] of farGlows) m.position.y = y + seat(z);
}
const view = { cx: parseFloat(hash.get("cx") || "0"), cy: data.baseY, h: 0, w: 1280, ht: 720 };
const goal = { cx: view.cx, cy: data.baseY, h: 0 };
let mode = hash.get("follow") || (hash.has("both") ? "both" : "free");
const aspect = () => view.w / view.ht;
const baseH = () => aspect() < 1 ? 660 : 560;
const maxH = () => Math.max(baseH(), (data.x1 - data.x0 + 120) * frontSize() / aspect());     // the whole width, front lane included
// Free looking is kept on the world. Sideways the limit comes from the FRONT lane: near things spread farther from the
// middle of the screen, so limiting by the middle depth would leave the ends of the front lane out of reach. The bounds
// also take in every spot a creature can be centred on, so letting go of follow mode never makes the view jump.
function limit(g) {
  g.h = clamp(g.h, MIN_H, maxH());
  const reach = g.h * aspect() / 2 / frontSize(), lo = Math.min(data.x0 - 60 + reach, data.x0), hi = Math.max(data.x1 + 60 - reach, data.x1);
  g.cx = clamp(g.cx, lo, hi);
  const B = baseH(); let bottom = data.baseY + lensLift() - B / 2 - 40, top = data.baseY + lensLift() + B / 2 + 80, low = 0, high = 0;
  const H = camH();
  for (const n of Object.values(world.nodes)) { const k = sizeAt(n.z), mid = H + (n.y + 50 - H) * k; low = Math.min(low, mid); high = Math.max(high, mid);
    bottom = Math.min(bottom, H + (n.y - H) * k - 25); top = Math.max(top, H + (n.y + 130 - H) * k); }
  g.cy = g.h < top - bottom ? clamp(g.cy, Math.min(bottom + g.h / 2, low), Math.max(top - g.h / 2, high)) : data.baseY + (g.h - B) * 0.22 + lensLift();   // zoomed far out: more sky than ground
  return g;
}
// Follow mode: the creature stays in the middle and stays the SAME SIZE on screen. followK is that size (how big it is per
// unit of view height); walking away from the camera makes the view window shrink to make up for it, coming closer widens
// it. The wheel changes followK. Centring wins over the world bounds, so the scenery runs on well past the walkable area.
let followK = null;
// Follow zoom: starting to follow zooms in (never out) until a creature is about this tall, as a percent of the screen's
// height. A narrow portrait window counts as shorter, so the creature does not fill its width.
const CREATURE_H = 75;                                         // world units, about a standing creature
let followPct = clamp(parseFloat(hash.get("followzoom") ?? localStorage.getItem("homeFollowZoom2") ?? 22) || 22, 8, 35);
const portrait = () => Math.min(1, aspect() * 1.3);
const followZoomK = () => followPct / 100 / CREATURE_H * portrait();
const seenY = (c) => camH() + (c.y + c.h * 0.5 + 50 - camH()) * sizeAt(c.z);   // half of a hop's arc: enough to stay with it, not enough to jiggle
function follow(c) {
  if (followK === null) followK = sizeAt(c.z) / view.h;                    // keep the size it has right now
  goal.h = sizeAt(c.z) / followK;
  goal.cx = c.x + c.vx * 0.25; goal.cy = seenY(c);                         // (the small lead cancels the easing's lag)
}
function frameBoth() {
  const seen = world.creatures.filter(c => c.vanish < 0.5).concat(world.creatures), a = seen[0], b = seen[1] || a;
  goal.cx = (a.x + b.x) / 2; goal.h = Math.max(baseH(), (Math.abs(a.x - b.x) * Math.max(sizeAt(a.z), sizeAt(b.z)) + 260) / aspect(), Math.abs(seenY(a) - seenY(b)) + 260);
  goal.cy = (seenY(a) + seenY(b)) / 2;
}
const followed = () => world.creatures.find(c => c.id === mode);
function aim() {
  const c = followed();
  if (c) return follow(c);
  followK = null; if (mode === "both") frameBoth(); limit(goal);
}
function camStep(dt) {
  aim();
  const jumping = followed()?.seg?.type === "hop" && followed().seg.air;
  const k = 1 - Math.exp(-dt / (mode === "free" ? 0.09 : jumping ? 0.11 : 0.25));   // following eases (keeping up better in a jump), hands are quick
  view.cx += (goal.cx - view.cx) * k; view.cy += (goal.cy - view.cy) * k; view.h += (goal.h - view.h) * k;
  depthStep(dt);
}
function snap() { for (const f of focusList) f.clear = null; depthStep(1e3); for (let i = 0; i < 3; i++) { aim(); view.h = goal.h; depthStep(1e3); } aim(); Object.assign(view, { cx: goal.cx, cy: goal.cy, h: goal.h }); depthStep(1e3); }
// Zooming in deepens the picture: the camera also moves closer (more perspective and parallax), the haze thickens and
// whatever is not at the creature's depth goes out of focus. All of it eases with the zoom itself.
function depthStep(dt) {
  const chosen = followed() && followK ? 1 / followK : view.h;       // following: the zoom that was chosen, not the window it keeps resizing
  const u = clamp((baseH() - chosen) / (baseH() - 230), 0, 1); zoomed += (u * u * (3 - 2 * u) - zoomed) * (1 - Math.exp(-dt / 0.12));
  DIST = lens * (FAR_DIST + (NEAR_DIST - FAR_DIST) * zoomed); hazeK.value = data.haze.strength * (1 + 0.25 * zoomed);
  // focus on the followed creature, else one that is on screen, else the lane being looked at (so looking around is not all blur)
  const onScreen = (c) => Math.abs(c.x - view.cx) < view.h * aspect() / 2 && Math.abs(seenY(c) - view.cy) < view.h / 2;
  const inFocus = followed() || world.creatures.filter(onScreen).sort((a, b) => Math.abs(a.x - view.cx) - Math.abs(b.x - view.cx))[0];
  focusZ += ((inFocus ? inFocus.z : data.lanes[view.cy < data.baseY - 60 ? 0 : 1].z) - focusZ) * (1 - Math.exp(-dt / 0.35));
}
function applyCamera() {
  focusProps(zoomed, focusZ); tiltProps();
  const near = 20, k = near / DIST, W = view.h * aspect(), H = camH(), cy = view.cy - H;
  camera.position.set(view.cx, H, ZREF + DIST); camera.updateMatrixWorld();
  camera.projectionMatrix.makePerspective(-W / 2 * k, W / 2 * k, (cy + view.h / 2) * k, (cy - view.h / 2) * k, near, 20000);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
function resize() {
  const bar = $("bar"), w = innerWidth, h = Math.max(100, innerHeight - (bar.style.display === "none" ? 0 : bar.offsetHeight));    // the controls never cover the world
  view.w = w; view.ht = h; renderer.setSize(w, h, false); canvas.style.height = h + "px";
}
function zoomAt(px, py, factor) {                                                  // zoom keeping what is under the pointer in place
  const c = followed();
  if (c) { followK ??= sizeAt(c.z) / view.h; followK = 1 / clamp(factor / followK, MIN_H, maxH()); return; }   // following: it only changes the creature's size
  const u = px / view.w * 2 - 1, v = 1 - py / view.ht * 2, ax = goal.cx + u * goal.h * aspect() / 2, ay = goal.cy + v * goal.h / 2;
  goal.h = clamp(goal.h * factor, MIN_H, maxH()); mode = "free";
  goal.cx = ax - u * goal.h * aspect() / 2; goal.cy = ay - v * goal.h / 2;
  limit(goal); marks();
}
function panBy(dxPx, dyPx = 0) { if (mode !== "free") { mode = "free"; marks(); } goal.cx += dxPx * goal.h / view.ht; goal.cy -= dyPx * goal.h / view.ht; limit(goal); }   // screen y runs down

// ---------------------------------------------------------------- debug overlays: walk map and zone labels
const mapLines = new THREE.Group(); scene.add(mapLines); mapLines.visible = hash.has("map");
{ const pts = { walk: [], hop: [] };
  for (const n of Object.values(world.nodes)) for (const e of n.out) { const m = world.nodes[e.to]; pts[e.type === "hop" ? "hop" : "walk"].push(n.x, n.y + 2, n.z, m.x, m.y + 2, m.z); }
  for (const [k, p] of Object.entries(pts)) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: k === "hop" ? "#ff3ea5" : "#1b1040", transparent: true, depthTest: false })); l.renderOrder = ORDER_FX + 1; l.frustumCulled = false; mapLines.add(l); } }
for (const p of data.patches) {                                                    // open patch outlines
  const pts = Array.from({ length: 64 }, (_, i) => { const a = i / 64 * Math.PI * 2, x = p.cx + Math.cos(a) * p.rx; return new THREE.Vector3(x, Math.max(0, p.ground(x)) + 2, p.cz + Math.sin(a) * p.rz); });
  const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, depthTest: false }));
  l.renderOrder = ORDER_FX + 2; l.frustumCulled = false; mapLines.add(l);
}
let showLabels = hash.has("labels");
const labels = data.zones.map(z => { const d = document.createElement("div"); d.className = "lbl"; d.textContent = z.label; document.getElementById("labels").appendChild(d); return { z, d }; });
const project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * view.w, (-v.y * 0.5 + 0.5) * view.ht]; };
function applyLabels() {
  for (const { z, d } of labels) { d.style.display = showLabels ? "" : "none"; if (!showLabels) continue;
    const n = world.nodes[z.at], [px, py] = project(n.x, n.y + 112, n.z); d.style.left = px + "px"; d.style.top = py + "px"; }
}

function renderFrame() {
  for (const a of actors) applyActor(a);
  applyParticles(); animateArt(world.creatures[0].time); flyUniforms.uTime.value = world.creatures[0].time; flyUniforms.uPx.value = lens * renderer.getPixelRatio() * Math.min(2.5, view.ht / view.h) * 0.62; applyCamera(); paintFrame(world.creatures[0].time); renderer.render(scene, camera); applyLabels(); zoomReadout();
}
const STEP = 1 / 120;
function advance(dt) {
  for (const a of actors) { a.sim.update(dt); a.rig.step(a.sim, dt); }
  meetings.update(dt); camStep(dt);
}

// ---------------------------------------------------------------- controls
const $ = (id) => document.getElementById(id);
function marks() { for (const b of document.querySelectorAll("[data-follow]")) b.classList.toggle("on", mode === b.dataset.follow); $("both").classList.toggle("on", mode === "both"); $("bLabels").classList.toggle("on", showLabels); $("bMap").classList.toggle("on", mapLines.visible); }
const setMode = (m) => {
  const changed = m !== mode; mode = m;
  if (changed) { const c = followed(); followK = c ? Math.max(followK ?? sizeAt(c.z) / view.h, followZoomK()) : null; }   // closer already? keep it
  if (m === "free") goal.h = Math.min(goal.h, maxH()); marks();
};
for (const b of document.querySelectorAll("[data-scene]")) { b.classList.toggle("on", b.dataset.scene === data.id); b.onclick = () => { localStorage.setItem("homeScene", b.dataset.scene); if (location.hash) location.hash = "scene=" + b.dataset.scene; else location.reload(); }; }
for (const b of document.querySelectorAll("[data-follow]")) b.onclick = () => { const c = world.creatures.find(c => c.id === b.dataset.follow); c.ignored = 0; setMode(mode === c.id ? "free" : c.id); };
$("both").onclick = () => { setMode(mode === "both" ? "free" : "both"); if (mode === "free") goal.h = baseH(); };
$("root").value = rootAngle; $("rootV").textContent = rootAngle + "\u00b0";
$("root").oninput = () => { rootAngle = +$("root").value; localStorage.setItem("homeRootAngle2", rootAngle); $("rootV").textContent = rootAngle + "\u00b0"; bendRoots(); };
if (!data.art) $("root").closest("label").style.display = "none";
$("bLabels").onclick = () => { showLabels = !showLabels; marks(); };
$("bMap").onclick = () => { mapLines.visible = !mapLines.visible; marks(); };
$("tod").oninput = () => setTime(+$("tod").value);
$("tilt").value = tilt; $("tiltV").textContent = "+" + tilt + "\u00b0";
$("tilt").oninput = () => { tilt = +$("tilt").value; localStorage.setItem("homeTilt", tilt); $("tiltV").textContent = "+" + tilt + "\u00b0"; };
// Lens and card turn. "Compare" (or the C key) flips between the earlier view (1, 0) and what the sliders say.
let compareOff = false, keptGoal = null;
const lensText = (v) => `${v.toFixed(1)}\u00d7${v === 1 ? " (earlier view)" : ""} ${Math.round(2 * Math.atan(baseH() / 2 / (v * FAR_DIST)) * 180 / Math.PI)}\u00b0 view`;
function useCamera(l, t) {
  const lift = lensLift(), old = lens;
  lens = l; turn = t; DIST *= lens / old;
  goal.cy += lensLift() - lift; view.cy += lensLift() - lift;
  bendRoots(); snap(); renderFrame();
}
function cameraChoice() {                                         // the sliders' values, shown at once
  compareOff = false; keptGoal = null;
  for (const [id, key] of [["lens", "homeLens"], ["turn", "homeTurn"]]) localStorage.setItem(key, $(id).value);
  cameraShow(); useCamera(+$("lens").value, +$("turn").value);
}
function cameraShow() {
  $("lensV").textContent = lensText(+$("lens").value); $("turnV").textContent = $("turn").value + "\u00b0";
  $("cmp").classList.toggle("on", compareOff); $("cmp").textContent = compareOff ? "Showing earlier view (C)" : "Compare (C)";
}
function compare() {
  compareOff = !compareOff; cameraShow();
  if (compareOff) { keptGoal = { ...goal }; useCamera(1, 0); }
  else { if (keptGoal && mode === "free") { const back = keptGoal; useCamera(+$("lens").value, +$("turn").value); Object.assign(goal, back); Object.assign(view, back); renderFrame(); } else useCamera(+$("lens").value, +$("turn").value); }
}
$("lens").value = lens; $("turn").value = turn; cameraShow();
$("lens").oninput = $("turn").oninput = cameraChoice;
$("cmp").onclick = compare;
$("camReset").onclick = () => { $("lens").value = 2; $("turn").value = 6; $("tilt").value = 6; $("tilt").oninput(); cameraChoice(); };
addEventListener("keydown", e => { if (e.key.toLowerCase() === "c" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) compare(); });
$("fz").value = followPct;
$("fz").oninput = () => { followPct = +$("fz").value; localStorage.setItem("homeFollowZoom2", followPct); if (followed()) followK = followZoomK(); zoomReadout(); };
function zoomReadout() {
  const c = followed() || world.creatures[0], k = followed() && followK ? followK : sizeAt(c.z) / view.h;
  const text = `${followPct}% (now ${Math.round(k * CREATURE_H / portrait() * 100)}%)`;
  if ($("fzV").textContent !== text) $("fzV").textContent = text;
}
// Sit: the followed creature, or all of them, sits down for a while; press again to get up
$("sit").onclick = () => { const some = followed() ? [followed()] : world.creatures, up = some.some(c => c.sitting);
  for (const c of some) { if (c.meet) continue; if (c.inWater) { c.doing = "not sitting down in the water"; continue; } c.ignored = 0; c.act = null; c.sitting = false; c.acts = up ? [["idle", 1]] : [["idle", 20, { sit: true }]]; c.doing = up ? "getting up" : "sitting"; } };
for (const [id, key, ls] of [["sq", "squash", "sitSquash"], ["rch", "reach", "sitReach"]]) { $(id).value = sitSettings[key]; $(id + "V").textContent = sitSettings[key].toFixed(2);
  $(id).oninput = () => { sitSettings[key] = +$(id).value; localStorage.setItem(ls, sitSettings[key]); $(id + "V").textContent = sitSettings[key].toFixed(2); }; }
for (const id of Object.keys(FOOT)) { const i = $("ang-" + id), show = () => $(i.id + "V").textContent = (footAngle[id] > 0 ? "+" : "") + footAngle[id] + "\u00b0";
  if (!actors.some(a => a.sim.id === id)) i.closest("label").style.display = "none";
  i.value = footAngle[id]; show(); i.oninput = () => { footAngle[id] = +i.value; localStorage.setItem(footKey(id), i.value); show(); }; }
const slider = (id, initial, show, apply) => { const i = $(id); i.value = initial; const f = () => { apply(+i.value); $(id + "V").textContent = show(+i.value); }; i.oninput = f; f(); };
let fast = 1;
slider("pace", 1, v => v + "x", v => world.pace = v);
slider("fast", 1, v => v + "x", v => fast = v);
slider("tempo", parseFloat(hash.get("tempo") || "0.6"), v => v <= 0.7 ? "calm" : v < 1.3 ? "lively" : "busy", v => world.tempo = v);
slider("together", parseFloat(hash.get("together") || "0.4"), v => Math.round(v * 100) + "%", v => world.together = v);
slider("ignore", parseFloat(hash.get("ignore") || "90"), v => v + " s", v => world.ignoreAfter = v);
$("who").value = who; $("who").onchange = () => { localStorage.setItem("homeWho", $("who").value); if (hash.has("who")) location.hash = "scene=" + data.id; else location.reload(); };
if (actors.length < 2) { $("together").disabled = true; $("together").closest("label").style.opacity = 0.4; $("both").style.display = "none"; for (const b of document.querySelectorAll("[data-follow]")) if (b.dataset.follow !== who) b.style.display = "none"; }

// Wheel: the vertical wheel zooms around the pointer; sideways (wheel tilt, trackpad swipe, or Shift + wheel) pans.
// Ctrl/Cmd + wheel, which is also what a trackpad pinch sends, zooms too. Mice differ a lot, so deltas are first brought
// to pixels (some report lines or pages) and zoom is exponential: many small steps add up to the same as one big one.
// The listener is on the window and not passive, so the browser never zooms, scrolls or swipes back in history instead.
function onWheel(e) {
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? view.ht : 1;
  let dx = e.deltaX * unit, dy = e.deltaY * unit;
  const pinch = e.ctrlKey || e.metaKey;
  if (e.shiftKey && !pinch) { dx = dx || dy; dy = 0; }                              // some browsers already turn Shift + wheel into dx
  if (!pinch && Math.abs(dx) > Math.abs(dy)) panBy(clamp(dx, -300, 300) * 1.2);
  else if (dy) zoomAt(e.clientX, e.clientY, Math.exp(clamp(dy, -120, 120) * (pinch && Math.abs(dy) < 30 ? 0.01 : 0.0022)));
}
addEventListener("wheel", onWheel, { passive: false });
let gesture = 1;                                                                   // Safari reports a pinch this way
addEventListener("gesturestart", e => { e.preventDefault(); gesture = 1; }, { passive: false });
addEventListener("gesturechange", e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, gesture / e.scale); gesture = e.scale; }, { passive: false });

addEventListener("keydown", e => {                                                 // arrow keys pan (not while a slider or menu has them)
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d || /^(INPUT|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault(); panBy(d[0] * 70, d[1] * 70);
});

const pointers = new Map(); let drag = null;
canvas.addEventListener("pointerdown", e => {
  pointers.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch {}
  drag = pointers.size === 1 ? { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false } : { pinch: true };
});
canvas.addEventListener("pointermove", e => {
  if (!pointers.has(e.pointerId)) return;
  const before = [...pointers.values()]; pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {                                                       // two fingers on a phone
    const after = [...pointers.values()], gap = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1;
    zoomAt((after[0][0] + after[1][0]) / 2, (after[0][1] + after[1][1]) / 2, gap(before) / gap(after)); return;
  }
  if (!drag || drag.pinch) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return;
  drag.moved = true; panBy(drag.x - e.clientX, drag.y - e.clientY); drag.x = e.clientX; drag.y = e.clientY;
});
canvas.addEventListener("pointerup", e => {
  pointers.delete(e.pointerId);
  if (drag && !drag.moved && !drag.pinch) {                                        // a click: poke it (wakes it up) and follow it, or let go
    const hit = world.creatures.find(c => { const [x, y] = project(c.x, c.y + c.h + 40 - 20 * c.lie, c.z), r = 48 * sizeAt(c.z) * view.ht / view.h; return Math.abs(e.clientX - x) < r && Math.abs(e.clientY - y) < r * 1.2; });
    if (hit) { const asleep = hit.lie > 0.3 || hit.mood === "asleep"; hit.wakeUp(); setMode(mode === hit.id && !asleep ? "free" : hit.id); }
  }
  drag = null;
});
canvas.addEventListener("pointercancel", e => { pointers.delete(e.pointerId); drag = null; });

// ---------------------------------------------------------------- start (#t= still, #film=T0,SPAN,N[&track=], #bench)
addEventListener("resize", () => { resize(); renderFrame(); });
setTime(+(hash.get("tod") || 0)); $("tod").value = hash.get("tod") || 0;
if (hash.has("clean")) $("bar").style.display = "none";
resize(); marks();
// Tilting pushes near things down and tall far things up; a scene with tiltFrame opens its starting view to keep both in.
const open = tilt * (data.tiltFrame || 0);
goal.h = hash.has("overview") ? maxH() : (baseH() + open) / parseFloat(hash.get("zoom") || "1"); goal.cy = parseFloat(hash.get("cy") || data.baseY - (open ? tilt : 0) + lensLift());
if (followed()) followK = hash.has("zoom") ? 1 / goal.h : Math.max(1 / goal.h, followZoomK());                                              // a follow link: the zoom is for a creature on the middle lane
snap();
function runTo(T) { while (world.creatures[0].time < T - 1e-9) advance(STEP); }
const hud = $("hud");
const status = () => world.creatures.map(c => `${c.id.padEnd(5)} ${c.doing}`).join("\n");
function still2D() {   // headless Firefox screenshots leave out WebGL, so copy the frame into a 2D canvas on top
  const c2 = document.createElement("canvas"); c2.width = canvas.width; c2.height = canvas.height; c2.getContext("2d").drawImage(canvas, 0, 0);
  Object.assign(c2.style, { position: "fixed", left: 0, top: 0, width: view.w + "px", height: view.ht + "px" }); canvas.after(c2);
}
if (hash.has("bench")) {
  const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
  let sim = 0, draw = 0; const N = 240, px = new Uint8Array(4);
  for (let i = 0; i < N; i++) { let t = performance.now(); advance(STEP); advance(STEP); sim += performance.now() - t; t = performance.now(); renderFrame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); draw += performance.now() - t; }
  hud.textContent = `bench ${innerWidth}x${innerHeight}: sim ${(sim / N).toFixed(2)} ms, draw ${(draw / N).toFixed(2)} ms/frame\ndraw calls ${renderer.info.render.calls}, triangles ${renderer.info.render.triangles}\n${info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)}`;
  still2D();
} else if (hash.has("film")) {
  const [t0, span, n] = hash.get("film").split(",").map(parseFloat), track = hash.get("track");
  const cols = Math.min(n, parseInt(hash.get("cols") || "3", 10)), rows = Math.ceil(n / cols), cw = 520, ch = 360;
  const out = document.createElement("canvas"); out.width = cw * cols; out.height = ch * rows; Object.assign(out.style, { position: "fixed", left: 0, top: 0, zIndex: 20 }); document.body.appendChild(out);
  const o = out.getContext("2d"); $("bar").style.display = "none"; resize(); mode = track || "both"; goal.h = baseH(); snap(); runTo(t0);
  for (let i = 0; i < n; i++) {
    runTo(t0 + span * i / (n - 1)); snap(); renderFrame();
    const [a, b = a] = world.creatures, c = world.creatures.find(c => c.id === track);
    const [px, py] = c ? project(c.x, c.y + 45, c.z) : project((a.x + b.x) / 2, (a.y + b.y) / 2 + 45, (a.z + b.z) / 2);
    const k = canvas.width / view.w, sw = view.ht * 0.34 * k * (c ? Math.max(0.7, sizeAt(c.z)) : 1.5), sh = sw * ch / cw, dx = (i % cols) * cw, dy = Math.floor(i / cols) * ch;
    o.drawImage(canvas, px * k - sw / 2, py * k - sh / 2, sw, sh, dx, dy, cw, ch);
    o.fillStyle = "#000a"; o.fillRect(dx, dy, cw, 34); o.fillStyle = "#fff"; o.font = "12px monospace";
    o.fillText(`${a.time.toFixed(2)}s  ${a.id}: ${a.doing}`, dx + 6, dy + 14); if (b !== a) o.fillText(`${b.id}: ${b.doing}`, dx + 6, dy + 28);
    o.strokeStyle = "#000"; o.strokeRect(dx, dy, cw, ch);
  }
} else if (hash.has("t") && !hash.has("live")) {
  runTo(parseFloat(hash.get("t"))); snap(); renderFrame(); hud.textContent = status(); still2D();
} else {
  runTo(parseFloat(hash.get("t") || "0"));
  let acc = 0, last = performance.now(), frames = 0, fpsT = last, ms = 0, fps = "";
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt * fast; const t1 = performance.now();
    while (acc >= STEP) { advance(STEP); acc -= STEP; }
    renderFrame(); ms += performance.now() - t1; frames++;
    if (now - fpsT > 500) { fps = `${(frames * 1000 / (now - fpsT)).toFixed(0)} fps  cpu ${(ms / frames).toFixed(1)} ms`; frames = 0; ms = 0; fpsT = now; }
    hud.textContent = fps + "\n" + status();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
window.__home = { world, meetings, view, goal, mode: () => mode, project, canvas, advance, snap, renderFrame, STEP };   // for poking at it from a console or a test driver
