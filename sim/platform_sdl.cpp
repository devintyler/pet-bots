#include "platform.h"
#include <SDL2/SDL.h>
#include <cstdlib>

namespace sim {

static uint32_t tick_cb() { return SDL_GetTicks(); }

lv_display_t* platform_init(int w, int h, bool headless) {
    // Must be set before SDL starts. "dummy" draws into memory only, so snapshots and CI work without a display.
    if (headless) setenv("SDL_VIDEODRIVER", "dummy", 1);
    lv_init();
    lv_tick_set_cb(tick_cb);
    lv_display_t* disp = lv_sdl_window_create(w, h);
    lv_sdl_window_set_title(disp, "pet_sim");
    lv_sdl_mouse_create();
    lv_sdl_keyboard_create();
    return disp;
}

// LVGL deletes the display when the window is closed, so "no default display" means "quit".
bool platform_alive() { return lv_display_get_default() != nullptr; }

uint32_t platform_now_ms() { return SDL_GetTicks(); }

void platform_delay_ms(uint32_t ms) { SDL_Delay(ms); }

}  // namespace sim
