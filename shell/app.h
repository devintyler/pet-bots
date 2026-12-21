// SimApp: the simulator's whole logic without any window. It owns the core's state (creature, timeline, log),
// a clock the owner can fast-forward, and the queue of thoughts waiting to be shown. No SDL, no LVGL, no JSON,
// so tests drive it directly and the scene only ever reads it through this class.
#pragma once
#include <cstddef>
#include <cstdint>
#include "pet/types.h"

namespace pet {

constexpr int SPEED_COUNT = 4;
constexpr uint32_t SPEEDS[SPEED_COUNT] = {1, 60, 3600, 86400};  // simulated seconds per real second (keys 1-4)
constexpr size_t THOUGHT_QUEUE = 16;   // older thoughts are dropped when more than this wait
constexpr size_t SHOWN_PER_ROUND = 8;  // entries taken from the core per run_due call

class SimApp {
public:
    // The creature is born at `start_unix`, and the sim clock starts there.
    explicit SimApp(uint32_t start_unix);

    // 0..3 into SPEEDS (anything else is clamped). The clock stays continuous: only future time is scaled.
    void set_speed(int index);
    int speed() const { return speed_; }  // the index last set

    // `real_ms` of real time passed. Moves the sim clock, then plays every timeline entry that came due.
    void advance(uint32_t real_ms);

    void press(Action a);

    Seconds now() const;
    const Creature& creature() const { return creature_; }
    const Timeline& timeline() const { return timeline_; }
    const Log& log() const { return log_; }

    // Oldest waiting thought first. Copies at most cap-1 bytes and always NUL-terminates. `anim_cue` gets the
    // entry's animation byte. False when nothing is waiting.
    bool pop_thought(char* out, size_t cap, int* anim_cue);
    size_t pending_thoughts() const { return queued_; }

    // Real milliseconds since the last press (UINT32_MAX if there never was one). Real time, not sim time:
    // "happy for 2 seconds" is about what the owner sees.
    uint32_t since_action_ms() const;

    // Adds entries to the timeline (core merge rules apply).
    void load_timeline(const Entry* e, size_t n);

    // Writes the whole state with pet::save. Atomic: a temp file next to `path` is written and synced, then
    // renamed over it, so a crash leaves either the old file or the new one. False on any failure (old file kept).
    bool save(const char* path) const;
    // Replaces the state from a file. On any failure (missing, truncated, damaged) returns false and changes nothing.
    // If the file was saved at a sim time ahead of this clock (the owner had fast-forwarded), the clock resumes
    // from that time instead of jumping back; a file from the past is lived through as ordinary time away.
    bool load(const char* path);

private:
    struct Thought {
        char text[ENTRY_TEXT_BYTES];
        int anim;
    };

    void queue_thought(const Entry& e);

    Creature creature_;
    Timeline timeline_;
    Log log_;
    uint32_t start_;
    uint64_t sim_ms_ = 0;  // simulated milliseconds since start_; kept in ms so fractions of a second carry over
    int speed_ = 0;
    uint64_t real_ms_ = 0;
    uint64_t action_real_ms_ = 0;
    bool acted_ = false;
    Thought queue_[THOUGHT_QUEUE];
    size_t qhead_ = 0, queued_ = 0;
};

}  // namespace pet
