"""Verification for a creature's face recipe: (1) region outlines over each source face at 3x, (2) each resulting overlay on a
checkerboard, and for the "assembly" recipe also (3) each overlay on its faceless head, which is what the page shows.
Usage: python check_faces.py creatures/NAME.json OUT_PREFIX"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw
import cutout
cfg = json.load(open(sys.argv[1])); pre = sys.argv[2]
F = json.load(open(cutout.HERE / cfg["faces"])); tex = cutout.HERE / cfg["out"]; M = json.load(open(tex / "manifest.json"))
COL = {"eye": (255, 0, 0), "brow": (255, 140, 0), "mouth": (0, 0, 255), "blush": (255, 0, 220)}

def checker(im):
    yy, xx = np.mgrid[0:im.height, 0:im.width]; c = (((yy // 16) + (xx // 16)) % 2) * 40 + 190
    bg = Image.fromarray(np.dstack([c, c, c]).astype(np.uint8)).convert("RGBA"); bg.alpha_composite(im); return bg.convert("RGB")

def sheet(tiles, cols, path):
    w = max(t.width for t in tiles); h = max(t.height for t in tiles); rows = (len(tiles) + cols - 1) // cols
    o = Image.new("RGB", (w * cols, h * rows), (40, 40, 40))
    for i, t in enumerate(tiles): o.paste(t, ((i % cols) * w, (i // cols) * h))
    o.save(path)

tiles1 = []
for n in (k for k in F if not k.startswith("_")):
    src = Image.open(cutout.ROOT / cfg["parts_sheet" if n == "idle" else "expr_sheet"]).convert("RGB")
    regs = F[n] if isinstance(F[n], list) else F[n]["regions"]
    x0 = int(min(r["c"][0] - r["r"][0] for r in regs)) - 14; x1 = int(max(r["c"][0] + r["r"][0] for r in regs)) + 14
    y0 = int(min(r["c"][1] - r["r"][1] for r in regs)) - 14; y1 = int(max(r["c"][1] + r["r"][1] for r in regs)) + 14
    k = 3; im = src.crop((x0, y0, x1, y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.LANCZOS); d = ImageDraw.Draw(im)
    for r in regs:
        cx, cy = (r["c"][0] - x0) * k, (r["c"][1] - y0) * k; rx, ry = r["r"][0] * k, r["r"][1] * k
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], outline=COL[r.get("k", "mouth" if r.get("g") == "mouth" else "eye")], width=2)
    d.text((4, 4), n, fill=(255, 0, 0)); tiles1.append(im)
sheet(tiles1, 2 if cfg["recipe"] == "skin" else 5, pre + "_regions.png")

tiles2, tiles3 = [], []
for n, f in M["faces"].items():
    ov = Image.open(tex / f["file"]).convert("RGBA"); k = 2 if cfg["recipe"] == "skin" else 1
    tiles2.append(checker(ov.resize((ov.width * k, ov.height * k), Image.LANCZOS)))
    if cfg["recipe"] == "assembly":
        head = Image.open(tex / M["parts"]["head"]["file"]).convert("RGBA"); head.alpha_composite(ov)
        t = checker(head); ImageDraw.Draw(t).text((4, 4), n, fill=(255, 0, 0)); tiles3.append(t)
sheet(tiles2, 2 if cfg["recipe"] == "skin" else 5, pre + "_overlays.png")
if tiles3: sheet(tiles3, 4, pre + "_heads.png")
