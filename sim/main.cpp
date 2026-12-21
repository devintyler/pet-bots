// pet_sim entry point. All per-frame work is in frame(); main only loops over it (the web build will hand
// frame() to the browser instead, so frame() must never block or sleep).
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <string>
#include <vector>
#include "app.h"
#include "frame_stats.h"
#include "platform.h"
#include "ui/scene.h"

namespace {

constexpr int WINDOW = 480;  // 120 logical pixels at 4x zoom

struct Options {
    bool probe = false;
    bool headless = false;
    int frames = 0;  // 0 = run until the window is closed
    pet::Shape shape = pet::Shape::Square;
    std::string sheet = std::string(PET_ART_DIR) + "/placeholder/blob.psheet";
};

Options g_opt;
FrameStats g_stats;
uint32_t g_frame = 0;
lv_obj_t* g_square = nullptr;

// The simulator proper. The sheet bytes must outlive the Sheet (it points into them).
std::vector<uint8_t> g_sheet_bytes;
pet::Sheet g_sheet;
pet::SimApp* g_app = nullptr;
pet::Scene* g_scene = nullptr;
uint32_t g_last_ms = 0;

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

bool read_file(const std::string& path, std::vector<uint8_t>& out) {
    FILE* f = fopen(path.c_str(), "rb");
    if (!f) return false;
    uint8_t buf[4096];
    size_t n;
    while ((n = fread(buf, 1, sizeof buf, f)) > 0) out.insert(out.end(), buf, buf + n);
    fclose(f);
    return true;
}

bool sim_setup() {
    if (!read_file(g_opt.sheet, g_sheet_bytes) ||
        pet::parse_sheet(g_sheet_bytes.data(), g_sheet_bytes.size(), g_sheet) != pet::SheetStatus::Ok) {
        fprintf(stderr, "cannot load sprite sheet %s\n", g_opt.sheet.c_str());
        return false;
    }
    g_app = new pet::SimApp(static_cast<uint32_t>(time(nullptr)));  // the sim clock starts at real now
    g_scene = new pet::Scene(lv_screen_active(), g_sheet, *g_app);
    g_scene->set_shape(g_opt.shape);
    return true;
}

// One frame: returns false when the program should quit.
bool frame(uint32_t now_ms) {
    if (!sim::platform_alive()) return false;
    uint32_t dt = now_ms - g_last_ms;  // unsigned: right even when the 32-bit clock wraps
    g_last_ms = now_ms;
    if (!g_opt.probe) {
        g_app->advance(dt);
        g_scene->update(dt);
    }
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
        else if (!strcmp(argv[i], "--shape") && i + 1 < argc) {
            const char* v = argv[++i];
            if (!strcmp(v, "round")) o.shape = pet::Shape::Round;
            else if (!strcmp(v, "square")) o.shape = pet::Shape::Square;
            else { fprintf(stderr, "--shape wants round or square\n"); return false; }
        }
        else if (!strcmp(argv[i], "--sheet") && i + 1 < argc) o.sheet = argv[++i];
        else { fprintf(stderr, "unknown argument: %s\n", argv[i]); return false; }
    }
    return true;
}

}  // namespace

int main(int argc, char** argv) {
    if (!parse(argc, argv, g_opt)) return 2;
    sim::platform_init(WINDOW, WINDOW, g_opt.headless);
    if (g_opt.probe) probe_setup();
    else if (!sim_setup()) return 1;
    g_last_ms = sim::platform_now_ms();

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
