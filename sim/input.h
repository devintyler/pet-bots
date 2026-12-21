// Keyboard controls: F/P/L feed, pet, play; 1-4 speed; M mask; S save now; Q or Esc quit.
#pragma once
#include <cstdint>
#include "lvgl.h"
#include "app.h"
#include "ui/scene.h"

struct Controls {
    pet::SimApp* app = nullptr;
    pet::Scene* scene = nullptr;
    pet::Shape shape = pet::Shape::Square;  // what the mask is showing; M flips it
    bool quit = false;
    bool save_requested = false;  // main does the saving (it knows the path)
};

// Acts on one key as LVGL reports it (ASCII for letters and digits, LV_KEY_ESC for Esc). Unknown keys do nothing.
void handle_key(Controls& c, uint32_t key);

// Routes LVGL key events on `screen` to handle_key. `group` is the keyboard's focus group; the screen joins it.
void install_key_handler(lv_group_t* group, lv_obj_t* screen, Controls* c);
