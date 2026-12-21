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
numbers are good (and the numbers cannot show tearing). Judge feel in the browser build (Task 7) on a real screen.

## Layout of the code
- `core/` the hardware-free core (unchanged by the simulator work).
- `shell/` pure C++ shared with the firmware later: `sheet` (`.psheet` sprite sheets), `anim` (which animation, which
  frame), `app` (`SimApp`: clock, core wiring, thought queue, save/load). `shell/ui/scene` is the LVGL scene.
- `sim/` SDL window and input glue, the demo timeline loader, the snapshot helper, `main`.
- `tools/make_placeholder.py` + `tools/sheet_pack.py` build `art/placeholder/blob.psheet` (a palette-indexed sheet,
  max 16 colours, index 0 transparent; format described in `shell/sheet.h`).
