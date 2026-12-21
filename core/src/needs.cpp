#include "pet/needs.h"
#include "pet/config.h"

namespace pet {

namespace {

uint16_t add_clamped(uint16_t level, uint16_t gain) {
    uint32_t sum = uint32_t(level) + gain;
    return sum > LEVEL_MAX ? LEVEL_MAX : uint16_t(sum);
}

uint16_t sub_clamped(uint16_t level, uint64_t loss) {
    return loss >= level ? 0 : uint16_t(level - loss);
}

// Decay every need over `seconds` at `percent` of the normal rate.
void decay(Creature& c, uint64_t seconds, uint64_t percent) {
    for (int i = 0; i < NEED_COUNT; i++) {
        // 64-bit so a gap of years cannot overflow.
        uint64_t total = c.frac[i] + seconds * DECAY_PER_HOUR[i] * percent;
        c.level[i] = sub_clamped(c.level[i], total / DECAY_SCALE);
        c.frac[i] = uint32_t(total % DECAY_SCALE);
        if (c.level[i] == 0) c.frac[i] = 0;  // nothing left to lose; do not bank a debt
    }
}

}  // namespace

Creature make_creature(Seconds now) {
    Creature c{};
    for (int i = 0; i < NEED_COUNT; i++) c.level[i] = LEVEL_MAX;
    c.stage = Stage::Active;
    c.last_tick = now;
    c.last_touch = now;
    return c;
}

void tick(Creature& c, Seconds now) {
    if (now < c.last_tick) {  // the clock went backwards (RTC reset): never decay, just resync
        // Keep the idle time the creature had, so a clock glitch neither wakes a sleeping creature nor
        // makes an active one look neglected. (If `now` is too small to hold that idle time, use all of it.)
        uint64_t idle = c.last_tick > c.last_touch ? uint64_t(c.last_tick) - c.last_touch : 0;
        c.last_touch = now >= idle ? Seconds(now - idle) : 0;
        c.last_tick = now;
        return;
    }
    // The creature's life since the last touch has three phases. Each is integrated as one segment (no
    // per-second loop), so a gap of months costs the same as a gap of a minute.
    uint64_t from = c.last_tick, to = now;
    uint64_t drowsy_at = uint64_t(c.last_touch) + DROWSY_AFTER_S;
    uint64_t asleep_at = uint64_t(c.last_touch) + ASLEEP_AFTER_S;

    uint64_t active_end = to < drowsy_at ? to : drowsy_at;  // [from, drowsy_at): full rate
    if (active_end > from) decay(c, active_end - from, 100);

    uint64_t drowsy_start = from > drowsy_at ? from : drowsy_at;  // [drowsy_at, asleep_at): reduced rate
    uint64_t drowsy_end = to < asleep_at ? to : asleep_at;
    if (drowsy_end > drowsy_start) decay(c, drowsy_end - drowsy_start, DROWSY_RATE_PERCENT);
    // From asleep_at on: decay is frozen, nothing to do.

    c.last_tick = now;
    uint64_t idle = now > c.last_touch ? uint64_t(now) - c.last_touch : 0;  // touch 'in the future': no idle time
    c.stage = idle >= ASLEEP_AFTER_S ? Stage::Asleep : idle >= DROWSY_AFTER_S ? Stage::Drowsy : Stage::Active;
}

void act(Creature& c, Action a, Seconds now) {
    tick(c, now);
    if (c.stage == Stage::Asleep) {  // remember the sleep this touch ends (see Creature::asleep_from)
        uint64_t from = uint64_t(c.last_touch) + ASLEEP_AFTER_S;
        c.asleep_from = from > now ? now : Seconds(from);
        c.asleep_to = now;
    }
    auto& lvl = c.level;
    switch (a) {
        case Action::Feed:
            lvl[int(Need::Hunger)] = add_clamped(lvl[int(Need::Hunger)], FEED_GAIN);
            break;
        case Action::Pet:
            lvl[int(Need::Closeness)] = add_clamped(lvl[int(Need::Closeness)], PET_GAIN);
            break;
        case Action::Play:
            lvl[int(Need::Boredom)] = add_clamped(lvl[int(Need::Boredom)], PLAY_BOREDOM_GAIN);
            lvl[int(Need::Energy)] = sub_clamped(lvl[int(Need::Energy)], PLAY_ENERGY_COST);
            break;
    }
    c.last_touch = now;
    c.stage = Stage::Active;
}

}  // namespace pet
