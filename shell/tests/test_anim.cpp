#include "doctest/doctest.h"
#include "anim.h"
#include "pet/needs.h"

using namespace pet;

// A hand-made sheet: five animations in AnimId order, frame i of animation a is frame (a*4 + i).
// Frame counts / fps / loop are chosen so the tests can count by hand.
static Sheet make_sheet(uint8_t fps = 10, uint8_t loop = 1) {
    static uint8_t frames[5][4] = {{0, 1, 2, 3}, {4, 5, 6, 7}, {8, 9, 10, 11}, {12, 13, 14, 15}, {16, 17, 18, 19}};
    Sheet s{};
    s.w = s.h = 8;
    s.palette_size = 2;
    s.anim_count = 5;
    s.frame_count = 20;
    for (int i = 0; i < 5; i++) s.anims[i] = SheetAnim{static_cast<uint8_t>(i), fps, loop, 4, frames[i]};
    return s;
}

static Creature fresh() { return make_creature(1000); }

TEST_CASE("asleep_wins") {
    Creature c = fresh();
    c.stage = Stage::Asleep;
    CHECK(choose_anim(c, 0, static_cast<int>(AnimId::Happy)) == AnimId::Asleep);  // even over a cue and an action
}

TEST_CASE("recent_action_is_happy_for_2s_then_not") {
    Creature c = fresh();
    CHECK(choose_anim(c, 0, -1) == AnimId::Happy);
    CHECK(choose_anim(c, 1999, -1) == AnimId::Happy);
    CHECK(choose_anim(c, 2000, -1) == AnimId::Idle);
}

TEST_CASE("low_hunger_is_hungry_low_energy_is_sleepy_hunger_first") {
    Creature c = fresh();
    c.level[static_cast<int>(Need::Energy)] = 249;
    CHECK(choose_anim(c, 99999, -1) == AnimId::Sleepy);
    c.level[static_cast<int>(Need::Hunger)] = 249;
    CHECK(choose_anim(c, 99999, -1) == AnimId::Hungry);  // both low: hunger first
    c.level[static_cast<int>(Need::Hunger)] = 250;
    c.level[static_cast<int>(Need::Energy)] = 250;
    CHECK(choose_anim(c, 99999, -1) == AnimId::Idle);  // 250 is not "below 250"
}

TEST_CASE("cue_beats_needs_for_4s") {
    Creature c = fresh();
    c.level[static_cast<int>(Need::Hunger)] = 0;
    // since_action_ms counts from the last action *or* cue; see anim.h. Here it is the cue's age.
    CHECK(choose_anim(c, 0, static_cast<int>(AnimId::Sleepy), 0) == AnimId::Sleepy);
    CHECK(choose_anim(c, 0, static_cast<int>(AnimId::Sleepy), 3999) == AnimId::Sleepy);
    CHECK(choose_anim(c, 99999, static_cast<int>(AnimId::Sleepy), 4000) == AnimId::Hungry);  // cue expired
    CHECK(choose_anim(c, 99999, 77, 0) == AnimId::Hungry);                                   // out-of-range cue ignored
}

TEST_CASE("frame_at_wraps_when_looping") {
    Sheet s = make_sheet(10, 1);  // 100 ms per frame, 4 frames
    Player p{AnimId::Happy, 0};
    CHECK(frame_at(s, p) == 4);
    p.elapsed_ms = 99;
    CHECK(frame_at(s, p) == 4);
    p.elapsed_ms = 100;
    CHECK(frame_at(s, p) == 5);
    p.elapsed_ms = 400;  // one full loop
    CHECK(frame_at(s, p) == 4);
    p.elapsed_ms = 650;
    CHECK(frame_at(s, p) == 6);
}

TEST_CASE("non_looping_holds_last_frame") {
    Sheet s = make_sheet(10, 0);
    Player p{AnimId::Idle, 399};
    CHECK(frame_at(s, p) == 3);
    p.elapsed_ms = 400;
    CHECK(frame_at(s, p) == 3);
    p.elapsed_ms = 4000000;
    CHECK(frame_at(s, p) == 3);
}

TEST_CASE("fps_zero_holds_frame_zero") {
    Sheet s = make_sheet(0, 1);
    Player p{AnimId::Hungry, 123456};
    CHECK(frame_at(s, p) == 8);
}

TEST_CASE("big_dt_skips_frames_without_drift") {
    Sheet s = make_sheet(7, 1);  // 142 ms per frame (1000/7): an awkward number on purpose
    Player a{AnimId::Idle, 0}, b{AnimId::Idle, 0};
    for (int i = 0; i < 1000; i++) advance(a, 1);
    advance(b, 1000);
    CHECK(a.elapsed_ms == b.elapsed_ms);
    CHECK(frame_at(s, a) == frame_at(s, b));
}

TEST_CASE("set_anim_same_does_not_restart") {
    Player p{AnimId::Idle, 500};
    set_anim(p, AnimId::Idle);
    CHECK(p.elapsed_ms == 500);
    set_anim(p, AnimId::Happy);
    CHECK(p.anim == AnimId::Happy);
    CHECK(p.elapsed_ms == 0);
}

TEST_CASE("missing_animation_in_sheet_falls_back_to_frame_zero") {
    Sheet s = make_sheet();
    s.anim_count = 1;  // only Idle
    Player p{AnimId::Asleep, 5000};
    CHECK(frame_at(s, p) == 0);
}
