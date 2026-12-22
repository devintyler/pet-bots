#!/usr/bin/env python3
"""Cut the painted meadow sheets (art/home/meadow/) into the textures paint.js draws.

    /home/devin/pet-env/bin/python meadow_art.py

Writes textures/meadow/: atlas.png (every loose piece, one texture), atlas_soft.png (the same layout, blurred, half
size, for depth of field), atlas.json (where each piece is, and where it was on its sheet, so the scene can name
anchor points in sheet pixels), grass/dirt/water.png (ground tiles that repeat without a seam), hills/forest.png
(far strips, soft edged) and pieces/meadow-atlas-check.png (the cut on a checkerboard, not committed).
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

from piece_cutout import bleed, cut

HERE = Path(__file__).parent
ART = HERE / "../../art/home/meadow"
OUT = HERE / "textures/meadow"
ATLAS_W, PAD = 2048, 20

# name -> box on its sheet; every painted blob whose middle is inside the box belongs to the piece
SHEETS = {
    "plants": {
        "pine1": (60, 20, 320, 350), "pine2": (350, 20, 640, 350), "rocks1": (690, 95, 960, 240), "rocks2": (1015, 70, 1320, 240),
        "tuft1": (50, 355, 300, 520), "tuft2": (355, 355, 610, 520), "tuft3": (715, 380, 945, 510), "bells": (1025, 262, 1325, 468),
        "buttercups": (65, 545, 320, 735), "poppies": (375, 535, 640, 735), "mushrooms": (705, 550, 975, 740), "reeds": (1040, 495, 1320, 735),
    },
    "structures": {
        "stall": (30, 20, 380, 385), "nest": (385, 120, 680, 340), "shelf": (725, 70, 985, 340), "bed": (1005, 115, 1350, 330),
        "sign": (75, 385, 320, 720), "stone": (380, 505, 670, 690), "portal": (715, 430, 1000, 720), "log": (1020, 465, 1340, 705),
    },
    "treehouse": {"house": (310, 35, 870, 520), "ladder": (125, 255, 290, 515), "railing": (890, 305, 1270, 495), "jetty": (420, 555, 890, 740)},
}


def rgb_of(name):
    return np.asarray(Image.open(ART / f"{name}.png").convert("RGB"), dtype=float)


def rgba(colour, alpha):
    return Image.fromarray(np.clip(np.dstack([bleed(colour, alpha), alpha * 255]) + 0.5, 0, 255).astype(np.uint8), "RGBA")


def poly_mask(shape, pts):
    """A smooth-edged (4x supersampled) polygon mask."""
    big = Image.new("L", (shape[1] * 4, shape[0] * 4), 0)
    ImageDraw.Draw(big).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    return np.asarray(big.resize((shape[1], shape[0]), Image.LANCZOS), dtype=float) / 255


def trim_discs(colour, alpha):
    """The stall and the signpost stand on little round grass bases with a soil rim. Take the rim off and feather the
    grass, so that laid on the meadow it reads as a trodden patch and not a plinth."""
    yy, xx = np.mgrid[0:alpha.shape[0], 0:alpha.shape[1]]
    # (centre x, centre y, half width, half height of the grass top)
    for cx, cy, rx, ry in ((201, 307, 158, 47), (193, 668, 86, 33)):
        d = np.hypot((xx - cx) / rx, (yy - cy) / ry)
        r, g, b = colour[..., 0], colour[..., 1], colour[..., 2]
        grass = (g > r * 0.98) & (g > b * 1.15)
        brown = (r > g * 1.02) & (r > b * 1.2)
        below = (yy > cy) & (np.abs(xx - cx) < rx + 14) & (yy < cy + ry + 30)
        rim = below & (d > 0.86) & ((brown & (d > 0.93)) | (d > 0.99))         # soil, outline and whatever pokes past
        alpha[rim] = 0
        fade = np.clip((1.0 - d) / 0.2, 0, 1)
        soft = below & (grass | (d > 0.86)) & (d > 0.8)
        alpha[soft] *= fade[soft]
    return alpha


def pieces_of(sheet, boxes):
    src = rgb_of(sheet)
    colour, alpha = cut(src)
    if sheet == "structures":
        alpha = trim_discs(colour, alpha)
        yy, xx = np.mgrid[0:alpha.shape[0], 0:alpha.shape[1]]
        swirl = np.hypot(xx - 852, yy - 528) < 74      # the portal's pale middle is paint, not background
        alpha[swirl], colour[swirl] = 1, src[swirl]
    lab, n = ndi.label(alpha > 0.05)
    centres = ndi.center_of_mass(alpha > 0.05, lab, range(1, n + 1))
    for name, (x0, y0, x1, y1) in boxes.items():
        mine = [i + 1 for i, (cy, cx) in enumerate(centres) if x0 <= cx < x1 and y0 <= cy < y1 and (lab == i + 1).sum() > 12]
        mask = np.isin(lab, mine)
        ys, xs = np.nonzero(mask)
        sx, sy, ex, ey = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        a = np.where(mask, alpha, 0)[sy:ey, sx:ex]
        if name.startswith(("tuft", "bells", "buttercups", "poppies", "reeds")):    # painted with a ruled foot line:
            xx = np.arange(a.shape[1])                                             # let it end raggedly in the grass
            depth = 20 + 9 * np.sin(xx * 0.21) + 6 * np.sin(xx * 0.57 + 1)
            a = a * np.clip((a.shape[0] - np.arange(a.shape[0])[:, None] - 1) / np.maximum(depth, 4), 0, 1)
        yield name, colour[sy:ey, sx:ex], a, int(sx), int(sy)


def lily_pads():
    """The four pads of the water panel, cut by colour (olive on teal), and the water with them painted out."""
    src = rgb_of("ground")[36:732, 925:1340]
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    olive = (g > b + 14) & (r > b - 4)
    olive = ndi.binary_opening(olive, iterations=2)
    lab, n = ndi.label(olive)
    sizes = sorted(range(1, n + 1), key=lambda i: -(lab == i).sum())[:4]
    pads, hide = [], np.zeros(olive.shape)
    for k, i in enumerate(sorted(sizes)):
        m = ndi.binary_dilation(lab == i, iterations=3)                # with its dark outline
        m = ndi.binary_closing(m, iterations=3)
        ys, xs = np.nonzero(m)
        box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        a = ndi.gaussian_filter(m.astype(float), 0.8)[box]
        pads.append((f"lily{k + 1}", src[box], a, 0, 0))
        cy, cx = ys.mean(), xs.mean()
        yy, xx = np.mgrid[0:olive.shape[0], 0:olive.shape[1]]
        hide = np.maximum(hide, np.clip((98 - np.hypot(xx - cx, yy - cy)) / 24, 0, 1))     # pad and its painted rings
    keep = 1 - (hide > 0)
    num = ndi.gaussian_filter(src * keep[..., None], (60, 60, 0))
    den = ndi.gaussian_filter(keep.astype(float), 60)
    water = src * (1 - hide[..., None]) + num / np.maximum(den, 1e-3)[..., None] * hide[..., None]
    return pads, water


def seamless(img, overlap, axis):
    """Make `img` repeat along `axis`: the far end is laid over the near end and they are joined along the path of least
    difference (so flowers and pebbles are never half see-through, as a plain cross-fade would leave them)."""
    a = np.moveaxis(img, axis, 1)
    head, tail, body = a[:, :overlap], a[:, -overlap:], a[:, overlap:-overlap]
    err = ((head - tail) ** 2).sum(2)
    h = err.shape[0]
    cost = err.copy()
    for y in range(1, h):
        p = cost[y - 1]
        cost[y] += np.minimum(p, np.minimum(np.r_[p[0], p[:-1]], np.r_[p[1:], p[-1]]))
    seam = np.zeros(h, int)
    seam[-1] = cost[-1].argmin()
    for y in range(h - 2, -1, -1):
        lo = max(0, seam[y + 1] - 1)
        seam[y] = lo + cost[y, lo:seam[y + 1] + 2].argmin()
    xx = np.arange(overlap)[None, :]
    use_head = np.clip((xx - seam[:, None]) / 7 + 0.5, 0, 1)[..., None]
    joined = tail * (1 - use_head) + head * use_head
    return np.moveaxis(np.concatenate([joined, body], axis=1), 1, axis)


def even_light(img, sigma=90):
    """Flatten the painting's big soft light and dark areas, which would show as a repeating pattern."""
    low = ndi.gaussian_filter(img, (sigma, sigma, 0))
    return np.clip(img + (img.mean((0, 1)) - low) * 0.8, 0, 255)


def tile(img, name, size):
    img = seamless(seamless(img, 70, 1), 90, 0)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize(size, Image.LANCZOS).save(OUT / f"{name}.png", optimize=True)


def far_strips():
    src = rgb_of("far")
    # the hills come with their own pale sky: it fades out upward into the sky drawn in code
    hills = src[137:322, 62:1312]
    yy = np.arange(hills.shape[0])[:, None]
    a = np.broadcast_to(np.clip((yy - 4) / 62, 0, 1), hills.shape[:2]).copy()
    a[-14:] *= np.linspace(1, 0.0, 14)[:, None]
    rgba(hills, a).save(OUT / "hills.png", optimize=True)
    # the tree line: the grey above and between the crowns goes, softly
    trees = src[432:664, 62:1312]
    bg = np.array([229.0, 229, 229])
    d = np.abs(trees - bg).max(axis=2)
    a = np.clip((d - 5) / 26, 0, 1)
    yy = np.arange(trees.shape[0])[:, None]
    a = np.maximum(a, np.clip((yy - 150) / 30, 0, 1))                 # low down it is all forest and mist
    colour = np.where((a < 0.98)[..., None], np.clip(bg + (trees - bg) / np.maximum(a, 0.25)[..., None], 0, 255), trees)
    a[-10:] *= np.linspace(1, 0, 10)[:, None]
    rgba(colour, a).save(OUT / "forest.png", optimize=True)


def pack(pieces):
    place, x, y, row = {}, 0, 0, 0
    for name, colour, alpha, sx, sy in sorted(pieces, key=lambda p: -p[2].shape[0]):
        h, w = alpha.shape
        if x + w + PAD * 2 > ATLAS_W:
            x, y, row = 0, y + row, 0
        place[name] = (x + PAD, y + PAD, w, h, sx, sy, colour, alpha)
        x, row = x + w + PAD * 2, max(row, h + PAD * 2)
    height = y + row
    colour, alpha = np.zeros((height, ATLAS_W, 3)), np.zeros((height, ATLAS_W))
    for x, y, w, h, _, _, c, a in place.values():
        colour[y:y + h, x:x + w], alpha[y:y + h, x:x + w] = c, a
    return colour, alpha, {n: dict(zip("x y w h sx sy".split(), map(int, v[:6]))) for n, v in place.items()}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pieces = [p for sheet, boxes in SHEETS.items() for p in pieces_of(sheet, boxes)]
    pads, water = lily_pads()
    colour, alpha, info = pack(pieces + pads)
    rgba(colour, alpha).save(OUT / "atlas.png", optimize=True)
    a = ndi.gaussian_filter(alpha, 4.5)
    c = ndi.gaussian_filter(colour * alpha[..., None], (4.5, 4.5, 0)) / np.maximum(a, 1e-4)[..., None]
    soft = rgba(np.clip(c, 0, 255), a)
    soft.resize((soft.width // 2, soft.height // 2), Image.LANCZOS).save(OUT / "atlas_soft.png", optimize=True)
    (OUT / "atlas.json").write_text(json.dumps({"w": ATLAS_W, "h": alpha.shape[0], "pieces": info}))

    ground = rgb_of("ground")
    tile(even_light(ground[36:732, 36:452]), "grass", (384, 640))
    tile(even_light(ground[36:732, 480:895]), "dirt", (384, 640))
    tile(even_light(water, 60), "water", (256, 512))
    far_strips()

    yy, xx = np.mgrid[0:alpha.shape[0], 0:ATLAS_W]
    check = np.where(((xx // 16 + yy // 16) % 2)[..., None], np.array([255.0, 90, 220]), np.array([40.0, 30, 60]))
    Image.fromarray((colour * alpha[..., None] + check * (1 - alpha[..., None])).astype(np.uint8)).save(HERE / "pieces/meadow-atlas-check.png")
    print(f"{len(info)} pieces, atlas {ATLAS_W}x{alpha.shape[0]} -> {OUT}")


if __name__ == "__main__":
    main()
