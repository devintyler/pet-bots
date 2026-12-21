// Sprite sheet (.psheet) parser. Pure: no heap, no I/O, no LVGL. Written by tools/sheet_pack.py.
//
// Layout, little-endian:
//   "PSH1" | frame_w u8 | frame_h u8 | palette_size u8 | anim_count u8 | frame_count u16
//   palette: RGB565 u16 * palette_size      (index 0 = transparent; its colour is never drawn)
//   per animation: name_id u8 | fps u8 | loop u8 | length u8 | frames u8 * length   (frames index the frame list)
//   pixels: frame_count * frame_w * frame_h bytes, each a palette index
//   crc32 u32 of every byte before it
// Limits: frame <= 64x64, 1..16 colours, 1..8 animations, 1..256 frames, animations 1..255 frames long.
#pragma once
#include <cstddef>
#include <cstdint>

namespace pet {

constexpr uint8_t SHEET_MAX_DIM = 64;
constexpr uint8_t SHEET_MAX_COLOURS = 16;
constexpr uint8_t SHEET_MAX_ANIMS = 8;
constexpr uint16_t SHEET_MAX_FRAMES = 256;

enum class SheetStatus : uint8_t { Ok, TooShort, BadMagic, BadCrc, BadSize, BadIndex };

struct SheetAnim {
    uint8_t name_id;  // position in the fixed name list (pet::AnimId order)
    uint8_t fps;      // 0 = hold the first frame
    uint8_t loop;     // 0 or 1
    uint8_t length;   // >= 1
    const uint8_t* frames;  // `length` frame indexes, pointing into the parsed buffer
};

// Everything points into the buffer given to parse_sheet(), which must outlive the Sheet. Nothing is copied.
struct Sheet {
    uint8_t w, h, palette_size, anim_count;
    uint16_t frame_count;
    uint16_t palette[SHEET_MAX_COLOURS];  // RGB565
    SheetAnim anims[SHEET_MAX_ANIMS];
    const uint8_t* pixels;  // frame_count * w * h palette indexes, frame after frame
};

// `out` is written only when the result is Ok. Every size is checked against `len` (in 64-bit) before it is read.
SheetStatus parse_sheet(const uint8_t* data, size_t len, Sheet& out);

// The animation with this name_id, or nullptr if the sheet has none.
const SheetAnim* find_anim(const Sheet& s, uint8_t name_id);

}  // namespace pet
