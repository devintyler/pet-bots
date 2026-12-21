#include <cstring>
#include <initializer_list>
#include <doctest/doctest.h>
#include "pet/config.h"
#include "pet/needs.h"
#include "pet/timeline.h"

using namespace pet;

namespace {

constexpr Seconds HOUR = 3600;

Entry mk(uint32_t id, Seconds at, Kind kind = Kind::Thought, Need gate = Need::Hunger, uint16_t gate_min = 0) {
    Entry e{};
    e.id = id;
    e.at = at;
    e.kind = kind;
    e.gate_need = gate;
    e.gate_min = gate_min;
    return e;
}

uint8_t merge1(Timeline& tl, const Entry& e) { return merge(tl, &e, 1); }

}  // namespace

TEST_CASE("merge sorts and ignores duplicate ids") {
    Timeline tl{};
    Entry in[] = {mk(3, 300), mk(1, 100), mk(2, 200), mk(2, 50)};  // last one repeats id 2 inside the batch
    CHECK(merge(tl, in, 4) == 3);
    REQUIRE(tl.count == 3);
    CHECK(tl.entries[0].id == 1);
    CHECK(tl.entries[1].id == 2);
    CHECK(tl.entries[2].id == 3);
    CHECK(merge1(tl, mk(1, 5)) == 0);  // already pending
    CHECK(tl.count == 3);
}

TEST_CASE("merge ignores already played ids") {
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    merge1(tl, mk(7, 10));
    Entry shown[4];
    REQUIRE(run_due(c, tl, log, 10, shown, 4) == 1);
    CHECK(merge1(tl, mk(7, 20)) == 0);  // the brain re-sent an overlapping timeline
    CHECK(tl.count == 0);
}

TEST_CASE("replaces cancels pending entry") {
    Timeline tl{};
    merge1(tl, mk(5, 300));
    Entry b = mk(6, 400);
    b.replaces = 5;
    CHECK(merge1(tl, b) == 1);
    REQUIRE(tl.count == 1);
    CHECK(tl.entries[0].id == 6);
    Entry c = mk(8, 500);
    c.replaces = 99;  // nothing pending with that id: harmless
    CHECK(merge1(tl, c) == 1);
    CHECK(tl.count == 2);
}

TEST_CASE("merge over capacity keeps earliest") {
    Timeline tl{};
    for (uint32_t i = 0; i < 64; i++) merge1(tl, mk(i + 1, 1000 + i * 10));
    REQUIRE(tl.count == 64);
    CHECK(merge1(tl, mk(100, 1)) == 1);  // earlier than everything: pushes the latest out
    CHECK(tl.count == 64);
    CHECK(tl.entries[0].id == 100);
    CHECK(tl.entries[63].id == 63);
    CHECK(merge1(tl, mk(101, 999999)) == 0);  // later than everything: dropped
    CHECK(tl.entries[63].id == 63);
}

TEST_CASE("merge rejects id 0 and bad enums") {
    Timeline tl{};
    CHECK(merge1(tl, mk(0, 10)) == 0);
    Entry bad_kind = mk(1, 10);
    bad_kind.kind = static_cast<Kind>(9);
    CHECK(merge1(tl, bad_kind) == 0);
    Entry bad_need = mk(2, 10);
    bad_need.gate_need = Need::Count;
    CHECK(merge1(tl, bad_need) == 0);
    Entry bad_gate = mk(3, 10);
    bad_gate.gate_min = 1001;  // above LEVEL_MAX: load() rejects it, so merge() must never accept it
    CHECK(merge1(tl, bad_gate) == 0);
    CHECK(tl.count == 0);
}

TEST_CASE("due entry runs done and is logged") {
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    merge1(tl, mk(1, 100));
    Entry shown[4];
    CHECK(run_due(c, tl, log, 99, shown, 4) == 0);  // not due yet
    CHECK(tl.count == 1);
    CHECK(run_due(c, tl, log, 100, shown, 4) == 1);
    CHECK(shown[0].id == 1);
    CHECK(tl.count == 0);
    LogRecord out[4];
    REQUIRE(drain_log(log, out, 4) == 1);
    CHECK(out[0].id == 1);
    CHECK(out[0].ran_at == 100);
    CHECK(out[0].outcome == Outcome::Done);
    CHECK(out[0].levels[0] == c.level[0]);
}

TEST_CASE("gate below min skips thought botches make") {
    Creature c = make_creature(0);
    c.level[static_cast<int>(Need::Hunger)] = 100;
    Timeline tl{};
    Log log{};
    merge1(tl, mk(1, 10, Kind::Thought, Need::Hunger, 500));
    merge1(tl, mk(2, 20, Kind::Make, Need::Hunger, 500));
    Entry shown[4];
    CHECK(run_due(c, tl, log, 30, shown, 4) == 1);  // only the botched Make is shown
    CHECK(shown[0].id == 2);
    LogRecord out[4];
    REQUIRE(drain_log(log, out, 4) == 2);
    CHECK(out[0].outcome == Outcome::Skipped);
    CHECK(out[1].outcome == Outcome::Botched);
}

TEST_CASE("entry late beyond window is dropped not played") {
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    merge1(tl, mk(1, 0));
    merge1(tl, mk(2, 100));
    Entry shown[4];
    // Both are more than the late window behind: dropped, never played.
    CHECK(run_due(c, tl, log, 100 + LATE_WINDOW_S + 1, shown, 4) == 0);
    LogRecord out[4];
    REQUIRE(drain_log(log, out, 4) == 2);
    CHECK(out[0].outcome == Outcome::Dropped);
    CHECK(out[1].outcome == Outcome::Dropped);

    Timeline tl2{};
    Log log2{};
    Creature c2 = make_creature(0);
    merge1(tl2, mk(1, 0));
    CHECK(run_due(c2, tl2, log2, LATE_WINDOW_S, shown, 4) == 1);  // exactly at the edge: played late
}

TEST_CASE("entries due while asleep are dropped at once, never replayed in a burst on wake") {
    const Seconds T = 80 * HOUR;
    Creature c = make_creature(0);  // untouched for 80 h: Asleep
    Timeline tl{};
    Log log{};
    merge1(tl, mk(1, T));
    merge1(tl, mk(2, T + 60));
    merge1(tl, mk(3, T + 120));
    Entry shown[4];
    // All three are only minutes late (inside the late window), but the creature is asleep.
    CHECK(run_due(c, tl, log, T + 200, shown, 4) == 0);
    CHECK(c.stage == Stage::Asleep);
    CHECK(tl.count == 0);

    act(c, Action::Pet, T + 200);  // the owner touches it: it wakes up
    CHECK(run_due(c, tl, log, T + 201, shown, 4) == 0);  // nothing left to play
    LogRecord out[8];
    REQUIRE(drain_log(log, out, 8) == 3);
    for (int i = 0; i < 3; i++) CHECK(out[i].outcome == Outcome::Dropped);
}

TEST_CASE("an entry cancelled by replaces stays cancelled when the brain re-sends it") {
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    merge1(tl, mk(3, 1000));
    Entry four = mk(4, 2000);
    four.replaces = 3;
    merge1(tl, four);
    Entry resend[] = {mk(3, 1000), four};  // an overlapping timeline, same ids again
    CHECK(merge(tl, resend, 2) == 0);
    // Order inside one batch must not matter either: the replacement can come before its target.
    Timeline tl2{};
    Entry batch[] = {four, mk(3, 1000)};
    CHECK(merge(tl2, batch, 2) == 1);
    Entry shown[4];
    REQUIRE(run_due(c, tl, log, 2000, shown, 4) == 1);
    CHECK(shown[0].id == 4);
}

TEST_CASE("run_due stops at the display capacity and keeps the rest pending") {
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    for (uint32_t i = 1; i <= 3; i++) merge1(tl, mk(i, 10 * i));
    Entry shown[2];
    CHECK(run_due(c, tl, log, 100, shown, 2) == 2);
    CHECK(tl.count == 1);  // third is still pending (and will be played, or dropped if it gets late)
    CHECK(run_due(c, tl, log, 101, shown, 2) == 1);
}

TEST_CASE("log ring overwrites oldest at 128") {
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    Entry shown[1];
    for (uint32_t i = 1; i <= 130; i++) {
        merge1(tl, mk(i, i));
        run_due(c, tl, log, i, shown, 1);
    }
    CHECK(log.count == 128);
    LogRecord out[128];
    REQUIRE(drain_log(log, out, 128) == 128);
    CHECK(out[0].id == 3);  // 1 and 2 were overwritten
    CHECK(out[127].id == 130);
}

TEST_CASE("drain log empties it") {
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    Entry shown[1];
    for (uint32_t i = 1; i <= 3; i++) {
        merge1(tl, mk(i, i));
        run_due(c, tl, log, i, shown, 1);
    }
    LogRecord out[2];
    CHECK(drain_log(log, out, 2) == 2);  // small buffer: the rest stays for next time
    CHECK(log.count == 1);
    CHECK(drain_log(log, out, 2) == 1);
    CHECK(out[0].id == 3);
    CHECK(drain_log(log, out, 2) == 0);
}

TEST_CASE("text is always nul terminated") {
    Timeline tl{};
    Entry e = mk(1, 10);
    std::memset(e.text, 'a', sizeof(e.text));  // a hostile buffer with no terminator
    merge1(tl, e);
    REQUIRE(tl.count == 1);
    CHECK(tl.entries[0].text[95] == '\0');
    CHECK(std::strlen(tl.entries[0].text) == 95);
}

TEST_CASE("timeline end is the latest entry") {
    Timeline tl{};
    CHECK(timeline_end(tl) == 0);
    merge1(tl, mk(1, 500));
    merge1(tl, mk(2, 900));
    merge1(tl, mk(3, 700));
    CHECK(timeline_end(tl) == 900);
}

namespace {

struct Scenario {
    Creature c = make_creature(0);  // never touched: asleep from 72 h on
    Timeline tl{};
    Log log{};
    size_t shown = 0;
};

// Entries come due while the creature sleeps (80 h + 60/120/180 s); at 80 h + 200 s it is petted and polled.
void asleep_scenario(Scenario& s, bool touch_first) {
    const Seconds T = 80 * HOUR, now = T + 200;
    for (uint32_t i = 1; i <= 3; i++) merge1(s.tl, mk(i, T + 60 * i));
    Entry out[4];
    if (touch_first) act(s.c, Action::Pet, now);
    s.shown = run_due(s.c, s.tl, s.log, now, out, 4);
    if (!touch_first) act(s.c, Action::Pet, now);
}

}  // namespace

TEST_CASE("touch before or after the poll gives the same result for entries due while asleep") {
    Scenario first, second;
    asleep_scenario(first, true);
    asleep_scenario(second, false);
    for (Scenario* s : {&first, &second}) {
        CHECK(s->shown == 0);  // nothing is played in a burst on wake
        CHECK(s->tl.count == 0);
        CHECK(s->c.stage == Stage::Active);
        LogRecord out[4];
        REQUIRE(drain_log(s->log, out, 4) == 3);
        for (int i = 0; i < 3; i++) {
            CHECK(out[i].id == uint32_t(i + 1));
            CHECK(out[i].outcome == Outcome::Dropped);
        }
    }
    for (int i = 0; i < NEED_COUNT; i++) CHECK(first.c.level[i] == second.c.level[i]);
}

TEST_CASE("an entry due just before the asleep boundary is handled as awake") {
    // Due 60 s before the 72 h mark, polled 5 s after it: the creature was awake when it came due.
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    merge1(tl, mk(1, ASLEEP_AFTER_S - 60));
    merge1(tl, mk(2, ASLEEP_AFTER_S));  // due at the boundary itself: asleep by then
    Entry shown[4];
    CHECK(run_due(c, tl, log, ASLEEP_AFTER_S + 5, shown, 4) == 1);
    CHECK(shown[0].id == 1);
    LogRecord out[4];
    REQUIRE(drain_log(log, out, 4) == 2);
    CHECK(out[0].outcome == Outcome::Done);
    CHECK(out[1].outcome == Outcome::Dropped);
}

TEST_CASE("entries due during an earlier sleep are still dropped when the touch comes after a long gap") {
    // Asleep from 72 h, entry due at 90 h, owner returns at 100 h, polls at 100 h + 10 min: still within
    // the late window of nothing, but slept through. And one due after the wake is played normally.
    Creature c = make_creature(0);
    Timeline tl{};
    Log log{};
    merge1(tl, mk(1, 90 * HOUR));
    act(c, Action::Pet, 100 * HOUR);
    merge1(tl, mk(2, 100 * HOUR + 300));
    Entry shown[4];
    CHECK(run_due(c, tl, log, 100 * HOUR + 600, shown, 4) == 1);
    CHECK(shown[0].id == 2);
    LogRecord out[4];
    REQUIRE(drain_log(log, out, 4) == 2);
    CHECK(out[0].outcome == Outcome::Dropped);
}
