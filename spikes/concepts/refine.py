#!/usr/bin/env python3
"""THROWAWAY SPIKE: turn a concept image into a parts sheet or an expression sheet (WaveSpeed Nano Banana 2 edit).

Usage: refine.py CONCEPT_ID parts|expressions      (paid, about $0.063; spend measured from the balance)
Reads the concept from art/concepts/round1/, writes art/concepts/round2/ and a copy in build-web/web/concepts/.
"""
import base64
import shutil
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate as g  # noqa: E402  (key loading, balance, CONCEPTS)

R1 = g.ROOT / "art" / "concepts" / "round1"
R2 = g.ROOT / "art" / "concepts" / "round2"
MODEL = "google/nano-banana-2/edit"

PROMPTS = {
    "sleep": ("Using this exact creature as the reference, draw it lying down fast asleep on the ground in a relaxed curled pose: body "
              "resting on its side or tummy, head pillowed on one folded arm, eyes closed, a small contented mouth, legs and any tail "
              "tucked in close. Keep exactly the same design, colours, outline and art style, seen from the same three-quarter angle. "
              "Whole body visible, plain light-grey background, no shadow, no props, no text."),
    "parts": ("Using this exact creature as the reference, make a character parts sheet on a plain light-grey background for a 2D "
              "layered puppet. Show each body part separately and completely, with no overlaps and nothing cut off: the full body "
              "(including the area normally hidden behind the arms), the left arm, the right arm, the left foot, the right foot, "
              "{extra}. Same art style, colours and outline as the reference, each part at the same scale as in the reference, "
              "arranged in a loose grid with space between them, no text."),
    "expressions": ("Using this exact creature's face, draw the head six times in a 3x2 grid on a plain light-grey background, same "
                    "style: happy with closed smiling eyes, surprised with wide eyes and a small open mouth, sleepy with half-closed "
                    "eyes, asleep with closed eyes, sad, and laughing with an open mouth."),
}
EXTRA = {3: "and the glowing orb"}
# Per-creature wording where the generic parts list does not fit (a creature with a separate head, mane and tail).
CUSTOM = {(4, "sleep"): ("Using this exact creature as the reference, draw one single creature with exactly one head lying down fast asleep "
    "on its tummy, its one head resting on its folded front paws, eyes closed, a small contented mouth, the mane around its neck, the "
    "leaf tail curled beside its body. Keep exactly the same design, colours, outline and art style, seen from the same three-quarter "
    "angle. Whole body visible, plain light-grey background, no shadow, no props, no text."),
    (4, "parts"): ("Using this exact creature as the reference, make a character parts sheet on a plain light-grey background for a 2D "
    "layered puppet. Show each body part separately and completely, with no overlaps and nothing cut off: the full body (including "
    "the area normally hidden behind the head and arms), the head (complete, with its face and horns, including the area normally "
    "hidden behind the mane), the mane, the left arm, the right arm, the left foot, the right foot, and the leaf-shaped tail. Same art "
    "style, colours and outline as the reference, each part at the same scale as in the reference, arranged in a loose grid with space "
    "between them, no shadows, no text.")}


def main():
    cid, kind = int(sys.argv[1]), sys.argv[2]
    slug = g.CONCEPTS[cid][0]
    src = R1 / f"c{cid:02d}-{slug}.png"
    prompt = CUSTOM.get((cid, kind)) or PROMPTS[kind].format(extra=EXTRA.get(cid, "and any tail or other attached part"))
    print(f"[{cid}] {slug} {kind}\n    {prompt}")
    h = {"Authorization": f"Bearer {g.load_key()}"}
    before = g.balance(h)
    img = "data:image/png;base64," + base64.b64encode(src.read_bytes()).decode()
    r = requests.post(f"{g.API}/{MODEL}", headers=h, timeout=60,
                      json={"prompt": prompt, "images": [img], "resolution": "1k", "output_format": "png"})
    if not r.ok:
        raise SystemExit(f"submit refused ({r.status_code}): {r.text[:300]}")
    pid = r.json()["data"]["id"]
    for _ in range(120):
        time.sleep(2)
        d = requests.get(f"{g.API}/predictions/{pid}/result", headers=h, timeout=30).json()["data"]
        if d["status"] == "completed":
            break
        if d["status"] in ("failed", "cancelled", "timeout", "deleted"):
            raise SystemExit(f"job {pid} ended {d['status']}: {d.get('error')}")
    else:
        raise SystemExit(f"job {pid} still running after 4 minutes (it may still be charged)")
    R2.mkdir(parents=True, exist_ok=True)
    out = R2 / f"c{cid:02d}-{slug}-{kind}.png"
    out.write_bytes(requests.get(d["outputs"][0], timeout=120).content)
    g.OUT.mkdir(parents=True, exist_ok=True)
    shutil.copy(out, g.OUT / out.name)
    print(f"    saved {out.name} (job {pid})\nspend: ${before - g.balance(h):.3f}")


main()
