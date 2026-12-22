#!/usr/bin/env python3
"""THROWAWAY SPIKE: one scenery piece for the home, from reference images (WaveSpeed Nano Banana 2 edit, ~$0.063).

Usage: piece.py OUT.png PROMPT_FILE REF_IMAGE [REF_IMAGE ...]
"""
import base64
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate as g  # noqa: E402

out, prompt = Path(sys.argv[1]), Path(sys.argv[2]).read_text().strip()
h = {"Authorization": f"Bearer {g.load_key()}"}
before = g.balance(h)
imgs = ["data:image/png;base64," + base64.b64encode(Path(p).read_bytes()).decode() for p in sys.argv[3:]]
r = requests.post(f"{g.API}/google/nano-banana-2/edit", headers=h, timeout=90,
                  json={"prompt": prompt, "images": imgs, "resolution": "1k", "output_format": "png"})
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
out.parent.mkdir(parents=True, exist_ok=True)
out.write_bytes(requests.get(d["outputs"][0], timeout=120).content)
after = g.balance(h)
print(f"saved {out} (job {pid})\nspend: ${before - after:.3f} (balance {after:.2f})")
