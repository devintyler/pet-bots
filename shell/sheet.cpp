#include "sheet.h"
#include <cstring>
#include "pet/persist.h"  // crc32

namespace pet {

namespace {

// A bounds-checked cursor: every read first asks "is there room before the 4-byte CRC at the end?".
struct Reader {
    const uint8_t* p;
    uint64_t pos;
    uint64_t end;  // exclusive: where the CRC starts
    bool take(uint64_t n) { return pos + n <= end; }
    uint8_t u8() { return p[pos++]; }
    uint16_t u16() {
        uint16_t v = static_cast<uint16_t>(p[pos] | (p[pos + 1] << 8));
        pos += 2;
        return v;
    }
};

}  // namespace

SheetStatus parse_sheet(const uint8_t* data, size_t len, Sheet& out) {
    if (len < 4) return SheetStatus::TooShort;
    if (memcmp(data, "PSH1", 4) != 0) return SheetStatus::BadMagic;
    if (len < 10 + 4) return SheetStatus::TooShort;

    Sheet s{};
    Reader r{data, 4, static_cast<uint64_t>(len) - 4};
    s.w = r.u8();
    s.h = r.u8();
    s.palette_size = r.u8();
    s.anim_count = r.u8();
    s.frame_count = r.u16();
    if (s.w < 1 || s.w > SHEET_MAX_DIM || s.h < 1 || s.h > SHEET_MAX_DIM) return SheetStatus::BadSize;
    if (s.palette_size < 1 || s.palette_size > SHEET_MAX_COLOURS) return SheetStatus::BadSize;
    if (s.anim_count < 1 || s.anim_count > SHEET_MAX_ANIMS) return SheetStatus::BadSize;
    if (s.frame_count < 1 || s.frame_count > SHEET_MAX_FRAMES) return SheetStatus::BadSize;

    if (!r.take(2ull * s.palette_size)) return SheetStatus::TooShort;
    for (int i = 0; i < s.palette_size; i++) s.palette[i] = r.u16();

    for (int i = 0; i < s.anim_count; i++) {
        if (!r.take(4)) return SheetStatus::TooShort;
        SheetAnim& a = s.anims[i];
        a.name_id = r.u8();
        a.fps = r.u8();
        a.loop = r.u8();
        a.length = r.u8();
        if (a.length < 1 || a.loop > 1) return SheetStatus::BadSize;
        if (!r.take(a.length)) return SheetStatus::TooShort;
        a.frames = data + r.pos;
        r.pos += a.length;
    }

    // 64-bit: 256 frames * 64 * 64 fits easily, but the habit matters more than this one case.
    uint64_t pixel_bytes = static_cast<uint64_t>(s.frame_count) * s.w * s.h;
    if (r.pos + pixel_bytes > r.end) return SheetStatus::TooShort;
    if (r.pos + pixel_bytes < r.end) return SheetStatus::BadSize;  // trailing bytes: not a sheet we wrote
    s.pixels = data + r.pos;

    // The checksum comes after the structure is known to fit, and before any content check, so a flipped
    // byte reads as corruption (BadCrc) and BadIndex means "well-formed file, wrong content".
    uint32_t want = static_cast<uint32_t>(data[len - 4]) | (static_cast<uint32_t>(data[len - 3]) << 8) |
                    (static_cast<uint32_t>(data[len - 2]) << 16) | (static_cast<uint32_t>(data[len - 1]) << 24);
    if (crc32(data, len - 4) != want) return SheetStatus::BadCrc;

    for (int i = 0; i < s.anim_count; i++)
        for (int k = 0; k < s.anims[i].length; k++)
            if (s.anims[i].frames[k] >= s.frame_count) return SheetStatus::BadIndex;
    for (uint64_t i = 0; i < pixel_bytes; i++)
        if (s.pixels[i] >= s.palette_size) return SheetStatus::BadIndex;

    out = s;
    return SheetStatus::Ok;
}

const SheetAnim* find_anim(const Sheet& s, uint8_t name_id) {
    for (int i = 0; i < s.anim_count; i++)
        if (s.anims[i].name_id == name_id) return &s.anims[i];
    return nullptr;
}

}  // namespace pet
