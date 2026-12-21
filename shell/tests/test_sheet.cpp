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

// A copy of the first n bytes in its own heap allocation of exactly n bytes, so a read past the end is a read past
// the allocation: AddressSanitizer (tools/test_asan.sh) sees it. A test that parses a prefix of a bigger buffer
// would let a missing bounds check read the rest of that buffer unnoticed.
static std::vector<uint8_t> exact_copy(const uint8_t* p, size_t n) {
    std::vector<uint8_t> v;
    v.reserve(n);
    v.assign(p, p + n);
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
        auto cut = exact_copy(v.data(), len);  // its own allocation each time
        Sheet s;
        INFO("length " << len);
        CHECK(parse_sheet(cut.data(), cut.size(), s) != SheetStatus::Ok);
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

TEST_CASE("rejects_a_pixel_section_that_does_not_match_the_frame_count") {
    // The header promises frame_count * w * h pixel bytes. One byte more or less (with a correct CRC, so only the
    // length is wrong) must be refused: this is the check that keeps the pixel reads inside the buffer.
    auto v = load_placeholder();
    auto shorter = std::vector<uint8_t>(v.begin(), v.end() - 5);  // drop the last pixel byte, keep the CRC slot
    fix_crc(shorter);
    Sheet s;
    CHECK(parse_sheet(shorter.data(), shorter.size(), s) == SheetStatus::TooShort);
    auto longer = v;
    longer.insert(longer.end() - 4, 1);  // one pixel byte too many
    fix_crc(longer);
    CHECK(parse_sheet(longer.data(), longer.size(), s) == SheetStatus::BadSize);
}

TEST_CASE("rejects_every_out_of_range_frame_index_of_every_animation") {
    auto v = load_placeholder();
    Sheet probe;
    REQUIRE(parse_sheet(v.data(), v.size(), probe) == SheetStatus::Ok);
    int tried = 0;
    for (int a = 0; a < probe.anim_count; a++) {
        for (int k = 0; k < probe.anims[a].length; k++) {
            auto w = v;
            size_t at = static_cast<size_t>(probe.anims[a].frames - v.data()) + k;  // where this index lives
            w[at] = static_cast<uint8_t>(probe.frame_count);                          // first value past the end
            fix_crc(w);
            Sheet s;
            INFO("animation " << a << " frame slot " << k);
            CHECK(parse_sheet(w.data(), w.size(), s) == SheetStatus::BadIndex);
            tried++;
        }
    }
    CHECK(tried >= 10);  // the placeholder has 5 animations of 2-4 frames: this really covered them all
}

TEST_CASE("out_is_untouched_when_the_crc_fails_too") {
    auto v = load_placeholder();
    v[v.size() - 10] ^= 0x01;  // a pixel byte: the structure is fine, only the checksum is wrong
    Sheet s;
    memset(&s, 0xAB, sizeof s);
    Sheet before;
    memcpy(&before, &s, sizeof s);
    CHECK(parse_sheet(v.data(), v.size(), s) == SheetStatus::BadCrc);
    CHECK(memcmp(&s, &before, sizeof s) == 0);  // every byte, padding included
}

TEST_CASE("an_ok_parse_points_only_inside_the_buffer") {
    auto v = load_placeholder();
    auto buf = exact_copy(v.data(), v.size());
    Sheet s;
    REQUIRE(parse_sheet(buf.data(), buf.size(), s) == SheetStatus::Ok);
    const uint8_t* lo = buf.data();
    const uint8_t* hi = buf.data() + buf.size();
    CHECK((s.pixels >= lo && s.pixels + size_t(s.frame_count) * s.w * s.h <= hi - 4));
    for (int a = 0; a < s.anim_count; a++) CHECK((s.anims[a].frames >= lo && s.anims[a].frames + s.anims[a].length <= hi));
}

// A small deterministic fuzz: mutated copies of the placeholder (bytes flipped, set to extremes, deleted, inserted,
// truncated, grown), each in an exactly sized allocation, half of them with the CRC repaired so the mutation gets
// past the checksum and into the structure checks. Whatever the result, no crash and no read outside the buffer
// (run under ASan to see that), and an Ok result must be internally consistent.
TEST_CASE("fuzz_mutated_sheets_never_crash_and_ok_results_are_consistent") {
    const auto base = load_placeholder();
    uint64_t x = 0x9E3779B97F4A7C15ull;  // fixed seed: every run sees the same inputs
    auto rnd = [&](uint32_t n) {         // xorshift64*
        x ^= x >> 12; x ^= x << 25; x ^= x >> 27;
        return static_cast<uint32_t>((x * 0x2545F4914F6CDD1Dull) >> 33) % n;
    };
    int seen[6] = {};
    for (int iter = 0; iter < 6000; iter++) {
        auto w = base;
        int muts = 1 + rnd(3);
        for (int m = 0; m < muts; m++) {
            switch (rnd(7)) {
                case 0: if (!w.empty()) w[rnd(w.size())] ^= 1u << rnd(8); break;
                case 1: if (!w.empty()) w[rnd(w.size())] = static_cast<uint8_t>(rnd(256)); break;
                case 2: { static const uint8_t ext[] = {0, 1, 2, 16, 17, 63, 64, 65, 255}; if (w.size() > 12) w[4 + rnd(8)] = ext[rnd(9)]; break; }  // header
                case 3: if (!w.empty()) w.erase(w.begin() + rnd(w.size())); break;
                case 4: w.insert(w.begin() + rnd(w.size() + 1), static_cast<uint8_t>(rnd(256))); break;
                case 5: w.resize(rnd(w.size() + 1)); break;
                case 6: w.resize(w.size() + 1 + rnd(40), static_cast<uint8_t>(rnd(256))); break;
            }
        }
        if (w.size() >= 4 && rnd(2)) fix_crc(w);
        auto buf = exact_copy(w.data(), w.size());
        Sheet s;
        SheetStatus st = parse_sheet(buf.data(), buf.size(), s);
        seen[static_cast<int>(st)]++;
        if (st != SheetStatus::Ok) continue;
        REQUIRE((s.w >= 1 && s.w <= 64 && s.h >= 1 && s.h <= 64));
        REQUIRE((s.palette_size >= 1 && s.palette_size <= 16));
        REQUIRE((s.anim_count >= 1 && s.anim_count <= 8));
        REQUIRE((s.frame_count >= 1 && s.frame_count <= 256));
        size_t px = size_t(s.frame_count) * s.w * s.h;
        REQUIRE(s.pixels + px <= buf.data() + buf.size() - 4);
        for (size_t i = 0; i < px; i++) REQUIRE(s.pixels[i] < s.palette_size);
        for (int a = 0; a < s.anim_count; a++) {
            REQUIRE(s.anims[a].length >= 1);
            for (int k = 0; k < s.anims[a].length; k++) REQUIRE(s.anims[a].frames[k] < s.frame_count);
        }
    }
    // The fuzz must actually reach every outcome, or it proves little.
    for (SheetStatus st : {SheetStatus::Ok, SheetStatus::TooShort, SheetStatus::BadMagic, SheetStatus::BadCrc,
                           SheetStatus::BadSize, SheetStatus::BadIndex}) {
        INFO("status " << int(st));
        CHECK(seen[static_cast<int>(st)] > 0);
    }
}
