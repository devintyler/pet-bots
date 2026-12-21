"""The browser build's scripts and bundle. None of these tests starts a server."""
import os
import re
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
BUILD = ROOT / "tools" / "web_build.sh"
SERVE = ROOT / "tools" / "web_serve.sh"
WEB = ROOT / "build-web" / "web"


def sh(script, *args, env=None):
    e = dict(os.environ)
    e.update(env or {})
    return subprocess.run(["bash", str(script), *args], capture_output=True, text=True, env=e, timeout=60)


def test_check_fails_and_says_what_is_missing_without_emsdk(tmp_path):
    r = sh(BUILD, "--check", env={"EMSDK_DIR": str(tmp_path / "no_emsdk_here")})
    assert r.returncode != 0
    assert "emsdk" in (r.stdout + r.stderr).lower()
    assert str(tmp_path / "no_emsdk_here") in (r.stdout + r.stderr)  # names the place it looked


@pytest.mark.skipif(not (Path.home() / "emsdk" / "emsdk").exists(), reason="emsdk not installed")
def test_check_passes_with_the_pinned_emsdk_installed():
    r = sh(BUILD, "--check")
    assert r.returncode == 0, r.stdout + r.stderr


def test_serve_refuses_without_an_address():
    r = sh(SERVE)
    assert r.returncode != 0
    assert "address" in (r.stdout + r.stderr).lower()
    r = sh(SERVE, "8799")  # a port but no address
    assert r.returncode != 0


@pytest.mark.parametrize("addr", ["0.0.0.0", "::", "", "*"])
def test_serve_refuses_to_bind_every_interface(addr):
    r = sh(SERVE, "8799", addr)
    assert r.returncode != 0
    assert "interface" in (r.stdout + r.stderr).lower() or "address" in (r.stdout + r.stderr).lower()


@pytest.mark.skipif(not WEB.exists(), reason="build-web/ not built")
def test_web_bundle_files():
    assert (WEB / "index.html").exists()
    wasm = list(WEB.glob("*.wasm"))
    assert wasm and list(WEB.glob("*.js"))
    assert all(w.stat().st_size < 8 * 1024 * 1024 for w in wasm)
    html = (WEB / "index.html").read_text()
    # Nothing is loaded from the internet: no absolute or protocol-relative URL in any src/href/url().
    assert not re.search(r"""(?:src|href)\s*=\s*["']?(?:https?:)?//""", html, re.I)
    assert not re.search(r"url\(\s*[\"']?(?:https?:)?//", html, re.I)
    # The sheet and the demo timeline are inside the bundle (preloaded), not fetched from elsewhere.
    assert list(WEB.glob("*.data"))
