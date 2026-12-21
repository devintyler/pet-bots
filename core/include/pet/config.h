// Tunable constants. These are starting guesses owned by the project owner: changing one means the golden
// traces in traces/ must be recomputed by hand too.
#pragma once
#include <cstdint>
#include "pet/types.h"

namespace pet {

// Levels lost per hour while Active, in Need order: Hunger, Energy, Boredom, Closeness.
constexpr uint16_t DECAY_PER_HOUR[NEED_COUNT] = {20, 12, 25, 6};

constexpr Seconds DROWSY_AFTER_S = 48 * 3600;  // without a touch: Active -> Drowsy
constexpr Seconds ASLEEP_AFTER_S = 72 * 3600;  // without a touch: Drowsy -> Asleep (decay frozen)
constexpr uint32_t DROWSY_RATE_PERCENT = 50;   // decay speed while Drowsy

constexpr uint16_t FEED_GAIN = 300;          // Hunger
constexpr uint16_t PET_GAIN = 100;           // Closeness
constexpr uint16_t PLAY_BOREDOM_GAIN = 300;  // Boredom
constexpr uint16_t PLAY_ENERGY_COST = 50;    // Energy

// An entry more than this late is dropped instead of played (the creature missed it).
constexpr Seconds LATE_WINDOW_S = 30 * 60;
// How far ahead the brain should keep the timeline. Only exposed here; the brain enforces it.
constexpr Seconds TIMELINE_AHEAD_TARGET_S = 48 * 3600;

}  // namespace pet
