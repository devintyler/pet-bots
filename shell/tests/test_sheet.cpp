#include <cstdio>
#include <cstring>
#include <string>
#include <vector>
#include "doctest/doctest.h"
#include "pet/persist.h"  // pet::crc32, used to rebuild a valid checksum after the test edits a byte
#include "anim.h"
#include "sheet.h"

using pet::Sheet;
using pet::SheetStatus;
using pet::parse_sheet;

static std::vector<uint8_t> load_placeholder() {
    std::string path = std::string(PET_ART_DIR) + "/placeholder/blob.psheet";
    FILE* f = fopen(path.c_str(), "rb");
    REQUIRE_MESSAGE(f != nullptr, "cannot open " << path);
    std::vector<uint8_t> v;
    uint8_t buf[4096];
    size_t n;
    while ((n = fread(buf, 1, sizeof buf, f)) > 0) v.insert(v.end(), buf, buf + n);
    fclose(f);
    return v;
}

// After editing a byte, recompute the trailing CRC so only the edited field is wrong.
static void fix_crc(std::vector<uint8_t>& v) {
    uint32_t c = pet::crc32(v.data(), v.size() - 4);
    for (int i = 0; i < 4; i++) v[v.size() - 4 + i] = static_cast<uint8_t>(c >> (8 * i));
}

// Offsets of fields in the placeholder (see the layout comment in sheet.h).
constexpr size_t OFF_W = 4, OFF_H = 5, OFF_PAL = 6, OFF_ANIMS = 7, OFF_FRAMES = 8, OFF_PALETTE = 10;

TEST_CASE("parses_the_placeholder_sheet") {
    auto v = load_placeholder();
    Sheet s;
    REQUIRE(parse_sheet(v.data(), v.size(), s) == SheetStatus::Ok);
    CHECK(s.w == 32);
    CHECK(s.h == 32);
    CHECK(s.anim_count == 5);
    CHECK(s.frame_count >= 10);
    CHECK(s.palette_size <= 16);
    CHECK(s.pixels == v.data() + (v.size() - 4 - size_t(s.frame_count) * 32 * 32));  // points into the buffer
}

TEST_CASE("rejects_bad_magic") {
    auto v = load_placeholder();
    v[0] = 'X';
    fix_crc(v);
    Sheet s;
    CHECK(parse_sheet(v.data(), v.size(), s) == SheetStatus::BadMagic);
}

TEST_CASE("rejects_flipped_byte_as_bad_crc") {
    auto v = load_placeholder();
    Sheet probe;
    REQUIRE(parse_sheet(v.data(), v.size(), probe) == SheetStatus::Ok);
    size_t pixels_start = v.size() - 4 - size_t(probe.frame_count) * 32 * 32;
    for (size_t i = 0; i < v.size(); i++) {
        auto w = v;
        w[i] ^= 0x01;
        Sheet s;
        SheetStatus st = parse_sheet(w.data(), w.size(), s);
        INFO("flipped byte " << i);
        CHECK(st != SheetStatus::Ok);
        if (i >= pixels_start) CHECK(st == SheetStatus::BadCrc);  // pixels and the CRC itself
    }
}

TEST_CASE("rejects_truncation_at_every_length") {
    auto v = load_placeholder();
    for (size_t len = 0; len < v.size(); len++) {
        Sheet s;
        INFO("length " << len);
        CHECK(parse_sheet(v.data(), len, s) != SheetStatus::Ok);
    }
}

TEST_CASE("rejects_trailing_bytes") {
    auto v = load_placeholder();
    v.push_back(0);
    Sheet s;
    CHECK(parse_sheet(v.data(), v.size(), s) == SheetStatus::BadSize);
}

TEST_CASE("rejects_frame_index_past_frame_count") {
    auto v = load_placeholder();
    Sheet probe;
    REQUIRE(parse_sheet(v.data(), v.size(), probe) == SheetStatus::Ok);
    size_t first_frame_ref = OFF_PALETTE + 2 * probe.palette_size + 4;  // first animation's first frame index
    v[first_frame_ref] = static_cast<uint8_t>(probe.frame_count);       // one past the end
    fix_crc(v);
    Sheet s;
    CHECK(parse_sheet(v.data(), v.size(), s) == SheetStatus::BadIndex);
}

TEST_CASE("rejects_pixel_index_past_palette") {
    auto v = load_placeholder();
    Sheet probe;
    REQUIRE(parse_sheet(v.data(), v.size(), probe) == SheetStatus::Ok);
    size_t pixels_start = v.size() - 4 - size_t(probe.frame_count) * 32 * 32;
    v[pixels_start] = probe.palette_size;  // first valid index is palette_size - 1
    fix_crc(v);
    Sheet s;
    CHECK(parse_sheet(v.data(), v.size(), s) == SheetStatus::BadIndex);
}

TEST_CASE("rejects_zero_frames_and_oversize_dimensions") {
    struct Edit { size_t off; uint8_t val; const char* what; };
    const Edit edits[] = {
        {OFF_FRAMES, 0, "frame_count low byte 0"},  // high byte is 0 too for the placeholder (< 256 frames)
        {OFF_W, 0, "width 0"},       {OFF_W, 65, "width 65"},
        {OFF_H, 0, "height 0"},      {OFF_H, 65, "height 65"},
        {OFF_PAL, 0, "palette 0"},   {OFF_PAL, 17, "palette 17"},
        {OFF_ANIMS, 0, "no animations"}, {OFF_ANIMS, 9, "9 animations"},
    };
    for (const Edit& e : edits) {
        auto v = load_placeholder();
        v[e.off] = e.val;
        fix_crc(v);
        Sheet s;
        INFO(e.what);
        CHECK(parse_sheet(v.data(), v.size(), s) == SheetStatus::BadSize);
    }
}

TEST_CASE("huge_frame_count_does_not_overflow") {
    // 65535 frames of 64x64 would overflow a 32-bit product; the parser must reject it by length, not read.
    auto v = load_placeholder();
    v[OFF_W] = 64;
    v[OFF_H] = 64;
    v[OFF_FRAMES] = 0xFF;
    v[OFF_FRAMES + 1] = 0xFF;
    fix_crc(v);
    Sheet s;
    CHECK(parse_sheet(v.data(), v.size(), s) != SheetStatus::Ok);
}

TEST_CASE("out_is_untouched_unless_ok") {
    auto v = load_placeholder();
    v[0] = 'X';
    Sheet s;
    memset(&s, 0xAB, sizeof s);
    parse_sheet(v.data(), v.size(), s);
    CHECK(s.w == 0xAB);
    CHECK(s.frame_count == 0xABAB);
}

TEST_CASE("placeholder_has_an_animation_for_every_anim_id") {
    // Guards the contract between tools/sheet_pack.py NAMES and pet::AnimId.
    auto v = load_placeholder();
    Sheet s;
    REQUIRE(parse_sheet(v.data(), v.size(), s) == SheetStatus::Ok);
    for (uint8_t id = 0; id < static_cast<uint8_t>(pet::AnimId::Count); id++) CHECK(pet::find_anim(s, id) != nullptr);
}
