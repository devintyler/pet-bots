#include "anim.h"

namespace pet {

AnimId choose_anim(const Creature& c, uint32_t since_action_ms, int cue_anim, uint32_t cue_age_ms) {
    if (c.stage == Stage::Asleep) return AnimId::Asleep;
    if (cue_anim >= 0 && cue_anim < static_cast<int>(AnimId::Count) && cue_age_ms < CUE_MS)
        return static_cast<AnimId>(cue_anim);
    if (since_action_ms < HAPPY_AFTER_ACTION_MS) return AnimId::Happy;
    if (c.level[static_cast<int>(Need::Hunger)] < LOW_NEED) return AnimId::Hungry;
    if (c.level[static_cast<int>(Need::Energy)] < LOW_NEED) return AnimId::Sleepy;
    return AnimId::Idle;
}

void set_anim(Player& p, AnimId a) {
    if (p.anim == a) return;
    p.anim = a;
    p.elapsed_ms = 0;
}

void advance(Player& p, uint32_t dt_ms) { p.elapsed_ms += dt_ms; }

uint16_t frame_at(const Sheet& s, const Player& p) {
    const SheetAnim* a = find_anim(s, static_cast<uint8_t>(p.anim));
    if (a == nullptr) return 0;
    // Frame number from total elapsed time (elapsed * fps / 1000), not by adding up per-frame steps, so
    // many small advances and one big one land on the same frame: no drift, and a long dt just skips frames.
    uint64_t n = static_cast<uint64_t>(p.elapsed_ms) * a->fps / 1000;
    uint64_t slot = a->loop ? n % a->length : (n < a->length ? n : a->length - 1u);
    return a->frames[slot];
}

}  // namespace pet
