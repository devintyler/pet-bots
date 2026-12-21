// Shared types of the pet core. No hardware, no heap, no floats.
#pragma once
#include <cstdint>

namespace pet {

// Version of the contract (schemas in contract/, save format, traces). Bump when any of them changes shape.
constexpr int CONTRACT_VERSION = 1;

// Unix seconds. The core never reads a clock: every function that needs the time takes it as an argument.
using Seconds = uint32_t;

// The order here is the contract: the index is the value in contract/enums.json and in the save format.
enum class Action : uint8_t { Feed, Pet, Play };
enum class Need : uint8_t { Hunger, Energy, Boredom, Closeness, Count };
enum class Stage : uint8_t { Active, Drowsy, Asleep };

constexpr int NEED_COUNT = static_cast<int>(Need::Count);
constexpr uint16_t LEVEL_MAX = 1000;  // 1000 = best, 0 = worst

struct Creature {
    uint16_t level[NEED_COUNT];  // indexed by Need
    // Decay is whole units, so the fraction left over from a tick is kept here instead of being lost
    // (otherwise many small ticks would decay less than one big tick). Scale: see DECAY_SCALE in needs.cpp.
    uint32_t frac[NEED_COUNT];
    Stage stage;
    Seconds last_tick;   // time up to which decay has been applied
    Seconds last_touch;  // last time the owner acted on the creature
    // The most recent sleep the creature was woken from: asleep during [asleep_from, asleep_to). Timeline
    // entries that came due inside it are "slept through" (dropped) however late the poll happens, so it
    // does not matter whether the owner's touch or the timeline poll comes first. Empty (0, 0) at birth.
    Seconds asleep_from;
    Seconds asleep_to;
};

enum class Kind : uint8_t { Thought, Make, Activity, Sound };
enum class Outcome : uint8_t { Done, Botched, Skipped, Dropped };

constexpr int TIMELINE_CAPACITY = 64;
constexpr int LOG_CAPACITY = 128;
constexpr int ENTRY_TEXT_BYTES = 96;  // 95 characters + NUL

// One planned happening, written by the brain. `text` is shown to the owner but never read by code.
struct Entry {
    uint32_t id;  // unique, never reused, 0 = invalid
    Seconds at;
    Kind kind;
    Need gate_need;     // the creature must have at least gate_min of this need ...
    uint16_t gate_min;  // ... or the entry is skipped (botched for Make)
    uint8_t anim;       // animation / sound cues: indexes into the shell's tables
    uint8_t sound;
    uint32_t replaces;  // id of a pending entry this one cancels, 0 = none
    char text[ENTRY_TEXT_BYTES];
};

// What the device reports back. Numbers and enumerations only: the brain treats the log as untrusted.
struct LogRecord {
    uint32_t id;
    Seconds ran_at;
    Outcome outcome;
    uint16_t levels[NEED_COUNT];
};

struct Timeline {
    Entry entries[TIMELINE_CAPACITY];  // pending, sorted by `at`
    uint8_t count;
    // Ring of the last 64 ids that were played or dropped, so a re-sent timeline cannot replay them.
    uint32_t played_ids[TIMELINE_CAPACITY];
    uint8_t played_count;
    uint8_t played_head;  // next slot to write
};

// Ring buffer: when full, the oldest record is overwritten.
struct Log {
    LogRecord records[LOG_CAPACITY];
    uint8_t head;  // next slot to write
    uint8_t count;
};

}  // namespace pet
