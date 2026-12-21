"""pet_sim's command line, run headless (no display): snapshots, saved state, and the flags' edge cases."""
import fcntl
import os
import struct
import subprocess
import zlib
from pathlib import Path

import pytest
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SIM = ROOT / "build" / "pet_sim"
pytestmark = pytest.mark.skipif(not SIM.exists(), reason="build/pet_sim not built")


def run(*args, expect=0):
    env = {k: v for k, v in os.environ.items() if k != "DISPLAY"}  # as CI would: no display at all
    r = subprocess.run([str(SIM), *args], capture_output=True, text=True, env=env, timeout=60)
    assert r.returncode == expect, r.stdout + r.stderr
    return r


def test_cli_headless_snapshot_writes_png(tmp_path):
    out = tmp_path / "x.png"
    run("--headless", "--fresh", "--frames", "30", "--snapshot", str(out))
    im = Image.open(out).convert("RGB")
    assert im.size == (480, 480)
    assert len(im.getcolors(maxcolors=1_000_000)) > 5  # not blank: background, creature colours, buttons, bars
    assert im.getpixel((2, 2)) != (0, 0, 0)  # square by default: the corner is background


def test_round_snapshot_has_black_corners(tmp_path):
    out = tmp_path / "r.png"
    run("--headless", "--fresh", "--frames", "10", "--shape", "round", "--snapshot", str(out))
    im = Image.open(out).convert("RGB")
    for xy in [(2, 2), (477, 2), (2, 477), (477, 477)]:
        assert im.getpixel(xy) == (0, 0, 0)


def test_unknown_argument_and_bad_shape_fail_cleanly():
    run("--nope", expect=2)
    run("--shape", "hexagon", expect=2)
    run("--frames", expect=2)  # a flag missing its value


def test_state_is_saved_on_exit_and_loaded_next_time(tmp_path):
    state = tmp_path / "state.bin"
    run("--headless", "--frames", "5", "--state", str(state))
    data = state.read_bytes()
    assert data[:4] == b"PETS" and len(data) > 1000
    assert not (tmp_path / "state.bin.tmp").exists()
    r = run("--headless", "--frames", "5", "--state", str(state))
    assert "loaded state" in r.stderr


def test_fresh_run_ignores_and_leaves_the_saved_state(tmp_path):
    state = tmp_path / "state.bin"
    state.write_bytes(b"precious")
    run("--headless", "--fresh", "--frames", "5", "--state", str(state))
    assert state.read_bytes() == b"precious"  # a throwaway run neither loads nor overwrites it


def test_damaged_state_is_moved_aside_not_overwritten(tmp_path):
    state = tmp_path / "state.bin"
    state.write_bytes(b"PETS-but-not-really")
    r = run("--headless", "--frames", "5", "--state", str(state))
    assert "damaged" in r.stderr
    aside = sorted(tmp_path.glob("state.bin.damaged*"))
    assert [a.read_bytes() for a in aside] == [b"PETS-but-not-really"]
    assert state.read_bytes()[:4] == b"PETS"  # a fresh creature was saved in its place


def test_a_second_damaged_file_does_not_destroy_the_first(tmp_path):
    state = tmp_path / "state.bin"
    state.write_bytes(b"first damaged file")
    run("--headless", "--frames", "3", "--state", str(state))
    state.write_bytes(b"second damaged file")
    run("--headless", "--frames", "3", "--state", str(state))
    state.write_bytes(b"third damaged file")
    run("--headless", "--frames", "3", "--state", str(state))
    kept = sorted(a.read_bytes() for a in tmp_path.glob("state.bin.damaged*"))
    assert kept == [b"first damaged file", b"second damaged file", b"third damaged file"]


def good_state(tmp_path):
    """A valid state file as the sim writes it, and the length of its core block (the trailer is 9 bytes when empty)."""
    state = tmp_path / "good.bin"
    run("--headless", "--frames", "3", "--state", str(state))
    data = bytearray(state.read_bytes())
    assert len(data) - 9 == 9783  # core/include/pet/persist.h SAVE_BYTES; if the layout changes this fails loudly
    return data, 9783


def test_an_intact_file_of_another_version_is_left_alone_and_not_overwritten_at_exit(tmp_path):
    data, core = good_state(tmp_path)
    data[4] ^= 0x7F  # a different contract version byte ...
    crc = zlib.crc32(bytes(data[:core - 4])) & 0xFFFFFFFF
    data[core - 4:core] = struct.pack("<I", crc)  # ... with the checksum still right: intact, just not ours
    state = tmp_path / "other.bin"
    state.write_bytes(bytes(data))
    r = run("--headless", "--frames", "3", "--state", str(state))
    assert "version" in r.stderr and "not saving" in r.stderr
    assert state.read_bytes() == bytes(data)  # not moved, not replaced at exit
    assert not list(tmp_path.glob("other.bin.damaged*"))


@pytest.mark.skipif(os.getuid() == 0, reason="root ignores file modes")
def test_an_unreadable_file_is_left_alone(tmp_path):
    data, _ = good_state(tmp_path)
    state = tmp_path / "locked.bin"
    state.write_bytes(bytes(data))
    state.chmod(0)
    try:
        r = run("--headless", "--frames", "3", "--state", str(state))
        assert "not saving" in r.stderr
        assert not list(tmp_path.glob("locked.bin.damaged*"))
    finally:
        state.chmod(0o600)
    assert state.read_bytes() == bytes(data)


def test_a_second_instance_does_not_save_over_a_running_one(tmp_path):
    state = tmp_path / "state.bin"
    lock = open(str(state) + ".lock", "w")  # stands in for the first instance, which holds this lock while it runs
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    try:
        r = run("--headless", "--frames", "5", "--state", str(state))
        assert "another pet_sim" in r.stderr and "not saving" in r.stderr
        assert not state.exists()  # it did not write
    finally:
        lock.close()
    run("--headless", "--frames", "5", "--state", str(state))  # the lock is released with the first instance
    assert state.exists()


def test_no_temp_files_are_left_behind(tmp_path):
    state = tmp_path / "state.bin"
    run("--headless", "--frames", "3", "--state", str(state))
    assert sorted(p.name for p in tmp_path.iterdir() if ".tmp" in p.name) == []


def test_state_directory_is_created(tmp_path):
    state = tmp_path / "a" / "b" / "state.bin"
    run("--headless", "--frames", "3", "--state", str(state))
    assert state.exists()
