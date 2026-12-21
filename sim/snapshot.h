// Reading the screen back: used by the headless tests and by `--snapshot out.png`.
#pragma once
#include <cstdint>
#include <vector>
#include "lvgl.h"

struct Pixels {
    int w = 0, h = 0;
    std::vector<uint8_t> rgb;  // w * h * 3, row by row
    int at(int x, int y, int ch) const { return rgb[(static_cast<size_t>(y) * w + x) * 3 + ch]; }
};

// Renders `obj` (normally the active screen) with its children through LVGL's snapshot call. False on failure.
bool snapshot_rgb(lv_obj_t* obj, Pixels& out);

// Writes a 24-bit RGB PNG (stored/uncompressed deflate: no zlib needed, and these files are small anyway).
bool write_png(const char* path, const Pixels& p);

bool snapshot_png(lv_obj_t* obj, const char* path);
