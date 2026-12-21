// The timeline player: merges the brain's entries, runs the due ones against the creature's stats and
// keeps the numbers-only log the brain reads back.
#pragma once
#include <cstddef>
#include "pet/types.h"

namespace pet {

// Adds entries (sorted by `at`). Ignored: id 0, bad enums, ids already pending or already played.
// `replaces` removes the pending entry with that id. If more than 64 are pending the latest are dropped.
// Returns how many entries were accepted.
uint8_t merge(Timeline& tl, const Entry* in, size_t n);

// Ticks the creature, then runs every due entry once. Each gets exactly one log record. Entries that are
// Done or Botched are copied to `played` (up to `cap`) for the shell to show; an entry that would not fit
// stays pending. Returns how many were copied.
size_t run_due(Creature& c, Timeline& tl, Log& log, Seconds now, Entry* played, size_t cap);

// Moves up to `cap` records, oldest first, out of the log. Returns how many.
size_t drain_log(Log& log, LogRecord* out, size_t cap);

// `at` of the latest pending entry, 0 if none (the brain compares it to now + TIMELINE_AHEAD_TARGET_S).
Seconds timeline_end(const Timeline& tl);

}  // namespace pet
