// The leaf cat: a separate anatomy. Back to front: tail, far arm, far foot, body, star, near foot, near arm, mane, head, face.
// The body is firm (breathing and the shared squash only). The life is in the SECONDARY motion: the head bobs and leans a little
// late, the mane follows the head, and the leaf tail is a chain of three springs so its tip arrives last.
// Coordinates come from cutout.py's "design space" (the concept image, mirrored so that +x is toward the facing).

// ---- this creature's anatomy, in design px. A new creature of the same kind only needs these numbers changed.
const RIG = {
  heightUnits: 80,               // floor_y..top_y of the design becomes this many world units (the jelly's body is 70)
  neck: [584, 478],              // the head tilts around here
  maneCentre: [527, 372],
  bodyBase: [569, 815],          // the body breathes from its bottom
  footGive: { wide: 1.4, flat: 1.6, dip: 250, air: 0.06 },   // per unit of (squash x slider): widen, flatten, body sinks (design px); extra stretch in the air
  orderOf: { tail: 99.1, arm_far: 99.3, foot_far: 99.4, body: 100, orb: 101, foot_near: 104, arm_near: 106, mane: 108, head: 110, face: 111 },
  depth: { tail: -6, arm_far: -4, foot_far: -3, body: 0, orb: 0.6, foot_near: 3, arm_near: 5, mane: 2, head: 4 },   // small z offsets: parallax while turning
  edge: { body: "#b0705a", head: "#b0705a", mane: "#2f5a66", tail: "#1f4a3c" },                               // the card's edge during the flip
};

export default {
  id: "cat", label: "leaf cat", textures: "textures/cat/", presetKey: "rigPresets_cat", lastKey: "rigLastPreset_cat",
  // the owner's tuned jelly (settings.json) as the starting feel, except where the anatomy differs (marked)
  defaults: {
    armRest: 0.12,               // the cat's arm art already hangs; the jelly's 0.37 would fold it into the belly
    armSwing: 1.2, shoulderY: 550, armInset: 15,     // own shoulder height; inset 40 buries these arms in the body
    walkLean: 0.5, leanSpeed: 1, armK: 120, armC: 7, squash: 0.55, anticip: 0.3, hopH: 36, gravity: 430, turnDur: 0.3, walkSpeed: 45, walkYaw: 0.08,
    orbGlow: 1, orbSize: 1, orbShift: 0, orbY: 0,    // "orb" = the belly star, at its place in the concept art
    stepLift: 4, breath: 1, headSway: 1, maneSway: 1, tailSway: 1, tailK: 45, tailC: 5,
    headSide: 0.7, footSquash: 0.6,
  },
  shoulder: [480, 700],
  sliders: [
    ["Body and head", null],
    ["headSide", "head sway (side to side)", 0, 1.5, 0.05], ["footSquash", "foot squash (hop)", 0, 1.5, 0.05], ["breath", "breathing", 0, 3, 0.05], ["headSway", "head lag and bob", 0, 3, 0.05], ["maneSway", "mane lag", 0, 3, 0.05], ["stepLift", "foot lift (walk)", 0, 10, 0.25],
    ["Leaf tail", null],
    ["tailSway", "tail motion", 0, 3, 0.05], ["tailK", "tail stiffness", 10, 200, 5], ["tailC", "tail damping", 0.5, 15, 0.25],
    ["Star", null],
    ["orbShift", "star shift toward facing (px)", -40, 40, 1], ["orbY", "star height (px, + = up)", -40, 40, 1], ["orbGlow", "star glow", 0, 2, 0.05], ["orbSize", "star size", 0.5, 1.6, 0.05],
  ],
  faceButtons: ["happy", "surprised", "sleepy", "asleep", "calm", "flat", "sad", "cry", "laughing", "blink"],

  async build({ THREE, S, MAN, T, mir, reg, tintables, canvasTex, gridMesh, clamp }) {
    const D = MAN.design, U = RIG.heightUnits / (D.floor_y - D.top_y);
    const sx = (x) => (x - D.centre_x) * U, sy = (y) => (D.floor_y - y) * U;           // design px -> body-local units
    const flipEdges = [];
    const upper = new THREE.Group(); mir.add(upper);      // everything that rests on the legs: it sinks onto the feet when they squash
    const Spring = class {                    // same integrator as the sim's springs
      constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; this.t = 0; }
      step(dt) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } }
    };
    const material = (map, color) => new THREE.MeshBasicMaterial({ map, color: color ?? 0xffffff, transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const mesh = (geo, map, order) => { const m = new THREE.Mesh(geo, material(map)); m.renderOrder = order; m.frustumCulled = false; return m; };
    const silhouette = (tex) => { const img = tex.image, c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d");
      g.drawImage(img, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    // paper edge while flipping: copies of the part's silhouette (sharing its geometry, so they bend with it) stacked behind it
    function addEdges(group, m, name) {
      const tex = silhouette(T[name]);
      for (let k = 0; k < 6; k++) { const e = mesh(m.geometry, tex, 98.5 - k * 0.01); e.material.color.set(RIG.edge[name]); e.position.copy(m.position); e.visible = false; e.userData = { k, base: m.position.z }; group.add(e); flipEdges.push(e); }
    }
    // a part: a group at its pivot (the thing that gets rotated and moved) holding the textured quad
    function part(name, pivot, parent = upper, order = RIG.orderOf[name]) {
      const p = MAN.parts[name], g = new THREE.Group(), pv = pivot || p.pivot;
      g.position.set(sx(pv[0]), sy(pv[1]), RIG.depth[name]); parent.add(g);
      const m = reg(mesh(new THREE.PlaneGeometry(p.w * U, p.h * U), T[name], order));
      m.position.set((p.x + p.w / 2 - pv[0]) * U, -(p.y + p.h / 2 - pv[1]) * U, 0); g.add(m);
      return { g, m, pv, rest: g.position.clone() };
    }

    // ---- tail: a subdivided quad, bent around its stem end; how much depends on the distance from the stem
    const TP = MAN.parts.tail, tailBase = [sx(TP.pivot[0]), sy(TP.pivot[1])];
    const BEND = 0.4;                                                                  // never bend the leaf further than this (rad): it starts to look broken
    const tail = gridMesh(T.tail, sx(TP.x), sy(TP.y + TP.h), TP.w * U, TP.h * U, 16, 20, RIG.orderOf.tail);
    tail.position.z = RIG.depth.tail; upper.add(tail);
    const rest = tail.userData.rest, far = { x: sx(TP.x) - tailBase[0], y: sy(TP.y) - tailBase[1] }, len = Math.hypot(far.x, far.y);
    addEdges(upper, tail, "tail");

    const armFar = part("arm_far"), footFar = part("foot_far", null, mir);
    const body = part("body", RIG.bodyBase); addEdges(body.g, body.m, "body");
    // the belly star and its halo ride in the body group, so they breathe with it
    const O = MAN.parts.orb, oc = [O.x + O.w / 2, O.y + O.h / 2];
    const orbRest = { x: (oc[0] - RIG.bodyBase[0]) * U, y: -(oc[1] - RIG.bodyBase[1]) * U };
    const orb = mesh(new THREE.PlaneGeometry(O.w * U, O.h * U), T.orb, RIG.orderOf.orb); orb.position.z = RIG.depth.orb; body.g.add(reg(orb));
    const halo = mesh(new THREE.PlaneGeometry(1, 1), canvasTex(20, 20, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 10);
      r.addColorStop(0, "rgba(255,236,150,.8)"); r.addColorStop(.3, "rgba(255,214,120,.45)"); r.addColorStop(.62, "rgba(255,190,100,.14)"); r.addColorStop(1, "rgba(255,180,90,0)"); g.fillStyle = r; g.fillRect(-10, -10, 20, 20); }, 32), RIG.orderOf.orb - 0.5);                    // under the star, so the star itself stays crisp
    halo.material.blending = THREE.AdditiveBlending; body.g.add(halo);

    const footNear = part("foot_near", null, mir), armNear = part("arm_near");
    const mane = part("mane", RIG.maneCentre); addEdges(mane.g, mane.m, "mane");
    const head = part("head", RIG.neck); addEdges(head.g, head.m, "head");
    // for sitting: the outline of each foot (its mesh's own units), to find the lowest point however it is turned
    const outline = (name) => { const img = T[name].image, c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d");
      g.drawImage(img, 0, 0); const a = g.getImageData(0, 0, c.width, c.height).data, p = MAN.parts[name], pts = [];
      for (let x = 0; x < c.width; x += 4) { let top = -1, low = -1; for (let y = 0; y < c.height; y++) if (a[(y * c.width + x) * 4 + 3] > 128) { if (top < 0) top = y; low = y; }
        if (top >= 0) for (const y of [top, low]) pts.push([(x / c.width - 0.5) * p.w * U, (0.5 - y / c.height) * p.h * U]); }
      return pts; };
    const soles = [outline("foot_near"), outline("foot_far")];
    const faces = {};
    for (const k in MAN.faces) { const m = reg(mesh(head.m.geometry, T["face_" + k], RIG.orderOf.face)); m.position.copy(head.m.position); m.visible = false; head.g.add(m); faces[k] = m; }

    // ---- secondary motion
    const headX = new Spring(120, 10), headY = new Spring(170, 9), headLean = new Spring(55, 8);
    const maneX = new Spring(70, 6), maneY = new Spring(90, 6), maneR = new Spring(45, 5);
    const tailS = [new Spring(45, 4), new Spring(45, 4), new Spring(45, 4)];
    let pvx = 0, pvh = 0, shown = "";

    // which overlay for the pose's face: the cat has more faces than the jelly, used where they fit
    function faceFor(sim, f) {
      const m = sim.mood;
      if (f === "laughing") return Math.sin(sim.pt * 2.6) > -0.2 ? "laughing" : "happy";     // happy mood: laughs, then a content smile
      if (f === "sleepy" && m === "sleepy" && sim.pt > 2.2) return "calm";                  // eyes finally close
      if (m === "wake" && sim.pt < 0.3) return "flat";                                      // not a morning cat
      if (f === "asleep" && m !== "asleep") return "blink";
      return f;
    }

    return {
      flipEdges, shadowW: 56, lift: 16, filmScale: 1.2,
      leanZ: (P) => P.lean,                       // the whole body leans; the head's own tilt is separate
      step(sim, dt) {
        const dvx = sim.vx - pvx, dvh = sim.vh - pvh; pvx = sim.vx; pvh = sim.vh;
        const m = sim.mood, t = sim.time, P = sim.pose();
        // head: keeps going when the body stops or lands, lags when it takes off
        headX.v += -dvx * 0.05; headY.v += -dvh * 0.045; headLean.t = P.lean;
        headX.step(dt); headY.step(dt); headLean.step(dt);
        // mane: chases the head on softer springs
        maneX.t = headX.x; maneY.t = headY.x; maneR.t = P.headTilt * 0.55; maneR.v += -dvx * 0.004;
        maneX.step(dt); maneY.step(dt); maneR.step(dt);
        // tail: the root gets the drive, each next link follows the one before
        const droop = m === "asleep" ? 0.28 : m === "sleepy" ? 0.16 : 0;               // + = the leaf sinks
        const sit = P.sit || 0;                                                   // sitting: the leaf comes to rest on the ground
        const drive = droop + 0.42 * sit + Math.sin(t * 2.1) * (m === "asleep" ? 0.025 : 0.09 - 0.06 * Math.min(1, sit)) + (P.moving ? Math.sin(t * 11) * 0.07 : 0) + (m === "happy" ? Math.sin(t * 9) * 0.22 : 0);
        tailS.forEach((s, i) => { s.k = S.tailK; s.c = S.tailC; s.t = i === 0 ? drive * S.tailSway : tailS[i - 1].x; });
        tailS[0].v += (dvh * 0.008 + dvx * 0.008) * S.tailSway;
        for (const s of tailS) s.step(dt);
      },
      apply(sim, P, fk) {
        const t = sim.time, breath = (sim.mood === "asleep" ? Math.sin(t * 1.6) * 1.6 : Math.sin(t * 2.3)) * S.breath;
        // tail: rotate every vertex around the stem by an angle read along the chain (stem stiff, tip = the last link)
        const pos = tail.geometry.attributes.position, chain = [0, ...tailS.map(s => clamp(s.x, -BEND, BEND))];
        for (let i = 0; i < pos.count; i++) {
          const dx = rest[i * 3] - tailBase[0], dy = rest[i * 3 + 1] - tailBase[1], u = clamp(Math.hypot(dx, dy) / len, 0, 1);
          const k = Math.min(2, Math.floor(u * 3)), a = (chain[k] + (chain[k + 1] - chain[k]) * (u * 3 - k)) * Math.min(1, u * 2.5);
          const c = Math.cos(a), s = Math.sin(a);
          pos.setXY(i, tailBase[0] + dx * c - dy * s, tailBase[1] + dx * s + dy * c);
        }
        pos.needsUpdate = true;
        // body: firm, just breathing
        body.g.scale.set(1 + breath * 0.008, 1 + breath * 0.014, 1);
        // head, face, mane
        // "head sway" scales every sideways part of the head: its lag (hx), running ahead into a turn, and its tilt. Not the up-down bob.
        const side = S.headSide;
        const hx = headX.x * S.headSway * side, hy = headY.x * S.headSway + breath * 0.35;
        const sit = P.sit || 0, turnAhead = (P.headYaw - P.yaw) * 9 * side, nod = (sim.mood === "sleepy" ? -1.2 : sim.mood === "asleep" ? -2.4 : 0) - 1.2 * sit;
        head.g.position.set(head.rest.x + hx + turnAhead, head.rest.y + hy + nod, head.rest.z);
        const wobble = sim.jsway.x * 0.3, droop = P.headTilt - wobble;                        // droop = the sleepy head tilt: a pose, not sway
        head.g.rotation.z = -(droop + wobble * side) * 0.35 - (headLean.x - P.lean) * 1.6 * S.headSway * side;
        mane.g.position.set(mane.rest.x + maneX.x * S.maneSway * side + turnAhead * 0.5, mane.rest.y + maneY.x * S.maneSway + breath * 0.3 + nod * 0.6, mane.rest.z);
        mane.g.rotation.z = -maneR.x * S.maneSway * side;           // the collar goes with the head, or they would slide apart
        // belly star: place, size, pulse, glow
        const pulse = 1 + 0.06 * Math.sin(t * 2.2) + 0.03 * Math.sin(t * 5.3), glow = S.orbGlow * (sim.mood === "asleep" ? 0.6 : 1) * (0.85 + 0.15 * Math.sin(t * 2.2));
        orb.position.x = orbRest.x + S.orbShift * U; orb.position.y = orbRest.y + S.orbY * U; orb.scale.set(S.orbSize * pulse, S.orbSize * pulse, 1);
        const hs = 30 * S.orbSize * (0.9 + 0.1 * pulse) * (0.7 + 0.5 * S.orbGlow); halo.scale.set(hs, hs, 1); halo.position.set(orb.position.x, orb.position.y, 0.8); halo.material.opacity = clamp(0.65 * glow, 0, 1);
        // face
        const want = faces[fk] ? fk : "idle", k = fk === P.face ? faceFor(sim, want) : want;      // fk differs from the pose's face when forced from the panel
        if (k !== shown) { shown = k; for (const n in faces) faces[n].visible = n === k; }
        // feet: step in turn, and squash with the same spring as the body (+ = crouch or landing), a little stretched in the air
        const G = RIG.footGive, give = (sim.sq.x - G.air * clamp(sim.h / 12, 0, 1)) * S.footSquash;
        upper.position.y = -give * G.dip * U - 9.5 * clamp(sit, 0, 1.1);            // sitting: down onto the ground                                          // the legs shorten or lengthen under the body
        [[footNear, 1], [footFar, -1]].forEach(([f, s], i) => {
          const up = P.moving ? Math.max(0, s * P.step) : 0, air = clamp(sim.h / 14, 0, 1);
          f.g.scale.set(1 + give * G.wide, 1 - give * G.flat, 1);                      // pivot = the sole, so it stays on the ground
          f.g.position.set(f.rest.x + up * 1.6, f.rest.y + up * S.stepLift * 0.8 + air * 1.2, f.rest.z); f.g.rotation.z = up * 0.18 - air * 0.12 * s;
          // sitting: both feet come out in front, pointing the way it faces (+x here; `mir` turns the whole creature), the
          // near one in front and lower, the far one a little behind and higher; the leg turns forward so the toes come up
          const u = clamp((sit - 0.15) / 0.85, 0, 1.15), reach = S.sitReach ?? 1, near = s > 0;
          f.m.renderOrder = u > 0.25 ? (near ? 105 : 104.5) : RIG.orderOf[near ? "foot_near" : "foot_far"];
          if (u <= 0) return;
          const a = (90 + (S.sitAngle ?? 15)) * Math.PI / 180 * u, fx = 1, fy = 1 - 0.22 * u, c = Math.cos(a), sn = Math.sin(a);          // foreshortened: it points partly at us
          const x0 = f.rest.x + f.m.position.x, y0 = f.rest.y + f.m.position.y;                            // the middle of the foot, standing
          // both rest on one ground line (the far one a touch higher: three-quarter view), placed by their real lowest point
          const low = Math.min(...soles[i].map(([x, y]) => x * fx * sn + y * fy * c)), ground = near ? -2.5 : -0.5;
          const cx = x0 + ((near ? 3 : 17) * reach - x0) * u, cy = y0 + (ground - low - y0) * u;
          const mx = f.m.position.x * fx, my = f.m.position.y * fy;
          // the same depth for both: a difference in depth shows as a difference in height under the tilted camera
          f.g.scale.set(fx, fy, 1); f.g.rotation.z = a; f.g.position.set(cx - (mx * c - my * sn), cy - (mx * sn + my * c), f.rest.z + (4 - f.rest.z) * Math.min(1, u));
        });
        // arms: same rules as the jelly. Always the near arm (side -1) in front and the far arm behind, in the art's own space;
        // the mirror group swaps their screen sides only when the facing flips, at the edge-on moment of the card flip.
        [[sim.armL, armNear, -1], [sim.armR, armFar, 1]].forEach(([j, a, side]) => {
          a.g.position.x = a.rest.x - side * S.armInset * U;                                      // inset: toward (+) or away from (-) the centre line
          a.g.position.y = sy(S.shoulderY) + breath * 0.3;
          const swing = (j.flare.x * 1.1 + (P.moving ? side * P.step * 0.18 : 0) + (sim.mood === "happy" ? 0.12 + 0.1 * Math.sin(t * 9 + (side > 0 ? 0 : 1.7)) : 0)) * S.armSwing;
          a.g.rotation.z = side * (swing - S.armRest - 0.3 * sit) + j.lag.x * 0.9 * S.armSwing * mir.scale.x;
        });
      },
    };
  },
};
