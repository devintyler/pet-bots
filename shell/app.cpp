#include "app.h"
#include <unistd.h>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>
#include "pet/needs.h"
#include "pet/persist.h"
#include "pet/timeline.h"

namespace pet {

SimApp::SimApp(uint32_t start_unix) : creature_(make_creature(start_unix)), timeline_{}, log_{}, start_(start_unix), queue_{} {}

void SimApp::set_speed(int index) {
    if (index < 0) index = 0;
    if (index >= SPEED_COUNT) index = SPEED_COUNT - 1;
    speed_ = index;
}

Seconds SimApp::now() const { return static_cast<Seconds>(start_ + sim_ms_ / 1000); }

void SimApp::advance(uint32_t real_ms) {
    real_ms_ += real_ms;
    sim_ms_ += static_cast<uint64_t>(real_ms) * SPEEDS[speed_];  // 64-bit: a day per second for weeks still fits

    // run_due hands back at most SHOWN_PER_ROUND entries at a time and leaves the rest pending, so repeat until a
    // round comes back short. This terminates: the timeline holds at most 64 entries and every full round
    // removes 8, so the work per call is bounded however long the gap was.
    Entry shown[SHOWN_PER_ROUND];
    size_t n;
    do {
        n = run_due(creature_, timeline_, log_, now(), shown, SHOWN_PER_ROUND);
        for (size_t i = 0; i < n; i++) queue_thought(shown[i]);
    } while (n == SHOWN_PER_ROUND);
}

void SimApp::queue_thought(const Entry& e) {
    if (queued_ == THOUGHT_QUEUE) {  // full: drop the oldest, keep the newest
        qhead_ = (qhead_ + 1) % THOUGHT_QUEUE;
        queued_--;
    }
    Thought& t = queue_[(qhead_ + queued_) % THOUGHT_QUEUE];
    memcpy(t.text, e.text, sizeof t.text);
    t.text[sizeof t.text - 1] = '\0';
    t.anim = e.anim;
    queued_++;
}

bool SimApp::pop_thought(char* out, size_t cap, int* anim_cue) {
    if (queued_ == 0) return false;
    const Thought& t = queue_[qhead_];
    if (cap > 0) {
        strncpy(out, t.text, cap - 1);
        out[cap - 1] = '\0';
    }
    if (anim_cue) *anim_cue = t.anim;
    qhead_ = (qhead_ + 1) % THOUGHT_QUEUE;
    queued_--;
    return true;
}

void SimApp::press(Action a) {
    act(creature_, a, now());
    acted_ = true;
    action_real_ms_ = real_ms_;
}

uint32_t SimApp::since_action_ms() const {
    if (!acted_) return UINT32_MAX;
    uint64_t d = real_ms_ - action_real_ms_;
    return d > UINT32_MAX ? UINT32_MAX : static_cast<uint32_t>(d);
}

void SimApp::load_timeline(const Entry* e, size_t n) { merge(timeline_, e, n); }

bool SimApp::save(const char* path) const {
    std::vector<uint8_t> buf(SAVE_BYTES);
    if (pet::save(creature_, timeline_, log_, buf.data(), buf.size()) != SAVE_BYTES) return false;

    std::string tmp = std::string(path) + ".tmp";
    FILE* f = fopen(tmp.c_str(), "wb");
    if (!f) return false;
    bool ok = fwrite(buf.data(), 1, buf.size(), f) == buf.size();
    ok = (fflush(f) == 0) && ok;
    ok = (fsync(fileno(f)) == 0) && ok;  // data on disk before the rename makes it visible
    ok = (fclose(f) == 0) && ok;
    // rename() replaces the target in one step, so readers see the old file or the new one, never half of it.
    if (!ok || rename(tmp.c_str(), path) != 0) {
        remove(tmp.c_str());
        return false;
    }
    return true;
}

bool SimApp::load(const char* path) {
    FILE* f = fopen(path, "rb");
    if (!f) return false;
    std::vector<uint8_t> buf(SAVE_BYTES + 1);  // one extra byte: a longer file still reads as "SAVE_BYTES or more"
    size_t n = fread(buf.data(), 1, buf.size(), f);
    fclose(f);
    // pet::load writes its outputs only on Ok, so a failed load leaves this object exactly as it was.
    if (pet::load(buf.data(), n, creature_, timeline_, log_) != LoadStatus::Ok) return false;
    qhead_ = queued_ = 0;  // thoughts shown before the save belong to the old run
    // Never let the clock sit behind the creature: the core would treat that as a clock reset and stop decaying.
    if (creature_.last_tick > now()) start_ += creature_.last_tick - now();
    return true;
}

}  // namespace pet
