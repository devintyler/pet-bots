#include "pet/needs.h"
#include "pet/config.h"

namespace pet {

namespace {

// frac is kept in units of 1/(3600*100) level, so an hourly rate times a percentage can be added directly.
constexpr uint64_t DECAY_SCALE = 3600ull * 100ull;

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
        c.last_tick = now;
        return;
    }
    decay(c, now - c.last_tick, 100);
    c.last_tick = now;
}

void act(Creature& c, Action a, Seconds now) {
    tick(c, now);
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
