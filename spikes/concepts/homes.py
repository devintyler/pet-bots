#!/usr/bin/env python3
"""THROWAWAY SPIKE: concept art for the home the creatures live in. Paid, about $0.063 per image.

Usage: homes.py   (runs all three; spend measured from the balance)
Writes art/concepts/homes/ and a copy plus a small page (homes.html) in build-web/web/concepts/.
"""
import shutil
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate as g  # noqa: E402  (key loading, balance, API)

ART = g.ROOT / "art" / "concepts" / "homes"
TEMPLATE = ("Original cozy fantasy habitat for small companion creatures, wide side-view diorama scene with clear foreground, "
            "midground and background layers, soft painterly colours with a clean outline, warm light, flat uncluttered "
            "walking ground across the middle, no characters, no text. Not based on any existing game or franchise. ")
HOMES = {
    "meadow": "A sunny forest clearing with a small pond, a big old tree with a hollow, flat stones and wildflowers.",
    "crystal-cave": "A glowing crystal cave with soft mushrooms, a trickling stream, and warm lantern light.",
    "cottage-yard": "A cozy cottage yard with a vegetable garden, a small barn, a wooden fence and a hanging lantern at dusk.",
}


def run(h, prompt):
    r = requests.post(f"{g.API}/{g.MODEL}", headers=h, timeout=60,
                      json={"prompt": prompt, "resolution": "1k", "output_format": "png", "aspect_ratio": "16:9"})
    if not r.ok:
        raise SystemExit(f"submit refused ({r.status_code}): {r.text[:300]}")
    pid = r.json()["data"]["id"]
    for _ in range(120):
        time.sleep(2)
        d = requests.get(f"{g.API}/predictions/{pid}/result", headers=h, timeout=30).json()["data"]
        if d["status"] == "completed":
            return pid, d["outputs"][0]
        if d["status"] in ("failed", "cancelled", "timeout", "deleted"):
            raise SystemExit(f"job {pid} ended {d['status']}: {d.get('error')}")
    raise SystemExit(f"job {pid} still running after 4 minutes (it may still be charged)")


ART.mkdir(parents=True, exist_ok=True)
g.OUT.mkdir(parents=True, exist_ok=True)
h = {"Authorization": f"Bearer {g.load_key()}"}
before = g.balance(h)
cards = ""
for name, line in HOMES.items():
    pid, url = run(h, TEMPLATE + line)
    f = f"home-{name}.png"
    (ART / f).write_bytes(requests.get(url, timeout=120).content)
    shutil.copy(ART / f, g.OUT / f)
    cards += f'<h3>{name}</h3><img src="{f}">'
    print(f"saved {f} (job {pid})")
(g.OUT / "homes.html").write_text("<!doctype html><meta charset=utf-8><title>Homes</title><style>body{background:#1d1b26;"
                                  "color:#ddd;font:15px system-ui;margin:12px}img{max-width:100%;border-radius:10px}</style>"
                                  + cards)
after = g.balance(h)
print(f"spend: ${before - after:.3f} (balance {before:.2f} -> {after:.2f})")
