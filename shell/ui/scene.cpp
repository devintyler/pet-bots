#include "ui/scene.h"
#include <cstring>

namespace pet {

namespace {

constexpr uint32_t THOUGHT_SHOWN_MS = 6000;
constexpr uint32_t THOUGHT_FADE_MS = 1000;

// Layout in pixels of the 480x480 screen. Buttons sit within the round mask's circle (half-width 169 at their
// lower edge); the bars follow the plan (full width = level 1000) so the mask clips them: that is a real finding
// about round screens, not a bug.
constexpr int BUTTON_W = 100, BUTTON_H = 40, BUTTON_GAP = 10, BUTTON_Y = 370;
constexpr int BAR_Y = 420, BAR_H = 6, BAR_STEP = 8;
constexpr int THOUGHT_Y = 28, THOUGHT_W = 400, THOUGHT_H = 20;

constexpr uint32_t BG_COLOUR = 0x203040;  // not black, so the black round mask shows against it
const uint32_t BAR_COLOURS[NEED_COUNT] = {0xF0A030, 0xE8E050, 0x60C0F0, 0xF07090};  // hunger, energy, boredom, closeness
const char* const BUTTON_TEXT[3] = {"Feed", "Pet", "Play"};

// RGB565 -> 8-bit channels by bit replication (so 0x1F becomes 0xFF, not 0xF8).
lv_color32_t from565(uint16_t c, uint8_t alpha) {
    uint8_t r = (c >> 11) & 0x1F, g = (c >> 5) & 0x3F, b = c & 0x1F;
    return lv_color32_make(static_cast<uint8_t>((r << 3) | (r >> 2)), static_cast<uint8_t>((g << 2) | (g >> 4)),
                           static_cast<uint8_t>((b << 3) | (b >> 2)), alpha);
}

void plain(lv_obj_t* o) {  // no border, padding, radius or scrolling: a bare rectangle we position ourselves
    lv_obj_set_style_border_width(o, 0, 0);
    lv_obj_set_style_pad_all(o, 0, 0);
    lv_obj_set_style_radius(o, 0, 0);
    lv_obj_set_scrollbar_mode(o, LV_SCROLLBAR_MODE_OFF);
    lv_obj_remove_flag(o, LV_OBJ_FLAG_SCROLLABLE);
}

}  // namespace

uint8_t thought_opacity(uint32_t age_ms) {
    if (age_ms < THOUGHT_SHOWN_MS) return 255;
    if (age_ms >= THOUGHT_SHOWN_MS + THOUGHT_FADE_MS) return 0;
    return static_cast<uint8_t>(255 * (THOUGHT_SHOWN_MS + THOUGHT_FADE_MS - age_ms) / THOUGHT_FADE_MS);
}

Scene::Scene(lv_obj_t* parent, const Sheet& sheet, SimApp& app) : sheet_(sheet), app_(app) {
    root_ = lv_obj_create(parent);
    plain(root_);
    lv_obj_set_size(root_, W, H);
    lv_obj_set_pos(root_, 0, 0);
    lv_obj_set_style_bg_color(root_, lv_color_hex(BG_COLOUR), 0);
    lv_obj_set_style_bg_opa(root_, LV_OPA_COVER, 0);

    // The creature: an 8-bit indexed canvas holding the current frame already enlarged by ZOOM. Enlarging it
    // ourselves (every pixel becomes a ZOOM x ZOOM block) keeps edges hard; LVGL's image scaling would smooth them.
    const int cw = sheet.w * ZOOM, ch = sheet.h * ZOOM;
    buf_ = lv_draw_buf_create(cw, ch, LV_COLOR_FORMAT_I8, 0);
    canvas_ = lv_canvas_create(root_);
    lv_canvas_set_draw_buf(canvas_, buf_);
    for (int i = 0; i < 256; i++)
        lv_canvas_set_palette(canvas_, i, i < sheet.palette_size ? from565(sheet.palette[i], i == 0 ? 0 : 255) : lv_color32_make(0, 0, 0, 0));
    // Whole logical pixels only: the position is a multiple of ZOOM.
    lv_obj_set_pos(canvas_, ((W - cw) / 2 / ZOOM) * ZOOM, ((H - ch) / 2 / ZOOM) * ZOOM);
    lv_obj_add_flag(canvas_, LV_OBJ_FLAG_CLICKABLE);

    thought_ = lv_label_create(root_);
    // A fixed one-line box that clips. (DOTS mode rewrote the stored text as "..." when tried: CLIP leaves it intact.)
    lv_obj_set_size(thought_, THOUGHT_W, THOUGHT_H);
    lv_obj_set_pos(thought_, (W - THOUGHT_W) / 2, THOUGHT_Y);
    lv_label_set_long_mode(thought_, LV_LABEL_LONG_MODE_CLIP);
    lv_obj_set_style_text_align(thought_, LV_TEXT_ALIGN_CENTER, 0);
    lv_obj_set_style_text_color(thought_, lv_color_white(), 0);
    lv_obj_set_style_text_opa(thought_, 0, 0);
    lv_label_set_text(thought_, "");

    for (int i = 0; i < NEED_COUNT; i++) {
        bars_[i] = lv_obj_create(root_);
        plain(bars_[i]);
        lv_obj_set_pos(bars_[i], 0, BAR_Y + i * BAR_STEP);
        lv_obj_set_size(bars_[i], 0, BAR_H);
        lv_obj_set_style_bg_color(bars_[i], lv_color_hex(BAR_COLOURS[i]), 0);
        lv_obj_set_style_bg_opa(bars_[i], LV_OPA_COVER, 0);
    }

    const int x0 = (W - (3 * BUTTON_W + 2 * BUTTON_GAP)) / 2;
    for (int i = 0; i < 3; i++) {
        buttons_[i] = lv_button_create(root_);
        lv_obj_set_size(buttons_[i], BUTTON_W, BUTTON_H);
        lv_obj_set_pos(buttons_[i], x0 + i * (BUTTON_W + BUTTON_GAP), BUTTON_Y);
        lv_obj_t* label = lv_label_create(buttons_[i]);
        lv_label_set_text(label, BUTTON_TEXT[i]);
        lv_obj_center(label);
        ctx_[i] = {this, static_cast<Action>(i)};  // Action order Feed, Pet, Play matches the button order
        lv_obj_add_event_cb(buttons_[i], on_click, LV_EVENT_CLICKED, &ctx_[i]);
    }
    ctx_[3] = {this, Action::Pet};
    lv_obj_add_event_cb(canvas_, on_click, LV_EVENT_CLICKED, &ctx_[3]);

    // The round mask: a huge circle whose transparent middle is exactly the inscribed circle of the screen and
    // whose thick black border covers everything outside it, corners included (radius 342 > the corner distance
    // of 339.4). Created last so it draws over everything.
    mask_ = lv_obj_create(root_);
    plain(mask_);
    const int outer = 342, inner = W / 2;
    lv_obj_set_size(mask_, outer * 2, outer * 2);
    lv_obj_align(mask_, LV_ALIGN_CENTER, 0, 0);
    lv_obj_set_style_radius(mask_, LV_RADIUS_CIRCLE, 0);
    lv_obj_set_style_bg_opa(mask_, LV_OPA_TRANSP, 0);
    lv_obj_set_style_border_width(mask_, outer - inner, 0);
    lv_obj_set_style_border_color(mask_, lv_color_black(), 0);
    lv_obj_set_style_border_opa(mask_, LV_OPA_COVER, 0);
    lv_obj_remove_flag(mask_, LV_OBJ_FLAG_CLICKABLE);
    lv_obj_add_flag(mask_, LV_OBJ_FLAG_HIDDEN);

    update(0);
}

Scene::~Scene() {
    lv_obj_delete(root_);  // takes every child with it
    lv_draw_buf_destroy(buf_);
}

void Scene::on_click(lv_event_t* e) {
    auto* ctx = static_cast<ActionCtx*>(lv_event_get_user_data(e));
    ctx->scene->app_.press(ctx->action);
}

void Scene::set_shape(Shape s) {
    if (s == Shape::Round) lv_obj_remove_flag(mask_, LV_OBJ_FLAG_HIDDEN);
    else lv_obj_add_flag(mask_, LV_OBJ_FLAG_HIDDEN);
}

int Scene::bar_width(Need n) const {
    lv_obj_t* bar = bars_[static_cast<int>(n)];
    lv_obj_update_layout(bar);
    return lv_obj_get_width(bar);
}

const char* Scene::thought_text() const { return lv_label_get_text(thought_); }

namespace {
// Saturating add, so a long-idle scene never wraps its ages back to "just now".
uint32_t sat_add(uint32_t a, uint32_t b) { return a > UINT32_MAX - b ? UINT32_MAX : a + b; }
}  // namespace

void Scene::update(uint32_t dt_ms) {
    advance(player_, dt_ms);
    thought_age_ms_ = sat_add(thought_age_ms_, dt_ms);
    cue_age_ms_ = sat_add(cue_age_ms_, dt_ms);

    // The next thought appears once the current one has faded out. Thoughts wait in the app's queue meanwhile.
    if (thought_age_ms_ >= THOUGHT_SHOWN_MS + THOUGHT_FADE_MS) {
        char text[ENTRY_TEXT_BYTES];
        int cue;
        if (app_.pop_thought(text, sizeof text, &cue)) {
            lv_label_set_text(thought_, text);
            thought_age_ms_ = 0;
            cue_anim_ = cue;  // the entry's animation plays for CUE_MS whatever the needs say
            cue_age_ms_ = 0;
        }
    }
    lv_obj_set_style_text_opa(thought_, thought_opacity(thought_age_ms_), 0);

    const Creature& c = app_.creature();
    set_anim(player_, choose_anim(c, app_.since_action_ms(), cue_anim_, cue_age_ms_));
    uint16_t f = frame_at(sheet_, player_);
    if (!drawn_ || f != frame_) draw_frame(f);

    for (int i = 0; i < NEED_COUNT; i++) {
        int level = c.level[i] > LEVEL_MAX ? LEVEL_MAX : c.level[i];
        lv_obj_set_width(bars_[i], level * W / LEVEL_MAX);  // 0 at level 0: an empty bar, no underflow
    }
}

void Scene::draw_frame(uint16_t frame) {
    frame_ = frame;
    drawn_ = true;
    const int w = sheet_.w, h = sheet_.h;
    const uint8_t* src = sheet_.pixels + static_cast<size_t>(frame) * w * h;
    for (int y = 0; y < h; y++) {
        // Build the first of ZOOM identical canvas rows by repeating each pixel ZOOM times, then copy it down.
        auto* row = static_cast<uint8_t*>(lv_draw_buf_goto_xy(buf_, 0, y * ZOOM));
        for (int x = 0; x < w; x++) memset(row + x * ZOOM, src[y * w + x], ZOOM);
        for (int k = 1; k < ZOOM; k++)
            memcpy(lv_draw_buf_goto_xy(buf_, 0, y * ZOOM + k), row, static_cast<size_t>(w) * ZOOM);
    }
    lv_obj_invalidate(canvas_);
}

}  // namespace pet
