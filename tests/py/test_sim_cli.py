"""pet_sim's command line, run headless (no display): snapshots, saved state, and the flags' edge cases."""
import os
import subprocess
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
    assert (tmp_path / "state.bin.damaged").read_bytes() == b"PETS-but-not-really"
    assert state.read_bytes()[:4] == b"PETS"  # a fresh creature was saved in its place


def test_state_directory_is_created(tmp_path):
    state = tmp_path / "a" / "b" / "state.bin"
    run("--headless", "--frames", "3", "--state", str(state))
    assert state.exists()
