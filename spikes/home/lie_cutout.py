"""THROWAWAY SPIKE: cut the drawn "lying asleep" images, if they exist, into textures/lie/.

Looks for art/concepts/round2/<name>.png in this checkout and in the main checkout. With no art it writes an empty
lie.json and the page shows a grey placeholder. Run with a Python that has numpy, scipy and Pillow.
"""
import json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ART = {"jelly": "c03-jelly-sleep.png", "cat": "c04-leaf-cat-sleep.png"}
ROOTS = [HERE.parent.parent, Path("/home/devin/Friend/pet-bots")]
# Glowing bits painted into a drawing are taken out, so the page can put the live one there at the tuned size.
# Found by eye on the source image: centre, radius of the painted disc and of its halo, bubbles to paint back (offset, radius).
PAINT_OUT = {"jelly": {"at": (522, 558), "disc": 106, "halo": 142, "bubbles": [(-62, -52, 11), (70, -34, 7), (52, 48, 13), (-18, 74, 5), (96, 16, 4)]}}


GREY_SHADOW = {"cat": 700}    # this drawing has a soft grey shadow under it (below this row): the page draws its own


def drop_grey_shadow(rgb, below):
    """Turn the flat grey shadow into background, so the cut removes it. The art itself has no neutral grey: its lines are navy."""
    import numpy as np
    lum = rgb @ [0.299, 0.587, 0.114]
    grey = (rgb.max(axis=2) - rgb.min(axis=2) < 16) & (lum > 120) & (lum < 225)
    grey[:below] = False
    rgb = rgb.copy()
    rgb[grey] = np.median(rgb[:10, :10].reshape(-1, 3), axis=0)
    return rgb


def paint_out(rgb, at, disc, halo, bubbles):
    """Fill the glow with body: colours blended in smoothly from around the hole, plus blotches and bubbles."""
    import numpy as np
    from scipy import ndimage as ndi
    h, w, _ = rgb.shape
    y, x = np.mgrid[0:h, 0:w]
    d = np.hypot(x - at[0], y - at[1])
    lum = rgb @ [0.299, 0.587, 0.114]
    warm = (rgb[..., 0] - rgb[..., 2] > -58) & (lum > 120)                    # tinted by the glow (outlines and eyes are dark)
    glow = (d < halo) & warm & ((y < at[1] + 85) | (x > at[0] - 35))                              # (below that is the blush)
    hole = (d < disc) | (ndi.binary_dilation(glow, iterations=3) & (lum > 110))       # the disc goes entirely, its ink ring too
    # A smooth colour gradient fitted to the clean body around the hole (ignoring ink, highlights and the glow itself).
    ring = ~hole & (d > disc + 4) & (d < halo + 40) & (lum > 140) & (rgb[..., 0] - rgb[..., 2] < -40) & (y < at[1] + 60)
    A, B = np.stack([np.ones(ring.sum()), x[ring] - at[0], y[ring] - at[1]], axis=1), rgb[ring]
    use = np.ones(len(B), bool)
    for _ in range(4):
        fit = np.linalg.lstsq(A[use], B[use], rcond=None)[0]
        err = np.abs(A @ fit - B).sum(axis=1); use = err < np.percentile(err, 75)
    base = np.stack([np.ones((h, w)), x - at[0], y - at[1]], axis=2) @ fit
    # The art's body has flat two-tone blotches and a few bubbles; paint some back so the fill is not a bald spot.
    noise = ndi.gaussian_filter(np.random.default_rng(4).standard_normal((h, w)), 15)
    blotch = ndi.gaussian_filter((noise > 0.6 * noise.std()).astype(float), 2)
    detail = (blotch - blotch[hole].mean())[..., None] * np.array([17.0, 14.0, 10.0])
    for dx, dy, r in bubbles:
        q = np.hypot(x - at[0] - dx, y - at[1] - dy)
        ring = np.clip(1.6 - np.abs(q - r), 0, 1) + 0.8 * np.clip(r * 0.3 - np.hypot(x - at[0] - dx + r * 0.35, y - at[1] - dy + r * 0.4), 0, 1)
        detail += ring[..., None] * np.array([75.0, 45.0, 30.0])
    soft = ndi.gaussian_filter(hole.astype(float), 11)[..., None]
    return np.clip(base * soft + rgb * (1 - soft) + detail * soft, 0, 255)


def main():
    out, found = HERE / "textures" / "lie", {}
    for who, name in ART.items():
        src = next((r / "art/concepts/round2" / name for r in ROOTS if (r / "art/concepts/round2" / name).exists()), None)
        if not src:
            print(f"{who}: no {name}, the page will use the placeholder")
            continue
        import numpy as np
        from PIL import Image
        sys.path.insert(0, str(HERE.parent / "rig"))
        import cutout  # the rig spike's background removal
        sheet = np.asarray(Image.open(src).convert("RGB"), dtype=float)
        if who in GREY_SHADOW:
            sheet = drop_grey_shadow(sheet, GREY_SHADOW[who])
        alpha, rgb, _ = cutout.cut(sheet, cutout.P["bg_tol"])
        if who in PAINT_OUT:
            rgb = paint_out(np.asarray(rgb, dtype=float), **PAINT_OUT[who])
        img = Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype("uint8"), "RGBA")
        box = img.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()      # ignore the faint noise around the edge
        img = img.crop(box)
        img.save(out / f"{who}.png")
        found[who] = {"file": f"{who}.png", "faces": "left"}   # the concept sheets face left, like the parts art
        if who in PAINT_OUT:                                   # where the live glow goes, as a fraction of the cut image
            ax, ay = PAINT_OUT[who]["at"]
            found[who]["glow"] = [round((ax - box[0]) / img.width, 4), round((ay - box[1]) / img.height, 4)]
        print(f"{who}: cut {src} -> {out / (who + '.png')} {img.size}")
    (out / "lie.json").write_text(json.dumps(found) + "\n")


if __name__ == "__main__":
    main()
