// SDL platform glue: window, mouse, keyboard, clock. Everything SDL-specific stays in platform_sdl.cpp.
#pragma once
#include <cstdint>
#include "lvgl.h"

namespace sim {

// Creates the LVGL display (w x h pixels). `headless` selects SDL's dummy video driver so it runs with DISPLAY unset.
// Returns nullptr (after printing why) if no window can be opened.
lv_display_t* platform_init(int w, int h, bool headless);

// The focus group the keyboard feeds (not LVGL's default group, so buttons do not start grabbing Tab/arrows).
lv_group_t* platform_key_group();

void platform_set_title(const char* title);

// False once the window was closed.
bool platform_alive();

// Milliseconds since startup, from SDL's clock (the same clock LVGL's ticks use).
uint32_t platform_now_ms();

void platform_delay_ms(uint32_t ms);

}  // namespace sim
