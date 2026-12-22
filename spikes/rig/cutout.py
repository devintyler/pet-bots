"""THROWAWAY SPIKE: parts sheet -> transparent per-part PNGs, plus face overlays from an expressions sheet.

Usage:  python cutout.py creatures/jelly.json [OUT_DIR]     (OUT_DIR defaults to the config's "out")
Needs numpy, scipy, Pillow.  Shared knobs are in PARAMS below; everything per creature is in creatures/*.json.
Two recipes: "skin" (the jelly: a one-piece body with the face on it) and "assembly" (the cat: separate head, mane, tail...,
see main_assembly; its parts are placed onto the concept image, which is the coordinate system the page uses).

What it does
 1. Background: median of the four corners. Flood from the border through pixels that are "background-like"
    (close to that colour, or shadow-like: a flat grey-lilac tone). What the flood reaches is removed.
 2. Edges: a 3 px band around the cut is re-matted. For each band pixel alpha = how far the pixel is along the line from the
    LOCAL background colour to the LOCAL foreground colour, and the colour is replaced by the foreground colour. No grey halo.
 3. Each remaining blob is a part: cropped tightly, named by where it sits in the sheet (PARAMS["layout"]).
 4. The face of the body is separated into an overlay (eyes, mouth, blush) over a "faceless" body skin: ink = what differs
    from a smooth estimate of the skin, alpha from that difference, colour un-premultiplied, so overlay-over-skin reproduces the
    original. The same is done for the six expression faces (the expression bodies have different proportions from the
    parts body, so the faces are scaled/placed by head width and head top, not by whole-body matching).
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

PARAMS = {
    "bg_tol": 30,            # colour distance from the background that still counts as background
    "orb_tol": 75,           # the glowing orb has a halo: cut it tighter (the glow is drawn in the browser instead)
    "corner": 10,            # px square at each corner used for the background colour
    "min_area": 1500,        # blobs smaller than this are specks
    "min_hole": 3000,        # keep_holes: enclosed background bigger than this stays a hole
    "band": 3,               # px band re-matted at every edge
    # shadow-like pixels: r ~ g, b a bit above r, not bright (the flat lilac ellipse under each figure)
    "shadow": {"rg_max": 16, "br_min": 10, "br_max": 80, "lum_max": 228},
    "face_zone": 0.42,       # the face lives in the top this fraction of the body height (keeps the belly/orb out)
    "face_margin": 16,       # px added around the dark/warm face seeds to make the face window
    "ink_lo": 14, "ink_hi": 38, "window_grow": 28,   # window = the features grown by this many px (not a rectangle: no box edges)
    "hyst": 0.5, "region_pad": 1.18,   # colour distance from the skin: alpha ramps from 0 at lo to 1 at hi
    "skin_sigma": 9,         # smoothing of the skin estimate
    "face_feather": 0.7,
    "white_min": 232,        # pixels this bright in every channel inside the face window are highlights, not skin     # px blur of overlay alpha (soft edges)
}
P = PARAMS
HERE = Path(__file__).resolve().parent      # spikes/rig
ROOT = HERE.parent.parent                    # the repo (sheet paths in the configs are relative to it)


def lum(a): return a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11


def cut(rgb, tol, shadow_on=True, keep_holes=False):
    """rgb float (h,w,3) -> (alpha (h,w), clean rgb (h,w,3), fg bool mask).
    shadow_on: also remove flat lilac drop shadows (turn OFF for sheets without shadows: a navy outline looks "shadow-like" to it).
    keep_holes: background-coloured areas fully enclosed by a part stay transparent if they are big (the centre of a mane ring)."""
    h, w, _ = rgb.shape; c = P["corner"]
    corners = np.concatenate([rgb[:c, :c].reshape(-1, 3), rgb[:c, -c:].reshape(-1, 3), rgb[-c:, :c].reshape(-1, 3), rgb[-c:, -c:].reshape(-1, 3)])
    bg = np.median(corners, axis=0)
    dist = np.linalg.norm(rgb - bg, axis=2)
    s = P["shadow"]; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    shadow = (np.abs(r - g) < s["rg_max"]) & (b - r > s["br_min"]) & (b - r < s["br_max"]) & (lum(rgb) < s["lum_max"])
    cand = (dist < tol) | (shadow & shadow_on)
    lab, n = ndi.label(cand)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); border = border[border > 0]
    outside = np.isin(lab, border)
    fg = ~outside
    # drop specks, fill pinholes
    lab, n = ndi.label(fg); area = ndi.sum(fg, lab, range(1, n + 1))
    fg = np.isin(lab, [i + 1 for i, a in enumerate(area) if a >= P["min_area"]])
    fg = ndi.binary_fill_holes(fg)
    if keep_holes:
        lab, n = ndi.label(fg & (dist < tol)); area = ndi.sum(np.ones_like(dist), lab, range(1, n + 1))
        fg &= ~np.isin(lab, [i + 1 for i, a in enumerate(area) if a >= P["min_hole"]])
    outside = ~fg
    # re-matte the edge band
    k = P["band"]
    fg_core = ndi.binary_erosion(fg, iterations=k); out_core = ndi.binary_erosion(outside, iterations=k)
    band = ~(fg_core | out_core)
    iF = ndi.distance_transform_edt(~fg_core, return_distances=False, return_indices=True)
    iB = ndi.distance_transform_edt(~out_core, return_distances=False, return_indices=True)
    F = rgb[iF[0], iF[1]]; B = rgb[iB[0], iB[1]]
    d = F - B; dd = (d * d).sum(axis=2)
    a_band = np.clip(((rgb - B) * d).sum(axis=2) / np.maximum(dd, 1), 0, 1)
    a_band = np.where(dd < 400, fg.astype(float), a_band)          # nearly the same colour: trust the hard mask
    alpha = np.where(fg_core, 1.0, np.where(out_core, 0.0, a_band))
    out = np.where(band[..., None], F, rgb)
    return alpha, out, fg


def blobs(fg):
    lab, n = ndi.label(fg)
    objs = ndi.find_objects(lab)
    res = []
    for i, sl in enumerate(objs, 1):
        m = lab == i
        res.append({"id": i, "mask": m, "slice": sl, "area": int(m.sum()), "cy": (sl[0].start + sl[0].stop) / 2, "cx": (sl[1].start + sl[1].stop) / 2})
    return sorted(res, key=lambda b: -b["area"])


def save_rgba(path, rgb, alpha, box, scale=1.0):
    y0, y1, x0, x1 = box
    im = np.dstack([np.clip(rgb[y0:y1, x0:x1], 0, 255), alpha[y0:y1, x0:x1] * 255]).astype(np.uint8)
    img = Image.fromarray(im, "RGBA")
    # transparent pixels keep the colour of their neighbours (so linear filtering in the browser never mixes in black)
    img.save(path)


def bleed_colour(rgb, alpha):
    """fill the colour of fully transparent pixels with the nearest opaque colour"""
    idx = ndi.distance_transform_edt(alpha < 0.02, return_distances=False, return_indices=True)
    return rgb[idx[0], idx[1]]


def norm_conv(rgb, weight, sigma):
    """smooth colour estimate from the pixels with weight 1 (normalised convolution). Where a big hole (an eye) leaves too little
    weight at this sigma, fall back to wider and wider blurs so the fill never turns into noise."""
    res = None; got = None
    for sg in (sigma, sigma * 2.5, sigma * 6):
        num = np.stack([ndi.gaussian_filter(rgb[..., i] * weight, sg, truncate=3) for i in range(3)], -1)
        den = ndi.gaussian_filter(weight, sg, truncate=3)[..., None]
        est = num / np.maximum(den, 1e-6); ok = den > 0.08
        if res is None: res, got = est, ok
        else: res = np.where(got, res, est); got = got | ok
    return res


def row_run(mask, y):
    """(x_left, x_right) of the longest run of True in row y"""
    row = mask[int(y)]; xs = np.flatnonzero(row)
    if len(xs) == 0: return None
    lab, n = ndi.label(row)
    best = max(range(1, n + 1), key=lambda i: (lab == i).sum()); xs = np.flatnonzero(lab == best)
    return xs[0], xs[-1]


def region_masks(regions, shape):
    """soft ellipse mask per region (1 inside, ~2 px falloff) -> list of (kind, mask)"""
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]; out = []
    for r in regions:
        pad = 1.0 if r['k'] == 'blush' else P['region_pad']          # hand-drawn ellipses are a little snug on dark strokes
        rx, ry = r['r'][0] * pad, r['r'][1] * pad
        d = np.sqrt(((xx - r['c'][0]) / rx) ** 2 + ((yy - r['c'][1]) / ry) ** 2)
        out.append((r['k'], np.clip((1 - d) * min(rx, ry) / 2.0, 0, 1)))
    return out


def find_face(rgb, body_mask, regions):
    """returns dict: alpha (h,w) of the face ink, colour, skin estimate, window box, centre of the ink, body measures"""
    h, w, _ = rgb.shape
    ys = np.flatnonzero(body_mask.any(axis=1)); top, bot = ys[0], ys[-1]
    zone = np.zeros_like(body_mask); zone[top: int(top + P["face_zone"] * (bot - top))] = True
    interior = ndi.binary_erosion(body_mask, iterations=10) & zone
    # seeds: dark outline ink, or warm (blush / tongue): the teal skin always has r well below g
    rm = region_masks(regions, rgb.shape[:2]); union = np.max([m for _, m in rm], axis=0)
    # glow = soft, large, yellow (the orb): never part of a face, and never used as skin colour either
    glow = ndi.binary_dilation(((rgb[..., 1] - rgb[..., 2]) > 45) & (rgb[..., 0] > 190), iterations=3)
    win = (union > 0) & interior
    skin_w = (interior & ~ndi.binary_dilation(union > 0.01, iterations=3) & ~glow).astype(float)
    skin = norm_conv(rgb, skin_w, P["skin_sigma"])
    dist = np.linalg.norm(rgb - skin, axis=2)
    a0 = np.clip((dist - P["ink_lo"]) / (P["ink_hi"] - P["ink_lo"]), 0, 1)
    warm = np.clip(((rgb[..., 0] - rgb[..., 1]) + 25) / 20, 0, 1)             # pink/salmon: r close to or above g (teal skin has r far below g)
    a = np.zeros_like(a0)
    # strokes/eyes/mouth: drop the faint 0..15% haze (small skin differences) and re-ramp, so no pale ghost is left near them
    a_hard = np.clip((a0 - 0.15) / 0.45, 0, 1)
    for k, m in rm: a = np.maximum(a, (a0 * warm if k == "blush" else a_hard) * m)
    a = a * ~glow * interior
    # hysteresis: keep only faint pixels that touch real ink (drops stray patches where the two skins differ a little)
    lab, n = ndi.label(a > 0.05); strong = np.unique(lab[a > P["hyst"]]); a = a * np.isin(lab, strong[strong > 0])
    a = ndi.gaussian_filter(a, P["face_feather"])
    # un-premultiply so that overlay over skin gives back the original pixel
    col = np.where(a[..., None] > 0.02, (rgb - (1 - a[..., None]) * skin) / np.maximum(a[..., None], 0.02), skin)
    col = np.clip(col, 0, 255)
    ys2, xs2 = np.nonzero(a > 0.3)
    cx, cy = (xs2.min() + xs2.max()) / 2, (ys2.min() + ys2.max()) / 2
    # head measures: width of the body at the face row, and its mid x; top of head
    fr = int(cy); run = row_run(body_mask, fr)
    return dict(alpha=a, col=col, skin=skin, win=win, cx=cx, cy=cy, top=top, hw=run[1] - run[0] + 1, hx=(run[0] + run[1]) / 2, row=fr)


def main_skin(cfg, parts_path, expr_path, out_dir):
    """the jelly recipe: face painted on the body; overlays = what differs from a smooth skin estimate"""
    global FACES
    FACES = json.load(open(HERE / cfg["faces"]))
    P["layout"] = cfg["layout"]; P["expr_names"] = cfg["expr_names"]
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    sheet = np.asarray(Image.open(parts_path).convert("RGB")).astype(float)
    H, W, _ = sheet.shape
    alpha, clean, fg = cut(sheet, P["bg_tol"])
    alpha_orb, clean_orb, fg_orb = cut(sheet, P["orb_tol"])
    bl = blobs(fg)
    manifest = {"sheet": [W, H], "parts": {}, "faces": {}}
    body = bl[0]; rest = bl[1:]
    named = {"body": body}
    for name, (fx0, fx1), (fy0, fy1) in P["layout"]:
        for b in rest:
            if b["id"] in [v["id"] for v in named.values()]: continue
            if fx0 * W <= b["cx"] <= fx1 * W and fy0 * H <= b["cy"] <= fy1 * H: named[name] = b; break
    for name, b in named.items():
        if name == "orb":       # take the tighter cut at the same place
            lab2, _ = ndi.label(fg_orb); l = np.bincount(lab2[int(b["cy"]), int(b["cx"])].reshape(-1))
            m2 = lab2 == lab2[int(b["cy"]), int(b["cx"])]; a, c = alpha_orb * m2, clean_orb
            sl = ndi.find_objects(m2.astype(int))[0]
        else:
            m = ndi.binary_dilation(b["mask"], iterations=P["band"] + 1); a, c, sl = alpha * m, clean, b["slice"]
        y0, y1, x0, x1 = max(0, sl[0].start - 3), min(H, sl[0].stop + 3), max(0, sl[1].start - 3), min(W, sl[1].stop + 3)
        manifest["parts"][name] = {"file": f"{name}.png", "x": int(x0), "y": int(y0), "w": int(x1 - x0), "h": int(y1 - y0)}
        named[name] = dict(b, a=a, c=c, box=(y0, y1, x0, x1))
    # ---- faces
    body_mask = named["body"]["mask"]
    ref = find_face(clean, body_mask, FACES["idle"])
    faceless = clean.copy()
    kill = np.clip(ndi.gaussian_filter(ndi.binary_dilation(ref["alpha"] > 0.03, iterations=4).astype(float), 2.5) * 1.3, 0, 1)[..., None]
    faceless = faceless * (1 - kill) + ref["skin"] * kill
    a, c, box = named["body"]["a"], faceless, named["body"]["box"]
    save_rgba(out / "body.png", bleed_colour(c, a), a, box)
    save_rgba(out / "body_with_face.png", bleed_colour(clean, a), a, box)

    def face_out(name, f, s, ox, oy, src_scale_origin):
        """scale a face overlay by s and place it (sheet px of the PARTS sheet)"""
        ys, xs = np.nonzero(f["alpha"] > 0.02); y0, y1, x0, x1 = ys.min() - 4, ys.max() + 5, xs.min() - 4, xs.max() + 5
        im = np.dstack([f["col"][y0:y1, x0:x1], f["alpha"][y0:y1, x0:x1] * 255]).astype(np.uint8)
        img = Image.fromarray(im, "RGBA"); nw, nh = max(1, round(img.width * s)), max(1, round(img.height * s))
        # resize colour premultiplied so soft edges do not pick up a dark fringe
        arr = np.asarray(img).astype(float); al = arr[..., 3:] / 255; pm = arr[..., :3] * al
        pm = np.asarray(Image.fromarray(pm.astype(np.float32), "RGB" if False else None)) if False else pm
        chans = [np.asarray(Image.fromarray(pm[..., i].astype(np.float32), "F").resize((nw, nh), Image.LANCZOS)) for i in range(3)]
        al2 = np.asarray(Image.fromarray(al[..., 0].astype(np.float32), "F").resize((nw, nh), Image.LANCZOS)).clip(0, 1)
        rgb2 = np.stack(chans, -1) / np.maximum(al2[..., None], 1e-3)
        res = np.dstack([np.clip(rgb2, 0, 255), al2 * 255]).astype(np.uint8)
        Image.fromarray(res, "RGBA").save(out / f"face_{name}.png")
        # position: top-left of the crop in parts-sheet px
        manifest["faces"][name] = {"file": f"face_{name}.png", "x": float(ox + s * (x0 - src_scale_origin[0])), "y": float(oy + s * (y0 - src_scale_origin[1])), "w": nw, "h": nh, "scale": float(s)}

    # plain face: identity placement
    face_out("idle", ref, 1.0, 0, 0, (0, 0))
    # expression sheet
    ex = np.asarray(Image.open(expr_path).convert("RGB")).astype(float)
    ea, ec, efg = cut(ex, P["bg_tol"])
    eb = [b for b in blobs(efg) if b["area"] > 8000]
    assert len(eb) == 6, f"expected 6 figures in the expressions sheet, found {len(eb)}"
    eb.sort(key=lambda b: (round(b["cy"] / (ex.shape[0] / 2)) , b["cx"]))
    # sort row by row
    rows = sorted(eb, key=lambda b: b["cy"]); top3, bot3 = sorted(rows[:3], key=lambda b: b["cx"]), sorted(rows[3:], key=lambda b: b["cx"])
    for name, b in zip(P["expr_names"], top3 + bot3):
        f = find_face(ec, b["mask"], FACES[name])
        s = ref["hw"] / f["hw"]
        # place by head top and head centre line: the face centre keeps its offset from them (scaled)
        ox = ref["hx"] - s * f["hx"]; oy = ref["top"] - s * f["top"]
        face_out(name, f, s, ox, oy, (0, 0))
        manifest["faces"][name]["info"] = {"head_w_ratio": round(float(s), 3)}
    json.dump(manifest, open(out / "manifest.json", "w"), indent=1)
    # save the other parts
    for name, v in named.items():
        if name == "body": continue
        save_rgba(out / f"{name}.png", bleed_colour(v["c"], v["a"]), v["a"], v["box"])
    print(json.dumps(manifest, indent=1))


def checker(path, out_path, size=48, scale=1.0):
    """view helper: composite an RGBA png on a checkerboard"""
    im = Image.open(path).convert("RGBA"); w, h = im.size
    yy, xx = np.mgrid[0:h, 0:w]; chk = (((yy // 16) + (xx // 16)) % 2) * 40 + 190
    bg = Image.fromarray(np.dstack([chk, chk, chk]).astype(np.uint8)).convert("RGBA")
    bg.alpha_composite(im); bg.convert("RGB").save(out_path)


# ---------------------------------------------------------------- recipe "assembly": a separate head, mane, tail... each part is
# placed onto the concept image (the "design space"), and the face overlays live in the head part's pixels.
def resize_rgba(rgb, a, w, h):
    """resize colour premultiplied, so soft edges do not pick up a fringe"""
    f = lambda c: np.asarray(Image.fromarray(c.astype(np.float32), "F").resize((w, h), Image.LANCZOS))
    a2 = f(a).clip(0, 1); rgb2 = np.stack([f(rgb[..., i] * a) for i in range(3)], -1) / np.maximum(a2[..., None], 1e-3)
    return np.clip(rgb2, 0, 255), a2


def to_img(rgb, a):
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8), "RGBA")


def feature_alpha(rgb, mask, F):
    """flat-colour faces: a feature pixel is dark (outline, iris, mouth) or cool/white (sclera, glint, tear); the skin is warm and light.
    So no skin estimate is needed to find features, and no skin texture can end up in an overlay."""
    r, b = rgb[..., 0], rgb[..., 2]
    a = np.maximum(np.clip((F["lum_hi"] - lum(rgb)) / F["lum_ramp"], 0, 1), np.clip((b - r + F["cool"]) / 20.0, 0, 1)) * mask
    g = rgb[..., 1]
    a = a * ~ndi.binary_dilation((r > 232) & (g > 125) & (g < 195) & (b > 95) & (b < 175))     # blush is part of the head, not a feature
    solid = ndi.binary_fill_holes(ndi.binary_closing(a > 0.5, iterations=2))          # white of the eye inside its outline
    return np.where(ndi.binary_erosion(solid, iterations=1), 1.0, a)


def flat_fill(rgb, hole, known, patch_g, patches=None):
    """skin under the features of a flat-colour face: two tones only (the light face patch and the darker skin around it), so give
    every hole pixel whichever tone dominates around it. A blur-based estimate leaves visible ghost rings in big holes."""
    light = known & (rgb[..., 1] >= patch_g); dark = known & (rgb[..., 1] < patch_g)
    cols = [np.median(rgb[m], axis=0) if m.sum() > 20 else np.median(rgb[known], axis=0) for m in (light, dark)]
    if patches:            # the light patch as drawn (ellipses cx, cy, rx, ry in this image's px): exact where a guess would not be
        yy, xx = np.mgrid[0:rgb.shape[0], 0:rgb.shape[1]]
        inside = np.any([((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2 < 1 for x, y, rx, ry in patches], axis=0)
    else:
        inside = ndi.gaussian_filter(light.astype(float), 9) >= ndi.gaussian_filter(dark.astype(float), 9)
    pick = ndi.gaussian_filter(inside.astype(float), 1.0)[..., None]                    # 1 px anti-aliased boundary
    fill = pick * cols[0] + (1 - pick) * cols[1]
    soft = np.clip(ndi.gaussian_filter(hole.astype(float), 1.0) * 1.4, 0, 1)[..., None]
    return rgb * (1 - soft) + fill * soft, fill


def main_assembly(cfg, parts_path, expr_path, out_dir):
    F = cfg["face"]; R = json.load(open(HERE / cfg["faces"]))
    sheet = np.asarray(Image.open(parts_path).convert("RGB")).astype(float); H, W, _ = sheet.shape
    alpha, clean, fg = cut(sheet, P["bg_tol"], shadow_on=False, keep_holes=True)
    bl = blobs(fg); crops = {}
    for name, (fx0, fx1), (fy0, fy1) in cfg["layout"]:
        hit = [b for b in bl if fx0 * W <= b["cx"] <= fx1 * W and fy0 * H <= b["cy"] <= fy1 * H]
        assert hit, f"no blob for {name}"
        b = hit[0]; bl.remove(b)                                                       # biggest first
        m = ndi.binary_dilation(b["mask"], iterations=P["band"] + 1); sl = b["slice"]
        y0, y1, x0, x1 = max(0, sl[0].start - 4), min(H, sl[0].stop + 4), max(0, sl[1].start - 4), min(W, sl[1].stop + 4)
        crops[name] = dict(a=(alpha * m)[y0:y1, x0:x1], c=clean[y0:y1, x0:x1].copy(), x=x0, y=y0)

    # ---- the glow shape (star): cut out of the body, which is filled in underneath (flat skin); it becomes its own layer
    g = cfg["glow"]; body = crops["body"]; c = body["c"]
    yy, xx = np.mgrid[0:c.shape[0], 0:c.shape[1]]
    near = np.hypot(xx + body["x"] - g["c"][0], yy + body["y"] - g["c"][1]) < g["r"]
    gb = c[..., 1] - c[..., 2]
    star_a = np.clip((gb - g["gb_lo"]) / g["gb_ramp"], 0, 1) * near
    solid = ndi.binary_fill_holes(star_a > 0.5); star_a = np.where(solid, 1.0, star_a * ndi.binary_dilation(solid, iterations=3))
    ys, xs = np.nonzero(star_a > 0.02); y0, y1, x0, x1 = ys.min() - 3, ys.max() + 4, xs.min() - 3, xs.max() + 4
    crops["orb"] = dict(a=star_a[y0:y1, x0:x1], c=c[y0:y1, x0:x1].copy(), x=body["x"] + x0, y=body["y"] + y0)
    kill = ndi.binary_dilation((gb > g["gb_lo"] - 6) & near, iterations=7) & (body["a"] > 0.99)
    fill = norm_conv(c, (~ndi.binary_dilation(kill, iterations=3) & (body["a"] > 0.99) & (lum(c) > 190)).astype(float), 8)
    soft = np.clip(ndi.gaussian_filter(kill.astype(float), 1.5) * 1.4, 0, 1)[..., None]
    body["c"] = c * (1 - soft) + fill * soft

    # ---- faces. Features are placed on the base head group by group (eyeL, eyeR, mouth), relative to the nose.
    head = crops["head"]; hh, hw = head["a"].shape
    ex = np.asarray(Image.open(expr_path).convert("RGB")).astype(float)
    base = sheet; nose0 = R["idle"]["nose"]
    anchors = {reg["g"]: reg["c"] for reg in R["idle"]["regions"]}
    def layer(face, group):
        """one group of one face -> premultiplied-ready (rgb, alpha) on a canvas the size of the head crop"""
        spec = R[face]; src = base if face == "idle" else ex
        regs = [r for r in spec["regions"] if r["g"] == group]
        mask = np.max([m for _, m in region_masks([dict(r, k=r.get("k", "eye")) for r in regs], src.shape[:2])], axis=0)
        ys, xs = np.nonzero(mask > 0); y0, y1, x0, x1 = ys.min() - 8, ys.max() + 9, xs.min() - 8, xs.max() + 9
        rgb = src[y0:y1, x0:x1]; a = feature_alpha(rgb, mask[y0:y1, x0:x1], F)
        known = (lum(rgb) > F["lum_hi"]) & ~ndi.binary_dilation(a > 0.03, iterations=3)
        skin = flat_fill(rgb, a > 0.03, known, F["patch_g"])[1]
        col = np.clip(np.where(a[..., None] > 0.02, (rgb - (1 - a[..., None]) * skin) / np.maximum(a[..., None], 0.02), skin), 0, 255)
        if face == "idle":
            s, sx, ox, oy = 1.0, 1.0, x0, y0
        else:
            s = F["scale"]; sx = s * F["xscale"].get(group, 1.0)
            ref = next(r for r in regs if r.get("k", "eye") != "brow")                  # the eye (or mouth) of this group
            ox = anchors[group][0] + sx * (x0 - ref["c"][0])
            oy = nose0[1] + F["tilt"].get(group, 0) + s * (y0 - spec["nose"][1])
        col, a = resize_rgba(col, a, round(col.shape[1] * sx), round(col.shape[0] * s))
        can = Image.new("RGBA", (hw, hh)); can.paste(to_img(col, a), (round(ox - head["x"]), round(oy - head["y"])))
        return can
    names = [k for k in R if not k.startswith("_")]
    mixes = {k: {grp: k for grp in anchors} for k in names}; mixes.update(cfg.get("compose", {}))
    faces = {}
    for name, mix in mixes.items():
        can = Image.new("RGBA", (hw, hh))
        for grp, src_face in mix.items(): can.alpha_composite(layer(src_face, grp))
        arr = np.asarray(can).astype(float); faces[name] = (arr[..., :3], arr[..., 3] / 255)
    # faceless head: fill under the idle eyes and mouth
    a_idle = faces["idle"][1]
    c = head["c"]; ink = ndi.binary_fill_holes(a_idle > 0.05)
    warm = ((c[..., 0] - c[..., 1]) > 45) & ~ink                                         # blush and nose stay on the head (brown irises are ink)
    kill = ndi.binary_dilation(ink, iterations=7) & ~warm
    known = (head["a"] > 0.99) & (lum(c) > F["lum_hi"]) & ~warm & ~ndi.binary_dilation(kill, iterations=2) & (c[..., 0] > c[..., 2] + 20)
    patches = [(x - head["x"], y - head["y"], rx, ry) for x, y, rx, ry in F["patches"]]
    head["c"] = flat_fill(c, kill, known, F["patch_g"], patches)[0]

    # ---- place in design space and write. place[part] = pivot (parts-sheet px) goes to at (design px), scaled.
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    DW = cfg["design"]["w"]; mir = cfg["mirror"]                                     # mirrored so that +x is always "toward the facing"
    man = {"creature": cfg["name"], "design": cfg["design"], "parts": {}, "faces": {}}
    placed = {}
    def place(name, spec_name, rgb, a, crop):
        q = cfg["place"][spec_name]; s = q["scale"]
        x = q["at"][0] + (crop["x"] - q["pivot"][0]) * s; y = q["at"][1] + (crop["y"] - q["pivot"][1]) * s
        w, h = a.shape[1] * s, a.shape[0] * s; px = q["at"][0]
        img = to_img(bleed_colour(rgb, a), a)
        if mir: img = img.transpose(Image.FLIP_LEFT_RIGHT); x = DW - (x + w); px = DW - px
        img.save(out / f"{name}.png")
        return {"file": f"{name}.png", "x": round(x, 1), "y": round(y, 1), "w": round(w, 1), "h": round(h, 1), "pivot": [round(px, 1), q["at"][1]]}
    for name, v in crops.items():
        spec = "body" if name == "orb" else name
        man["parts"][name] = place(name, spec, v["c"], v["a"], v)
    for name, (rgb, a) in faces.items():
        man["faces"][name] = place("face_" + name, "head", rgb, a, head)
    json.dump(man, open(out / "manifest.json", "w"), indent=1)


def preview(man_dir, order, path, face="idle"):
    """flat composite of the assembled creature (design space), to check the placement against the concept"""
    d = Path(man_dir); man = json.load(open(d / "manifest.json"))
    can = Image.new("RGBA", (man["design"]["w"], man["design"]["h"]), (222, 222, 222, 255))
    for n in order:
        p = man["faces"][face] if n == "face" else man["parts"][n]
        im = Image.open(d / p["file"]).resize((round(p["w"]), round(p["h"])), Image.LANCZOS)
        can.alpha_composite(im, (max(0, round(p["x"])), max(0, round(p["y"]))))
    can.convert("RGB").save(path)


if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit("usage: cutout.py creatures/NAME.json [OUT_DIR]")
    cfg = json.load(open(sys.argv[1]))
    out = sys.argv[2] if len(sys.argv) > 2 else HERE / cfg["out"]
    recipe = main_skin if cfg["recipe"] == "skin" else main_assembly
    recipe(cfg, ROOT / cfg["parts_sheet"], ROOT / cfg["expr_sheet"], out)
