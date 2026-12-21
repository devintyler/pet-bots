// Keeps pet_core a non-empty library until the real sources exist, and pins the platform assumptions the
// core relies on (flash format and traces assume these sizes).
#include "pet/types.h"

static_assert(sizeof(uint16_t) == 2 && sizeof(uint32_t) == 4, "fixed-width integers expected");
