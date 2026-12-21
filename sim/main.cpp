// pet_sim entry point. All per-frame work is in frame(); main only loops over it (the web build will hand
// frame() to the browser instead, so frame() must never block or sleep).
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <filesystem>
#include <string>
#include <vector>
#include "app.h"
#include "demo_timeline.h"
#include "frame_stats.h"
#include "input.h"
#include "platform.h"
#include "snapshot.h"
#include "ui/scene.h"
#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#endif

namespace fs = std::filesystem;

namespace {

constexpr int WINDOW = 480;  // 120 logical pixels at 4x zoom
#ifdef __EMSCRIPTEN__
constexpr uint32_t STATS_EVERY_MS = 1000;  // the page shows these numbers, so refresh them often
#else
constexpr uint32_t STATS_EVERY_MS = 5000;
#endif

struct Options {
    bool probe = false;
    bool headless = false;
    bool fresh = false;  // a throwaway run: ignore the saved state, and do not save at exit
    int frames = 0;      // 0 = run until the window is closed or the owner quits
    pet::Shape shape = pet::Shape::Square;
    std::string sheet = std::string(PET_ART_DIR) + "/placeholder/blob.psheet";
    std::string state;     // set in main(): default ~/.local/state/pet-bots/state.bin
    std::string snapshot;  // write a PNG of the screen after the last frame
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
Controls g_controls;
bool g_autosave = false;
uint32_t g_last_ms = 0;
uint32_t g_title_ms = 0;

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

std::string default_state_path() {
    const char* xdg = getenv("XDG_STATE_HOME");
    const char* home = getenv("HOME");
    std::string base = (xdg && *xdg) ? xdg : (home ? std::string(home) + "/.local/state" : ".");
    return base + "/pet-bots/state.bin";
}

// Saves to the state path, making its folder first.
bool save_state() {
    std::error_code ec;
    fs::create_directories(fs::path(g_opt.state).parent_path(), ec);
    if (!g_app->save(g_opt.state.c_str())) {
        fprintf(stderr, "could not save state to %s\n", g_opt.state.c_str());
        return false;
    }
    fprintf(stderr, "saved state to %s\n", g_opt.state.c_str());
    return true;
}

// Loads the saved state if there is a valid one; otherwise starts a new creature with the demo timeline.
void start_creature() {
    g_app = new pet::SimApp(static_cast<uint32_t>(time(nullptr)));  // the sim clock starts at real now
    g_autosave = !g_opt.fresh;
    if (!g_opt.fresh && fs::exists(g_opt.state)) {
        if (g_app->load(g_opt.state.c_str())) {
            fprintf(stderr, "loaded state from %s\n", g_opt.state.c_str());
            return;
        }
        // Never overwrite a file we could not read: move it aside so the owner (or I) can look at it.
        std::string aside = g_opt.state + ".damaged";
        std::error_code ec;
        fs::rename(g_opt.state, aside, ec);
        fprintf(stderr, "state file %s is damaged: %s, starting fresh\n", g_opt.state.c_str(),
                ec ? "could NOT move it aside (autosave off)" : ("moved to " + aside).c_str());
        if (ec) g_autosave = false;
    }
    std::vector<pet::Entry> demo;
    if (load_demo_timeline(std::string(PET_SIM_DIR) + "/demo_timeline.json", g_app->now(), demo))
        g_app->load_timeline(demo.data(), demo.size());
    else
        fprintf(stderr, "demo timeline not loaded (continuing without it)\n");
}

bool sim_setup() {
    if (!read_file(g_opt.sheet, g_sheet_bytes) ||
        pet::parse_sheet(g_sheet_bytes.data(), g_sheet_bytes.size(), g_sheet) != pet::SheetStatus::Ok) {
        fprintf(stderr, "cannot load sprite sheet %s\n", g_opt.sheet.c_str());
        return false;
    }
    start_creature();
    g_scene = new pet::Scene(lv_screen_active(), g_sheet, *g_app);
    g_scene->set_shape(g_opt.shape);
    g_controls = Controls{g_app, g_scene, g_opt.shape};
    install_key_handler(sim::platform_key_group(), lv_screen_active(), &g_controls);
    return true;
}

// The window title doubles as a status line: speed, mask shape and the simulated date and time.
void update_title() {
    time_t t = g_app->now();
    char when[32];
    strftime(when, sizeof when, "%Y-%m-%d %H:%M", gmtime(&t));
    char title[96];
    snprintf(title, sizeof title, "pet_sim | %ux | %s | %s UTC", pet::SPEEDS[g_app->speed()],
             g_controls.shape == pet::Shape::Round ? "round" : "square", when);
    sim::platform_set_title(title);
}

// One frame: returns false when the program should quit.
bool frame(uint32_t now_ms) {
    if (!sim::platform_alive()) return false;
    uint32_t dt = now_ms - g_last_ms;  // unsigned: right even when the 32-bit clock wraps
    g_last_ms = now_ms;
    if (g_opt.probe) {
        int span = WINDOW - 40;
        int pos = static_cast<int>(g_frame % (2 * span));
        if (pos > span) pos = 2 * span - pos;  // bounce
        lv_obj_set_pos(g_square, pos, pos / 2);
    } else {
        g_app->advance(dt);
        g_scene->update(dt);
        g_title_ms += dt;
        if (g_title_ms >= 1000) { g_title_ms = 0; update_title(); }
    }
    lv_timer_handler();  // also delivers the keyboard and mouse events (they act on g_app / g_scene)
    if (!g_opt.probe && g_controls.save_requested) {
        g_controls.save_requested = false;
        save_state();
    }
    g_frame++;
    if (!g_opt.probe && g_controls.quit) return false;
    return g_opt.frames == 0 || g_frame < static_cast<uint32_t>(g_opt.frames);
}

bool parse(int argc, char** argv, Options& o) {
    for (int i = 1; i < argc; i++) {
        const char* a = argv[i];
        bool has_value = i + 1 < argc;
        if (!strcmp(a, "--probe")) o.probe = true;
        else if (!strcmp(a, "--headless")) o.headless = true;
        else if (!strcmp(a, "--fresh")) o.fresh = true;
        else if (!strcmp(a, "--frames") && has_value) o.frames = atoi(argv[++i]);
        else if (!strcmp(a, "--state") && has_value) o.state = argv[++i];
        else if (!strcmp(a, "--snapshot") && has_value) o.snapshot = argv[++i];
        else if (!strcmp(a, "--sheet") && has_value) o.sheet = argv[++i];
        else if (!strcmp(a, "--shape") && has_value) {
            const char* v = argv[++i];
            if (!strcmp(v, "round")) o.shape = pet::Shape::Round;
            else if (!strcmp(v, "square")) o.shape = pet::Shape::Square;
            else { fprintf(stderr, "--shape wants round or square\n"); return false; }
        }
        else { fprintf(stderr, "unknown or incomplete argument: %s\n", a); return false; }
    }
    return true;
}

void print_stats() { printf("frames=%u min=%u avg=%u p99=%u\n", g_frame, g_stats.min_us(), g_stats.avg_us(), g_stats.p99_us()); fflush(stdout); }

// One iteration of the outer loop: time one frame(), keep the stats. Returns false to quit.
bool tick() {
    static uint32_t last_print_ms = g_last_ms;
    auto t0 = std::chrono::steady_clock::now();
    uint32_t now_ms = sim::platform_now_ms();
    bool go = frame(now_ms);
    auto us = static_cast<uint32_t>(std::chrono::duration_cast<std::chrono::microseconds>(std::chrono::steady_clock::now() - t0).count());
    g_stats.add(us);
    if (!go) return false;
    if (now_ms - last_print_ms >= STATS_EVERY_MS) { last_print_ms = now_ms; print_stats(); }
#ifndef __EMSCRIPTEN__
    // Pace to ~60 fps outside frame() (the measured time is the work only, not the wait). In the browser,
    // requestAnimationFrame does the pacing.
    constexpr uint32_t FRAME_BUDGET_US = 16667;
    if (!g_opt.headless && us < FRAME_BUDGET_US) sim::platform_delay_ms((FRAME_BUDGET_US - us) / 1000);
#endif
    return true;
}

// Ends the run: optional snapshot, autosave, final stats. Returns the exit code.
int finish() {
    int rc = 0;
    if (!g_opt.snapshot.empty() && !snapshot_png(lv_screen_active(), g_opt.snapshot.c_str())) {
        fprintf(stderr, "could not write snapshot %s\n", g_opt.snapshot.c_str());
        rc = 1;
    }
    if (!g_opt.probe && g_autosave && !save_state()) rc = 1;
    print_stats();
    return rc;
}

#ifdef __EMSCRIPTEN__
void web_tick() {
    if (!tick()) {
        emscripten_cancel_main_loop();
        finish();
    }
}
#endif

}  // namespace

int main(int argc, char** argv) {
    if (!parse(argc, argv, g_opt)) return 2;
#ifdef __EMSCRIPTEN__
    g_opt.fresh = true;  // v1: no saved state in the browser (docs/simulator.md): every page load is a new creature
#endif
    if (g_opt.state.empty()) g_opt.state = default_state_path();
    sim::platform_init(WINDOW, WINDOW, g_opt.headless);
    if (g_opt.probe) probe_setup();
    else if (!sim_setup()) return 1;
    g_last_ms = sim::platform_now_ms();

#ifdef __EMSCRIPTEN__
    emscripten_set_main_loop(web_tick, 0, 1);  // 0 = once per browser animation frame; never returns
    return 0;
#else
    while (tick()) {}
    return finish();
#endif
}
