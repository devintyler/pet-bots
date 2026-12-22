#!/usr/bin/env python3
"""Cut a backdrop piece (painted on a plain light-grey background) into textures for the home spike.

    /home/devin/pet-env/bin/python piece_cutout.py pieces/tree.json

The spec names the source image, the hole of the opening a creature can be inside (`opening`, image pixels) and the
box of the `front` layer (what covers a creature in there: everything in the box except the opening). Writes
textures/<out>/{back,front,back_soft,front_soft}.png and piece.json (size, twinkle spots), and
pieces/<out>-check.png (the cut on a checkerboard, for looking at; not committed).
All textures have the same canvas: the source plus PAD on every side, so a blur never clips.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = Path(__file__).parent
PAD = 24


def cut(rgb, tol=14, min_gap=10):
    """RGB float array -> (colour without background mixed in, alpha)."""
    edge = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(edge, axis=0)
    d = np.abs(rgb - bg).max(axis=2)
    # background = near the grey, in a region big enough (so gaps between leaves go, single grey pixels of paint stay)
    lab, n = ndi.label(d <= tol)
    size = np.bincount(lab.ravel())
    back = (size[lab] >= min_gap) & (lab > 0)
    # the painter's near-white flecks around grass and roots: light, colourless, and touching the background
    pale = (rgb.min(axis=2) > bg.min() - 8) & (rgb.max(axis=2) - rgb.min(axis=2) < 16)
    back = ndi.binary_propagation(back, mask=back | pale)
    # the anti-aliased rim: a mix of background and the paint next to it (usually the dark outline)
    rim = ndi.binary_dilation(back, iterations=2) & ~back
    # paint colour near a rim pixel = the pixel farthest from the background in its 5x5 neighbourhood
    best, fg = d.copy(), rgb.copy()
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            dd, cc = np.roll(d, (dy, dx), (0, 1)), np.roll(rgb, (dy, dx), (0, 1))
            better = dd > best
            best[better], fg[better] = dd[better], cc[better]
    v = fg - bg
    a_rim = np.clip(((rgb - bg) * v).sum(2) / np.maximum((v * v).sum(2), 1), 0, 1)
    alpha = np.where(back, 0.0, np.where(rim, a_rim, 1.0))
    alpha[alpha < 0.06] = 0
    colour = np.where((rim & (alpha < 0.98))[..., None], fg, rgb)      # no grey halo
    return colour, alpha


def bleed(colour, alpha):
    """Give see-through pixels the colour of the nearest solid one, so texture filtering never pulls in grey."""
    _, (iy, ix) = ndi.distance_transform_edt(alpha == 0, return_indices=True)
    return colour[iy, ix]


def save(path, colour, alpha):
    out = np.dstack([bleed(colour, alpha), alpha * 255])
    Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), "RGBA").save(path, optimize=True)


def soft(colour, alpha, sigma):
    a = ndi.gaussian_filter(alpha, sigma)
    c = ndi.gaussian_filter(colour * alpha[..., None], (sigma, sigma, 0))
    return c / np.maximum(a, 1e-4)[..., None], a


def main(spec_path):
    spec = json.loads(Path(spec_path).read_text())
    src = np.asarray(Image.open(HERE / spec["source"]).convert("RGB"), dtype=float)
    colour, alpha = cut(src)
    colour = np.pad(colour, ((PAD, PAD), (PAD, PAD), (0, 0)), mode="edge")
    alpha = np.pad(alpha, PAD)
    h, w = alpha.shape
    out = HERE / "textures" / spec["out"]
    out.mkdir(parents=True, exist_ok=True)

    # front layer: the box minus the opening, with a smooth (4x supersampled) edge
    big = Image.new("L", (w * 4, h * 4), 0)
    d = ImageDraw.Draw(big)
    x0, y0, x1, y1 = spec["front"]
    d.rectangle([(x0 + PAD) * 4, (y0 + PAD) * 4, (x1 + PAD) * 4, (y1 + PAD) * 4], fill=255)
    d.polygon([((x + PAD) * 4, (y + PAD) * 4) for x, y in spec["opening"]], fill=0)
    front = alpha * np.asarray(big.resize((w, h), Image.LANCZOS), dtype=float) / 255

    for name, a in (("back", alpha), ("front", front)):
        save(out / f"{name}.png", colour, a)
        save(out / f"{name}_soft.png", *soft(colour, a, spec.get("blur", 7)))

    # twinkle spots: small bright yellow dots in the canopy (painted glowing specks)
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    lab, n = ndi.label((r > 185) & (g > 225) & (b < 150) & (np.arange(src.shape[0])[:, None] < spec["specks_above"]))
    spots = [[round(float(x) + PAD), round(float(y) + PAD)] for i, (y, x) in enumerate(ndi.center_of_mass(lab > 0, lab, range(1, n + 1)), 1)
             if 25 <= (lab == i).sum() <= 260]
    (out / "piece.json").write_text(json.dumps({"w": w, "h": h, "pad": PAD, "specks": spots}))

    yy, xx = np.mgrid[0:h, 0:w]
    check = np.where(((xx // 12 + yy // 12) % 2)[..., None], np.array([255.0, 90, 220]), np.array([40.0, 30, 60]))
    check = colour * alpha[..., None] + check * (1 - alpha[..., None])
    Image.fromarray(check.astype(np.uint8)).save(HERE / "pieces" / f"{spec['out'].replace('/', '-')}-check.png")
    print(f"{w}x{h}, {len(spots)} specks -> {out}")


if __name__ == "__main__":
    main(sys.argv[1])
