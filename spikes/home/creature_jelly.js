// The jelly: a one-piece body whose mesh wobbles on springs, a glowing orb inside, arms; the face is painted on overlays on the body.
// (Moved out of main.js unchanged when the second creature arrived.)
export default {
  id: "jelly", label: "jelly", textures: "textures/", presetKey: "rigPresets", lastKey: "rigLastPreset",
  defaults: {},                                   // main.js's DEF is the jelly's baseline
  shoulder: [400, 680],
  sliders: [
    ["Jelly", null],
    ["jelly", "wobble amount", 0, 2.5, 0.05], ["jellyK", "wobble stiffness", 30, 400, 5], ["jellyC", "wobble damping", 0.5, 20, 0.25], ["stepLift", "leg lift (walk)", 0, 6, 0.1],
    ["Orb", null],
    ["orbShift", "orb shift toward facing (sheet px)", -20, 40, 1], ["orbY", "orb height (sheet px, + = up)", -30, 30, 1], ["orbGlow", "orb glow", 0, 2, 0.05], ["orbSize", "orb size", 0.5, 2, 0.05],
  ],
  faceButtons: ["sad"],
  shadowW: 46, lift: 0,                           // shadow width; extra height for hearts and z's

  async build({ THREE, S, MAN, T, mir, reg, tintables, canvasTex, gridMesh, clamp }) {
    const rig = {};
    let lastFace = "";
    const BP = MAN.parts.body, BODY_H = 70, U = BODY_H / BP.h;                 // units per sheet pixel
    const BCX = BP.x + BP.w / 2, BBOT = BP.y + BP.h - 3;                            // sheet px of the body's centre line and its soles (3 px crop pad)
    const sx2u = (sx) => (sx - BCX) * U, sy2u = (sy) => (BBOT - sy) * U;            // sheet px -> body-local units

    const rectOf = (p) => ({ x0: sx2u(p.x), y0: sy2u(p.y + p.h), w: p.w * U, h: p.h * U });
    const ORDER = { armFar: 99.8, body: 100, orb: 101, face: 102, armNear: 110 };

    // body (with the legs: the sheet's separate feet are not used, see the note in README)
    { const r = rectOf(BP); rig.body = gridMesh(T.body, r.x0, r.y0, r.w, r.h, 26, 34, ORDER.body); }
    // the paper edge, only while flipping: the body's silhouette, stacked a little behind the body (hidden and zero thickness the rest of the time)
    const flipEdges = [];
    { const img = T.body.image, c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d");
      g.drawImage(img, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace; const r = rectOf(BP);
      for (let k = 0; k < 6; k++) { const m = gridMesh(st, r.x0, r.y0, r.w, r.h, 26, 34, ORDER.body - 0.5 - k * 0.01); m.material.color.set("#4f93a8"); tintables.pop(); m.visible = false; m.userData.k = k; flipEdges.push(m); } }
    // glowing orb inside the belly: the disc from the sheet plus a soft additive halo
    rig.orbCentre = { x: 0, y: sy2u(555) };
    { const OP = MAN.parts.orb, w = OP.w * U, h = OP.h * U;
      rig.orb = gridMesh(T.orb, -w / 2, -h / 2, w, h, 10, 10, ORDER.orb); rig.orb.userData.orbRect = [w, h];
      const halo = canvasTex(20, 20, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 10); r.addColorStop(0, "rgba(255,236,150,.95)"); r.addColorStop(.28, "rgba(255,214,120,.5)"); r.addColorStop(.6, "rgba(255,190,100,.14)"); r.addColorStop(1, "rgba(255,180,90,0)"); g.fillStyle = r; g.fillRect(-10, -10, 20, 20); }, 32);
      rig.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthTest: false, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      rig.halo.renderOrder = ORDER.orb + 0.5; rig.halo.frustumCulled = false; mir.add(rig.halo); }
    // faces: overlays on the faceless body, one per expression, all the same size grid so they ride the same wobble
    rig.faces = {};
    for (const k of Object.keys(MAN.faces)) { const f = MAN.faces[k]; const w = f.w * U, h = f.h * U;
      const m = gridMesh(T["face_" + k], sx2u(f.x), sy2u(f.y + f.h), w, h, 12, 8, ORDER.face); m.visible = false; rig.faces[k] = m; }
    // arms: pivot at the shoulder (the thick end of the arm), attached on the body's flank. Sheet-pixel positions, found by eye from the sheet.
    const ARM = { L: { pivotArt: [236, 172], at: [296, 462], side: -1 }, R: { pivotArt: [786, 172], at: [716, 462], side: 1 } };
    rig.arms = ["L", "R"].map(k => { const A = ARM[k], P_ = MAN.parts["arm_" + k];
      const g = new THREE.Group(); g.position.set(sx2u(A.at[0]), sy2u(A.at[1]), 5); mir.add(g);
      const m = reg(new THREE.Mesh(new THREE.PlaneGeometry(P_.w * U, P_.h * U), new THREE.MeshBasicMaterial({ map: T["arm_" + k], transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide })));
      m.position.set(((P_.x + P_.w / 2) - A.pivotArt[0]) * U, -((P_.y + P_.h / 2) - A.pivotArt[1]) * U, 0); m.renderOrder = ORDER.armNear; m.frustumCulled = false; g.add(m);
      return { g, m, side: A.side, rest: new THREE.Vector3(sx2u(A.at[0]), sy2u(A.at[1]), 5) }; });
    // the legs' x positions (centres of the two legs in the body texture), for the stepping lift
    rig.legX = [sx2u(415), sx2u(610)];

    // ---- sitting: the painted-on legs are trimmed off the body, and the sheet's separate leg is placed in front, twice
    const cutCanvas = (img, draw) => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0); draw(g, c);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    // the body's underside in body.png pixels, on the painted outline's outer edge down both sides (so the new outline
    // carries straight on from the old one), then across where the legs were
    const BELLY = [[3, 420], [5, 440], [8, 460], [12, 480], [19, 500], [29, 520], [42, 540], [58, 560], [83, 580], [110, 599], [170, 614], [260, 621], [340, 612], [402, 594], [438, 576], [457, 560], [475, 540], [489, 520], [498, 500], [505, 480], [509, 460], [512, 440], [513, 420]];
    const belly = (g) => { g.beginPath(); g.moveTo(...BELLY[0]); for (const p of BELLY) g.lineTo(...p); };
    const seatedMap = cutCanvas(T.body.image, (g, c) => { const [first, last] = [BELLY[0], BELLY[BELLY.length - 1]];
      g.globalCompositeOperation = "destination-out"; belly(g); g.lineTo(c.width, last[1]); g.lineTo(c.width, c.height); g.lineTo(0, c.height); g.lineTo(0, first[1]); g.closePath(); g.fill();
      g.globalCompositeOperation = "source-atop"; belly(g); g.strokeStyle = "#2b4c7a"; g.lineWidth = 16; g.lineCap = "round"; g.stroke(); });
    const standingMap = rig.body.material.map;
    // Sitting like a toddler: two feet out in front, both pointing the way it faces (art space +x; `mir` turns the whole
    // creature, so neither foot is ever flipped by itself). Only the foot and a short bit of leg are used, the rest of the
    // leg is "under" the body.
    const legImg = T.foot_L.image, legMap = cutCanvas(legImg, (g, c) => {          // trimmed above the ankle, with a rounded end
      const top = 92, keep = () => { g.beginPath(); g.moveTo(0, c.height); g.lineTo(0, top + 55); g.quadraticCurveTo(10, top, 82, top); g.quadraticCurveTo(142, top, 142, top + 55); g.lineTo(c.width, top + 55); g.lineTo(c.width, c.height); g.closePath(); };
      g.globalCompositeOperation = "destination-in"; keep(); g.fill(); g.globalCompositeOperation = "source-atop"; g.beginPath(); g.moveTo(6, top + 52); g.quadraticCurveTo(16, top + 3, 82, top + 3); g.quadraticCurveTo(134, top + 3, 140, top + 52); g.strokeStyle = "#2b4c7a"; g.lineWidth = 8; g.stroke(); });
    const LW = MAN.parts.foot_L.w * U, LH = MAN.parts.foot_L.h * U;
    // near (in front, lower) and far (a little behind and higher); where the middle of each visible foot ends up
    const legs = [{ i: 0, x: 3, y: 4.5, order: 107 }, { i: 1, x: 18, y: 8, order: 106 }].map(l => { const g = new THREE.Group(); mir.add(g);
      const geo = new THREE.PlaneGeometry(LW, LH); geo.translate(0, LH * 0.22, 0);                            // turns about the middle of what is left
      const m = reg(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: legMap, transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide })));
      m.frustumCulled = false; m.renderOrder = l.order; g.add(m); g.visible = false; return { g, ...l }; });

    // The jelly: where does the body point (x,y) (body-local units, y up from the soles) end up?
    // Layers: a top that lags sideways (sway), a stretch/squash (bob) that is strongest at the top, a belly that follows with a delay (bob2),
    // a constant slow ripple, and the legs that lift in turn while walking.
    const J = { drop: 0, headLag: 0, sway: 0, bob: 0, bob2: 0, t: 0, step: 0, moving: false, amt: 1, dir: 1 };
    const LEG_W = 110 * U;
    function deform(x, y, out) {
      const hn = clamp(y / BODY_H, 0, 1.2), a = J.amt, bell = Math.sin(Math.PI * clamp(hn, 0, 1));
      let dx = 0, dy = 0;
      dx += J.sway * J.dir * 9 * Math.pow(hn, 1.6) * a;
      dx += J.headLag * J.dir * 60 * Math.pow(hn, 2.2);                                  // the head's lean follows the body's: the top bends a little after it                                 // top lags behind (J.dir: the art may be mirrored)
      dy -= J.drop;                                                                    // sitting: the whole body comes down onto the ground
      dy += y * hn * 0.30 * J.bob * a;                                                  // stretch up when bob > 0 (squash when < 0), most at the top
      const squeeze = 1 - 0.28 * J.bob * a * bell + 0.22 * (J.bob2 - J.bob) * a * bell;  // thinner when stretched; the belly lags the top
      const sxn = x * squeeze;
      dx += sxn - x;
      dx += Math.sin(J.t * 2.6 + hn * 6) * 0.45 * a * hn + Math.sin(J.t * 4.1 + hn * 9 + 1.3) * 0.2 * a * hn;   // always a little alive
      dy += Math.sin(J.t * 3.3 + x * 0.25) * 0.3 * a * hn * hn;
      if (J.moving && hn < 0.24) { const w = Math.pow(1 - hn / 0.24, 1.3);              // legs: lift one at a time
        for (let i = 0; i < 2; i++) { const g = Math.exp(-Math.pow((x - rig.legX[i]) / LEG_W, 2)), s = i === 0 ? J.step : -J.step; dy += Math.max(0, s) * S.stepLift * w * g; dx += Math.max(0, s) * 0.8 * J.dir * w * g; } }
      out[0] = x + dx; out[1] = y + dy;
    }
    const _p = [0, 0];
    function deformMesh(m) {
      const pos = m.geometry.attributes.position, r = m.userData.rest, off = m.userData.off || [0, 0];
      for (let i = 0; i < pos.count; i++) { deform(r[i * 3] + off[0], r[i * 3 + 1] + off[1], _p); pos.setXYZ(i, _p[0] - off[0] * 0, _p[1], r[i * 3 + 2]); }
      pos.needsUpdate = true;
    }
    function deformPoint(x, y) { deform(x, y, _p); return [_p[0], _p[1]]; }

    return {
      flipEdges, shadowW: this.shadowW, lift: this.lift,
      step() {},
      leanZ: (P) => P.lean + P.headTilt * 0.12,
      apply(sim, P, fk) {
        sim.headLean.t = P.lean; sim.headLean.step(Math.min(0.05, sim.dtLast || 0.016));
    // jelly state
    J.sway = sim.jsway.x; J.bob = sim.jbob.x; J.bob2 = sim.jbob2.x; J.t = sim.time; J.step = P.step; J.moving = P.moving; J.amt = S.jelly; J.dir = mir.scale.x; J.headLag = -(sim.headLean.x - P.lean);
    const sit = P.sit || 0, down = clamp((sit - 0.3) / 0.7, 0, 1.15), seated = sit > 0.3, reach = S.sitReach ?? 1;
    J.drop = 12.5 * clamp(sit, 0, 1.1);
    if (rig.body.material.map !== (seated ? seatedMap : standingMap)) rig.body.material.map = seated ? seatedMap : standingMap;
    for (const l of legs) { l.g.visible = seated;
      const x0 = rig.legX[l.i], y0 = 9;                                       // from where the leg stands, forward
      l.g.position.set(x0 + (l.x * reach - x0) * down, y0 + (l.y - y0) * down, 5);
      l.g.rotation.z = (90 + (S.sitAngle ?? -10)) * Math.PI / 180 * down; l.g.scale.setScalar(1 + 0.18 * down); }      // a bit bigger: nearer to us                                     // the sole swings forward, the toes come up
    deformMesh(rig.body); for (const m of flipEdges) { if (m.visible) deformMesh(m); }
    // orb: sits in the belly, floats a little behind the body's motion (its own lag), pulses
    const pulse = 1 + 0.06 * Math.sin(sim.time * 2.2) + 0.03 * Math.sin(sim.time * 5.3), glow = S.orbGlow * (sim.mood === "asleep" ? 0.7 : 1) * (1 + 0.15 * P.f * 0) * (0.85 + 0.15 * Math.sin(sim.time * 2.2));
    const oc = deformPoint(rig.orbCentre.x + S.orbShift * U, rig.orbCentre.y + S.orbY * U - sim.jbob2.x * 2.0 * S.jelly);   // art space is mirrored by mir, so +x is always toward the facing; it flips with the mirror at the edge-on moment of the flip
    rig.orb.position.set(oc[0], oc[1], 0.5); rig.orb.scale.set(S.orbSize * pulse, S.orbSize * pulse, 1);
    rig.orb.material.opacity = 0.9; rig.orb.material.color.setScalar(1);
    const hs = 38 * S.orbSize * (0.9 + 0.1 * pulse) * (0.7 + 0.5 * S.orbGlow); rig.halo.scale.set(hs, hs, 1); rig.halo.position.set(oc[0], oc[1], 1); rig.halo.material.opacity = clamp(0.55 * glow, 0, 1);
    // face by mood (idle = the plain face from the parts sheet)
    if (fk !== lastFace) { lastFace = fk; for (const k in rig.faces) rig.faces[k].visible = k === fk; }
    const fm = rig.faces[fk]; deformMesh(fm);
    const faceOn = P.f < 0.01 || Math.abs(Math.cos(P.yaw)) > 0.12; fm.visible = faceOn;
    fm.position.set((P.headYaw - P.yaw) * 7, 0, 1.5);                              // the face runs a little ahead of the body into a turn
    // arms: shoulder follows the wobbling flank; swing on springs; the far arm goes behind the body, the near arm in front
    [[sim.armL, rig.arms[0]], [sim.armR, rig.arms[1]]].forEach(([j, a]) => {
      const far = a.side > 0;   // (the layering rule is explained below)
      const sp = deformPoint(a.rest.x, sy2u(S.shoulderY)); a.g.position.x = sp[0] - a.side * S.armInset * U; a.g.position.y = sp[1];   // inset: each arm toward (+) or away from (-) the body's centre line, symmetric
      // rest: the art's arm is angled out, so it is rotated IN by armRest to hang along the body; swing terms are scaled by armSwing
      const swing = (j.flare.x * 1.1 + (P.moving ? a.side * P.step * 0.18 : 0) + (sim.mood === "happy" ? 0.12 + 0.1 * Math.sin(sim.time * 9 + (a.side > 0 ? 0 : 1.7)) : 0)) * S.armSwing;
      a.g.rotation.z = a.side * (swing - S.armRest - 0.22 * sit) + j.lag.x * 0.9 * S.armSwing * mir.scale.x;
      // LAYERING RULE: always exactly one arm in front and one behind, decided by which way the creature FACES (not by the instantaneous yaw).
      // In the art's own space the left arm (side -1) is always the near arm and the right arm (side +1) the far one; the mirror group (mir)
      // puts them on the correct screen sides for each facing. The roles swap on screen only when the facing flips, at the edge-on moment of the card flip.
      a.dbg = far ? "far/behind" : "front";
      a.m.renderOrder = far ? ORDER.armFar : ORDER.armNear; a.g.position.z = far ? -5 : 5; });
      },
    };
  },
};
