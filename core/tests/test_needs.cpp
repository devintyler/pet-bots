#include <doctest/doctest.h>
#include "pet/config.h"
#include "pet/needs.h"

using namespace pet;

namespace {
constexpr Seconds HOUR = 3600;
uint16_t lv(const Creature& c, Need n) { return c.level[static_cast<int>(n)]; }
}  // namespace

TEST_CASE("new creature starts full") {
    Creature c = make_creature(1000);
    for (int i = 0; i < 4; i++) CHECK(c.level[i] == 1000);
    CHECK(c.stage == Stage::Active);
    CHECK(c.last_tick == 1000);
    CHECK(c.last_touch == 1000);
}

TEST_CASE("decays by rate after one hour") {
    Creature c = make_creature(0);
    tick(c, HOUR);
    CHECK(lv(c, Need::Hunger) == 980);
    CHECK(lv(c, Need::Energy) == 988);
    CHECK(lv(c, Need::Boredom) == 975);
    CHECK(lv(c, Need::Closeness) == 994);
}

TEST_CASE("no underflow at zero") {
    Creature c = make_creature(0);
    c.last_touch = 1000 * HOUR;  // a recent touch keeps it Active, so the full-rate clamp is what is tested
    tick(c, 1000 * HOUR);
    for (int i = 0; i < 4; i++) CHECK(c.level[i] == 0);
}

TEST_CASE("clock going backwards does not decay") {
    Creature c = make_creature(0);
    tick(c, 10 * HOUR);
    Creature before = c;
    tick(c, 10 * HOUR - 500);
    for (int i = 0; i < 4; i++) CHECK(c.level[i] == before.level[i]);
    CHECK(c.last_tick == 10 * HOUR - 500);
}

TEST_CASE("remainder not lost") {
    Creature a = make_creature(0);
    Creature b = make_creature(0);
    for (Seconds t = 60; t <= HOUR; t += 60) tick(a, t);
    tick(b, HOUR);
    for (int i = 0; i < 4; i++) CHECK(a.level[i] == b.level[i]);
}

TEST_CASE("feed adds gain and clamps at 1000") {
    Creature c = make_creature(0);
    c.level[0] = 500;
    act(c, Action::Feed, 0);
    CHECK(lv(c, Need::Hunger) == 500 + FEED_GAIN);
    act(c, Action::Feed, 0);
    CHECK(lv(c, Need::Hunger) == 1000);
}

TEST_CASE("play costs energy and clamps at 0") {
    Creature c = make_creature(0);
    c.level[static_cast<int>(Need::Energy)] = 30;
    c.level[static_cast<int>(Need::Boredom)] = 900;
    act(c, Action::Play, 0);
    CHECK(lv(c, Need::Energy) == 0);
    CHECK(lv(c, Need::Boredom) == 1000);
}

TEST_CASE("pet raises closeness and counts as a touch") {
    Creature c = make_creature(0);
    c.level[static_cast<int>(Need::Closeness)] = 400;
    act(c, Action::Pet, 10);
    CHECK(lv(c, Need::Closeness) == 400 + PET_GAIN - 0);  // 10 s of decay rounds down to 0 units
    CHECK(c.last_touch == 10);
}
