// Needs, decay and the owner's actions. Pure functions over a Creature; time is always an argument.
#pragma once
#include "pet/types.h"

namespace pet {

// Creature::frac is kept in units of 1/DECAY_SCALE of a level: 3600 s per hour times 100 for percentages,
// so an hourly rate times a percentage can be added to it directly.
constexpr uint64_t DECAY_SCALE = 3600ull * 100ull;

Creature make_creature(Seconds now);

// Applies decay from c.last_tick up to now. Safe for any gap and for a clock that went backwards.
void tick(Creature& c, Seconds now);

// An action is a touch: decay is brought up to date first, then the effect is applied.
void act(Creature& c, Action a, Seconds now);

}  // namespace pet
