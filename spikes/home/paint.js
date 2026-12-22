// THROWAWAY SPIKE: draws a scene's painted pieces (data.paint): sky, far strips, textured ground with dirt paths, the
// pond, every loose piece, and the small life (portal swirl, lantern flicker, petals, butterflies).
//
// All loose pieces come from one atlas (meadow_art.py) and sit in ONE vertex buffer, sorted back to front. Creatures and
// the tree have to be drawn in between, so each frame the buffer is cut into a few ranges at their depths: a handful of
// draw calls for hundreds of pieces. Depth of field, sway, haze and the tilt shift are all done in the shader.
import * as THREE from "./vendor/three.module.min.js";
import { rng } from "./greybox.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lin = (hex) => new THREE.Color(hex);
const SHADOW_UV = 3;                                        // uv.x from here on means "draw a soft shadow", not the atlas

export async function buildPaint(env) {
  const { data, scene, hash, orderOf, farness, hazeK, air, swayTime, ZREF, FAR_DIST, camH0, groundBack, tiltList, renderer, CAM_H } = env;
  const P = data.paint, nohaze = hash.has("nohaze"), far = (z) => nohaze ? 0 : farness(z);
  const info = await (await env.get(P.dir + "atlas.json")).json();
  const texture = async (name, wrap) => {
    const t = await new THREE.TextureLoader().loadAsync(P.dir + name + ".png");
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (wrap) { t.wrapS = wrap; t.wrapT = wrap; }
    return t;
  };
  const [atlas, soft, grass, dirt, water, hills, forest] = await Promise.all([texture("atlas"), texture("atlas_soft"),
    texture("grass", THREE.RepeatWrapping), texture("dirt", THREE.RepeatWrapping), texture("water", THREE.MirroredRepeatWrapping),
    texture("hills"), texture("forest")]);
  const common = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
  const fixed = [];                                          // draw orders of this file's own meshes, so the batch is cut there
  const place = (mesh, sort) => { mesh.renderOrder = orderOf(sort); mesh.frustumCulled = false; scene.add(mesh); fixed.push(mesh.renderOrder); return mesh; };
  const geometry = (attrs, index) => {
    const g = new THREE.BufferGeometry();
    for (const [name, [array, size]] of Object.entries(attrs)) g.setAttribute(name, new THREE.Float32BufferAttribute(array, size));
    if (index) g.setIndex(index);
    return g;
  };

  // ---------------------------------------------------------------- sky and the two far strips
  {
    const pos = [], col = [], idx = [];
    P.sky.forEach(([y, c], i) => { const k = lin(c); pos.push(-24000, y, -2600, 24000, y, -2600); col.push(k.r, k.g, k.b, k.r, k.g, k.b);
      if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const m = place(new THREE.Mesh(geometry({ position: [pos, 3], color: [col, 3] }, idx), new THREE.MeshBasicMaterial({ ...common, vertexColors: true })), -2600);
    tiltList.push({ m, kind: "sky", z: -2600, mz: 0, y: 0 });
  }
  for (const [name, map] of [["hills", hills], ["forest", forest]]) {
    const f = P[name], w = f.h * map.image.width / map.image.height, n = Math.ceil(20000 / w);
    map.wrapS = THREE.MirroredRepeatWrapping;
    const g = new THREE.PlaneGeometry(w * n, f.h); const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...common, map, color: f.tint || "#ffffff" }));
    m.position.set(f.x || 0, f.y + f.h / 2, f.z); place(m, f.z);
    // below the strip: its bottom colour carries on, so there is never a gap above the ground
    const base = new THREE.Mesh(new THREE.PlaneGeometry(w * n, 900), new THREE.MeshBasicMaterial({ ...common, color: f.base }));
    base.position.set(0, f.y - 448, f.z - 1); place(base, f.z - 1);
    for (const mesh of [m, base]) tiltList.push({ m: mesh, kind: "backdrop", z: f.z, mz: mesh.position.z, y: mesh.position.y });
  }

  // ---------------------------------------------------------------- ground: grass, with dirt wherever the path mask says
  const mask = (() => {
    const [x0, x1, z0, z1] = [-1800, 1800, -760, 310], k = 0.5;      // one mask pixel per two world units
    const c = document.createElement("canvas"); c.width = (x1 - x0) * k; c.height = (z1 - z0) * k;
    const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
    g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); g.lineCap = g.lineJoin = "round";
    if ("filter" in g) g.filter = "blur(4px)";
    g.globalCompositeOperation = "lighten";                  // where paths meet, the stronger one wins
    for (const { pts, half, wear } of P.paths) { g.strokeStyle = `rgb(${Math.round(255 * wear)},0,0)`; g.lineWidth = half * 2; g.beginPath(); pts.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](x, z)); g.stroke(); }
    g.globalCompositeOperation = "lighter";
    for (const e of [P.pond]) { g.fillStyle = "#0f0"; g.beginPath(); g.ellipse(e.x, e.z, e.rx + 24, e.rz + 17, 0, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    return { t, box: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) };
  })();
  // smooth value noise read from a small random texture (hashing in the shader cost several ms a frame on small graphics)
  const noiseTex = (() => { const n = 128, d = new Uint8Array(n * n * 4), r = rng(97); for (let i = 0; i < d.length; i++) d[i] = r() * 256;
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const NOISE = `uniform sampler2D noiseMap; float noise(vec2 p){ return texture2D(noiseMap, p / 128.0).r; }`;
  const groundMat = new THREE.ShaderMaterial({ ...common, transparent: true,
    uniforms: { grass: { value: grass }, dirt: { value: dirt }, noiseMap: { value: noiseTex }, mask: { value: mask.t }, box: { value: mask.box }, air: { value: air }, hazeK },
    vertexShader: `attribute vec4 tint; attribute float far; attribute vec3 ground; varying vec4 vC; varying float vF; varying vec3 vG; varying vec2 vW;
      void main(){ vC = tint; vF = far; vG = ground; vW = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D grass, dirt, mask; uniform vec4 box; uniform vec3 air; uniform float hazeK; varying vec4 vC; varying float vF; varying vec3 vG; varying vec2 vW;
      ${NOISE}
      void main(){
        vec2 q = vG.xy;                                    // world x, and distance along the ground away from the camera
        vec2 uv = q / vec2(250.0, 420.0);
        // two shifted copies, mixed in big soft blobs, so the tile does not read as a grid
        vec3 g = mix(texture2D(grass, uv).rgb, texture2D(grass, uv + vec2(0.47, 0.31)).rgb, smoothstep(0.42, 0.58, noise(q / 170.0)));
        g *= 0.86 + 0.28 * noise(q / 310.0 + 7.0);
        vec3 d = texture2D(dirt, q / vec2(230.0, 380.0)).rgb;
        vec2 m = texture2D(mask, (vW - box.xy) / box.zw).rg;
        float ragged = (noise(q / 19.0) - 0.5) * 0.3 + (noise(q / 7.0) - 0.5) * 0.14, lumps = ragged * step(0.02, m.r);
        float on = smoothstep(0.49, 0.54, m.r + lumps);
        float line = smoothstep(0.36, 0.42, m.r + lumps) * (1.0 - on);      // the inked rim of a drawn path
        vec3 c = mix(g, d, max(on, vG.z));
        c = mix(c, vec3(0.085, 0.075, 0.025), line * 0.65 * (1.0 - vG.z));
        float shore = smoothstep(0.35, 0.6, m.g + ragged * step(0.02, m.g));
        c = mix(c, d * vec3(1.12, 1.08, 0.92), shore);
        c *= vC.rgb;
        gl_FragColor = vec4(mix(c, air, clamp(vF * hazeK, 0.0, 0.92)), 1.0);
        #include <colorspace_fragment>
      }` });
  // (built for a near edge at `lip`: a longer lens moves it toward the camera)
  function groundAttrs(lip) {
    const pos = [], col = [], fars = [], ground = [], idx = [];
    const X = 5200;
    // a strip across the whole width from (z0, y0) to (z1, y1); v is the distance along the ground at each end
    const strip = (z0, y0, v0, t0, z1, y1, v1, t1, allDirt = 0) => {
      const a = pos.length / 3, N = 40;
      for (let i = 0; i <= N; i++) { const x = -X + 2 * X * i / N;
        for (const [z, y, v, t] of [[z0, y0, v0, t0], [z1, y1, v1, t1]]) { pos.push(x, y, z); col.push(t[0], t[1], t[2], 1); fars.push(far(z)); ground.push(x, v, allDirt); } }
      for (let i = 0; i < N; i++) { const k = a + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    };
    const lanes = data.lanes.filter(l => l.from === undefined), white = [1, 1, 1], shade = [0.66, 0.74, 0.64];
    let v = 0;
    const [front, back] = lanes, edge = front.front + 100;
    // back to front, so each strip covers what is behind it
    const rise = Math.hypot(front.back - back.front, back.y - front.y), flat0 = edge - front.back;
    strip(back.front, back.y, flat0 + rise, white, back.back, back.y, flat0 + rise + (back.front - back.back), white);
    strip(front.back, front.y, flat0, white, (front.back + back.front) / 2, (front.y + back.y) / 2, flat0 + rise / 2, shade);
    strip((front.back + back.front) / 2, (front.y + back.y) / 2, flat0 + rise / 2, shade, back.front, back.y, flat0 + rise, white);
    strip(lip, front.y, v - (lip - edge), white, front.back, front.y, flat0, white);
    // the soil cut below the near edge of the world
    strip(lip + 0.5, front.y - 1400, -1400, [0.3, 0.24, 0.2], lip + 0.5, front.y, 0, [0.62, 0.52, 0.42], 1);
    strip(lip + 1, front.y - 14, -14, [0.55, 0.68, 0.45], lip + 1, front.y + 1, 0, [0.95, 1, 0.8]);
    return { attrs: { position: [pos, 3], tint: [col, 4], far: [fars, 1], ground: [ground, 3] }, idx };
  }
  const LIP0 = data.lanes[0].front + 100;
  const groundMesh = (() => { const g = groundAttrs(LIP0); return place(new THREE.Mesh(geometry(g.attrs, g.idx), groundMat), -790); })();

  // ---------------------------------------------------------------- the pond: rippling water with a pale lip
  const waterTime = { value: 0 };
  {
    const e = P.pond, g = new THREE.CircleGeometry(1, 72);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...common,
      uniforms: { map: { value: water }, noiseMap: { value: noiseTex }, time: waterTime, size: { value: new THREE.Vector2(e.rx, e.rz) }, air: { value: air }, hazeK, farAll: { value: far(e.z) },
        rings: { value: e.rings.map(([x, z]) => new THREE.Vector2(x - e.x, e.z - z)) } },     // the laid-down disc's y points away
      vertexShader: "varying vec2 vP; uniform vec2 size; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D map; uniform float time, hazeK, farAll; uniform vec2 size; uniform vec3 air; uniform vec2 rings[${e.rings.length}]; varying vec2 vP;
        ${NOISE}
        void main(){
          vec2 w = vec2(vP.x * size.x, vP.y * size.y);       // world units from the middle of the pond (y away from the camera)
          float r = length(vP) + (noise(w / 26.0) - 0.5) * 0.07;
          if (r > 1.0) discard;
          vec2 uv = w / vec2(300.0, 560.0) + 0.5 + vec2(sin(w.y * 0.055 + time * 1.3), sin(w.x * 0.035 - time)) * 0.012;
          vec3 c = texture2D(map, uv).rgb * mix(vec3(0.95, 1.05, 1.08), vec3(0.55, 0.72, 0.85), smoothstep(1.0, 0.25, r) * 0.7);
          float lines = sin(w.y * 0.19 + sin(w.x * 0.045 + time * 0.8) * 2.5 + time * 1.1);
          c += vec3(0.16, 0.2, 0.2) * smoothstep(0.93, 1.0, lines) * smoothstep(0.45, 0.7, noise(w / vec2(55.0, 30.0) + vec2(time * 0.12, 0.0)));
          for (int i = 0; i < ${e.rings.length}; i++) {
            float d = length((w - rings[i]) * vec2(1.0, 1.7)), u = fract(time * 0.28 + float(i) * 0.37);
            c += vec3(0.22) * (1.0 - u) * smoothstep(3.0, 0.0, abs(d - 20.0 - u * 42.0));
            if (i > 2) c += vec3(0.3) * smoothstep(2.5, 0.8, abs(length((w - rings[i]) * vec2(1.0, 0.9)) - 12.0 - 1.5 * sin(time * 2.0 + float(i))));    // round a jetty post
          }
          c += vec3(0.35, 0.42, 0.38) * smoothstep(0.93, 0.965, r) * (0.8 + 0.2 * sin(time * 1.6 + atan(vP.y, vP.x) * 9.0));   // the lip
          c *= 1.0 - 0.35 * smoothstep(0.975, 1.0, r);
          gl_FragColor = vec4(mix(c, air, clamp(farAll * hazeK, 0.0, 0.92)), 0.97);
          #include <colorspace_fragment>
        }` }));
    m.rotation.x = -Math.PI / 2; m.scale.set(e.rx, e.rz, 1); m.position.set(e.x, 0.8, e.z); place(m, -765);
  }

  // ---------------------------------------------------------------- the loose pieces, one batch
  const quads = [], lamps = [], swirls = [];
  const uvOf = (name, px, py) => { const p = info.pieces[name]; return [(p.x + px - p.sx) / info.w, 1 - (p.y + py - p.sy) / info.h]; };
  // [x, z] of the middle of an item's base, or null for what must not turn (flat quads, and pieces marked `fixed`)
  const pivotOf = (it) => {
    if (it.fixed || it.quad || it.shadow) return null;
    const p = info.pieces[it.s], [cx0, cy0, cx1, cy1] = it.crop || [p.sx, p.sy, p.sx + p.w, p.sy + p.h], [ax] = it.at || [(cx0 + cx1) / 2];
    const k = it.h ? it.h / (cy1 - cy0) : it.w / (cx1 - cx0);
    return [it.x + ((cx0 + cx1) / 2 - ax) * k * (it.flip ? -1 : 1), it.z];
  };
  for (const it of P.items) {
    if (it.shadow) {                                                             // a soft contact shadow lying on the ground
      const { x, y, z, w, d } = it.shadow;
      quads.push({ sort: it.sort, z, nodof: true, blur: 0, tint: [0, 0, 0, it.alpha ?? 0.75], verts: [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) =>
        ({ p: [x + (u - 0.5) * w, y, z + (v - 0.5) * d], uv: [SHADOW_UV + u, v], sway: 0 })), cols: 1 });
      continue;
    }
    const p = info.pieces[it.s];
    const q = { sort: it.sort ?? it.z, z: it.z, z0: it.z, foot: it.y, blur: it.blur || 0, nodof: !!it.nodof, verts: [], cols: 1, fg: !!it.fg, lip: !!it.lip, apron: !!it.apron, pivot: null };
    const t = lin(it.tint || "#ffffff"); q.tint = [t.r, t.g, t.b, it.alpha ?? 1];
    if (it.quad) {                                                               // any four corners, in world and on the sheet
      const n = 6, mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const u = i / n, v = j / n, at = ([tl, tr, br, bl]) => mix(mix(tl, tr, u), mix(bl, br, u), v), [px, py] = at(it.src);
        q.verts.push({ p: at(it.quad), uv: uvOf(it.s, px, py), sway: 0 });
      }
      q.cols = n;
    } else {
      const [cx0, cy0, cx1, cy1] = it.crop || [p.sx, p.sy, p.sx + p.w, p.sy + p.h];
      const [ax, ay] = it.at || [(cx0 + cx1) / 2, cy1];                          // this sheet pixel stands at x, y, z
      const k = it.h ? it.h / (cy1 - cy0) : it.w / (cx1 - cx0), flip = it.flip ? -1 : 1;
      const world = (px, py) => [it.x + (px - ax) * k * flip, it.y + (ay - py) * k, it.z];
      q.lay = it;                                            // its rows below the ground row are laid down, see layout()
      // what it turns about: the middle of its own base, or of the piece it belongs to (tufts and flowers at a base)
      q.pivot = pivotOf(it.of || it);
      const rows = it.ground ? [cy0, it.ground, ...Array.from({ length: 6 }, (_, i) => it.ground + (cy1 - it.ground) * (i + 1) / 6)] : [cy0, cy1];
      const cols = it.ground ? 4 : 1; q.cols = cols;
      for (const py of rows) for (let i = 0; i <= cols; i++) {
        const px = cx0 + (cx1 - cx0) * i / cols, above = clamp((ay - py) / (ay - cy0 || 1), 0, 1);
        q.verts.push({ p: world(px, py), uv: uvOf(it.s, px, py), sway: (it.sway || 0) * above });
      }
      for (const [lx, ly, r, color] of it.lamps || []) lamps.push({ p: world(lx, ly), r, color: color || "#ffc960", ph: lx * 0.37 + it.x, pivot: q.pivot });
      if (it.swirl) swirls.push({ c: world(it.swirl.c[0], it.swirl.c[1]), r: it.swirl.r * k, it, q, k });
      // big pieces near the camera thin out when they would cover the followed creature
      if (it.z > 100 && !it.apron) { const xs = [world(cx0, cy0)[0], world(cx1, cy0)[0]]; q.front = { x0: Math.min(...xs), x1: Math.max(...xs), y0: it.y, y1: world(cx0, cy0)[1] }; q.clear = 1; }
    }
    quads.push(q);
  }
  quads.sort((a, b) => a.sort - b.sort);                       // stable: pieces at one depth keep the scene's order

  const nv = quads.reduce((n, q) => n + q.verts.length, 0);
  const pos = new Float32Array(nv * 3), uvs = new Float32Array(nv * 2), tint = new Float32Array(nv * 4), about = new Float32Array(nv * 4), sway = new Float32Array(nv), turns = new Float32Array(nv * 4);
  const index = [], starts = [], orders = [];
  let v = 0;
  for (const q of quads) {
    starts.push(index.length); orders.push(orderOf(q.sort)); q.first = v;
    for (const vert of q.verts) {
      pos.set(vert.p, v * 3); uvs.set(vert.uv, v * 2); tint.set(q.tint, v * 4); sway[v] = vert.sway;
      // about: the piece's depth, how soft it always is, its foot (near pieces settle as the camera tilts), depth of field
      about.set([q.z, q.blur, q.foot || 0, q.nodof ? 0 : 1], v * 4); v++;
    }
    const w = q.cols + 1;
    for (let j = 0; j + 1 < q.verts.length / w; j++) for (let i = 0; i < q.cols; i++) { const a = q.first + j * w + i; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  }
  starts.push(index.length);
  const attrs = { position: new THREE.BufferAttribute(pos, 3), uv: new THREE.BufferAttribute(uvs, 2), tint: new THREE.BufferAttribute(tint, 4),
    about: new THREE.BufferAttribute(about, 4), sway: new THREE.BufferAttribute(sway, 1), turn: new THREE.BufferAttribute(turns, 4) };
  const indexAttr = new THREE.BufferAttribute(new Uint32Array(index), 1);
  const cam = { uDist: { value: FAR_DIST }, uDist1: { value: FAR_DIST }, uZoom: { value: 0 }, uFocus: { value: -220 }, uCamH: { value: CAM_H }, uCamH1: { value: CAM_H }, uTilt: { value: 0 },
    uTurn: { value: 0 }, uCx: { value: 0 }, uHalfW: { value: 500 } };

  // ---- what depends on the lens (and, for the near edge, the tilt): where laid-down rows and the near things stand
  const seen = (q) => q.apron && q.z > q.lipZ - 12 ? 0 : 1;
  function layout(lens, lipZ) {
    const H0 = camH0(), D = lens * FAR_DIST;
    const g = groundAttrs(lipZ);
    for (const [name, [array]] of Object.entries(g.attrs)) { const a = groundMesh.geometry.attributes[name]; a.array.set(array); a.needsUpdate = true; }
    for (const q of quads) {
      // near-lip tufts go with the near edge; the big blurred foreground keeps its size on screen by coming forward
      const dz = q.lip ? lipZ - LIP0 : q.fg ? (lens - 1) * (q.z0 - ZREF) : 0;
      q.z = q.z0 + dz; q.lipZ = lipZ;
      q.verts.forEach((vert, i) => {
        let [X, Y, z] = vert.p; z += dz;
        const it = q.lay;
        // Rows below the ground row lie on the ground. Each point stays on its line of sight from the usual view, so from
        // there the painting is unstretched, and as the camera moves it stays put against the ground.
        if (it && Y < it.y - 0.01) { const dCard = D + ZREF - q.z, d = Math.max(dCard * 0.4, dCard * (H0 - it.y) / (H0 - Y)), u = d / dCard;
          X = it.x + (X - it.x) * u; Y = H0 + (Y - H0) * u; z = D + ZREF - d; }
        const n = q.first + i;
        pos.set([X, Y, z], n * 3); about[n * 4] = q.z;
        turns.set([q.pivot ? q.pivot[0] : 0, q.pivot ? q.pivot[1] + dz : 0, q.pivot ? 1 : 0, q.fg ? 1 : 0], n * 4);
        tint[n * 4 + 3] = q.tint[3] * (q.clear ?? 1) * seen(q);
      });
    }
    for (const n of ["position", "about", "turn", "tint"]) attrs[n].needsUpdate = true;
  }
  let laidFor = "";
  const batchMat = new THREE.ShaderMaterial({ ...common,
    uniforms: { map: { value: atlas }, softMap: { value: soft }, air: { value: air }, hazeK, swayTime, ...cam, backZ: { value: groundBack.back }, backY: { value: groundBack.y } },
    vertexShader: `attribute vec4 tint, about, turn; attribute float sway; uniform float swayTime, uDist, uDist1, uZoom, uFocus, uCamH, uCamH1, uTilt, uTurn, uCx, uHalfW, hazeK, backZ, backY;
      varying vec4 vC; varying float vF, vW; varying vec2 vUv;
      float sizeAt(float z){ return uDist / (uDist - (z - ${ZREF}.0)); }
      float size1(float z){ return uDist1 / (uDist1 - (z - ${ZREF}.0)); }
      void main(){
        float z = about.x; vec3 p = position;
        p.x += sway * (3.2 * sin(swayTime * 1.4 + position.x * 0.021 + position.z * 0.05) + 1.1 * sin(swayTime * 2.7 + position.x * 0.13));
        if (turn.z > 0.5 && uTurn > 0.0) {                                    // turn about the base toward the camera (same as yawOf)
          float u = clamp((turn.x - uCx) * sizeAt(turn.y) / uHalfW, -1.0, 1.0), a = -uTurn * u * (1.5 - 0.5 * u * u);
          vec2 d = p.xz - turn.xy;
          p.xz = turn.xy + vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a));
        }
        if (z < backZ)                                                        // the backdrop stays seated on the ground's far edge
          p.y += (uCamH - ${CAM_H}.0) + (${CAM_H}.0 - backY) * size1(backZ) / size1(z) - (uCamH - backY) * sizeAt(backZ) / sizeAt(z);
        else if (z > 150.0) p.y -= about.z * uTilt / 12.0;                    // near pieces settle onto the ground
        if (turn.w > 0.5) p.y += (uCamH - uCamH1) * (1.0 - 1.0 / sizeAt(z));  // the blurred foreground stays where it is on screen
        float off = z > 150.0 ? 1.0 : clamp((abs(z - uFocus) - 110.0) / 420.0, 0.0, 1.0);
        vW = max(about.y, uZoom * off * about.w);
        vC = tint; vUv = uv; vF = ${nohaze ? "0.0" : "pow(clamp((60.0 - z) / 1900.0, 0.0, 1.0), 0.8)"};
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D map, softMap; uniform vec3 air; uniform float hazeK; varying vec4 vC; varying float vF, vW; varying vec2 vUv;
      void main(){
        vec4 a = vW < 0.99 ? texture2D(map, vUv) : vec4(0.0), b = vW > 0.01 ? texture2D(softMap, vUv) : vec4(0.0);      // vW is one per piece
        if (vUv.x > 2.0) { float d = length(vUv - vec2(${SHADOW_UV}.5, 0.5)) * 2.0; gl_FragColor = vec4(0.004, 0.008, 0.015, vC.a * smoothstep(1.0, 0.15, d)); }
        else {
          float alpha = mix(a.a, b.a, vW);
          if (alpha < 0.004) discard;
          vec3 c = mix(a.rgb * a.a, b.rgb * b.a, vW) / alpha * vC.rgb;
          gl_FragColor = vec4(mix(c, air, clamp(vF * hazeK, 0.0, 0.92)), alpha * vC.a);
        }
        #include <colorspace_fragment>
      }` });
  // one mesh per possible range: all share the buffers, each draws its own stretch of the index
  const pool = [];
  const rangeMesh = (i) => pool[i] || (pool[i] = (() => {
    const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(attrs)) g.setAttribute(n, a); g.setIndex(indexAttr);
    const m = new THREE.Mesh(g, batchMat); m.frustumCulled = false; scene.add(m); return m;
  })());
  const firstAtOrAfter = (order) => { let lo = 0, hi = orders.length; while (lo < hi) { const m = (lo + hi) >> 1; if (orders[m] < order) lo = m + 1; else hi = m; } return lo; };

  // ---------------------------------------------------------------- small life
  const glowMat = (color) => new THREE.MeshBasicMaterial({ ...common, map: env.glowTex, color, blending: THREE.AdditiveBlending });
  const glow = (x, y, z, r, color) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), glowMat(color)); m.position.set(x, y, z); m.renderOrder = 9.1e7; scene.add(m); return m; };
  const lampMeshes = lamps.map(l => ({ ...l, m: glow(l.p[0], l.p[1], l.p[2], l.r, l.color) }));
  const portals = swirls.map(({ c, r, it, q }) => {
    // the painted middle of the ring again, turning
    const g = new THREE.CircleGeometry(r, 48), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const [u, w] = uvOf(it.s, it.swirl.c[0] + (uv.getX(i) - 0.5) * 2 * it.swirl.r, it.swirl.c[1] - (uv.getY(i) - 0.5) * 2 * it.swirl.r); uv.setXY(i, u, w); }
    const disc = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...common, map: atlas }));
    disc.position.set(c[0], c[1], c[2]); place(disc, q.sort + 0.05);
    return { pivot: q.pivot, disc, halo: glow(c[0], c[1], c[2] + 1, r * 2.1, "#8fe3e8"), sparks: Array.from({ length: 9 }, (_, i) => ({ m: glow(c[0], c[1], c[2] + 2, 5, "#dffcff"), i })), c, r };
  });
  // petals drifting down, on the wind
  const r = rng(41);
  const petalShape = new THREE.CircleGeometry(1, 10); petalShape.scale(3.2, 1.9, 1);
  const petals = Array.from({ length: 46 }, () => ({ x: data.x0 + r() * (data.x1 - data.x0), z: -620 + r() * 760, y: r() * 260, speed: 9 + r() * 11, ph: r() * 6.3, spin: 0.6 + r() * 1.6 }));
  const petalMesh = new THREE.InstancedMesh(petalShape, new THREE.MeshBasicMaterial({ ...common, opacity: 0.85 }), petals.length);
  petals.forEach((_, i) => petalMesh.setColorAt(i, lin(["#ffc4d2", "#ffffff", "#ffe08a", "#cdb4ff"][i % 4])));
  petalMesh.renderOrder = 8e7; petalMesh.frustumCulled = false; scene.add(petalMesh);
  const dummy = new THREE.Object3D();
  // butterflies: two wings each, flapping, wandering about a home spot
  const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.bezierCurveTo(3, 9, 13, 10, 11, 2); wing.bezierCurveTo(12, -5, 4, -8, 0, 0);
  const wingGeo = new THREE.ShapeGeometry(wing, 10);
  const butterflies = P.butterflies.map(([x, y, z, color], i) => {
    const g = new THREE.Group(), flat = (c) => new THREE.MeshBasicMaterial({ ...common, color: c });
    const wings = [-1, 1].map(side => { const w = new THREE.Group(), edge = new THREE.Mesh(wingGeo, flat("#3b2a2a")), fill = new THREE.Mesh(wingGeo, flat(color));
      fill.scale.setScalar(0.74); fill.position.set(1.4, 0.4, 0); w.add(edge, fill); w.userData.side = side; g.add(w); return w; });
    scene.add(g); return { g, wings, x, y, z, ph: i * 2.7 };
  });
  const meshOrder = (m, order) => m.traverse(o => { if (o.isMesh) o.renderOrder = order; });

  // how far a card about [x, z] turns (radians), and where a point of it at [x, y, z] then is
  const yawOf = (pivot) => {
    if (!pivot || !cam.uTurn.value) return 0;
    const D = cam.uDist.value, u = clamp((pivot[0] - cam.uCx.value) * D / (D - (pivot[1] - ZREF)) / cam.uHalfW.value, -1, 1);
    return -cam.uTurn.value * u * (1.5 - 0.5 * u * u);
  };
  const turned = (p, pivot) => { const a = yawOf(pivot); if (!a) return p;
    const dx = p[0] - pivot[0], dz = p[2] - pivot[1]; return [pivot[0] + dx * Math.cos(a) + dz * Math.sin(a), p[1], pivot[1] + dz * Math.cos(a) - dx * Math.sin(a)]; };

  let lastT = null;
  return {
    // cuts: draw orders that others occupy (creatures, the tree); covers: would this near piece hide the followed creature
    update({ t, dist, zoomed, focusZ, camH, camH1, tilt, lipZ, turn, cx, halfW, night, cuts, followed, covers }) {
      const lens = env.lens(), key = lens + " " + lipZ.toFixed(1);
      if (key !== laidFor) { layout(lens, lipZ); laidFor = key; }
      cam.uDist.value = dist; cam.uZoom.value = hash.has("nodof") ? 0 : zoomed; cam.uFocus.value = focusZ; cam.uTilt.value = tilt;
      cam.uDist1.value = dist / lens; cam.uCamH.value = camH; cam.uCamH1.value = camH1; cam.uTurn.value = turn; cam.uCx.value = cx; cam.uHalfW.value = halfW;
      waterTime.value = t;
      // foreground pieces make way
      let changed = false;
      for (const q of quads) {
        if (!q.front) continue;
        const want = followed && q.z > followed.z && covers(q, followed) ? 0.15 : 1, next = lastT === t ? q.clear : q.clear + (want - q.clear) * (lastT === null ? 1 : 0.12);
        if (Math.abs(next - q.clear) < 0.002) continue;
        q.clear = next; changed = true;
        for (let i = 0; i < q.verts.length; i++) tint[(q.first + i) * 4 + 3] = q.tint[3] * next * seen(q);
      }
      if (changed) attrs.tint.needsUpdate = true;
      lastT = t;
      // cut the batch wherever something else has to be drawn
      const splits = [...cuts, ...fixed].sort((a, b) => a - b);
      let from = 0, used = 0, after = -Infinity;
      for (const cut of [...splits, Infinity]) {
        const to = cut === Infinity ? quads.length : firstAtOrAfter(cut);
        if (to > from) {
          const m = rangeMesh(used++);
          // a range must also be drawn after everything at the cut before it (a creature is several layers thick)
          m.visible = true; m.renderOrder = Math.max(orders[from], after + 600); m.geometry.setDrawRange(starts[from], starts[to] - starts[from]);
          from = to;
        }
        after = cut;
      }
      for (let i = used; i < pool.length; i++) pool[i].visible = false;
      // life
      for (const l of lampMeshes) { l.m.position.set(...turned(l.p, l.pivot)); const f = 0.86 + 0.09 * Math.sin(t * 7.3 + l.ph) + 0.05 * Math.sin(t * 17.9 + l.ph * 3); l.m.material.opacity = (0.22 + 0.55 * night) * f; l.m.scale.setScalar(0.93 + 0.08 * f); }
      for (const o of portals) {
        o.disc.rotation.z = -t * 0.55; o.disc.rotation.y = yawOf(o.pivot);
        const c = turned(o.c, o.pivot); o.disc.position.set(...c); o.halo.position.set(c[0], c[1], c[2] + 1);
        o.halo.material.opacity = 0.16 + 0.1 * Math.sin(t * 1.7) + 0.3 * night; o.halo.scale.setScalar(1 + 0.04 * Math.sin(t * 2.3));
        for (const s of o.sparks) { const u = (t * 0.22 + s.i / o.sparks.length) % 1, a = s.i * 2.4 + t * 1.2 + u * 5, rad = o.r * 1.05 * (1 - u);
          s.m.position.set(c[0] + Math.cos(a) * rad, c[1] + Math.sin(a) * rad, c[2] + 2); s.m.material.opacity = Math.sin(u * Math.PI) * 0.9; }
      }
      petals.forEach((p, i) => {
        const fall = ((p.y - t * p.speed) % 270 + 270) % 270, x = p.x + Math.sin(t * 0.5 + p.ph) * 40 + ((t * 7 + p.ph * 50) % 260);
        dummy.position.set(x, fall + 4, p.z); dummy.rotation.set(0.7 * Math.sin(t * p.spin + p.ph), t * p.spin * 0.7, t * p.spin * 0.5 + p.ph);
        dummy.updateMatrix(); petalMesh.setMatrixAt(i, dummy.matrix);
      });
      petalMesh.instanceMatrix.needsUpdate = true;
      for (const b of butterflies) {
        const a = t * 0.23 + b.ph, x = b.x + Math.sin(a) * 110 + Math.sin(a * 2.7) * 35, y = b.y + Math.sin(a * 3.1) * 18 + Math.sin(t * 9 + b.ph) * 2, z = b.z + Math.cos(a * 1.3) * 40;
        b.g.position.set(x, y, z); b.g.rotation.z = 0.25 * Math.cos(a);
        const flap = 0.2 + 1.1 * Math.abs(Math.sin(t * 11 + b.ph));
        for (const w of b.wings) { const s = w.userData.side; w.scale.x = s * Math.max(0.12, Math.cos(flap)); }
        meshOrder(b.g, orderOf(z));
      }
    },
  };
}
