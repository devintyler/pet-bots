#!/usr/bin/env python3
"""Break the code on purpose, one change at a time, and check the tests notice.

Usage: tools/mutation_check.py [NAME_SUBSTRING ...]    (run from a clean, built tree: build/ and build-asan/ exist)

Each mutation replaces one exact piece of text in one source file, rebuilds, runs the C++ tests and the Python tests,
and puts the file back. KILLED = some test failed (good). SURVIVED = everything stayed green (the tests are too weak
for that break). Mutations marked asan=True are run in build-asan as well/instead, because a missing bounds check
only shows as a failure under AddressSanitizer.
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PY = "/home/devin/pet-env/bin/python"

# (name, file, old text, new text, asan)  -- old text must occur exactly once
M = [
    # --- scene ---
    ("scene: wrong sprite frame drawn", "shell/ui/scene.cpp",
     "sheet_.pixels + static_cast<size_t>(frame) * w * h;", "sheet_.pixels + static_cast<size_t>((frame + 1) % sheet_.frame_count) * w * h;", False),
    ("scene: red and blue swapped", "shell/ui/scene.cpp",
     "return lv_color32_make(static_cast<uint8_t>((r << 3) | (r >> 2)), static_cast<uint8_t>((g << 2) | (g >> 4)),\n                           static_cast<uint8_t>((b << 3) | (b >> 2)), alpha);",
     "return lv_color32_make(static_cast<uint8_t>((b << 3) | (b >> 2)), static_cast<uint8_t>((g << 2) | (g >> 4)),\n                           static_cast<uint8_t>((r << 3) | (r >> 2)), alpha);", False),
    ("scene: creature 24 px off centre", "shell/ui/scene.cpp",
     "lv_obj_set_pos(canvas_, ((W - cw) / 2 / ZOOM) * ZOOM,", "lv_obj_set_pos(canvas_, ((W - cw) / 2 / ZOOM) * ZOOM + 24,", False),
    ("scene: bars invisible", "shell/ui/scene.cpp",
     "lv_obj_set_style_bg_opa(bars_[i], LV_OPA_COVER, 0);", "lv_obj_set_style_bg_opa(bars_[i], LV_OPA_TRANSP, 0);", False),
    ("scene: buttons invisible", "shell/ui/scene.cpp",
     "lv_obj_set_size(buttons_[i], BUTTON_W, BUTTON_H);", "lv_obj_set_size(buttons_[i], BUTTON_W, BUTTON_H); lv_obj_add_flag(buttons_[i], LV_OBJ_FLAG_HIDDEN);", False),
    ("scene: thought text invisible", "shell/ui/scene.cpp",
     "lv_obj_set_style_text_opa(thought_, thought_opacity(thought_age_ms_), 0);", "lv_obj_set_style_text_opa(thought_, 0, 0);", False),
    ("scene: thought text never fades", "shell/ui/scene.cpp",
     "if (age_ms >= THOUGHT_SHOWN_MS + THOUGHT_FADE_MS) return 0;", "if (age_ms >= THOUGHT_SHOWN_MS + THOUGHT_FADE_MS) return 255;", False),
    ("scene: mask circle 60 px too big", "shell/ui/scene.cpp",
     "const int outer = 342, inner = W / 2;", "const int outer = 342, inner = W / 2 + 60;", False),
    ("scene: redraw call removed", "shell/ui/scene.cpp",
     "    lv_obj_invalidate(canvas_);\n}", "}", False),
    # --- atomic save ---
    ("save: writes straight to the target", "shell/app.cpp",
     "std::string tmp = temp_path(path);", "std::string tmp = path;", False),
    ("save: write errors ignored", "shell/app.cpp",
     "if (!ok || rename(tmp.c_str(), path) != 0) {", "if (rename(tmp.c_str(), path) != 0) {", False),
    ("save: rename error ignored", "shell/app.cpp",
     "if (!ok || rename(tmp.c_str(), path) != 0) {", "if (!ok || (rename(tmp.c_str(), path), false)) {", False),
    ("save: one temp name for every process", "shell/app.cpp",
     'return path + ".tmp." + std::to_string(getpid());', 'return path + ".tmp";', False),
    # --- parser ---
    ("parser: pixel-length check removed", "shell/sheet.cpp",
     "    if (r.pos + pixel_bytes > r.end) return SheetStatus::TooShort;\n", "", True),
    ("parser: trailing-bytes check removed", "shell/sheet.cpp",
     "    if (r.pos + pixel_bytes < r.end) return SheetStatus::BadSize;  // trailing bytes: not a sheet we wrote\n", "", False),
    ("parser: palette bounds check removed", "shell/sheet.cpp",
     "    if (!r.take(2ull * s.palette_size)) return SheetStatus::TooShort;\n", "", True),
    # Each of these two checks is covered by the other (and by the pixel-length check), so removing one alone cannot
    # be seen; removing both can, and only under ASan (the reads run off the end of the exactly sized buffer).
    ("parser: both animation-table bounds checks removed", "shell/sheet.cpp",
     ["        if (!r.take(4)) return SheetStatus::TooShort;\n", "        if (!r.take(a.length)) return SheetStatus::TooShort;\n"], "", True),
    ("parser: only the first frame index of each animation checked", "shell/sheet.cpp",
     "for (int k = 0; k < s.anims[i].length; k++)\n            if (s.anims[i].frames[k] >= s.frame_count)", "for (int k = 0; k < 1; k++)\n            if (s.anims[i].frames[k] >= s.frame_count)", False),
    ("parser: out written before the CRC check", "shell/sheet.cpp",
     "    uint32_t want = static_cast<uint32_t>(data[len - 4])", "    out = s;\n    uint32_t want = static_cast<uint32_t>(data[len - 4])", False),
    ("parser: pixel index check removed", "shell/sheet.cpp",
     "        if (s.pixels[i] >= s.palette_size) return SheetStatus::BadIndex;\n", "", False),
    ("parser: CRC check removed", "shell/sheet.cpp",
     "    if (crc32(data, len - 4) != want) return SheetStatus::BadCrc;\n", "    if (false && crc32(data, len - 4) != want) return SheetStatus::BadCrc;\n", False),
    # --- no display ---
    ("platform: SDL_Init failure ignored", "sim/platform_sdl.cpp",
     "    if (SDL_Init(SDL_INIT_VIDEO) != 0) {", "    if (false) {", False),
    ("platform: --headless does not select the dummy driver", "sim/platform_sdl.cpp",
     '    if (headless) setenv("SDL_VIDEODRIVER", "dummy", 1);', '    if (headless && false) setenv("SDL_VIDEODRIVER", "dummy", 1);', False),
    # --- review findings 1-5 ---
    ("clock: one big jump instead of steps", "shell/app.cpp",
     "constexpr uint64_t STEP_MS = static_cast<uint64_t>(LATE_WINDOW_S) * 1000;", "constexpr uint64_t STEP_MS = 1ull << 60;", False),
    ("clock: no cap on steps and no carry (all at once)", "shell/app.h",
     "static constexpr int MAX_STEPS_PER_CALL = 64;", "static constexpr int MAX_STEPS_PER_CALL = 1 << 30;", False),
    # now() and the target both stop at the limit (each covers the other): both must go for the clock to wrap.
    ("clock: limit removed everywhere (would wrap)", "shell/app.cpp",
     ["return t > CLOCK_MAX ? CLOCK_MAX : static_cast<Seconds>(t);", "target_ms_ = target > max_sim_ms() ? max_sim_ms() : target;"],
     ["return static_cast<Seconds>(t);", "target_ms_ = target;"], False),
    ("queue: waiting thoughts not saved", "shell/app.cpp",
     "    buf.push_back(static_cast<uint8_t>(queued_));\n    for (size_t i = 0; i < queued_; i++) {", "    buf.push_back(0);\n    for (size_t i = 0; i < queued_ * 0; i++) {", False),
    ("main: damaged file moved to a fixed name (replaces the first)", "sim/main.cpp",
     'for (int n = 1; fs::exists(name); n++) name = path + ".damaged." + std::to_string(n);', "(void)0;", False),
    ("main: other-version file treated as damaged", "shell/app.cpp",
     "return intact ? LoadResult::OtherVersion : LoadResult::Damaged;", "(void)intact; return LoadResult::Damaged;", False),
    ("main: unreadable file treated as missing", "shell/app.cpp",
     "return errno == ENOENT ? LoadResult::Missing : LoadResult::Unreadable;", "return LoadResult::Missing;", False),
    ("lock: never refuses", "sim/state_lock.cpp",
     "if (flock(fd, LOCK_EX | LOCK_NB) != 0) {", "if (false) {", False),
]


def sh(cmd, **kw):
    return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, **kw)


def tests_pass(asan):
    if asan:
        r = sh(["bash", "-c", "ASAN_OPTIONS=detect_leaks=0 cmake --build build-asan -j --target pet_shell_tests > /dev/null && "
                              "ASAN_OPTIONS=detect_leaks=0 build-asan/pet_shell_tests > /dev/null 2>&1"])
        return r.returncode == 0, True
    b = sh(["cmake", "--build", "build", "-j"])
    if b.returncode != 0:
        return None, False  # the mutation does not even compile
    c = sh(["ctest", "--test-dir", "build", "--output-on-failure"])
    p = sh([PY, "-m", "pytest", "tests/py", "-q"])
    return (c.returncode == 0 and p.returncode == 0), False


def main():
    want = sys.argv[1:]
    results = []
    for name, rel, old, new, asan in M:
        if want and not any(w in name for w in want):
            continue
        path = ROOT / rel
        original = path.read_text()
        olds = old if isinstance(old, list) else [old]
        news = new if isinstance(new, list) else [new] * len(olds)
        if any(original.count(o) != 1 for o in olds):
            print(f"SKIP   {name}: a text to change does not occur exactly once in {rel}")
            results.append((name, "SKIP"))
            continue
        try:
            mutated = original
            for o, n in zip(olds, news):
                mutated = mutated.replace(o, n)
            path.write_text(mutated)
            green, _ = tests_pass(False)
            verdict = "INVALID(does not build)" if green is None else ("SURVIVED" if green else "KILLED")
            extra = ""
            if asan:
                g2, _ = tests_pass(True)
                extra = f"   [normal run: {verdict}; under ASan: {'SURVIVED' if g2 else 'KILLED'}]"
                if verdict == "SURVIVED" and not g2:
                    verdict = "KILLED"  # only a sanitizer can see this one: that is what it is for
        finally:
            path.write_text(original)
        print(f"{verdict:9s} {name}{extra}", flush=True)
        results.append((name, verdict + extra))
    sh(["cmake", "--build", "build", "-j"])  # leave the build matching the restored sources
    sh(["cmake", "--build", "build-asan", "-j", "--target", "pet_shell_tests"])
    bad = [r for r in results if r[1].startswith(("SURVIVED", "SKIP", "INVALID"))]
    print(f"\n{len(results) - len(bad)} killed, {len(bad)} not killed")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
