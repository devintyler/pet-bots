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
};

}  // namespace pet
