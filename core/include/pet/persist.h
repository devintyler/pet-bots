// Saving and loading the whole state as one checksummed block (for a flash sector).
//
// Format, all integers little-endian, written field by field (never a struct copy, so padding and the
// compiler's layout cannot leak into flash):
//   magic "PETS" | version u8 | creature | timeline | played ring | log | crc32 u32
//   creature : level u16[4], frac u32[4], stage u8, last_tick, last_touch, asleep_from, asleep_to u32   (41 bytes)
//   timeline : count u8, then 64 entry slots (unused ones are zero)
//   entry    : id u32, at u32, kind u8, gate_need u8, gate_min u16, anim u8, sound u8, replaces u32, text[96]
//   played   : played_count u8, played_head u8, played_ids u32[64]
//   log      : head u8, count u8, then 128 record slots
//   record   : id u32, ran_at u32, outcome u8, levels u16[4]
// The size is fixed. The crc32 covers every byte before it.
#pragma once
#include <cstddef>
#include "pet/types.h"

namespace pet {

constexpr size_t SAVE_ENTRY_BYTES = 4 + 4 + 1 + 1 + 2 + 1 + 1 + 4 + ENTRY_TEXT_BYTES;
constexpr size_t SAVE_RECORD_BYTES = 4 + 4 + 1 + 2 * NEED_COUNT;
constexpr size_t SAVE_BYTES = 4 + 1                                                    // magic, version
                              + (2 * NEED_COUNT + 4 * NEED_COUNT + 1 + 4 * 4)           // creature
                              + 1 + TIMELINE_CAPACITY * SAVE_ENTRY_BYTES                // timeline
                              + 2 + 4 * TIMELINE_CAPACITY                               // played ring
                              + 2 + LOG_CAPACITY * SAVE_RECORD_BYTES                    // log
                              + 4;                                                      // crc32

enum class LoadStatus : uint8_t { Ok, TooShort, BadMagic, BadVersion, BadCrc, OutOfRange };

uint32_t crc32(const uint8_t* data, size_t len);

// Returns SAVE_BYTES, or 0 if `cap` is too small.
size_t save(const Creature& c, const Timeline& tl, const Log& log, uint8_t* buf, size_t cap);

// The outputs are written only when the result is Ok. Bytes after SAVE_BYTES are ignored (flash reads may
// be padded). Uses about 10 KB of stack for the parsed copy, so call it from a task with room for that.
LoadStatus load(const uint8_t* buf, size_t len, Creature& c, Timeline& tl, Log& log);

}  // namespace pet
