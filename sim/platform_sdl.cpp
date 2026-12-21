#include "platform.h"
#include <SDL2/SDL.h>
#include <cstdio>
#include <cstdlib>

namespace sim {

static uint32_t tick_cb() { return SDL_GetTicks(); }
static lv_display_t* g_disp = nullptr;
static lv_group_t* g_group = nullptr;

lv_display_t* platform_init(int w, int h, bool headless) {
    // Must be set before SDL starts. "dummy" draws into memory only, so snapshots and CI work without a display.
    if (headless) setenv("SDL_VIDEODRIVER", "dummy", 1);
    // LVGL ignores a failing SDL_Init and carries on with no window at all, which would look like a working run.
    // Starting the video system ourselves first lets us say so and stop.
    if (SDL_Init(SDL_INIT_VIDEO) != 0) {
        fprintf(stderr, "cannot open a window: %s (use --headless to run without a display)\n", SDL_GetError());
        return nullptr;
    }
    lv_init();
    lv_tick_set_cb(tick_cb);
    g_disp = lv_sdl_window_create(w, h);
    lv_sdl_window_set_title(g_disp, "pet_sim");
    lv_sdl_mouse_create();
    lv_indev_t* kb = lv_sdl_keyboard_create();
    g_group = lv_group_create();
    lv_indev_set_group(kb, g_group);
    return g_disp;
}

lv_group_t* platform_key_group() { return g_group; }

void platform_set_title(const char* title) {
    if (g_disp && lv_display_get_default() == g_disp) lv_sdl_window_set_title(g_disp, title);
}

// LVGL deletes the display when the window is closed, so "no default display" means "quit".
bool platform_alive() { return lv_display_get_default() != nullptr; }

uint32_t platform_now_ms() { return SDL_GetTicks(); }

void platform_delay_ms(uint32_t ms) { SDL_Delay(ms); }

}  // namespace sim
