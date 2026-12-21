# Simulator Implementation Plan (Plan 2 of 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A PC simulator (`pet_sim`) that runs the real core with a fast-forwardable clock, shows one creature on a small pixel screen (placeholder art, round or square mask), lets the owner feed, pet and play with it, shows timeline thoughts, and logs frame times.

**Architecture:** Three layers. (1) `shell/` pure C++ with no LVGL: sprite-sheet format and parser, animation choice and frame stepping, the sim clock and app logic. (2) `shell/ui/` the LVGL scene (sprite, need bars, buttons, thought text, mask): this is shared later with the firmware. (3) `sim/` the SDL platform glue and `main`. Art for now is procedurally generated placeholder sheets; real sheets come from the sprite spike (Plan 4) and must use the same format. The same sources also build for the browser (Emscripten/WebAssembly), so smoothness can be judged on the owner's own screen without VNC (Task 7).

**Tech Stack:** C++17, Emscripten (emsdk installed under the home folder, no sudo, for the web build only), LVGL 9.x with its SDL driver (pin a release tag; confirm the SDL window and snapshot calls exist in that tag before building on them), SDL2 (installed, 2.30.0), doctest, nlohmann/json (sim only), Python 3 + Pillow for the sheet packer and placeholder generator (install into `/home/devin/pet-env`).

**Spec:** `docs/design.md` (Display, Animation, Testing). Core from `docs/superpowers/plans/2026-12-19-core-and-contract.md`, unchanged by this plan.

## Flagged assumptions (mine, owner can change)
- Logical screen **120 x 120**, shown at **4x** whole-number zoom (480 px window). Frame size in a sheet is up to 64 x 64.
- Sprite sheets are **palette-indexed** (max 16 colours, index 0 = transparent), packed by a Python tool into a small binary (`.psheet`); no PNG decoder on the device.
- Animations by name: `idle`, `happy`, `hungry`, `sleepy`, `asleep`. Timeline entries' `anim` byte indexes this list in this order.
- Round vs square is a runtime switch (`--shape round|square`, key M), not a build option.
- Time speeds: 1x, 60x, 3600x, 86400x (keys 1-4). The sim keeps its own unix-seconds clock, starting at real now.

## Global Constraints
- All shell types live in namespace `pet` (`pet::SimApp`, `pet::Sheet`, `pet::Player`, `pet::AnimId`, `pet::Scene`); the `Scene` owns its `Player`.
- The core is not modified by this plan. If a change to it seems needed, stop and tell the owner.
- No LVGL, SDL or JSON include in `core/` or in the pure part of `shell/` (`shell/*.cpp` outside `ui/`); nlohmann only in `sim/`.
- No floats in animation choice or frame stepping (integer milliseconds). The LVGL scene may use LVGL's own integer API only.
- Smooth motion: frames advance by elapsed time, never a fixed step; the sprite is drawn at whole-pixel positions (pixel art) and scaled by whole numbers only. (The owner's Motion rule from xfriend-bot, adapted to pixel art.)
- Pin every fetched dependency to a release tag. Never commit secrets.
- Judging smoothness over VNC is unreliable (owner knows); the frame-time log is the evidence, and the browser build (Task 7) is the way to see it.
- The program's main loop is one function, `frame(uint32_t now_ms)`, that does a single frame (input, `advance`, scene update, draw) and returns; desktop `main` calls it in a loop, the web build hands it to the browser. No blocking loops or sleeps inside it, no threads (the web build does not use them).

## Review Focus
- Hostile or truncated `.psheet` (bad magic, frame count 0, index past the palette, size fields that overflow): rejected, never read out of bounds. Test in Task 2.
- A 86400x fast-forward with many timeline entries due in one frame: bounded work per frame, nothing lost, the thought text queue does not grow without limit. Test in Task 4.
- Saving state at quit or crash: atomic write (temp file then rename), a damaged state file is not loaded and not overwritten. Test in Task 4.
- Toggling round/square or the speed mid-animation: no crash, no animation restart glitch. Test in Task 5.
- Running with no display (`DISPLAY` unset, CI): the headless mode still works. Test in Task 1.
- The web bundle loads nothing from the internet and the server binds only to the address given (never all interfaces). Test in Task 7.
- A creature that is Asleep or whose needs are all 0: still renders a valid frame and bars at 0 width without underflow. Test in Task 5.

---

## File structure
- `shell/sheet.h`, `shell/sheet.cpp` — `.psheet` format and parser (pure).
- `shell/anim.h`, `shell/anim.cpp` — animation choice and frame stepping (pure).
- `shell/app.h`, `shell/app.cpp` — `SimApp`: owns Creature, Timeline, Log, clock, thought queue; no SDL.
- `shell/ui/scene.h`, `shell/ui/scene.cpp` — LVGL scene.
- `sim/main.cpp`, `sim/platform_sdl.cpp` — window, input, frame stats, headless snapshot.
- `tools/sheet_pack.py`, `tools/make_placeholder.py` — build sheets.
- `art/placeholder/` — generated sheet + manifest (committed, small).
- `shell/tests/*.cpp` — doctest for the pure parts; `sim/tests/` for headless scene checks.

### Task 1: LVGL + SDL window and frame-time probe

**Files:** Modify `CMakeLists.txt`; create `sim/main.cpp`, `sim/platform_sdl.cpp`, `sim/frame_stats.h`, `sim/tests/test_frame_stats.cpp`.

**Interfaces:**
- Produces: target `pet_sim` (flags: `--probe`, `--frames N`, `--headless`, `--shape round|square`); `struct FrameStats { void add(uint32_t frame_us); uint32_t min_us() const; uint32_t avg_us() const; uint32_t p99_us() const; uint32_t count() const; }` in `sim/frame_stats.h` (fixed 512-sample ring).
- `pet_sim --probe --frames 300` opens a 480x480 window with a square moving at whole-pixel steps, prints `frames=300 min=.. avg=.. p99=..` (microseconds), exits 0.

- [ ] **Step 1: Write `test_frame_stats.cpp`:** `p99_of_known_samples` (100 samples 1..100 -> p99 = 99), `ring_keeps_last_512`, `empty_stats_are_zero`.
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL (header missing).
- [ ] **Step 3: Implement `FrameStats`.** Fetch LVGL pinned to a release tag via FetchContent with an `lv_conf.h` of ours in `sim/` (SDL driver on, 16-bit colour, no demos, built-in font Montserrat 14 only).
- [ ] **Step 4: Implement `main.cpp` and `platform_sdl.cpp`:** create the LVGL SDL window, run the moving-square probe, print stats. The probe runs through a `bool frame(uint32_t now_ms)` function (returns false to quit); `main` only loops over it. `--headless` sets `SDL_VIDEODRIVER=dummy` before init so it runs with `DISPLAY` unset.
- [ ] **Step 5: Add ctest `sim_probe_headless`** running `pet_sim --probe --headless --frames 60`; expect exit 0 and a `frames=60` line (ctest PASS_REGULAR_EXPRESSION). Run `tools/test.sh`; expected: PASS.
- [ ] **Step 6: Manual check (owner, over VNC):** `build/pet_sim --probe --frames 600` shows a window. Record the printed stats in the commit message. Commit `feat(sim): LVGL window and frame-time probe`.

### Task 2: Sprite sheet format

**Files:** Create `shell/sheet.h`, `shell/sheet.cpp`, `tools/sheet_pack.py`, `tools/make_placeholder.py`, `art/placeholder/blob.json`, `art/placeholder/blob.psheet`, `shell/tests/test_sheet.cpp`, `tests/py/test_sheet_pack.py`.

**Interfaces:**
- Produces: `.psheet` layout (little-endian): magic `PSH1`, u8 frame_w, u8 frame_h (each <= 64), u8 palette_size (<= 16), u8 anim_count (<= 8), u16 frame_count (<= 256), palette (RGB565 u16 each), per animation {u8 name_id (index into the fixed name list), u8 fps, u8 loop, u8 length, u8 frames[length] (indexes into the frame list)}, then frame_count * frame_w * frame_h bytes of palette indexes (0 = transparent), then CRC32 of everything before it.
- `struct Sheet { uint8_t w, h, palette_size, anim_count; uint16_t frame_count; uint16_t palette[16]; ...anim table...; const uint8_t* pixels; }`; `enum class SheetStatus : uint8_t {Ok, TooShort, BadMagic, BadCrc, BadSize, BadIndex}`; `SheetStatus parse_sheet(const uint8_t* data, size_t len, Sheet& out)` (out untouched unless Ok; `pixels` points into `data`, no copy, no heap).
- `tools/make_placeholder.py` draws a simple creature (round blob, 32x32 frames, 5 animations with 2-4 frames each, procedural, flat colours) into `art/placeholder/blob.json` (manifest: frame size, animations -> frame lists, fps) and a PNG strip in a scratch folder; `tools/sheet_pack.py MANIFEST PNG OUT` packs it.

- [ ] **Step 1: Write failing tests** (`test_sheet.cpp`): `parses_the_placeholder_sheet` (loads `art/placeholder/blob.psheet`, checks size 32x32 and 5 animations), `rejects_bad_magic`, `rejects_flipped_byte_as_bad_crc` (every byte of the file, one flip each), `rejects_truncation_at_every_length`, `rejects_frame_index_past_frame_count`, `rejects_pixel_index_past_palette` (valid CRC rebuilt by the test), `rejects_zero_frames_and_oversize_dimensions`. Python: `test_pack_roundtrip_matches_manifest`.
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL.
- [ ] **Step 3: Implement the packer and placeholder generator** (Pillow; add to `tests/py/requirements.txt` and install into the venv), generate and commit the placeholder files.
- [ ] **Step 4: Implement `parse_sheet`** with every size field checked against `len` using 64-bit arithmetic before any read.
- [ ] **Step 5: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 6: Commit** `feat(shell): sprite sheet format, packer and placeholder creature`.

### Task 3: Animation choice and frame stepping

**Files:** Create `shell/anim.h`, `shell/anim.cpp`, `shell/tests/test_anim.cpp`.

**Interfaces:**
- Consumes: `pet::Creature`, `pet::Sheet`.
- Produces: `enum class AnimId : uint8_t {Idle, Happy, Hungry, Sleepy, Asleep, Count}` (order = the `anim` byte in timeline entries); `AnimId choose_anim(const pet::Creature&, uint32_t since_action_ms, int cue_anim /* -1 none */)`; `struct Player { AnimId anim; uint32_t elapsed_ms; }`; `void set_anim(Player&, AnimId)` (restarts only if different); `uint16_t frame_at(const pet::Sheet&, const Player&)` returns the sheet frame index for the current time; `void advance(Player&, uint32_t dt_ms)`.
- Rules (my calls): Asleep stage -> `Asleep`; a cue from a played timeline entry beats everything for 4 s; an action in the last 2 s -> `Happy`; Hunger below 250 -> `Hungry`; Energy below 250 -> `Sleepy`; otherwise `Idle`. A looping animation wraps; a non-loop holds its last frame. Frame time = `1000 / fps` ms, computed from elapsed time so a long `dt_ms` skips frames without drifting.

- [ ] **Step 1: Write failing tests:** `asleep_wins`, `recent_action_is_happy_for_2s_then_not`, `low_hunger_is_hungry_low_energy_is_sleepy_hunger_first`, `cue_beats_needs_for_4s`, `frame_at_wraps_when_looping`, `non_looping_holds_last_frame`, `big_dt_skips_frames_without_drift` (advance 1000 x 1 ms equals one advance of 1000 ms), `set_anim_same_does_not_restart`.
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL.
- [ ] **Step 3: Implement** in integer milliseconds (a sheet with `fps` 0 holds frame 0).
- [ ] **Step 4: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 5: Commit** `feat(shell): animation choice and frame stepping`.

### Task 4: SimApp (clock, core wiring, persistence)

**Files:** Create `shell/app.h`, `shell/app.cpp`, `sim/demo_timeline.json`, `shell/tests/test_app.cpp`.

**Interfaces:**
- Consumes: Tasks 2-3, the core.
- Produces: `class SimApp { SimApp(uint32_t start_unix); void set_speed(int index); void advance(uint32_t real_ms); void press(pet::Action); pet::Seconds now() const; const pet::Creature& creature() const; bool pop_thought(char* out, size_t cap, int* anim_cue); uint32_t since_action_ms() const; bool save(const char* path) const; bool load(const char* path); void load_timeline(const pet::Entry* e, size_t n); size_t pending_thoughts() const; }`. Speeds table `{1, 60, 3600, 86400}`; the sim clock is `start + real_ms_total * speed / 1000` in 64-bit integers; `advance` calls `pet::run_due` once per call with a shown-entries buffer of 8 and keeps at most 16 queued thoughts (oldest dropped); persistence uses `pet::save`/`pet::load` and an atomic write (temp file + rename); a failed load returns false and leaves the app untouched.
- `sim/demo_timeline.json`: ~12 entries over the next 3 simulated days (thoughts, a Make, an Activity) in the entry schema; loaded only by `main` with nlohmann.

- [ ] **Step 1: Write failing tests:** `one_real_second_at_3600x_is_one_hour` (hunger drops by 20), `press_feed_raises_hunger_and_resets_since_action`, `86400x_with_30_due_entries_is_bounded` (one `advance` returns, queue <= 16, log has every due entry), `thought_queue_is_fifo_and_capped`, `save_then_load_roundtrips_state_and_timeline`, `damaged_state_file_is_rejected_and_not_overwritten`, `save_is_atomic` (no temp file left, target never partial: test by saving twice and checking the older file is replaced whole), `speed_change_keeps_the_clock_continuous`.
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL.
- [ ] **Step 3: Implement `SimApp`** (no SDL, no LVGL, no JSON includes).
- [ ] **Step 4: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 5: Commit** `feat(shell): sim app with fast-forward clock and persistence`.

### Task 5: The scene (LVGL)

**Files:** Create `shell/ui/scene.h`, `shell/ui/scene.cpp`, `sim/tests/test_scene_headless.cpp`; modify `sim/main.cpp`.

**Interfaces:**
- Consumes: Tasks 2-4.
- Produces: `class Scene { Scene(lv_obj_t* parent, const pet::Sheet&); void update(const pet::SimApp&, uint32_t dt_ms); void set_shape(Shape s); }` with `enum class Shape : uint8_t {Square, Round}`; the scene draws: the creature frame centred, drawn at whole-pixel positions and scaled by `ZOOM = 4` as a palette-indexed canvas; four thin need bars along the bottom (width = level * W / 1000, empty at 0); three buttons (Feed, Pet, Play) calling `SimApp::press`; one line of thought text near the top (shown 6 s, then fades by opacity); and in Round shape, a black circular mask over the corners. `bool snapshot(const char* png_path)` helper in `sim/` writes the current screen (LVGL's snapshot API; confirm it exists in the pinned tag, otherwise read back the SDL surface).
- The scene never reads the core directly except through `SimApp`.

- [ ] **Step 1: Write the headless tests:** `idle_square_snapshot_has_creature_pixels_in_centre`, `hungry_differs_from_idle` (creature region pixel difference > 0), `round_mask_blacks_the_corners` (corner pixels are black in Round, not black in Square), `all_needs_zero_renders_without_crash`, `asleep_renders_asleep_animation` (frame index is in the asleep animation's list), `shape_toggle_mid_animation_keeps_the_frame_index`.
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL.
- [ ] **Step 3: Implement `Scene`** (placeholder fonts and flat colours; no styling polish yet).
- [ ] **Step 4: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): creature scene with bars, buttons, thought line and round mask`.

### Task 6: Interaction, stats and docs

**Files:** Modify `sim/main.cpp`, `sim/platform_sdl.cpp`; create `docs/simulator.md`.

**Interfaces:**
- Produces: keys `F`/`P`/`L` feed/pet/play, click on the creature = pet, `1`-`4` speed, `M` mask toggle, `S` save now, `Q`/Esc quit (saving to `~/.local/state/pet-bots/state.bin`, created if missing); startup loads that file if valid, else starts fresh with `sim/demo_timeline.json`; every 5 s print `frames=.. min=.. avg=.. p99=..`; `--fresh` ignores the saved state; `--headless --frames N --snapshot out.png` renders N frames and writes a PNG.
- `docs/simulator.md`: how to run it, over VNC, what the keys do, how to read the stats, and the caveat that VNC smoothness is not representative.

- [ ] **Step 1: Write a failing test** `cli_headless_snapshot_writes_png` (ctest runs `pet_sim --headless --fresh --frames 30 --snapshot /tmp/x.png`, then Python checks the PNG is 480x480 and not blank).
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL.
- [ ] **Step 3: Implement the input handling, the stats print and the snapshot path.**
- [ ] **Step 4: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 5: Manual check (owner, over VNC):** run `build/pet_sim`, press `4`, wait ~10 s: the creature goes hungry, then sleepy, then (after more simulated days) asleep; `F` feeds it; `M` toggles the mask. Record what you saw in the commit message. Commit `feat(sim): input, stats and docs`; push.

### Task 7: Browser build (WebAssembly)

**Files:** Create `sim/web/shell.html`, `tools/web_build.sh`, `tools/web_serve.sh`; modify `CMakeLists.txt` (target `pet_web`, only configured when the Emscripten toolchain file is passed), `sim/main.cpp` (a web entry that calls `frame()` from `emscripten_set_main_loop`), `docs/simulator.md`.

**Interfaces:**
- Consumes: Tasks 1-6 (the `frame()` function, the scene, `SimApp`).
- Produces: `tools/web_build.sh` installs/activates emsdk under `~/emsdk` (pinned version, `git clone` + `./emsdk install/activate`, no sudo), configures a separate `build-web/` with the Emscripten toolchain and builds `pet_web` to `build-web/web/index.html`, `.js`, `.wasm` and the placeholder sheet and demo timeline as preloaded files (no network fetch at runtime). `tools/web_serve.sh [PORT] [BIND_ADDR]` serves that folder with `python3 -m http.server` (correct `.wasm` type), binding only to the address given (default: refuse to start without one, never 0.0.0.0), printing the URL. State persistence in the browser uses IDBFS or is off for v1 (say which in `docs/simulator.md`); thought text, buttons, keys (F/P/L, 1-4, M) and touch input work as on desktop.

- [ ] **Step 1: Write the failing checks:** `tools/web_build.sh --check` exits non-zero without emsdk and prints what is missing; a Python test `test_web_bundle_files` (skipped when `build-web/` is absent) checks the output has `index.html`, `.js`, `.wasm`, that the `.wasm` is under 8 MB, and that `index.html` has no absolute or external URLs (nothing is loaded from the internet).
- [ ] **Step 2: Run `tools/test.sh`**; expected: the new test is skipped or FAILs as designed until the build exists.
- [ ] **Step 3: Implement the emsdk setup, the CMake target and the web entry.** The desktop and web builds share every source file except the platform glue; SDL input maps to the same `SimApp` calls.
- [ ] **Step 4: Run `tools/web_build.sh`, then `tools/test.sh`**; expected: build succeeds, bundle test PASSES, desktop tests still PASS.
- [ ] **Step 5: Manual check (owner, in a browser on the PC):** serve with `tools/web_serve.sh 8799 <tailnet or LAN address>` (port 8799 is the permanent test port from xfriend-bot's CLAUDE.md; stop any preview using it first, and stop this when done; never Funnel), open the URL, press `4` and watch the creature, `M` to toggle the mask. Note the browser and the felt smoothness in the commit message; the on-page frame stats (shown in a corner of the page) are the evidence. Commit `feat(sim): browser build`; push.

---

## Self-review notes
- Spec coverage: simulator (desktop and browser) shows the real core, fast-forward, round/square mask, frame-time evidence, placeholder art through the final sheet format. Not here (later plans): the brain, real sprites (Plan 4 spike), sound, roster, firmware, senses.
- The `anim` byte in timeline entries now has a meaning (`AnimId`); the `sound` byte stays unused until sound is designed.
- Assumptions above are the owner's to change; a different logical size or zoom only touches constants in `scene.cpp`.
