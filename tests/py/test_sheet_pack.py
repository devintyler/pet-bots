"""The sheet packer and the placeholder generator, checked against an independent reader of the .psheet format."""
import json
import struct
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import make_placeholder  # noqa: E402
import sheet_pack  # noqa: E402


def read_psheet(data):
    """A second, deliberately simple reader (the C++ parser is the real one)."""
    assert data[:4] == b"PSH1"
    w, h, pal_n, anim_n, frame_n = struct.unpack_from("<BBBBH", data, 4)
    off = 10
    palette = list(struct.unpack_from("<%dH" % pal_n, data, off))
    off += 2 * pal_n
    anims = []
    for _ in range(anim_n):
        name_id, fps, loop, length = struct.unpack_from("<BBBB", data, off)
        off += 4
        anims.append((name_id, fps, loop, list(data[off:off + length])))
        off += length
    pixels = data[off:off + frame_n * w * h]
    off += frame_n * w * h
    (crc,) = struct.unpack_from("<I", data, off)
    assert crc == zlib.crc32(data[:off]) & 0xFFFFFFFF
    assert off + 4 == len(data)
    return dict(w=w, h=h, palette=palette, anims=anims, frames=frame_n, pixels=pixels)


def test_pack_roundtrip_matches_manifest(tmp_path):
    manifest, png = make_placeholder.make(tmp_path)
    out = tmp_path / "blob.psheet"
    sheet_pack.pack(manifest, png, out)
    s = read_psheet(out.read_bytes())
    m = json.loads(Path(manifest).read_text())
    assert (s["w"], s["h"]) == (m["frame_w"], m["frame_h"]) == (32, 32)
    assert len(s["anims"]) == 5
    for (name_id, fps, loop, frames), a in zip(s["anims"], m["animations"]):
        assert sheet_pack.NAMES[name_id] == a["name"]
        assert (fps, bool(loop), frames) == (a["fps"], a["loop"], a["frames"])
    assert all(len(a[3]) >= 2 for a in s["anims"])
    assert max(s["pixels"]) < len(s["palette"]) <= 16
    assert min(s["pixels"]) == 0  # there is transparent space around the blob


def test_committed_placeholder_is_what_the_generator_makes(tmp_path):
    manifest, png = make_placeholder.make(tmp_path)
    sheet_pack.pack(manifest, png, tmp_path / "blob.psheet")
    art = ROOT / "art" / "placeholder"
    assert (tmp_path / "blob.psheet").read_bytes() == (art / "blob.psheet").read_bytes()
    assert Path(manifest).read_text() == (art / "blob.json").read_text()
