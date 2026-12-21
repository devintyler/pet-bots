#include <doctest/doctest.h>
#include "pet/config.h"
#include "pet/needs.h"

using namespace pet;

namespace {
constexpr Seconds HOUR = 3600;
uint16_t lv(const Creature& c, Need n) { return c.level[static_cast<int>(n)]; }
}  // namespace

TEST_CASE("drowsy after 48h without touch") {
    Creature c = make_creature(0);
    tick(c, DROWSY_AFTER_S - 1);
    CHECK(c.stage == Stage::Active);
    tick(c, DROWSY_AFTER_S);
    CHECK(c.stage == Stage::Drowsy);
}

TEST_CASE("asleep after 72h") {
    Creature c = make_creature(0);
    tick(c, ASLEEP_AFTER_S - 1);
    CHECK(c.stage == Stage::Drowsy);
    tick(c, ASLEEP_AFTER_S);
    CHECK(c.stage == Stage::Asleep);
}

TEST_CASE("asleep freezes decay") {
    Creature c = make_creature(0);
    tick(c, ASLEEP_AFTER_S);
    Creature frozen = c;
    tick(c, ASLEEP_AFTER_S + 100 * HOUR);
    for (int i = 0; i < NEED_COUNT; i++) CHECK(c.level[i] == frozen.level[i]);
    CHECK(c.stage == Stage::Asleep);
}

TEST_CASE("drowsy decays at half rate") {
    Creature c = make_creature(0);
    tick(c, DROWSY_AFTER_S);  // 48 h at 20/h: hunger 1000 - 960 = 40
    CHECK(lv(c, Need::Hunger) == 40);
    tick(c, DROWSY_AFTER_S + HOUR);  // one drowsy hour: 10, not 20
    CHECK(lv(c, Need::Hunger) == 30);
}

TEST_CASE("tick spanning boundary splits") {
    Creature one = make_creature(0);
    Creature two = make_creature(0);
    tick(one, 40 * HOUR);
    tick(two, 40 * HOUR);
    tick(one, 60 * HOUR);  // crosses the 48 h boundary in a single tick
    tick(two, 48 * HOUR);
    tick(two, 60 * HOUR);
    for (int i = 0; i < NEED_COUNT; i++) CHECK(one.level[i] == two.level[i]);
    CHECK(one.stage == Stage::Drowsy);
}

TEST_CASE("touch while asleep wakes to active") {
    Creature c = make_creature(0);
    tick(c, 80 * HOUR);
    REQUIRE(c.stage == Stage::Asleep);
    act(c, Action::Pet, 80 * HOUR);
    CHECK(c.stage == Stage::Active);
    CHECK(c.last_touch == 80 * HOUR);
}

TEST_CASE("months long gap is bounded and ends asleep") {
    Creature c = make_creature(0);
    tick(c, 400u * 24 * HOUR);  // no loop over time: returns instantly
    CHECK(c.stage == Stage::Asleep);
    // Same levels as after exactly 72 h: 48 h at full rate plus 24 h at half rate.
    CHECK(lv(c, Need::Hunger) == 0);     // 960 + 240 lost
    CHECK(lv(c, Need::Energy) == 280);   // 576 + 144 lost
    CHECK(lv(c, Need::Boredom) == 0);
    CHECK(lv(c, Need::Closeness) == 640);  // 288 + 72 lost
}

TEST_CASE("clock reset to before last touch is repaired") {
    Creature c = make_creature(100 * HOUR);
    tick(c, 10 * HOUR);  // RTC jumped back
    CHECK(c.last_tick == 10 * HOUR);
    CHECK(c.last_touch == 10 * HOUR);  // else the creature would look untouched for ages
    CHECK(c.stage == Stage::Active);
}

TEST_CASE("a touch time ahead of now counts as no idle time, not as a huge one") {
    // Could come from a damaged-but-checksummed save or a clock repair; must never make it fall asleep.
    Creature c = make_creature(0);
    c.last_touch = 500 * HOUR;
    tick(c, 10 * HOUR);
    CHECK(c.stage == Stage::Active);
    CHECK(lv(c, Need::Hunger) == 800);
}

TEST_CASE("a clock reset keeps the idle time: an asleep creature stays asleep and frozen") {
    const Seconds T0 = 1000000000;  // a realistic unix time, so there is room to go back
    Creature c = make_creature(T0);
    tick(c, T0 + 80 * HOUR);
    REQUIRE(c.stage == Stage::Asleep);
    Creature frozen = c;
    tick(c, T0 + 10 * HOUR);  // RTC jumped back
    tick(c, T0 + 20 * HOUR);
    CHECK(c.stage == Stage::Asleep);  // it was not "touched" by the glitch
    for (int i = 0; i < NEED_COUNT; i++) CHECK(c.level[i] == frozen.level[i]);
}
