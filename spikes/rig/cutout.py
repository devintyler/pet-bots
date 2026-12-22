"""THROWAWAY SPIKE: parts sheet -> transparent per-part PNGs, plus face overlays from an expressions sheet.

Usage:  python cutout.py PARTS_SHEET.png EXPRESSIONS_SHEET.png OUT_DIR
Needs numpy, scipy, Pillow.  Everything tunable is in PARAMS below.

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
    "band": 3,               # px band re-matted at every edge
    # shadow-like pixels: r ~ g, b a bit above r, not bright (the flat lilac ellipse under each figure)
    "shadow": {"rg_max": 16, "br_min": 10, "br_max": 80, "lum_max": 228},
    # where each part sits in the parts sheet (fractions of the sheet; first match wins; the biggest blob is the body)
    "layout": [("arm_L", (0, .5), (0, .5)), ("arm_R", (.5, 1), (0, .5)), ("orb", (.6, 1), (.4, .75)),
               ("foot_L", (0, .5), (.6, 1)), ("foot_R", (.5, 1), (.6, 1))],
    "face_zone": 0.42,       # the face lives in the top this fraction of the body height (keeps the belly/orb out)
    "face_margin": 16,       # px added around the dark/warm face seeds to make the face window
    "ink_lo": 14, "ink_hi": 38, "window_grow": 28,   # window = the features grown by this many px (not a rectangle: no box edges)
    "hyst": 0.5, "region_pad": 1.18,   # colour distance from the skin: alpha ramps from 0 at lo to 1 at hi
    "skin_sigma": 9,         # smoothing of the skin estimate
    "expr_names": ["happy", "surprised", "sleepy", "asleep", "sad", "laughing"],   # 3x2 grid, row by row
    "face_feather": 0.7,
    "white_min": 232,        # pixels this bright in every channel inside the face window are highlights, not skin     # px blur of overlay alpha (soft edges)
}
P = PARAMS


def lum(a): return a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11


def cut(rgb, tol):
    """rgb float (h,w,3) -> (alpha (h,w), clean rgb (h,w,3), fg bool mask)"""
    h, w, _ = rgb.shape; c = P["corner"]
    corners = np.concatenate([rgb[:c, :c].reshape(-1, 3), rgb[:c, -c:].reshape(-1, 3), rgb[-c:, :c].reshape(-1, 3), rgb[-c:, -c:].reshape(-1, 3)])
    bg = np.median(corners, axis=0)
    dist = np.linalg.norm(rgb - bg, axis=2)
    s = P["shadow"]; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    shadow = (np.abs(r - g) < s["rg_max"]) & (b - r > s["br_min"]) & (b - r < s["br_max"]) & (lum(rgb) < s["lum_max"])
    cand = (dist < tol) | shadow
    lab, n = ndi.label(cand)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); border = border[border > 0]
    outside = np.isin(lab, border)
    fg = ~outside
    # drop specks, fill pinholes
    lab, n = ndi.label(fg); area = ndi.sum(fg, lab, range(1, n + 1))
    fg = np.isin(lab, [i + 1 for i, a in enumerate(area) if a >= P["min_area"]])
    fg = ndi.binary_fill_holes(fg)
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


def main(parts_path, expr_path, out_dir, faces_path=None):
    global FACES
    FACES = json.load(open(faces_path or Path(__file__).with_name('faces.json')))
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


if __name__ == "__main__":
    main(*sys.argv[1:5])
