// Key handling, including the real path: an SDL text-input event -> LVGL keyboard driver -> our handler.
#include <SDL2/SDL.h>
#include "doctest/doctest.h"
#include "lvgl.h"
#include "app.h"
#include "input.h"
#include "platform.h"
#include "ui/scene.h"

using namespace pet;

constexpr uint32_t START = 1'800'000'000;

static const Sheet& tiny_sheet() {
    static uint8_t frame[4] = {0, 0, 0, 0};
    static Sheet s{};
    s.w = s.h = 2;
    s.palette_size = 1;
    s.anim_count = 5;
    s.frame_count = 1;
    for (int i = 0; i < 5; i++) s.anims[i] = SheetAnim{static_cast<uint8_t>(i), 0, 1, 1, frame};
    s.pixels = frame;
    return s;
}

struct Rig {
    lv_obj_t* screen;
    SimApp app{START};
    Scene* scene;
    Controls controls;
    Rig() {
        screen = lv_obj_create(nullptr);
        lv_screen_load(screen);
        scene = new Scene(screen, tiny_sheet(), app);
        controls = Controls{&app, scene};
    }
    ~Rig() {
        delete scene;
        lv_obj_delete(screen);
    }
};

TEST_CASE("speed_keys_1_to_4") {
    Rig r;
    CHECK(r.app.speed() == 0);
    handle_key(r.controls, '4');
    CHECK(r.app.speed() == 3);
    handle_key(r.controls, '2');
    CHECK(r.app.speed() == 1);
    handle_key(r.controls, '1');
    CHECK(r.app.speed() == 0);
    handle_key(r.controls, '3');
    CHECK(r.app.speed() == 2);
    handle_key(r.controls, '5');  // not a speed: ignored
    CHECK(r.app.speed() == 2);
}

TEST_CASE("f_p_l_feed_pet_play_in_either_case") {
    Rig r;
    r.app.set_speed(3);
    r.app.advance(1000);  // a day passes: every need has fallen
    r.app.set_speed(0);
    auto level = [&](Need n) { return int(r.app.creature().level[int(n)]); };
    int h = level(Need::Hunger), c = level(Need::Closeness), b = level(Need::Boredom);
    handle_key(r.controls, 'F');
    CHECK(level(Need::Hunger) > h);
    handle_key(r.controls, 'p');
    CHECK(level(Need::Closeness) > c);
    handle_key(r.controls, 'L');
    CHECK(level(Need::Boredom) > b);
}

TEST_CASE("m_toggles_the_shape_and_s_and_q_set_flags") {
    Rig r;
    CHECK(r.controls.shape == Shape::Square);
    handle_key(r.controls, 'm');
    CHECK(r.controls.shape == Shape::Round);
    handle_key(r.controls, 'M');
    CHECK(r.controls.shape == Shape::Square);
    CHECK_FALSE(r.controls.save_requested);
    handle_key(r.controls, 's');
    CHECK(r.controls.save_requested);
    CHECK_FALSE(r.controls.quit);
    handle_key(r.controls, 'q');
    CHECK(r.controls.quit);
}

TEST_CASE("escape_quits") {
    Rig r;
    handle_key(r.controls, LV_KEY_ESC);
    CHECK(r.controls.quit);
}

TEST_CASE("unknown_keys_do_nothing") {
    Rig r;
    handle_key(r.controls, 'z');
    handle_key(r.controls, 0);
    handle_key(r.controls, 0xFFFFFFFF);
    CHECK_FALSE(r.controls.quit);
    CHECK(r.app.speed() == 0);
}

TEST_CASE("an_sdl_key_event_reaches_the_handler_through_lvgl") {
    Rig r;
    lv_group_t* g = sim::platform_key_group();
    install_key_handler(g, r.screen, &r.controls);
    SDL_Event ev{};
    ev.type = SDL_TEXTINPUT;
    strcpy(ev.text.text, "4");
    REQUIRE(SDL_PushEvent(&ev) == 1);
    lv_timer_handler();
    CHECK(r.app.speed() == 3);
    lv_group_remove_obj(r.screen);  // leave the shared group clean for the next test
}
