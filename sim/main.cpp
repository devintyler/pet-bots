// pet_sim entry point. All per-frame work is in frame(); main only loops over it (the web build will hand
// frame() to the browser instead, so frame() must never block or sleep).
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include "frame_stats.h"
#include "platform.h"

namespace {

constexpr int WINDOW = 480;  // 120 logical pixels at 4x zoom

struct Options {
    bool probe = false;
    bool headless = false;
    int frames = 0;  // 0 = run until the window is closed
};

Options g_opt;
FrameStats g_stats;
uint32_t g_frame = 0;
lv_obj_t* g_square = nullptr;

// The probe: a square that moves one whole pixel per frame, so every frame invalidates something to draw.
void probe_setup() {
    lv_obj_t* scr = lv_screen_active();
    lv_obj_set_style_bg_color(scr, lv_color_black(), 0);
    g_square = lv_obj_create(scr);
    lv_obj_set_size(g_square, 40, 40);
    lv_obj_set_style_radius(g_square, 0, 0);
    lv_obj_set_style_bg_color(g_square, lv_color_make(255, 200, 40), 0);
    lv_obj_set_style_border_width(g_square, 0, 0);
}

// One frame: returns false when the program should quit.
bool frame(uint32_t /*now_ms*/) {
    if (!sim::platform_alive()) return false;
    if (g_opt.probe) {
        int span = WINDOW - 40;
        int pos = static_cast<int>(g_frame % (2 * span));
        if (pos > span) pos = 2 * span - pos;  // bounce
        lv_obj_set_pos(g_square, pos, pos / 2);
    }
    lv_timer_handler();
    g_frame++;
    return g_opt.frames == 0 || g_frame < static_cast<uint32_t>(g_opt.frames);
}

bool parse(int argc, char** argv, Options& o) {
    for (int i = 1; i < argc; i++) {
        if (!strcmp(argv[i], "--probe")) o.probe = true;
        else if (!strcmp(argv[i], "--headless")) o.headless = true;
        else if (!strcmp(argv[i], "--frames") && i + 1 < argc) o.frames = atoi(argv[++i]);
        else if (!strcmp(argv[i], "--shape") && i + 1 < argc) i++;  // wired up in the scene task
        else { fprintf(stderr, "unknown argument: %s\n", argv[i]); return false; }
    }
    return true;
}

}  // namespace

int main(int argc, char** argv) {
    if (!parse(argc, argv, g_opt)) return 2;
    if (!g_opt.probe) { fprintf(stderr, "nothing to run yet: use --probe\n"); return 2; }
    sim::platform_init(WINDOW, WINDOW, g_opt.headless);
    probe_setup();

    constexpr uint32_t FRAME_BUDGET_US = 16667;  // ~60 fps
    for (;;) {
        auto t0 = std::chrono::steady_clock::now();
        bool go = frame(sim::platform_now_ms());
        auto us = std::chrono::duration_cast<std::chrono::microseconds>(std::chrono::steady_clock::now() - t0).count();
        g_stats.add(static_cast<uint32_t>(us));
        if (!go) break;
        // Pace to ~60 fps outside frame() (the measured time is the work only, not the wait).
        if (!g_opt.headless && static_cast<uint32_t>(us) < FRAME_BUDGET_US)
            sim::platform_delay_ms((FRAME_BUDGET_US - static_cast<uint32_t>(us)) / 1000);
    }
    printf("frames=%u min=%u avg=%u p99=%u\n", g_frame, g_stats.min_us(), g_stats.avg_us(), g_stats.p99_us());
    return 0;
}
