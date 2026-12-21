# The simulator (`pet_sim`)

A PC program that runs the real core (stats, timeline, log, save format) with a fast-forwardable clock and shows one
creature on a small pixel screen. Placeholder art for now. It is how features get tried before any hardware exists.

## Build and run
```
tools/test.sh                 # builds everything into build/ and runs all tests
build/pet_sim                 # a window, 480x480 (120x120 logical pixels at 4x), square mask
build/pet_sim --shape round   # start with the round mask
build/pet_sim --fresh         # a throwaway run: ignore the saved state, do not save at exit
```
The first build fetches LVGL (pinned to tag v9.3.0), doctest and nlohmann/json with CMake. Needs g++, cmake and SDL2
development files. Python tests use `/home/devin/pet-env` (pytest, jsonschema, Pillow).

Over VNC: the machine's desktop is `DISPLAY=:0`, so `DISPLAY=:0 build/pet_sim` shows the window on the shared desktop.

## Keys and mouse
| Key | Does |
|---|---|
| `F` / `P` / `L` | feed / pet / play |
| `1` `2` `3` `4` | clock speed 1x, 60x, 3600x, 86400x (simulated seconds per real second) |
| `M` | toggle the round / square mask |
| `S` | save now |
| `Q`, Esc | quit (saves unless `--fresh`) |
| click a button | the same as the key |
| click the creature | pet |

The window title shows the speed, the mask and the **simulated** date and time. Four bars along the bottom are the
needs, top to bottom: hunger, energy, boredom, closeness (full width = 1000). The line of text near the top is the
creature's current thought (6 s, then fades). Thoughts come from the timeline and wait in a queue (at most 16).

What to expect with `4` held for ~10 s: hunger passes 250 after about a day and a half of simulated time (the creature
looks hungry), energy follows (sleepy); after 72 simulated hours untouched it falls asleep (decay freezes, the screen
shows the asleep animation). Any feed/pet/play wakes it.

## Saved state
`~/.local/state/pet-bots/state.bin` (or `$XDG_STATE_HOME/pet-bots/`, or `--state PATH`). Written atomically (temp file,
then rename). On start it is loaded if valid. If it is damaged it is **moved to `state.bin.damaged`** and a new
creature starts; it is never overwritten. A new creature gets `sim/demo_timeline.json` (about 12 entries over three
simulated days; `at_offset_s` is seconds after birth). When a state saved at a fast-forwarded time is loaded, the
clock resumes from that time rather than jumping back.

Saving details: the file is the core's save block followed by a small trailer holding the thoughts still waiting to be
shown (the core's loader ignores trailing bytes). Each damaged file is kept: `state.bin.damaged`, then `.damaged.1`,
`.damaged.2`, ... A file that cannot be read, or that is intact but from another version of the format, is left exactly
where it is and that run does not save (it says so). A lock file `state.bin.lock` (flock, released by the kernel when the
process dies) keeps a second running sim from saving over the first; the second one still runs but does not save.
The sim clock stops at the end of what 32-bit unix time can hold (a day short of year 2106; about 8 hours at 86400x) and
the window title says so: use `--fresh` or delete the state to start over.

Fast-forward: one frame at 86400x can be tens of simulated minutes. The clock is walked in steps of at most 30 simulated
minutes (the core's late window) and the due entries are played after each, so none are dropped; at most 64 steps are
done per frame and the rest is carried to the next frame.

## Options
`--probe` (a moving square: the frame-time probe), `--frames N` (stop after N frames), `--headless` (no window; works
with `DISPLAY` unset, for CI), `--snapshot out.png` (write the screen after the last frame; 480x480),
`--shape round|square`, `--sheet FILE.psheet`, `--state PATH`, `--fresh`.

```
build/pet_sim --headless --fresh --frames 30 --snapshot /tmp/x.png
```

## Reading the frame-time numbers
Every 5 s (and at exit) it prints `frames=N min=.. avg=.. p99=..` in microseconds, over the last 512 frames. It times
`frame()` only (input, core, scene update and LVGL drawing), not the wait between frames. 60 fps needs the whole frame
under 16,667 us: `p99` below that means almost every frame fit. On the dev machine over VNC with the software
renderer: avg ~3.9 ms, p99 ~12 ms.

**Smoothness over VNC is not representative**: VNC drops and batches frames, so the picture can stutter while the
numbers are good (and the numbers cannot show tearing). Judge feel in the browser build (below) on a real screen.

## Checks on the tests themselves
- `tools/test_asan.sh`: the window-less C++ tests under AddressSanitizer + UBSan (the sheet-parser tests use exactly sized
  buffers, so a missing bounds check is a sanitizer error).
- `tools/mutation_check.py`: breaks the code on purpose, one change at a time (a wrong sprite frame, red/blue swapped, an
  unchecked length, a non-atomic save, ...), and reports whether the tests noticed. Everything it lists is KILLED.

## Layout of the code
- `core/` the hardware-free core (unchanged by the simulator work).
- `shell/` pure C++ shared with the firmware later: `sheet` (`.psheet` sprite sheets), `anim` (which animation, which
  frame), `app` (`SimApp`: clock, core wiring, thought queue, save/load). `shell/ui/scene` is the LVGL scene.
- `sim/` SDL window and input glue, the demo timeline loader, the snapshot helper, `main`.
- `tools/make_placeholder.py` + `tools/sheet_pack.py` build `art/placeholder/blob.psheet` (a palette-indexed sheet,
  max 16 colours, index 0 transparent; format described in `shell/sheet.h`).

## Browser build (WebAssembly)
The same sources, built with Emscripten, run in a page: no VNC in the way, so smoothness can be judged on your own
screen. The pinned toolchain is emsdk / Emscripten **7.0.5**, installed under `~/emsdk` (no sudo; about 330 MB the first
time). emsdk uses its own Node (24.19.0 for this release), not the system one.
```
tools/web_build.sh --check    # is the toolchain ready? says what is missing if not
tools/web_build.sh            # install if needed, then build into build-web/web/ (index.html, .js, .wasm, .data)
tools/web_serve.sh 8799 ADDR  # serve it; ADDR is required (a LAN or tailnet address, or 127.0.0.1)
```
`web_serve.sh` listens only on the address you give and refuses 0.0.0.0 and `::`. Port 8799 is the permanent test port
from xfriend-bot's CLAUDE.md: stop any preview using it first, stop this when done, and never use a public tunnel
(Funnel). Open `http://ADDR:8799/`, click the picture once so it takes the keys, then use the same keys as on the desktop
(F/P/L, 1-4, M) or tap the buttons and the creature. The green box in the page corner is the frame-time evidence
(microseconds, last 512 frames, refreshed every second).

- **Saved state: off in v1.** Every page load starts a new creature with the demo timeline (a browser has no stable
  place for `state.bin` yet; IDBFS can come later). `S` does nothing useful there.
- Nothing is fetched at runtime: the sprite sheet and demo timeline are packed into `index.data`; the page has no
  external URLs (checked by `tests/py/test_web.py` once `build-web/` exists).
- Checked in headless Firefox (software rendering, files answered from disk with no server): loads, no console errors,
  keys work, p99 ~12 ms at the page's 480x480.
