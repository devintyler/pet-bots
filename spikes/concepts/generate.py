#!/usr/bin/env python3
"""THROWAWAY SPIKE: concept art for the hero creature, one image per concept.

Usage: generate.py ID [ID ...]      (ids 1-12, or "all")
Needs WAVESPEED_API_KEY in the repo's .env (never printed). Every call is paid (about $0.06); the spend is measured as
the change in the account balance. Pictures and a gallery page go to build-web/web/concepts/ (served on the test port).
"""
import json
import os
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "build-web" / "web" / "concepts"
API = "https://api.wavespeed.ai/api/v3"
MODEL = "google/nano-banana-2/text-to-image"

TEMPLATE = ("Original fantasy creature design for a cute collectible companion game, full body, neutral three-quarter "
            "standing pose, simple rounded shapes, clearly separated stubby limbs with small hands and feet, big "
            "expressive eyes, soft flat colours with a clean dark outline and gentle shading, plain light-grey "
            "background, no text. Not based on any existing character or franchise. ")
CONCEPTS = {
    1: ("moss-pebble", "A round pebble-bodied creature with mossy patches and a small glowing crystal on its forehead."),
    2: ("bud", "A rounded bud-bodied creature with a closed flower bulb on its back and leaf-shaped ears."),
    3: ("jelly", "A translucent squishy jelly blob with a softly glowing orb inside, tiny arms and little feet."),
    4: ("leaf-cat", "A round, cat-like fantasy creature with a leaf-shaped tail, small curled horns and a star marking."),
    5: ("mushroom-dog", "A stout dog-like fantasy creature with floppy mushroom-cap ears and a short curled tail."),
    6: ("capling", "A small creature with a big mushroom-cap head on a little body, with an expressive face under the cap."),
    7: ("cloud-puff", "A fluffy cloud-bodied creature with little limbs and a soft smile."),
    8: ("gem", "A faceted crystal-bodied creature with chunky limbs, cute and friendly, not sharp or scary."),
    9: ("pond-sprite", "A pond-dwelling blob creature wearing a lily pad as a hat, with webbed feet."),
    10: ("ember-rock", "A coal-black rock-bodied creature with softly glowing orange cracks, friendly and not menacing."),
    11: ("fuzz-moth", "A fuzzy round-bodied creature with big feathery ear-like leaves."),
    12: ("stump-lantern", "A tree-stump-bodied creature with a small lantern growing from its head."),
}


def load_key():
    for line in (ROOT / ".env").read_text().splitlines():
        if line.startswith("WAVESPEED_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"')
    raise SystemExit("no WAVESPEED_API_KEY in .env")


def balance(h):
    return float(requests.get(f"{API}/balance", headers=h, timeout=30).json()["data"]["balance"])


def run(h, prompt):
    r = requests.post(f"{API}/{MODEL}", headers=h, timeout=60,
                      json={"prompt": prompt, "resolution": "1k", "output_format": "png", "aspect_ratio": "1:1"})
    if not r.ok:
        raise SystemExit(f"submit refused ({r.status_code}): {r.text[:300]}")   # a refused submit costs nothing
    pid = r.json()["data"]["id"]
    for _ in range(120):
        time.sleep(2)
        d = requests.get(f"{API}/predictions/{pid}/result", headers=h, timeout=30).json()["data"]
        if d["status"] == "completed":
            return pid, d["outputs"][0]
        if d["status"] in ("failed", "cancelled", "timeout", "deleted"):
            raise SystemExit(f"job {pid} ended {d['status']}: {d.get('error')}")
    raise SystemExit(f"job {pid} still running after 4 minutes (it may still be charged)")


def gallery():
    meta = json.loads((OUT / "prompts.json").read_text()) if (OUT / "prompts.json").exists() else {}
    cards = "".join(f'<div class="c"><img src="{f}"><b>{k}</b><small>{m}</small></div>' for f, (k, m) in
                    sorted(((f, v) for f, v in meta.items()), key=lambda x: x[0]))
    (OUT / "index.html").write_text(
        "<!doctype html><meta charset=utf-8><title>Concepts</title><style>body{background:#1d1b26;color:#ddd;font:15px system-ui;margin:12px}"
        ".g{display:flex;flex-wrap:wrap;gap:12px}.c{width:340px;background:#2a2738;border-radius:10px;padding:8px}"
        "img{width:100%;border-radius:8px;display:block}b{display:block;margin:6px 2px 0}small{color:#a9a5b8}</style>"
        f"<h2>Hero creature concepts, round 1</h2><div class=g>{cards}</div>")


if __name__ == "__main__":
    ids = list(CONCEPTS) if sys.argv[1:] == ["all"] else [int(a) for a in sys.argv[1:]]
    OUT.mkdir(parents=True, exist_ok=True)
    h = {"Authorization": f"Bearer {load_key()}"}
    meta = json.loads((OUT / "prompts.json").read_text()) if (OUT / "prompts.json").exists() else {}
    before = balance(h)
    for i in ids:
        slug, line = CONCEPTS[i]
        prompt = TEMPLATE + line
        print(f"[{i}] {slug}\n    {prompt}")
        pid, url = run(h, prompt)
        f = f"c{i:02d}-{slug}.png"
        (OUT / f).write_bytes(requests.get(url, timeout=120).content)
        meta[f] = [slug, line]
        (OUT / "prompts.json").write_text(json.dumps(meta, indent=1))
        gallery()
        print(f"    saved {f} (job {pid})")
    after = balance(h)
    print(f"spend this run: ${before - after:.3f} (balance {before:.2f} -> {after:.2f})")
