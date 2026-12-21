// Scene tests without a window: LVGL renders into memory and the tests read the pixels back with a snapshot.
#include <unistd.h>
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iterator>
#include <string>
#include <vector>
#include "doctest/doctest.h"
#include "lvgl.h"
#include "pet/needs.h"
#include "pet/persist.h"
#include "app.h"
#include "snapshot.h"
#include "ui/scene.h"

using namespace pet;

constexpr uint32_t START = 1'800'000'000;

static std::vector<uint8_t> load_file(const std::string& p) {
    std::ifstream f(p, std::ios::binary);
    return std::vector<uint8_t>(std::istreambuf_iterator<char>(f), {});
}

// The placeholder sheet, loaded once. The buffer must outlive every Scene, so it is a static.
static const Sheet& placeholder() {
    static std::vector<uint8_t> bytes = load_file(std::string(PET_ART_DIR) + "/placeholder/blob.psheet");
    static Sheet s;
    static bool ok = parse_sheet(bytes.data(), bytes.size(), s) == SheetStatus::Ok;
    REQUIRE(ok);
    return s;
}

// A fresh screen + app + scene per test; everything is torn down at the end of the test.
struct Fixture {
    lv_obj_t* screen;
    SimApp app;
    Scene* scene;
    Fixture(Shape shape = Shape::Square) : app(START) {
        screen = lv_obj_create(nullptr);
        lv_screen_load(screen);
        scene = new Scene(screen, placeholder(), app);
        scene->set_shape(shape);
    }
    ~Fixture() {
        delete scene;
        lv_obj_delete(screen);
    }
    Pixels shot() {
        Pixels p;
        REQUIRE(snapshot_rgb(screen, p));
        return p;
    }
};

// Builds a SimApp whose creature has exactly these levels / stage, by going through a save file (the only way
// into the core's state from outside, which is what we want: no back door).
static void set_state(SimApp& app, uint16_t level, Stage stage) {
    Creature c = make_creature(START);
    for (int i = 0; i < NEED_COUNT; i++) c.level[i] = level;
    c.stage = stage;
    Timeline tl{};
    Log lg{};
    std::vector<uint8_t> buf(SAVE_BYTES);
    REQUIRE(save(c, tl, lg, buf.data(), buf.size()) == SAVE_BYTES);
    std::string path = "/tmp/pet_scene_test_" + std::to_string(getpid()) + ".bin";
    FILE* f = fopen(path.c_str(), "wb");
    fwrite(buf.data(), 1, buf.size(), f);
    fclose(f);
    REQUIRE(app.load(path.c_str()));
    remove(path.c_str());
}

// Sum of absolute channel differences inside a rectangle.
static uint64_t region_diff(const Pixels& a, const Pixels& b, int x0, int y0, int x1, int y1) {
    uint64_t d = 0;
    for (int y = y0; y < y1; y++)
        for (int x = x0; x < x1; x++)
            for (int ch = 0; ch < 3; ch++) d += abs(int(a.at(x, y, ch)) - int(b.at(x, y, ch)));
    return d;
}

// The sprite is 32x32 logical pixels at 4x zoom, centred.
constexpr int C0 = (480 - 128) / 2, C1 = C0 + 128;

TEST_CASE("idle_square_snapshot_has_creature_pixels_in_centre") {
    Fixture f;
    f.scene->update(0);
    Pixels p = f.shot();
    // The background is a flat colour; count centre pixels that are the body green (or any non-background).
    int bg_r = p.at(2, 2, 0), bg_g = p.at(2, 2, 1), bg_b = p.at(2, 2, 2);
    int different = 0;
    for (int y = C0; y < C1; y++)
        for (int x = C0; x < C1; x++)
            if (p.at(x, y, 0) != bg_r || p.at(x, y, 1) != bg_g || p.at(x, y, 2) != bg_b) different++;
    CHECK(different > 3000);  // the blob covers a good part of its 128x128 box
    CHECK(f.scene->current_anim() == AnimId::Idle);
}

TEST_CASE("sprite_is_scaled_by_whole_pixels_with_hard_edges") {
    Fixture f;
    f.scene->update(0);
    Pixels p = f.shot();
    // Every 4x4 block of the sprite box is one colour: no smoothing, no half-pixels.
    int mixed = 0;
    for (int by = C0; by < C1; by += 4)
        for (int bx = C0; bx < C1; bx += 4)
            for (int y = 0; y < 4; y++)
                for (int x = 0; x < 4; x++)
                    for (int ch = 0; ch < 3; ch++)
                        if (p.at(bx + x, by + y, ch) != p.at(bx, by, ch)) mixed++;
    CHECK(mixed == 0);
}

TEST_CASE("hungry_differs_from_idle") {
    Fixture idle;
    idle.scene->update(0);
    Pixels a = idle.shot();

    Fixture hungry;
    hungry.app.set_speed(3);
    hungry.app.advance(1700);  // ~41 simulated hours: hunger < 250, energy still above
    for (int i = 0; i < 3; i++) hungry.app.advance(0);  // one call does at most 64 steps; later calls finish the rest
    REQUIRE(hungry.app.creature().level[static_cast<int>(Need::Hunger)] < 250);
    hungry.scene->update(0);
    CHECK(hungry.scene->current_anim() == AnimId::Hungry);
    Pixels b = hungry.shot();
    CHECK(region_diff(a, b, C0, C0, C1, C1) > 0);
}

TEST_CASE("round_mask_blacks_the_corners") {
    Fixture square(Shape::Square);
    square.scene->update(0);
    Pixels s = square.shot();
    Fixture round(Shape::Round);
    round.scene->update(0);
    Pixels r = round.shot();
    const int corners[4][2] = {{2, 2}, {477, 2}, {2, 477}, {477, 477}};
    for (auto& c : corners) {
        INFO("corner " << c[0] << "," << c[1]);
        CHECK((r.at(c[0], c[1], 0) == 0 && r.at(c[0], c[1], 1) == 0 && r.at(c[0], c[1], 2) == 0));
        CHECK((s.at(c[0], c[1], 0) != 0 || s.at(c[0], c[1], 1) != 0 || s.at(c[0], c[1], 2) != 0));
    }
    // The middle of each edge is inside the circle, so it is not masked.
    CHECK((r.at(240, 4, 0) != 0 || r.at(240, 4, 1) != 0 || r.at(240, 4, 2) != 0));
    CHECK(region_diff(s, r, C0, C0, C1, C1) == 0);  // the creature box is untouched by the mask
}

TEST_CASE("all_needs_zero_renders_without_crash") {
    Fixture f;
    set_state(f.app, 0, Stage::Active);
    f.scene->update(16);
    CHECK(f.scene->current_anim() == AnimId::Hungry);
    for (int n = 0; n < NEED_COUNT; n++) CHECK(f.scene->bar_width(static_cast<Need>(n)) == 0);
    Pixels p = f.shot();
    CHECK(p.w == 480);
}

TEST_CASE("bar_width_follows_the_level_in_whole_pixels") {
    Fixture f;
    set_state(f.app, 1000, Stage::Active);
    f.scene->update(0);
    CHECK(f.scene->bar_width(Need::Hunger) == 480);
    set_state(f.app, 500, Stage::Active);
    f.scene->update(0);
    CHECK(f.scene->bar_width(Need::Energy) == 240);
    set_state(f.app, 333, Stage::Active);
    f.scene->update(0);
    CHECK(f.scene->bar_width(Need::Closeness) == 333 * 480 / 1000);
}

TEST_CASE("asleep_renders_asleep_animation") {
    Fixture f;
    set_state(f.app, 800, Stage::Asleep);
    const SheetAnim* a = find_anim(placeholder(), static_cast<uint8_t>(AnimId::Asleep));
    REQUIRE(a != nullptr);
    for (int i = 0; i < 20; i++) {
        f.scene->update(250);
        CHECK(f.scene->current_anim() == AnimId::Asleep);
        bool in_list = false;
        for (int k = 0; k < a->length; k++) in_list |= (a->frames[k] == f.scene->current_frame());
        CHECK(in_list);
    }
    Pixels p = f.shot();  // and it still draws
    CHECK(p.h == 480);
}

TEST_CASE("shape_toggle_mid_animation_keeps_the_frame_index") {
    Fixture f;
    for (int i = 0; i < 7; i++) f.scene->update(130);  // part-way through a looping animation
    uint16_t before = f.scene->current_frame();
    uint32_t elapsed = f.scene->player_elapsed_ms();
    f.scene->set_shape(Shape::Round);
    CHECK(f.scene->current_frame() == before);
    CHECK(f.scene->player_elapsed_ms() == elapsed);  // no restart
    f.scene->update(0);
    CHECK(f.scene->current_frame() == before);
    f.scene->set_shape(Shape::Square);
    f.scene->set_shape(Shape::Square);  // setting the same shape twice is harmless
    f.scene->update(0);
    CHECK(f.scene->current_frame() == before);
}

TEST_CASE("speed_change_mid_animation_does_not_restart_it") {
    Fixture f;
    for (int i = 0; i < 5; i++) f.scene->update(130);
    uint32_t elapsed = f.scene->player_elapsed_ms();
    f.app.set_speed(2);
    f.scene->update(0);
    CHECK(f.scene->player_elapsed_ms() == elapsed);
}

TEST_CASE("thought_opacity_is_full_then_fades_after_6s") {
    CHECK(thought_opacity(0) == 255);
    CHECK(thought_opacity(5999) == 255);
    CHECK(thought_opacity(6500) == 127);  // half way through the 1 s fade
    CHECK(thought_opacity(7000) == 0);
    CHECK(thought_opacity(9'000'000) == 0);
}

TEST_CASE("a_thought_is_shown_then_replaced_by_the_next_one_after_its_time") {
    Fixture f;
    Entry e[2]{};
    for (int i = 0; i < 2; i++) {
        e[i].id = i + 1;
        e[i].at = START + 10 + i;
        e[i].kind = Kind::Thought;
        e[i].gate_need = Need::Hunger;
        snprintf(e[i].text, sizeof e[i].text, "thought %d", i + 1);
    }
    f.app.load_timeline(e, 2);
    f.app.set_speed(1);
    f.app.advance(1000);  // 60 s: both are due
    REQUIRE(f.app.pending_thoughts() == 2);
    f.scene->update(0);
    CHECK(std::string(f.scene->thought_text()) == "thought 1");
    CHECK(f.app.pending_thoughts() == 1);
    f.scene->update(6900);  // nearly the end of its time (6 s shown + 1 s fade)
    CHECK(std::string(f.scene->thought_text()) == "thought 1");
    f.scene->update(200);
    CHECK(std::string(f.scene->thought_text()) == "thought 2");
    f.scene->update(7500);
    CHECK(f.app.pending_thoughts() == 0);
    CHECK(f.scene->thought_opacity_now() == 0);  // nothing left to show: the line is invisible
}

TEST_CASE("a_played_entrys_anim_cue_plays_for_4s") {
    Fixture f;
    set_state(f.app, 0, Stage::Active);  // hungry, so the cue is visible as a change
    Entry e{};
    e.id = 1;
    e.at = START + 1;
    e.kind = Kind::Thought;
    e.gate_need = Need::Hunger;
    e.anim = static_cast<uint8_t>(AnimId::Happy);
    f.app.load_timeline(&e, 1);
    f.app.set_speed(1);
    f.app.advance(1000);
    f.scene->update(0);
    CHECK(f.scene->current_anim() == AnimId::Happy);
    f.scene->update(3900);
    CHECK(f.scene->current_anim() == AnimId::Happy);
    f.scene->update(200);
    CHECK(f.scene->current_anim() == AnimId::Hungry);
}

TEST_CASE("buttons_and_a_click_on_the_creature_act_on_the_app") {
    Fixture f;
    set_state(f.app, 400, Stage::Active);
    int hunger = f.app.creature().level[static_cast<int>(Need::Hunger)];
    lv_obj_send_event(f.scene->button(Action::Feed), LV_EVENT_CLICKED, nullptr);
    CHECK(f.app.creature().level[static_cast<int>(Need::Hunger)] == hunger + 300);
    int boredom = f.app.creature().level[static_cast<int>(Need::Boredom)];
    lv_obj_send_event(f.scene->button(Action::Play), LV_EVENT_CLICKED, nullptr);
    CHECK(f.app.creature().level[static_cast<int>(Need::Boredom)] == boredom + 300);
    int closeness = f.app.creature().level[static_cast<int>(Need::Closeness)];
    lv_obj_send_event(f.scene->button(Action::Pet), LV_EVENT_CLICKED, nullptr);
    CHECK(f.app.creature().level[static_cast<int>(Need::Closeness)] == closeness + 100);
    closeness = f.app.creature().level[static_cast<int>(Need::Closeness)];
    lv_obj_send_event(f.scene->creature_obj(), LV_EVENT_CLICKED, nullptr);  // click on the creature = pet
    CHECK(f.app.creature().level[static_cast<int>(Need::Closeness)] == closeness + 100);
    f.scene->update(0);
    CHECK(f.scene->current_anim() == AnimId::Happy);  // and it shows
}
