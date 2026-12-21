// Needs, decay and the owner's actions. Pure functions over a Creature; time is always an argument.
#pragma once
#include "pet/types.h"

namespace pet {

Creature make_creature(Seconds now);

// Applies decay from c.last_tick up to now. Safe for any gap and for a clock that went backwards.
void tick(Creature& c, Seconds now);

// An action is a touch: decay is brought up to date first, then the effect is applied.
void act(Creature& c, Action a, Seconds now);

}  // namespace pet
