#!/usr/bin/env python3
"""Pack a sprite strip (palette PNG) and its manifest into a .psheet binary.

Usage: sheet_pack.py MANIFEST.json STRIP.png OUT.psheet

Format (little-endian), parsed by shell/sheet.cpp:
  "PSH1" | frame_w u8 | frame_h u8 | palette_size u8 | anim_count u8 | frame_count u16
  palette: RGB565 u16 * palette_size            (index 0 = transparent, its colour is unused)
  per animation: name_id u8 | fps u8 | loop u8 | length u8 | frames u8 * length
  pixels: frame_count * frame_w * frame_h bytes of palette indexes
  crc32 u32 of everything above
The strip holds the frames side by side, left to right, as an indexed ("P" mode) PNG.
"""
import json
import struct
import sys
import zlib
from pathlib import Path

from PIL import Image

# The fixed animation names; the position is the name_id and must match pet::AnimId in shell/anim.h.
NAMES = ["idle", "happy", "hungry", "sleepy", "asleep"]


def rgb565(r, g, b):
    return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3)


def pack(manifest_path, png_path, out_path):
    m = json.loads(Path(manifest_path).read_text())
    fw, fh = m["frame_w"], m["frame_h"]
    img = Image.open(png_path)
    if img.mode != "P":
        raise SystemExit("strip must be an indexed (P mode) PNG, got %s" % img.mode)
    if img.height != fh or img.width % fw:
        raise SystemExit("strip size %dx%d does not fit %dx%d frames" % (img.width, img.height, fw, fh))
    frame_count = img.width // fw
    if not 1 <= frame_count <= 256:
        raise SystemExit("frame count %d out of range" % frame_count)
    raw = img.tobytes()  # one byte per pixel, row by row
    pal_n = max(raw) + 1
    if pal_n > 16:
        raise SystemExit("more than 16 colours used")
    flat = img.getpalette()

    out = bytearray(b"PSH1")
    out += struct.pack("<BBBBH", fw, fh, pal_n, len(m["animations"]), frame_count)
    for i in range(pal_n):
        out += struct.pack("<H", rgb565(*flat[3 * i:3 * i + 3]))
    for a in m["animations"]:
        if any(f >= frame_count for f in a["frames"]):
            raise SystemExit("animation %s uses a frame past the strip" % a["name"])
        out += struct.pack("<BBBB", NAMES.index(a["name"]), a["fps"], 1 if a["loop"] else 0, len(a["frames"]))
        out += bytes(a["frames"])
    # Frame-major pixels: the strip is stored row-major, so cut each frame out of it.
    for f in range(frame_count):
        for y in range(fh):
            start = y * img.width + f * fw
            out += raw[start:start + fw]
    out += struct.pack("<I", zlib.crc32(bytes(out)) & 0xFFFFFFFF)
    Path(out_path).write_bytes(bytes(out))


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    pack(*sys.argv[1:])
