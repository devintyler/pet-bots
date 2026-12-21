// Shared types of the pet core. No hardware, no heap, no floats.
#pragma once
#include <cstdint>

namespace pet {

// Version of the contract (schemas in contract/, save format, traces). Bump when any of them changes shape.
constexpr int CONTRACT_VERSION = 1;

}  // namespace pet
