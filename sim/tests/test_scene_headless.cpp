// Scene tests without a window: LVGL renders into memory and the tests read the pixels back with a snapshot.
#include <unistd.h>
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <ostream>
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

// ====================================================================================================
// Stronger checks: exact pixels, not "something is there". Each of these fails if the thing it guards is broken
// (sprite frame, colour order, position, bars, buttons, thought text, mask size, the redraw request).
// The expected values are worked out here from the sheet and the layout numbers, not read back from the Scene.
// ====================================================================================================

struct Rgb {
    int r, g, b;
    bool operator==(const Rgb& o) const { return r == o.r && g == o.g && b == o.b; }
};
static std::ostream& operator<<(std::ostream& os, const Rgb& c) { return os << "(" << c.r << "," << c.g << "," << c.b << ")"; }

constexpr Rgb BG{0x20, 0x30, 0x40};

static Rgb px(const Pixels& p, int x, int y) { return {p.at(x, y, 0), p.at(x, y, 1), p.at(x, y, 2)}; }

// RGB565 to 8 bits per channel by bit replication (the same expansion a display does).
static Rgb from565(uint16_t c) {
    int r = (c >> 11) & 31, g = (c >> 5) & 63, b = c & 31;
    return {(r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2)};
}

// What screen pixel (x, y) of the sprite box should be when the sheet's `frame` is shown at 4x and centred.
static Rgb expected_sprite_px(const Sheet& s, uint16_t frame, int x, int y) {
    int bx = (480 - s.w * 4) / 2, by = (480 - s.h * 4) / 2;  // 176, 176 for 32x32
    int lx = (x - bx) / 4, ly = (y - by) / 4;
    uint8_t idx = s.pixels[size_t(frame) * s.w * s.h + size_t(ly) * s.w + lx];
    return idx == 0 ? BG : from565(s.palette[idx]);  // index 0 is transparent: the background shows
}

// Counts the pixels of the sprite box that differ from what the sheet says.
static int sprite_mismatches(const Pixels& p, const Sheet& s, uint16_t frame) {
    int bad = 0, bx = (480 - s.w * 4) / 2, by = (480 - s.h * 4) / 2;
    for (int y = by; y < by + s.h * 4; y++)
        for (int x = bx; x < bx + s.w * 4; x++)
            if (!(px(p, x, y) == expected_sprite_px(s, frame, x, y))) bad++;
    return bad;
}

TEST_CASE("every_sprite_pixel_matches_the_sheet_exactly_for_every_frame_of_every_animation") {
    const Sheet& sh = placeholder();
    for (int a = 0; a < sh.anim_count; a++) {
        const SheetAnim& an = sh.anims[a];
        for (int k = 0; k < an.length; k++) {
            Fixture f;
            // Put the creature into this animation and step it to this slot: asleep / hungry etc. via the app state.
            AnimId id = static_cast<AnimId>(an.name_id);
            if (id == AnimId::Asleep) set_state(f.app, 800, Stage::Asleep);
            else if (id == AnimId::Hungry) set_state(f.app, 100, Stage::Active);
            else if (id == AnimId::Sleepy) { set_state(f.app, 900, Stage::Active); f.app.set_speed(0); }
            else if (id == AnimId::Happy) f.app.press(Action::Pet);
            f.scene->update(0);
            if (id == AnimId::Sleepy) continue;  // reached through low energy only; checked separately below
            REQUIRE(f.scene->current_anim() == id);
            // Step by whole frame times, with half a frame of margin so rounding cannot pick the wrong slot.
            uint32_t frame_ms = 1000 / an.fps;
            f.scene->update(frame_ms * k + frame_ms / 2);
            // Happy lasts 2 s after the press: stay inside it.
            uint16_t want = an.frames[k];
            INFO("animation " << a << " slot " << k);
            CHECK(f.scene->current_frame() == want);  // the oracle: the sheet's own list
            Pixels p = f.shot();
            CHECK(sprite_mismatches(p, sh, want) == 0);
        }
    }
}

TEST_CASE("sleepy_animation_pixels_match_the_sheet") {
    const Sheet& sh = placeholder();
    Fixture f;
    // energy low, hunger fine: Sleepy
    Creature c = make_creature(START);
    c.level[static_cast<int>(Need::Energy)] = 100;
    Timeline tl{};
    Log lg{};
    std::vector<uint8_t> buf(SAVE_BYTES);
    REQUIRE(save(c, tl, lg, buf.data(), buf.size()) == SAVE_BYTES);
    std::string path = "/tmp/pet_scene_sleepy_" + std::to_string(getpid()) + ".bin";
    FILE* fp = fopen(path.c_str(), "wb");
    fwrite(buf.data(), 1, buf.size(), fp);
    fclose(fp);
    REQUIRE(f.app.load(path.c_str()));
    remove(path.c_str());
    f.scene->update(0);
    REQUIRE(f.scene->current_anim() == AnimId::Sleepy);
    Pixels p = f.shot();
    CHECK(sprite_mismatches(p, sh, f.scene->current_frame()) == 0);
}

TEST_CASE("the_background_has_its_exact_colour_so_a_red_blue_swap_would_show") {
    Fixture f;
    f.scene->update(0);
    Pixels p = f.shot();
    CHECK(px(p, 2, 2) == BG);
    CHECK(px(p, 477, 5) == BG);
    CHECK(px(p, 20, 300) == BG);
}

TEST_CASE("the_sprite_box_is_where_it_should_be_and_nothing_else_is_drawn_just_outside_it") {
    // Centred on the 480x480 screen: x and y from 176 to 303. A creature 24 px off would break the exact compare
    // above; this checks the edges too: the ring of pixels just outside the box is plain background.
    Fixture f;
    f.scene->update(0);
    Pixels p = f.shot();
    for (int i = 176; i < 304; i++) {
        CHECK(px(p, i, 175) == BG);
        CHECK(px(p, i, 304) == BG);
        CHECK(px(p, 175, i) == BG);
        CHECK(px(p, 304, i) == BG);
    }
}

TEST_CASE("need_bars_are_drawn_in_their_colours_with_the_right_length") {
    const Rgb colours[4] = {{0xF0, 0xA0, 0x30}, {0xE8, 0xE0, 0x50}, {0x60, 0xC0, 0xF0}, {0xF0, 0x70, 0x90}};
    const int bar_y = 420, bar_step = 8, bar_h = 6;
    for (int level : {1000, 500, 333, 0}) {
        Fixture f;
        set_state(f.app, level, Stage::Active);
        f.scene->update(0);
        Pixels p = f.shot();
        int w = level * 480 / 1000;
        INFO("level " << level);
        for (int i = 0; i < 4; i++) {
            int y = bar_y + i * bar_step + bar_h / 2;
            if (w > 0) {
                CHECK(px(p, 0, y) == colours[i]);
                CHECK(px(p, w - 1, y) == colours[i]);  // the last pixel of the bar
            }
            if (w < 480) CHECK(px(p, w, y) == BG);       // and the first one after it is not
            CHECK(px(p, w / 2, bar_y + i * bar_step + bar_h + 1) == BG);  // the gap between bars is background
        }
    }
}

TEST_CASE("three_buttons_are_drawn_with_labels") {
    Fixture f;
    f.scene->update(0);
    Pixels p = f.shot();
    for (int i = 0; i < 3; i++) {
        int x0 = 80 + i * 110, y0 = 370;  // 100 wide, 10 apart, centred; 40 high
        CHECK_FALSE(px(p, x0 + 6, y0 + 20) == BG);  // the button body
        CHECK_FALSE(px(p, x0 + 94, y0 + 20) == BG);
        CHECK(px(p, x0 + 102, y0 + 20) == BG);       // the gap
        int text_pixels = 0;                          // the label: pixels that differ from the button body
        Rgb body = px(p, x0 + 6, y0 + 20);
        for (int y = y0 + 10; y < y0 + 30; y++)
            for (int x = x0 + 25; x < x0 + 75; x++) text_pixels += !(px(p, x, y) == body);
        CHECK(text_pixels > 20);
    }
}

static int non_background_pixels(const Pixels& p, int x0, int y0, int x1, int y1) {
    int n = 0;
    for (int y = y0; y < y1; y++)
        for (int x = x0; x < x1; x++) n += !(px(p, x, y) == BG);
    return n;
}

TEST_CASE("the_thought_text_is_visible_then_gone_after_its_time") {
    Fixture f;
    Entry e = {};
    e.id = 1;
    e.at = START + 1;
    e.kind = Kind::Thought;
    e.gate_need = Need::Hunger;
    snprintf(e.text, sizeof e.text, "something to read");
    f.app.load_timeline(&e, 1);
    f.app.set_speed(1);
    f.app.advance(1000);
    f.scene->update(0);
    Pixels shown = f.shot();
    CHECK(non_background_pixels(shown, 40, 28, 440, 48) > 30);  // the text is on screen, in its box
    CHECK(non_background_pixels(shown, 0, 0, 480, 26) == 0);    // and nowhere above it

    f.scene->update(3000);
    CHECK(non_background_pixels(f.shot(), 40, 28, 440, 48) > 30);  // still there part-way

    f.scene->update(4200);  // 7.2 s in: shown 6 s, faded 1 s, and nothing queued to replace it
    CHECK(non_background_pixels(f.shot(), 40, 28, 440, 48) == 0);
}

TEST_CASE("the_round_mask_follows_the_inscribed_circle_not_a_larger_one") {
    // The circle has radius 240 around (240, 240). Along the diagonal that is 170 pixels from the centre in x and y.
    // Just outside (r ~ 250, offset 177) must be black; just inside (r ~ 230, offset 163) must not be; the creature
    // box and the screen's edge midpoints are inside.
    Fixture f(Shape::Round);
    f.scene->update(0);
    Pixels p = f.shot();
    const Rgb black{0, 0, 0};
    for (int sx : {-1, 1})
        for (int sy : {-1, 1}) {
            int xo = 240 + sx * 177, yo = 240 + sy * 177;  // r = 250.3
            int xi = 240 + sx * 163, yi = 240 + sy * 163;  // r = 230.5
            INFO("quadrant " << sx << "," << sy);
            CHECK(px(p, xo, yo) == black);
            CHECK_FALSE(px(p, xi, yi) == black);
        }
    // On the axes the circle touches the screen edge: nothing is masked there.
    CHECK_FALSE(px(p, 240, 2) == black);
    CHECK_FALSE(px(p, 2, 240) == black);
    // A band of pixels along the whole rim: black outside r=244, never black inside r=236.
    int wrong = 0;
    for (int y = 0; y < 480; y += 3)
        for (int x = 0; x < 480; x += 3) {
            long dx = x - 240, dy = y - 240, d2 = dx * dx + dy * dy;
            bool is_black = px(p, x, y) == black;
            if (d2 > 244L * 244 && !is_black) wrong++;
            if (d2 < 236L * 236 && is_black) wrong++;
        }
    CHECK(wrong == 0);
}

// ---- The normal frame path: a real LVGL display with a persistent buffer ----------------------------------------
// lv_snapshot_take() redraws everything it is asked about, so snapshots cannot tell whether the Scene asked LVGL to
// redraw what changed. A display in DIRECT mode keeps its buffer between refreshes and LVGL only redraws what was
// invalidated, which is how the simulator window works. So: update, refresh, read the buffer.

// The framebuffer holds RGB565, so an expected 8-bit colour is compared after the same rounding.
static Rgb quant(Rgb c) { return from565(static_cast<uint16_t>(((c.r >> 3) << 11) | ((c.g >> 2) << 5) | (c.b >> 3))); }

struct FrameBufferDisplay {
    lv_display_t* disp;
    lv_display_t* previous;
    uint16_t* buf;
    static void flush(lv_display_t* d, const lv_area_t*, uint8_t*) { lv_display_flush_ready(d); }
    FrameBufferDisplay() {
        previous = lv_display_get_default();
        size_t bytes = 480 * 480 * 2;
        buf = static_cast<uint16_t*>(aligned_alloc(64, bytes));
        memset(buf, 0, bytes);
        disp = lv_display_create(480, 480);
        lv_display_set_color_format(disp, LV_COLOR_FORMAT_RGB565);
        lv_display_set_buffers(disp, buf, nullptr, bytes, LV_DISPLAY_RENDER_MODE_DIRECT);
        lv_display_set_flush_cb(disp, flush);
        lv_display_set_default(disp);
    }
    ~FrameBufferDisplay() {
        lv_display_set_default(previous);
        lv_display_delete(disp);
        free(buf);
    }
    void refresh() { lv_refr_now(disp); }
    Rgb at(int x, int y) const { return from565(buf[y * 480 + x]); }
};

TEST_CASE("a_changed_frame_reaches_the_display_through_the_normal_refresh") {
    const Sheet& sh = placeholder();
    FrameBufferDisplay fb;
    lv_obj_t* screen = lv_obj_create(nullptr);
    lv_screen_load(screen);
    SimApp app(START);
    {
        Scene scene(screen, sh, app);
        scene.update(0);
        fb.refresh();  // the first refresh draws everything
        auto mismatches = [&](uint16_t frame) {
            int bad = 0;
            for (int y = 176; y < 304; y++)
                for (int x = 176; x < 304; x++) bad += !(fb.at(x, y) == quant(expected_sprite_px(sh, frame, x, y)));
            return bad;
        };
        uint16_t f0 = scene.current_frame();
        REQUIRE(mismatches(f0) == 0);

        const SheetAnim* idle = find_anim(sh, static_cast<uint8_t>(AnimId::Idle));
        REQUIRE(idle != nullptr);
        int changes = 0;
        for (int step = 1; step <= 8; step++) {
            scene.update(260);  // a bit over one idle frame (4 fps = 250 ms)
            fb.refresh();       // the ordinary path: only what the Scene invalidated is redrawn
            uint16_t now_frame = scene.current_frame();
            INFO("step " << step << " frame " << now_frame);
            CHECK(mismatches(now_frame) == 0);  // the buffer shows the frame the Scene says it drew
            if (now_frame != f0) changes++;
            f0 = now_frame;
        }
        CHECK(changes >= 4);  // and the animation did move through different frames
        // Also a state change: feeding makes it happy, which must reach the buffer too.
        app.press(Action::Pet);
        scene.update(0);
        fb.refresh();
        CHECK(scene.current_anim() == AnimId::Happy);
        CHECK(mismatches(scene.current_frame()) == 0);
    }
    lv_obj_delete(screen);
}

TEST_CASE("need_bars_reach_the_display_through_the_normal_refresh") {
    FrameBufferDisplay fb;
    lv_obj_t* screen = lv_obj_create(nullptr);
    lv_screen_load(screen);
    SimApp app(START);
    {
        Scene scene(screen, placeholder(), app);
        scene.update(0);
        fb.refresh();
        CHECK(fb.at(470, 422) == quant({0xF0, 0xA0, 0x30}));  // full hunger bar
        app.set_speed(3);
        app.advance(500);  // half a day: hunger falls
        scene.update(0);
        fb.refresh();
        int w = scene.bar_width(Need::Hunger);
        REQUIRE(w < 470);
        CHECK(fb.at(470, 422) == quant(BG));  // the bar got shorter on the display, not just in the object
        CHECK(fb.at(w - 1, 422) == quant({0xF0, 0xA0, 0x30}));
    }
    lv_obj_delete(screen);
}
