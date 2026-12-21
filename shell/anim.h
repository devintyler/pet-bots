// Which animation to show, and which frame of it. Pure: integer milliseconds only, no LVGL, no clock.
#pragma once
#include <cstdint>
#include "pet/types.h"
#include "sheet.h"

namespace pet {

// The order is the contract: it is the `anim` byte in timeline entries and the name_id in .psheet files
// (tools/sheet_pack.py NAMES must list the same names in the same order).
enum class AnimId : uint8_t { Idle, Happy, Hungry, Sleepy, Asleep, Count };

constexpr uint32_t HAPPY_AFTER_ACTION_MS = 2000;  // feed/pet/play makes it happy for this long
constexpr uint32_t CUE_MS = 4000;                 // a played timeline entry's animation cue lasts this long
constexpr uint16_t LOW_NEED = 250;                // "below 250" of 1000 counts as hungry / sleepy

// Priority: Asleep stage, then a live cue, then a recent action (Happy), then Hunger, then Energy, then Idle.
// `cue_anim` is an AnimId from a timeline entry, -1 for none (an out-of-range value counts as none);
// `cue_age_ms` is how long ago that entry played.
AnimId choose_anim(const Creature& c, uint32_t since_action_ms, int cue_anim, uint32_t cue_age_ms = 0);

struct Player {
    AnimId anim;
    uint32_t elapsed_ms;  // time spent in this animation. Wraps after ~49 days of one animation (one hiccup).
};

// Switches animation. Asking for the one already playing does nothing (so it does not restart every frame).
void set_anim(Player& p, AnimId a);

// Time moves only through here, by however much really passed: a long dt skips frames.
void advance(Player& p, uint32_t dt_ms);

// The sheet's frame index to draw now. An animation the sheet lacks shows frame 0.
uint16_t frame_at(const Sheet& s, const Player& p);

}  // namespace pet
