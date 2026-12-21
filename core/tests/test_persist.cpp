#include <cstring>
#include <vector>
#include <doctest/doctest.h>
#include "pet/needs.h"
#include "pet/persist.h"
#include "pet/timeline.h"

using namespace pet;

namespace {

constexpr Seconds HOUR = 3600;

// Byte offsets into a saved buffer (see the format comment in persist.h).
constexpr size_t OFF_VERSION = 4;
constexpr size_t OFF_LEVEL0 = 5;           // first need level, u16 LE
constexpr size_t OFF_TIMELINE = 5 + 41;    // timeline count byte; first entry follows
constexpr size_t OFF_PLAYED = OFF_TIMELINE + 1 + TIMELINE_CAPACITY * SAVE_ENTRY_BYTES;  // played_count, played_head
constexpr size_t OFF_ENTRY0_KIND = OFF_TIMELINE + 1 + 8;

struct World {
    Creature c;
    Timeline tl;
    Log log;
};

// A creature that has lived a little: decayed, one entry played, two pending, text present.
World sample() {
    World w{};
    w.c = make_creature(0);
    Entry e{};
    e.id = 1; e.at = 100; e.kind = Kind::Make; e.gate_need = Need::Energy; e.gate_min = 200;
    std::strcpy(e.text, "first");
    merge(w.tl, &e, 1);
    e.id = 2; e.at = 5 * HOUR; e.kind = Kind::Sound; e.anim = 7; e.sound = 9; e.replaces = 0;
    std::strcpy(e.text, "second");
    merge(w.tl, &e, 1);
    e.id = 3; e.at = 6 * HOUR; e.kind = Kind::Thought; e.gate_need = Need::Closeness; e.gate_min = 0;
    std::strcpy(e.text, "third");
    merge(w.tl, &e, 1);
    Entry shown[4];
    run_due(w.c, w.tl, w.log, 100, shown, 4);  // id 1 runs; 2 and 3 stay pending
    tick(w.c, 3 * HOUR + 17);                  // leaves a non-zero decay remainder
    return w;
}

std::vector<uint8_t> saved(const World& w) {
    std::vector<uint8_t> buf(SAVE_BYTES);
    size_t n = save(w.c, w.tl, w.log, buf.data(), buf.size());
    REQUIRE(n > 0);
    buf.resize(n);
    return buf;
}

// Rewrites the CRC trailer so a hand-edited buffer is "valid" as far as the checksum goes.
void fix_crc(std::vector<uint8_t>& buf) {
    uint32_t crc = crc32(buf.data(), buf.size() - 4);
    for (int i = 0; i < 4; i++) buf[buf.size() - 4 + i] = uint8_t(crc >> (8 * i));
}

}  // namespace

TEST_CASE("round trip preserves everything") {
    World w = sample();
    auto buf = saved(w);
    World r{};
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::Ok);
    for (int i = 0; i < NEED_COUNT; i++) {
        CHECK(r.c.level[i] == w.c.level[i]);
        CHECK(r.c.frac[i] == w.c.frac[i]);
    }
    CHECK(r.c.stage == w.c.stage);
    CHECK(r.c.last_tick == w.c.last_tick);
    CHECK(r.c.last_touch == w.c.last_touch);
    REQUIRE(r.tl.count == 2);
    CHECK(r.tl.entries[0].id == 2);
    CHECK(r.tl.entries[0].anim == 7);
    CHECK(r.tl.entries[0].sound == 9);
    CHECK(std::strcmp(r.tl.entries[1].text, "third") == 0);
    CHECK(r.tl.played_count == 1);
    CHECK(r.tl.played_ids[0] == 1);
    CHECK(r.tl.played_head == w.tl.played_head);
    CHECK(r.log.count == 1);
    CHECK(r.log.head == w.log.head);
    CHECK(r.log.records[0].id == 1);
    CHECK(r.log.records[0].levels[0] == w.log.records[0].levels[0]);
    // The restored state behaves the same: a played id is still not replayed.
    Entry again{};
    again.id = 1; again.at = 9 * HOUR;
    CHECK(merge(r.tl, &again, 1) == 0);
}

TEST_CASE("truncated buffer is too short") {
    World w = sample();
    auto buf = saved(w);
    World r{};
    CHECK(load(buf.data(), 3, r.c, r.tl, r.log) == LoadStatus::TooShort);
    CHECK(load(buf.data(), buf.size() - 1, r.c, r.tl, r.log) == LoadStatus::TooShort);
}

TEST_CASE("bad magic is rejected") {
    World w = sample();
    auto buf = saved(w);
    buf[0] = 'X';
    World r{};
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::BadMagic);
}

TEST_CASE("flipped byte is bad crc") {
    World w = sample();
    auto buf = saved(w);
    buf[OFF_LEVEL0] ^= 0x01;
    World r{};
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::BadCrc);
}

TEST_CASE("wrong version is bad version") {
    World w = sample();
    auto buf = saved(w);
    buf[OFF_VERSION] = CONTRACT_VERSION + 1;
    fix_crc(buf);  // the checksum is fine; the version is what is wrong
    World r{};
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::BadVersion);
}

TEST_CASE("out of range level is rejected even with valid crc") {
    World w = sample();
    auto buf = saved(w);
    buf[OFF_LEVEL0] = 0xE9;      // 1001 = 0x03E9, little endian
    buf[OFF_LEVEL0 + 1] = 0x03;
    fix_crc(buf);
    World r{};
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::OutOfRange);
}

TEST_CASE("bad enum is rejected") {
    World w = sample();
    auto buf = saved(w);
    buf[OFF_ENTRY0_KIND] = 4;  // Kind has values 0..3
    fix_crc(buf);
    World r{};
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::OutOfRange);
}

TEST_CASE("count above capacity is rejected") {
    World w = sample();
    auto buf = saved(w);
    buf[OFF_TIMELINE] = 65;
    fix_crc(buf);
    World r{};
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::OutOfRange);
}

TEST_CASE("failed load leaves outputs untouched") {
    World w = sample();
    auto buf = saved(w);
    buf[OFF_ENTRY0_KIND] = 4;  // fails only after the creature part has already parsed fine
    fix_crc(buf);
    World r = sample();
    r.c.level[0] = 123;
    World before = r;
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::OutOfRange);
    CHECK(std::memcmp(&r.c, &before.c, sizeof(Creature)) == 0);
    CHECK(r.tl.count == before.tl.count);
    CHECK(r.tl.entries[0].id == before.tl.entries[0].id);
    CHECK(r.log.count == before.log.count);
}

TEST_CASE("save with small buffer returns zero") {
    World w = sample();
    std::vector<uint8_t> buf(100);
    CHECK(save(w.c, w.tl, w.log, buf.data(), buf.size()) == 0);
    CHECK(save(w.c, w.tl, w.log, buf.data(), SAVE_BYTES - 1) == 0);
}

TEST_CASE("anything merge accepts can be saved and loaded again") {
    // merge() and load() must agree on what a valid entry is, or a good timeline could be lost on reboot.
    World w{};
    w.c = make_creature(0);
    Entry e{};
    e.id = 1; e.at = 50; e.gate_min = 1000;  // the largest gate merge accepts
    CHECK(merge(w.tl, &e, 1) == 1);
    e.id = 2; e.gate_min = 1001;
    CHECK(merge(w.tl, &e, 1) == 0);
    auto buf = saved(w);
    World r{};
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::Ok);
    CHECK(r.tl.count == 1);
}

TEST_CASE("an inconsistent played ring is rejected even with valid crc") {
    // Until the ring is full, the next write slot is exactly the number of ids stored.
    World w = sample();  // played_count 1, played_head 1
    World r{};
    auto buf = saved(w);
    buf[OFF_PLAYED + 1] = 5;  // head 5 with only one id stored
    fix_crc(buf);
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::OutOfRange);

    buf = saved(w);
    buf[OFF_PLAYED] = 64;  // a full ring may have its head anywhere below 64
    buf[OFF_PLAYED + 1] = 5;
    fix_crc(buf);
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::Ok);

    buf[OFF_PLAYED + 1] = 64;  // but not out of range
    fix_crc(buf);
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::OutOfRange);
}

TEST_CASE("the remembered sleep window survives a save and an inverted one is rejected") {
    World w = sample();
    w.c.asleep_from = 300;
    w.c.asleep_to = 900;
    auto buf = saved(w);
    World r{};
    REQUIRE(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::Ok);
    CHECK(r.c.asleep_from == 300);
    CHECK(r.c.asleep_to == 900);
    w.c.asleep_from = 901;
    buf = saved(w);
    CHECK(load(buf.data(), buf.size(), r.c, r.tl, r.log) == LoadStatus::OutOfRange);
}
