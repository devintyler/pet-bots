// The LVGL scene: creature sprite, four need bars, three buttons, one line of thought text, and a round mask.
// It is the only part of the UI the firmware will share with the simulator, so it knows nothing about SDL:
// it talks to the world through a SimApp (state in, button presses out) and draws with LVGL's integer API.
#pragma once
#include <cstdint>
#include "lvgl.h"
#include "anim.h"
#include "app.h"
#include "sheet.h"

namespace pet {

enum class Shape : uint8_t { Square, Round };

// How opaque the thought line is `age_ms` after it appeared: full for 6 s, then a 1 s fade to nothing.
uint8_t thought_opacity(uint32_t age_ms);

class Scene {
public:
    // Layout constants. The logical screen is 120x120; art is drawn at ZOOM whole-number times that size.
    static constexpr int ZOOM = 4;
    static constexpr int W = 120 * ZOOM, H = 120 * ZOOM;

    // `parent` is normally the screen; `sheet` (and the buffer it points into) and `app` must outlive the Scene.
    Scene(lv_obj_t* parent, const Sheet& sheet, SimApp& app);
    ~Scene();
    Scene(const Scene&) = delete;
    Scene& operator=(const Scene&) = delete;

    // `dt_ms` of real time passed since the last call: advances the animation, takes the next thought from
    // the app when it is time, and redraws what changed.
    void update(uint32_t dt_ms);

    // Only toggles the mask. The animation is untouched, so switching shape mid-animation does not restart it.
    void set_shape(Shape s);

    // Read-only views, for tests.
    AnimId current_anim() const { return player_.anim; }
    uint16_t current_frame() const { return frame_; }
    uint32_t player_elapsed_ms() const { return player_.elapsed_ms; }
    int bar_width(Need n) const;
    const char* thought_text() const;
    uint8_t thought_opacity_now() const { return thought_opacity(thought_age_ms_); }
    lv_obj_t* button(Action a) const { return buttons_[static_cast<int>(a)]; }
    lv_obj_t* creature_obj() const { return canvas_; }

private:
    struct ActionCtx {
        Scene* scene;
        Action action;
    };
    static void on_click(lv_event_t* e);
    void draw_frame(uint16_t frame);

    const Sheet& sheet_;
    SimApp& app_;
    Player player_{AnimId::Idle, 0};
    uint16_t frame_ = 0;
    bool drawn_ = false;

    uint32_t thought_age_ms_ = UINT32_MAX / 2;  // "long ago": nothing is showing yet
    int cue_anim_ = -1;
    uint32_t cue_age_ms_ = UINT32_MAX / 2;

    lv_obj_t* root_;
    lv_obj_t* canvas_;
    lv_obj_t* thought_;
    lv_obj_t* bars_[NEED_COUNT];
    lv_obj_t* buttons_[3];
    lv_obj_t* mask_;
    lv_draw_buf_t* buf_;
    ActionCtx ctx_[4];  // Feed, Pet, Play, and a click on the creature (= Pet)
};

}  // namespace pet
