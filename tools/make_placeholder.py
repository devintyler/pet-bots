#!/usr/bin/env python3
"""Draw the placeholder creature: a round blob, 32x32 frames, five animations, flat colours, no randomness.

Usage: make_placeholder.py SCRATCH_DIR     (writes blob.png there; then packs art/placeholder/blob.*)
Real species come from the sprite spike; they use the same manifest + strip + packer.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

W = H = 32
# Index 0 is transparent. The rest are flat colours.
PALETTE = [(0, 0, 0), (120, 200, 120), (80, 150, 90), (30, 30, 40), (250, 250, 250), (240, 120, 140), (120, 160, 240)]
BODY, SHADE, DARK, WHITE, PINK, BLUE = 1, 2, 3, 4, 5, 6

# name, fps, loop, frame names (each is drawn by draw_frame)
ANIMS = [
    ("idle", 4, True, ["idle0", "idle1", "idle2", "idle1"]),
    ("happy", 8, True, ["happy0", "happy1", "happy2", "happy1"]),
    ("hungry", 3, True, ["hungry0", "hungry1"]),
    ("sleepy", 2, True, ["sleepy0", "sleepy1", "sleepy2"]),
    ("asleep", 1, True, ["asleep0", "asleep1"]),
]


def draw_frame(name):
    im = Image.new("P", (W, H), 0)
    d = ImageDraw.Draw(im)
    kind, n = name[:-1], int(name[-1])
    dy = 0       # whole pixels only: no antialiasing, no sub-pixel motion
    squash = 0
    if kind == "idle":
        dy = (0, 1, 2)[n]
    elif kind == "happy":
        dy = (-4, -7, -4)[n]
    elif kind == "hungry":
        squash = 2
        dy = n
    elif kind == "sleepy":
        dy = (1, 2, 3)[n]
    elif kind == "asleep":
        squash = 1
        dy = 3 + n
    top, bottom = 8 + dy + squash, 28 + (1 if kind == "happy" else 0)
    left, right = 5 - squash, 26 + squash
    d.ellipse([left, top, right, bottom], fill=BODY)
    d.ellipse([left + 3, bottom - 5, right - 3, bottom], fill=SHADE)  # darker belly
    ey = top + 7
    ex = (11, 20)
    if kind in ("asleep",):
        for x in ex:
            d.line([x - 2, ey, x + 2, ey], fill=DARK)  # closed eyes
        d.text((24, 2 + n * 2), "z", fill=BLUE)
    elif kind == "sleepy":
        for x in ex:
            d.rectangle([x - 2, ey - (2 - n if n < 2 else 0), x + 2, ey + 1], fill=WHITE)
            d.line([x - 2, ey - 1 + n, x + 2, ey - 1 + n], fill=DARK)  # eyelid creeping down
    else:
        for x in ex:
            d.rectangle([x - 2, ey - 2, x + 2, ey + 2], fill=WHITE)
            d.rectangle([x - 1, ey - 1, x + 1, ey + 1], fill=DARK)
    mx, my = 16, ey + 7
    if kind == "happy":
        d.arc([mx - 4, my - 4, mx + 4, my + 2], 0, 180, fill=DARK)
        d.point([(7, ey + 4), (24, ey + 4)], fill=PINK)  # blush
    elif kind == "hungry":
        d.ellipse([mx - 2, my - 2 + n, mx + 2, my + 2 + n], fill=DARK)  # open mouth
    elif kind in ("idle", "sleepy"):
        d.line([mx - 2, my, mx + 2, my], fill=DARK)
    return im


def make(out_dir):
    """Writes blob.png into out_dir and the manifest next to the committed art; returns (manifest, png) paths."""
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    names, anims = [], []
    for name, fps, loop, frame_names in ANIMS:
        idxs = []
        for fn in frame_names:
            if fn not in names:
                names.append(fn)
            idxs.append(names.index(fn))
        anims.append({"name": name, "fps": fps, "loop": loop, "frames": idxs})
    strip = Image.new("P", (W * len(names), H), 0)
    flat = [c for rgb in PALETTE for c in rgb]
    strip.putpalette(flat + [0] * (768 - len(flat)))
    for i, n in enumerate(names):
        strip.paste(draw_frame(n), (i * W, 0))
    png = out_dir / "blob.png"
    strip.save(png)
    manifest = out_dir / "blob.json"
    manifest.write_text(json.dumps({"frame_w": W, "frame_h": H, "animations": anims}, indent=2) + "\n")
    return manifest, png


if __name__ == "__main__":
    import shutil
    import sheet_pack

    scratch = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/tmp/pet-placeholder")
    manifest, png = make(scratch)
    art = Path(__file__).resolve().parents[1] / "art" / "placeholder"
    art.mkdir(parents=True, exist_ok=True)
    shutil.copy(manifest, art / "blob.json")
    sheet_pack.pack(art / "blob.json", png, art / "blob.psheet")
    print("wrote", art / "blob.json", "and", art / "blob.psheet")
