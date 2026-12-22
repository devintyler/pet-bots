"""THROWAWAY SPIKE: cut the drawn "lying asleep" images, if they exist, into textures/lie/.

Looks for art/concepts/round2/<name>.png in this checkout and in the main checkout. With no art it writes an empty
lie.json and the page shows a grey placeholder. Run with a Python that has numpy, scipy and Pillow.
"""
import json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ART = {"jelly": "c03-jelly-sleep.png", "cat": "c04-leaf-cat-sleep.png"}
ROOTS = [HERE.parent.parent, Path("/home/devin/Friend/pet-bots")]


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
        alpha, rgb, _ = cutout.cut(np.asarray(Image.open(src).convert("RGB"), dtype=float), cutout.P["bg_tol"])
        img = Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype("uint8"), "RGBA")
        img = img.crop(img.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox())   # ignore the faint noise around the edge
        img.save(out / f"{who}.png")
        found[who] = {"file": f"{who}.png", "faces": "left"}   # the concept sheets face left, like the parts art
        print(f"{who}: cut {src} -> {out / (who + '.png')} {img.size}")
    (out / "lie.json").write_text(json.dumps(found) + "\n")


if __name__ == "__main__":
    main()
