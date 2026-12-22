#!/usr/bin/env python3
"""THROWAWAY SPIKE: redraw one creature in the pose of another (two reference images). Paid, about $0.063.

Usage: pose.py POSE_IMAGE CHARACTER_IMAGE OUT.png
"""
import base64
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate as g  # noqa: E402

PROMPT = ("Image 1 shows a pose. Image 2 shows a character. Redraw the character from image 2 in the pose of image 1: lying flat and "
          "fast asleep, head resting on its folded front paws, eyes closed. The result is a completely new drawing containing exactly "
          "one creature with one head. Do not keep the standing pose from image 2. Keep the character's design from image 2 (curled "
          "horns, teal mane around the neck, leaf tail, colours and outline). Use nothing of the creature in image 1 except its pose. "
          "Plain light-grey background, no shadow, no text.")

pose, char, out = (Path(a) for a in sys.argv[1:4])
h = {"Authorization": f"Bearer {g.load_key()}"}
before = g.balance(h)
imgs = ["data:image/png;base64," + base64.b64encode(p.read_bytes()).decode() for p in (pose, char)]
r = requests.post(f"{g.API}/google/nano-banana-2/edit", headers=h, timeout=60,
                  json={"prompt": PROMPT, "images": imgs, "resolution": "1k", "output_format": "png"})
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
out.write_bytes(requests.get(d["outputs"][0], timeout=120).content)
print(f"saved {out} (job {pid})\nspend: ${before - g.balance(h):.3f}")
