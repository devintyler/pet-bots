// SimApp: the simulator's whole logic without any window. It owns the core's state (creature, timeline, log),
// a clock the owner can fast-forward, and the queue of thoughts waiting to be shown. No SDL, no LVGL, no JSON,
// so tests drive it directly and the scene only ever reads it through this class.
#pragma once
#include <cstddef>
#include <cstdint>
#include <string>
#include "pet/types.h"

namespace pet {

constexpr int SPEED_COUNT = 4;
constexpr uint32_t SPEEDS[SPEED_COUNT] = {1, 60, 3600, 86400};  // simulated seconds per real second (keys 1-4)
constexpr size_t THOUGHT_QUEUE = 16;   // older thoughts are dropped when more than this wait
constexpr size_t SHOWN_PER_ROUND = 8;  // entries taken from the core per run_due call

// Why a load did not happen. The caller needs the difference: a damaged file may be moved aside, but a file we
// merely could not read, or that is intact but from another contract version, must never be moved or replaced.
enum class LoadResult : uint8_t { Ok, Missing, Unreadable, Damaged, OtherVersion };

class SimApp {
public:
    // The sim clock never passes this (one day short of the end of 32-bit unix time, so the core's arithmetic
    // cannot wrap). At 86400x the real limit is reached after about 8 hours.
    static constexpr Seconds CLOCK_MAX = 0xFFFFFFFFu - 86400u;
    // One advance() call walks the clock in steps of at most the core's late window (30 simulated minutes), so no
    // entry is ever more than a window late however long the frame took; and at most this many steps per call.
    static constexpr int MAX_STEPS_PER_CALL = 64;
    // Size of the queue trailer when no thought is waiting: magic "PQ01", count, crc32.
    static constexpr size_t TRAILER_BYTES_EMPTY = 4 + 1 + 4;

    // The temp file save() writes before renaming: unique per process, so two running sims cannot trample it.
    static std::string temp_path(const std::string& path);

    // The creature is born at `start_unix`, and the sim clock starts there.
    explicit SimApp(uint32_t start_unix);

    // 0..3 into SPEEDS (anything else is clamped). The clock stays continuous: only future time is scaled.
    void set_speed(int index);
    int speed() const { return speed_; }  // the index last set

    // `real_ms` of real time passed. Moves the sim clock in bounded steps (see MAX_STEPS_PER_CALL; what a call
    // cannot do is carried to the next, so the clock ends up exact), playing the entries that come due in each.
    void advance(uint32_t real_ms);

    // True once the clock has reached CLOCK_MAX and stopped.
    bool clock_clamped() const { return now() >= CLOCK_MAX; }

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

    // Writes the whole state with pet::save, followed by a trailer holding the thoughts still waiting to be shown
    // (they have already left the timeline, so without it a quit would lose them). pet::load ignores bytes after
    // its block, so the file is still a valid core save. Atomic: a temp file next to `path` is written and synced, then
    // renamed over it, so a crash leaves either the old file or the new one. False on any failure (old file kept).
    bool save(const char* path) const;
    // Replaces the state from a file. On any failure (missing, truncated, damaged) returns false and changes nothing.
    // If the file was saved at a sim time ahead of this clock (the owner had fast-forwarded), the clock resumes
    // from that time instead of jumping back; a file from the past is lived through as ordinary time away.
    bool load(const char* path);
    // The same, telling the failures apart. A damaged trailer costs only the waiting thoughts, not the load.
    LoadResult try_load(const char* path);

private:
    struct Thought {
        char text[ENTRY_TEXT_BYTES];
        int anim;
    };

    void queue_thought(const Entry& e);
    void run_all_due();
    uint64_t max_sim_ms() const;

    Creature creature_;
    Timeline timeline_;
    Log log_;
    uint32_t start_;
    uint64_t sim_ms_ = 0;     // simulated milliseconds reached since start_ (ms, so fractions of a second carry over)
    uint64_t target_ms_ = 0;  // where the clock is heading: sim_ms_ catches up over later calls if one could not
    int speed_ = 0;
    uint64_t real_ms_ = 0;
    uint64_t action_real_ms_ = 0;
    bool acted_ = false;
    Thought queue_[THOUGHT_QUEUE];
    size_t qhead_ = 0, queued_ = 0;
};

}  // namespace pet
