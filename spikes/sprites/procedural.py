#!/usr/bin/env python3
"""THROWAWAY SPIKE (candidate C): species built from parts by code, animated by code transforms. No image model.

Usage: procedural.py OUT_DIR [N_SPECIES]
Writes, per species, a strip PNG + manifest + packed .psheet (same format the simulator loads) and one contact sheet.
The seed IS the species: same seed, same creature. Whole-pixel drawing only, so there is nothing to ghost or blur.
"""
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))
import sheet_pack  # noqa: E402
from make_placeholder import ANIMS, H, W  # noqa: E402  (same animation list and frame names as the placeholder)

# transparent, body, shade, dark, white, accent, blue(z), marking
FAMILIES = {
    "moss": [(120, 200, 120), (80, 150, 90), (240, 230, 150)],
    "peach": [(250, 190, 150), (210, 140, 110), (255, 240, 220)],
    "sky": [(130, 190, 240), (90, 140, 200), (230, 245, 255)],
    "plum": [(190, 130, 210), (140, 90, 160), (250, 210, 240)],
    "sun": [(250, 210, 90), (210, 160, 60), (255, 245, 200)],
    "rose": [(240, 130, 150), (190, 90, 110), (255, 220, 225)],
    "slate": [(150, 160, 180), (105, 115, 135), (225, 230, 240)],
    "mint": [(120, 220, 200), (70, 170, 150), (225, 255, 245)],
}
EARS = ["none", "point", "round", "long"]
TAILS = ["none", "nub", "curl"]
MARKS = ["none", "belly", "spots", "stripes"]
EYES = ["dot", "big"]


def make_spec(seed):
    r = random.Random(seed)
    fam = r.choice(sorted(FAMILIES))
    spec = dict(seed=seed, family=fam, body_w=r.choice([18, 20, 22, 24]), body_h=r.choice([16, 18, 20]),
                ears=r.choice(EARS), tail=r.choice(TAILS), mark=r.choice(MARKS), eyes=r.choice(EYES),
                cheeks=r.random() < 0.5)
    if spec["ears"] in ("long", "point"):
        spec["body_h"] = min(spec["body_h"], 16 if spec["ears"] == "long" else 18)
    return spec


def palette(spec):
    body, shade, mark = FAMILIES[spec["family"]]
    return [(0, 0, 0), body, shade, (30, 30, 40), (250, 250, 250), (240, 120, 140), (120, 160, 240), mark]


BODY, SHADE, DARK, WHITE, PINK, BLUE, MARK = 1, 2, 3, 4, 5, 6, 7


def draw_frame(spec, name):
    im = Image.new("P", (W, H), 0)
    d = ImageDraw.Draw(im)
    kind, n = name[:-1], int(name[-1])
    breathe = {"idle": (0, 1, 2)[n % 3] if kind == "idle" else 0}["idle"]
    lift = (2, 4, 2)[n % 3] if kind == "happy" else 0
    squash = {"hungry": 2, "asleep": 1}.get(kind, 0)
    droop = 2 if kind in ("sleepy", "asleep") else 0
    sink = {"sleepy": (1, 2, 3)[n % 3], "asleep": 3 + n, "hungry": n}.get(kind, 0)
    bw, bh = spec["body_w"] + squash * 2, spec["body_h"] - squash - breathe
    cx = 16
    bottom = 28 - lift
    top = bottom - bh + sink
    left, right = cx - bw // 2, cx + bw // 2 - 1

    # tail first, so the body draws over its root
    if spec["tail"] == "nub":
        d.ellipse([right - 1, bottom - 9, right + 4, bottom - 3], fill=SHADE)
    elif spec["tail"] == "curl":
        wag = 1 if kind == "happy" and n == 1 else 0
        d.line([right, bottom - 4, right + 4, bottom - 6, right + 4 + wag, bottom - 11], fill=SHADE, width=2)
    # ears
    ex = (cx - bw // 4 - 1, cx + bw // 4)
    for x in ex:
        if spec["ears"] == "point":
            d.polygon([(x - 3, top + 3 + droop), (x + 3, top + 3 + droop), (x, top - 5 + droop)], fill=SHADE)
        elif spec["ears"] == "round":
            d.ellipse([x - 3, top - 4 + droop, x + 3, top + 2 + droop], fill=SHADE)
        elif spec["ears"] == "long":
            d.ellipse([x - 2, top - 8 + droop * 2, x + 2, top + 3], fill=SHADE)
    # body and belly shade
    d.ellipse([left, top, right, bottom], fill=BODY)
    d.ellipse([left + 3, bottom - 5, right - 3, bottom], fill=SHADE)
    # markings (kept well inside the body)
    if spec["mark"] == "belly":
        d.ellipse([cx - 5, bottom - 10, cx + 4, bottom - 2], fill=MARK)
    elif spec["mark"] == "spots":
        for (dx, dy) in ((-6, 2), (5, 4), (-2, 10)):
            d.rectangle([cx + dx, top + dy, cx + dx + 1, top + dy + 1], fill=MARK)
    elif spec["mark"] == "stripes":
        for dx in (-4, 1, 6):
            d.line([cx + dx, top + 1, cx + dx - 1, top + 4], fill=SHADE)
    # face
    ey = top + 7
    xs = (cx - 5, cx + 4)
    if kind == "asleep":
        for x in xs:
            d.line([x - 2, ey, x + 2, ey], fill=DARK)
        d.text((24, 2 + n * 2), "z", fill=BLUE)
    elif kind == "sleepy":
        for x in xs:
            d.rectangle([x - 2, ey - (2 - n if n < 2 else 0), x + 2, ey + 1], fill=WHITE)
            d.line([x - 2, ey - 1 + n, x + 2, ey - 1 + n], fill=DARK)
    elif spec["eyes"] == "big":
        for x in xs:
            d.rectangle([x - 2, ey - 2, x + 2, ey + 2], fill=WHITE)
            d.rectangle([x - 1, ey - 1, x + 1, ey + 1], fill=DARK)
    else:
        for x in xs:
            d.rectangle([x - 1, ey - 1, x, ey], fill=DARK)
    mx, my = cx, ey + 6
    if kind == "happy":
        d.arc([mx - 4, my - 4, mx + 4, my + 2], 0, 180, fill=DARK)
        d.point([(xs[0] - 2, ey + 3), (xs[1] + 2, ey + 3)], fill=PINK)
    elif kind == "hungry":
        d.ellipse([mx - 2, my - 2 + n, mx + 2, my + 2 + n], fill=DARK)
    elif kind in ("idle", "sleepy"):
        d.line([mx - 2, my, mx + 2, my], fill=DARK)
    if spec["cheeks"] and kind in ("idle", "sleepy", "hungry"):
        d.point([(xs[0] - 2, ey + 3), (xs[1] + 2, ey + 3)], fill=PINK)
    return im


def build(spec, out_dir):
    names, anims = [], []
    for aname, fps, loop, frame_names in ANIMS:
        idxs = []
        for fn in frame_names:
            if fn not in names:
                names.append(fn)
            idxs.append(names.index(fn))
        anims.append({"name": aname, "fps": fps, "loop": loop, "frames": idxs})
    strip = Image.new("P", (W * len(names), H), 0)
    flat = [c for rgb in palette(spec) for c in rgb]
    strip.putpalette(flat + [0] * (768 - len(flat)))
    for i, n in enumerate(names):
        strip.paste(draw_frame(spec, n), (i * W, 0))
    stem = "species-%d" % spec["seed"]
    png, man, out = out_dir / (stem + ".png"), out_dir / (stem + ".json"), out_dir / (stem + ".psheet")
    strip.save(png)
    man.write_text(json.dumps({"frame_w": W, "frame_h": H, "animations": anims}, indent=2) + "\n")
    sheet_pack.pack(man, png, out)
    return names, strip


def contact(specs_frames, path, zoom=4):
    show = ["idle0", "idle2", "happy1", "hungry1", "sleepy2", "asleep0"]
    cols, rows = len(show), len(specs_frames)
    cell = W * zoom
    sheet = Image.new("RGB", (cols * cell, rows * cell), (36, 34, 46))
    for r, (names, strip) in enumerate(specs_frames):
        rgba = strip.convert("RGBA")
        for c, s in enumerate(show):
            i = names.index(s)
            frame = rgba.crop((i * W, 0, (i + 1) * W, H)).resize((cell, cell), Image.NEAREST)
            sheet.paste(frame, (c * cell, r * cell), frame)
    sheet.save(path)


if __name__ == "__main__":
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 8
    built = []
    for seed in range(1, n + 1):
        spec = make_spec(seed)
        built.append(build(spec, out))
        print(seed, {k: v for k, v in spec.items() if k != "seed"})
    contact(built, out / "contact.png")
    print("wrote", out / "contact.png")
