# Core and Contract Implementation Plan (Plan 1 of 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A hardware-free C++ core (needs, preservation sleep, timeline player with stat gating, event log, flash persistence) plus the versioned contract and golden-trace tests that any later build (simulator, firmware, Python brain) must pass.

**Architecture:** One C++17 static library `pet_core` with no I/O, no floats, no heap, time passed in as an argument. Contract schemas (JSON Schema) live in `contract/`; golden traces in `traces/` are run by a C++ runner and schema-checked by Python. Later plans add the SDL simulator, the Python brain, sprites, and firmware.

**Tech Stack:** C++17, CMake, doctest (tests), nlohmann/json (trace runner only, never in the core), Python 3 + pytest + jsonschema (contract checks). Pin every fetched dependency to a release tag.

**Spec:** `docs/design.md` (sections: Architecture, "The loop that makes it feel alive", Preservation, Testing). Later plans, not here: 2 simulator (LVGL/SDL), 3 brain (Python), 4 sprites/animation spike, 5 firmware bring-up.

## Global Constraints
- Core has no hardware or OS dependencies, no floating point, no dynamic allocation; fixed-size tables only. (spec: Architecture)
- Time is an argument (`Seconds = uint32_t`, unix seconds); the core never reads a clock. (spec)
- The device log holds numbers and enumerations only, never free text. (spec: log is untrusted input to the model)
- Preservation: active -> drowsy -> asleep; asleep = decay frozen; any touch wakes. No death. (spec)
- The timeline buffer is meant to stay at least ~48 h ahead (`TIMELINE_AHEAD_TARGET`; enforced by the brain in plan 3, only exposed here).
- The same golden traces must pass in the simulator and firmware builds. (spec: Testing)
- Never commit secrets. Spend and hardware orders need the owner's go.

## Review Focus
- Clock goes backwards (RTC reset): no decay, no underflow, `last_tick` repaired. Test in Task 3.
- Huge gap (months): bounded work, levels clamp at 0, stage ends `Asleep`. Test in Task 4.
- Brain re-sends overlapping timelines: duplicate ids ignored, played ones never replayed, `replaces` cancels a pending entry. Test in Task 5.
- Corrupt flash (bad CRC, out-of-range level, bad enum): load refuses and leaves state untouched. Test in Task 6.
- Touch while asleep with entries pending: wakes, entries that came due while asleep are dropped as late, never played in a burst. Test in Task 5.

---

## File structure
- `CMakeLists.txt`, `tools/test.sh` — build and run everything.
- `core/include/pet/` — `types.h` (enums, structs), `config.h` (tunable constants), `needs.h`, `timeline.h`, `persist.h`.
- `core/src/` — `needs.cpp` (decay, stages, actions), `timeline.cpp` (merge, run_due, log), `persist.cpp`.
- `core/tests/` — one `test_*.cpp` per header, doctest.
- `contract/` — `enums.json`, `timeline-entry.schema.json`, `log-record.schema.json`, `trace.schema.json`.
- `tools/trace_runner/main.cpp` — runs `traces/*.json` against the core.
- `traces/*.json` — golden traces.
- `tests/py/test_contract.py` — schemas validate the traces and entries; enum names match `enums.json`.

### Task 1: Scaffold and test harness

**Files:** Create `CMakeLists.txt`, `tools/test.sh`, `core/include/pet/types.h`, `core/tests/test_smoke.cpp`; `.gitignore` already exists (has `build/`).

**Interfaces:**
- Produces: CMake target `pet_core` (static lib, C++17, warnings as errors), test executable `pet_tests`, `constexpr int CONTRACT_VERSION = 1;` in `pet/types.h`, `tools/test.sh` (configures `build/`, builds, runs ctest and `pytest tests/py`).

- [ ] **Step 1: Write `core/tests/test_smoke.cpp`** with `TEST_CASE("contract version is 1")` asserting `pet::CONTRACT_VERSION == 1`.
- [ ] **Step 2: Run `tools/test.sh`**; expected: fails (nothing builds yet).
- [ ] **Step 3: Create the CMake project and `types.h`.** doctest via FetchContent pinned to a tag; `-Wall -Wextra -Werror`.
- [ ] **Step 4: Run `tools/test.sh`**; expected: 1 test passes (pytest step may report "no tests" until Task 2).
- [ ] **Step 5: Commit** `chore: scaffold core build and test harness`.

### Task 2: Contract schemas

**Files:** Create `contract/enums.json`, `contract/timeline-entry.schema.json`, `contract/log-record.schema.json`, `contract/trace.schema.json`, `tests/py/test_contract.py`, `tests/py/requirements.txt` (pytest, jsonschema).

**Interfaces:**
- Produces: `contract/enums.json` = `{"version":1,"Need":["Hunger","Energy","Boredom","Closeness"],"Stage":["Active","Drowsy","Asleep"],"Kind":["Thought","Make","Activity","Sound"],"Outcome":["Done","Botched","Skipped","Dropped"],"Action":["Feed","Pet","Play"]}` (array index = the C++ enum value).
- Timeline entry fields: `id` (uint32 > 0), `at` (uint32 unix s), `kind`, `gate_need`, `gate_min` (0-1000), `anim` (0-255), `sound` (0-255), `replaces` (uint32, 0 = none), `text` (string <= 95 bytes).
- Log record fields: `id`, `ran_at`, `outcome`, `levels` (4 ints 0-1000). No other fields allowed (`additionalProperties: false`).
- Trace file: `{"name", "contract_version": 1, "start": {"t": int, "levels": [4 ints], "last_touch": int}, "steps": [ {"t": int, "do": "tick"|"feed"|"pet"|"play"|"load_timeline"|"run", "entries": [...]?} ], "expect": [ {"after": step index, "stage", "levels", "log": [log records], "played": [entry ids]} ]}`.

- [ ] **Step 1: Write `test_contract.py`** with `test_entry_rejects_free_text_fields` (an entry with an unknown key fails), `test_log_record_rejects_extra_fields`, `test_text_over_95_bytes_rejected`, `test_enums_json_has_expected_names`.
- [ ] **Step 2: Run `pytest tests/py`**; expected: FAIL (schemas missing).
- [ ] **Step 3: Write the four contract files** matching the fields above.
- [ ] **Step 4: Run `pytest tests/py`**; expected: PASS.
- [ ] **Step 5: Commit** `feat(contract): v1 schemas and enum table`.

### Task 3: Needs and decay

**Files:** Create `core/include/pet/config.h`, `core/include/pet/needs.h`, `core/src/needs.cpp`, `core/tests/test_needs.cpp`; modify `types.h`.

**Interfaces:**
- Produces in `types.h`: `enum class Action : uint8_t {Feed, Pet, Play}`; `using Seconds = uint32_t`; `enum class Need : uint8_t {Hunger, Energy, Boredom, Closeness, Count}`; `enum class Stage : uint8_t {Active, Drowsy, Asleep}`; `struct Creature { uint16_t level[4]; Stage stage; Seconds last_tick; Seconds last_touch; }` (levels 0-1000, 1000 = best). As built it also holds `frac[4]` (decay remainders) and `asleep_from`/`asleep_to` (the last sleep window).
- Produces in `config.h` (all `constexpr`, my starting guesses, tunable): `DECAY_PER_HOUR[4] = {20, 12, 25, 6}`, `DROWSY_AFTER_S = 48*3600`, `ASLEEP_AFTER_S = 72*3600`, `DROWSY_RATE_PERCENT = 50`, `FEED_GAIN = 300`, `PET_GAIN = 100`, `PLAY_BOREDOM_GAIN = 300`, `PLAY_ENERGY_COST = 50`.
- Produces in `needs.h`: `Creature make_creature(Seconds now)`; `void tick(Creature&, Seconds now)`; `void act(Creature&, Action, Seconds now)` (an action is a touch: sets `last_touch = now`, ticks first, wakes to `Active`).

- [ ] **Step 1: Write failing tests:** `new_creature_starts_full` (all levels 1000, Active); `decays_by_rate_after_one_hour` (hunger 980 after 3600 s); `no_underflow_at_zero` (a 1000-hour gap leaves levels 0, never wraps); `clock_going_backwards_does_not_decay` (tick at t then t-500: levels equal, `last_tick == t-500`); `feed_adds_gain_and_clamps_at_1000`; `play_costs_energy_and_clamps_at_0`; `remainder_not_lost` (60 ticks of 60 s decay the same as one tick of 3600 s).
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL (missing symbols).
- [ ] **Step 3: Implement `tick`** in `needs.cpp` with 64-bit integer math: whole units = elapsed * rate / 3600; advance `last_tick` only by the seconds those whole units account for, so nothing is lost; `now < last_tick` sets `last_tick = now` and returns.
- [ ] **Step 4: Implement `make_creature` and `act`.**
- [ ] **Step 5: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 6: Commit** `feat(core): needs, decay and actions`.

### Task 4: Preservation stages

**Files:** Modify `core/src/needs.cpp`, `core/include/pet/needs.h`; Test `core/tests/test_stages.cpp`.

**Interfaces:**
- Consumes: Task 3 types and config.
- Produces: `tick` now also sets `stage` from `now - last_touch` (Active below `DROWSY_AFTER_S`, Drowsy to `ASLEEP_AFTER_S`, Asleep after) and applies decay piecewise: full rate while Active, `DROWSY_RATE_PERCENT` while Drowsy, none while Asleep. A tick spanning boundaries splits at them.

- [ ] **Step 1: Write failing tests:** `drowsy_after_48h_without_touch`; `asleep_after_72h`; `asleep_freezes_decay` (levels identical across a further 100 h); `drowsy_decays_at_half_rate`; `tick_spanning_boundary_splits` (one tick from 40 h to 60 h equals two ticks at the 48 h boundary); `touch_while_asleep_wakes_to_active`; `months_long_gap_is_bounded_and_ends_asleep` (gap of 400 days: stage Asleep, no loop longer than a few iterations: assert via a counter-free design, i.e. the test must finish instantly and levels are those after 72 h of the piecewise model).
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL.
- [ ] **Step 3: Implement the piecewise decay** (compute the two boundary times, integrate each segment with the segment's rate; no per-second loop).
- [ ] **Step 4: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 5: Commit** `feat(core): preservation stages with frozen decay asleep`.

### Task 5: Timeline, gating, lateness and log

**Files:** Create `core/include/pet/timeline.h`, `core/src/timeline.cpp`, `core/tests/test_timeline.cpp`; modify `types.h`, `config.h`.

**Interfaces:**
- Consumes: Tasks 3-4.
- Produces in `types.h`: `enum class Kind : uint8_t {Thought, Make, Activity, Sound}`; `enum class Outcome : uint8_t {Done, Botched, Skipped, Dropped}`; `struct Entry { uint32_t id; Seconds at; Kind kind; Need gate_need; uint16_t gate_min; uint8_t anim; uint8_t sound; uint32_t replaces; char text[96]; }`; `struct LogRecord { uint32_t id; Seconds ran_at; Outcome outcome; uint16_t levels[4]; }`; `struct Timeline { Entry entries[64]; uint8_t count; uint32_t played_ids[64]; uint8_t played_count; }` (sorted by `at`; `played_ids` is a ring of the last 64 played/dropped ids); `struct Log { LogRecord records[128]; uint8_t head; uint8_t count; }`.
- Produces in `config.h`: `LATE_WINDOW_S = 30*60`, `TIMELINE_AHEAD_TARGET_S = 48*3600`.
- Produces in `timeline.h`: `uint8_t merge(Timeline&, const Entry* in, size_t n)` returns how many were added (ids unique, entries whose id is in `played_ids` ignored, `replaces` removes a pending entry with that id, over-capacity entries beyond the earliest 64 are dropped); `size_t run_due(Creature&, Timeline&, Log&, Seconds now, Entry* played, size_t cap)` (ticks the creature first; returns how many entries should be shown: Done or Botched); `size_t drain_log(Log&, LogRecord* out, size_t cap)`; `Seconds timeline_end(const Timeline&)` (latest `at`, 0 if empty).
- Rules (my calls, tunable; amended after review): an entry is `Dropped` if it is more than `LATE_WINDOW_S` late, **or if the creature slept through the moment it came due** (it was already asleep at `at`, i.e. `at >= last_touch + ASLEEP_AFTER_S`, or `at` lies in the sleep window `[asleep_from, asleep_to)` that the last wake remembered). Entries are never held while asleep, and the decision uses when the entry came due, not the stage at poll time, so a touch before or after `run_due` gives the same outcomes and waking never replays old entries. Otherwise, a due entry whose gate need's level is below `gate_min` is `Botched` if `kind == Make`, else `Skipped`. Everything else is `Done`. Every due entry gets exactly one log record and its id goes into `played_ids`.

- [ ] **Step 1: Write failing tests:** `merge_sorts_and_ignores_duplicate_ids`; `merge_ignores_already_played_ids`; `replaces_cancels_pending_entry`; `merge_over_capacity_keeps_earliest`; `due_entry_runs_done_and_is_logged`; `gate_below_min_skips_thought_botches_make`; `entry_late_beyond_window_is_dropped_not_played`; `entries_due_while_asleep_are_dropped_at_once...` (three entries due while asleep, within the late window: none are played, three `Dropped` records, no burst, whether the touch or `run_due` comes first); `log_ring_overwrites_oldest_at_128`; `drain_log_empties_it`; `text_is_always_nul_terminated`.
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL.
- [ ] **Step 3: Implement `merge`** (insertion into the sorted array, no allocation).
- [ ] **Step 4: Implement `run_due` and `drain_log`** per the rules above.
- [ ] **Step 5: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 6: Commit** `feat(core): timeline player, stat gating, lateness and event log`.

### Task 6: Persistence

**Files:** Create `core/include/pet/persist.h`, `core/src/persist.cpp`, `core/tests/test_persist.cpp`.

**Interfaces:**
- Consumes: all types.
- Produces: `enum class LoadStatus : uint8_t {Ok, TooShort, BadMagic, BadVersion, BadCrc, OutOfRange}`; `size_t save(const Creature&, const Timeline&, const Log&, uint8_t* buf, size_t cap)` (returns bytes written, 0 if `cap` too small); `LoadStatus load(const uint8_t* buf, size_t len, Creature&, Timeline&, Log&)` (outputs untouched unless `Ok`). Format: magic `PETS`, version byte = `CONTRACT_VERSION`, explicit little-endian fields (no struct memcpy), CRC32 trailer. `load` also rejects: level > 1000, enum values out of range, `count` above capacity.

- [ ] **Step 1: Write failing tests:** `round_trip_preserves_everything`; `truncated_buffer_is_too_short`; `flipped_byte_is_bad_crc`; `wrong_version_is_bad_version`; `out_of_range_level_is_rejected_even_with_valid_crc` (build the buffer by hand with a recomputed CRC); `bad_enum_is_rejected`; `failed_load_leaves_outputs_untouched`; `save_with_small_buffer_returns_zero`.
- [ ] **Step 2: Run `tools/test.sh`**; expected: FAIL.
- [ ] **Step 3: Implement `save` and `load`** (field-by-field little-endian, CRC32 with a small table-free routine).
- [ ] **Step 4: Run `tools/test.sh`**; expected: PASS.
- [ ] **Step 5: Commit** `feat(core): checksummed state persistence`.

### Task 7: Golden traces and runner

**Files:** Create `tools/trace_runner/main.cpp`, `traces/01-quiet-day.json`, `traces/02-feed-and-pet.json`, `traces/03-two-day-trip.json`, `traces/04-sleep-and-wake.json`, `traces/05-overlapping-sync.json`; modify `CMakeLists.txt` (target `trace_runner`, ctest entry running all of `traces/`) and `tests/py/test_contract.py`.

**Interfaces:**
- Consumes: Task 2 trace format, Tasks 3-6 API.
- Produces: `trace_runner TRACE.json...` exits 0 only if every `expect` block matches exactly (stage, levels, log records, played ids); on mismatch prints the trace name, step index and a diff. Name-to-enum tables in the runner are checked against `contract/enums.json` by a Python test.

- [ ] **Step 1: Write the five traces by hand** from the Task 3-5 rules with expected values computed on paper (a trace is a spec, not a recording of the output): quiet day (hourly ticks), feed and pet, a two-day trip with a pre-loaded 3-entry timeline (one `Make` botched by a low gate), sleep and wake (touch at 80 h), overlapping sync (the same ids sent twice, one `replaces`).
- [ ] **Step 2: Add Python tests** `test_traces_validate_against_schema` (every file in `traces/`) and `test_runner_enum_tables_match_enums_json` (parse the runner's tables from a `--print-enums` flag).
- [ ] **Step 3: Run `pytest tests/py`**; expected: schema test PASS, enum test FAIL (flag missing).
- [ ] **Step 4: Implement `trace_runner`** (nlohmann/json is allowed here only; `--print-enums` prints the tables as JSON).
- [ ] **Step 5: Run `tools/test.sh`**; expected: all C++ tests, all five traces and all Python tests PASS.
- [ ] **Step 6: Commit** `test: golden traces and runner`; push.

---

## Self-review notes
- Spec coverage: needs/decay, preservation, timeline player with gating and lateness, event log (numbers only), persistence, golden tests, contract versioning are covered. Not in this plan, by design: roster and bonds, display, sound, brain, sprites, notifications, hardware (plans 2-5 and a later roster plan).
- Values marked "my call" or "starting guesses" are the owner's to tune; changing a constant means updating the traces.
