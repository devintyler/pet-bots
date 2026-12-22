"""Verification for faces.json: (1) region outlines over each source face at 3x, (2) each resulting overlay on a checkerboard at 2x.
Usage: python check_faces.py PARTS.png EXPRESSIONS.png textures/ OUT_PREFIX"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw
parts, expr, tex, pre = sys.argv[1:5]
F = json.load(open(__file__.replace("check_faces.py", "faces.json"))); M = json.load(open(tex + "/manifest.json"))
COL = {"eye": (255, 0, 0), "brow": (255, 140, 0), "mouth": (0, 0, 255), "blush": (255, 0, 220)}
tiles1, tiles2 = [], []
for n in M["faces"]:
    src = Image.open(parts if n == "idle" else expr).convert("RGB"); regs = F[n]
    x0 = int(min(r["c"][0] - r["r"][0] for r in regs)) - 14; x1 = int(max(r["c"][0] + r["r"][0] for r in regs)) + 14
    y0 = int(min(r["c"][1] - r["r"][1] for r in regs)) - 14; y1 = int(max(r["c"][1] + r["r"][1] for r in regs)) + 14
    k = 3; im = src.crop((x0, y0, x1, y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.LANCZOS); d = ImageDraw.Draw(im)
    for r in regs:
        cx, cy = (r["c"][0] - x0) * k, (r["c"][1] - y0) * k; rx, ry = r["r"][0] * k, r["r"][1] * k
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], outline=COL[r["k"]], width=2)
    d.text((4, 4), n, fill=(255, 0, 0)); tiles1.append(im)
    ov = Image.open(f"{tex}/{M['faces'][n]['file']}").convert("RGBA"); ov = ov.resize((ov.width * 2, ov.height * 2), Image.LANCZOS)
    yy, xx = np.mgrid[0:ov.height, 0:ov.width]; c = (((yy // 16) + (xx // 16)) % 2) * 40 + 190
    bg = Image.fromarray(np.dstack([c, c, c]).astype(np.uint8)).convert("RGBA"); bg.alpha_composite(ov); tiles2.append(bg.convert("RGB"))
def sheet(tiles, cols, path):
    w = max(t.width for t in tiles); h = max(t.height for t in tiles); rows = (len(tiles) + cols - 1) // cols
    o = Image.new("RGB", (w * cols, h * rows), (40, 40, 40))
    for i, t in enumerate(tiles): o.paste(t, ((i % cols) * w, (i // cols) * h))
    o.save(path)
sheet(tiles1, 2, pre + "_regions.png"); sheet(tiles2, 2, pre + "_overlays.png")
