#include "app.h"
#include <unistd.h>
#include <cerrno>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>
#include "pet/config.h"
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

uint64_t SimApp::max_sim_ms() const {
    return start_ >= CLOCK_MAX ? 0 : static_cast<uint64_t>(CLOCK_MAX - start_) * 1000;
}

Seconds SimApp::now() const {
    uint64_t t = start_ + sim_ms_ / 1000;
    return t > CLOCK_MAX ? CLOCK_MAX : static_cast<Seconds>(t);
}

// run_due hands back at most SHOWN_PER_ROUND entries at a time and leaves the rest pending, so repeat until a round
// comes back short. This terminates: the timeline holds at most 64 entries and every full round removes 8.
void SimApp::run_all_due() {
    Entry shown[SHOWN_PER_ROUND];
    size_t n;
    do {
        n = run_due(creature_, timeline_, log_, now(), shown, SHOWN_PER_ROUND);
        for (size_t i = 0; i < n; i++) queue_thought(shown[i]);
    } while (n == SHOWN_PER_ROUND);
}

void SimApp::advance(uint32_t real_ms) {
    real_ms_ += real_ms;
    // 64-bit: a day per second for weeks still fits. The target stops at the clock limit (no wrap).
    uint64_t target = target_ms_ + static_cast<uint64_t>(real_ms) * SPEEDS[speed_];
    target_ms_ = target > max_sim_ms() ? max_sim_ms() : target;

    // Why steps: the core drops an entry that is more than LATE_WINDOW_S late. At 86400x one 33 ms frame is 47
    // minutes, so jumping the whole frame at once would make every entry inside it "late" and drop it unseen.
    // Walking in steps of at most the window, and running the due entries after each, plays them all.
    constexpr uint64_t STEP_MS = static_cast<uint64_t>(LATE_WINDOW_S) * 1000;
    int steps = 0;
    while (sim_ms_ < target_ms_ && steps < MAX_STEPS_PER_CALL) {
        uint64_t left = target_ms_ - sim_ms_;
        sim_ms_ += left < STEP_MS ? left : STEP_MS;
        steps++;
        run_all_due();
    }
    if (steps == 0) run_all_due();  // no time moved, but entries loaded just now may be due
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

std::string SimApp::temp_path(const std::string& path) { return path + ".tmp." + std::to_string(getpid()); }

namespace {
constexpr char TRAILER_MAGIC[4] = {'P', 'Q', '0', '1'};
constexpr size_t TRAILER_ENTRY = 1 + ENTRY_TEXT_BYTES;  // anim cue + text
}  // namespace

bool SimApp::save(const char* path) const {
    std::vector<uint8_t> buf(SAVE_BYTES);
    if (pet::save(creature_, timeline_, log_, buf.data(), buf.size()) != SAVE_BYTES) return false;

    // Trailer: "PQ01" | count u8 | (anim u8, text[96]) * count | crc32 of everything from "PQ01".
    size_t start = buf.size();
    buf.insert(buf.end(), TRAILER_MAGIC, TRAILER_MAGIC + 4);
    buf.push_back(static_cast<uint8_t>(queued_));
    for (size_t i = 0; i < queued_; i++) {
        const Thought& t = queue_[(qhead_ + i) % THOUGHT_QUEUE];
        buf.push_back(static_cast<uint8_t>(t.anim));
        buf.insert(buf.end(), t.text, t.text + ENTRY_TEXT_BYTES);
    }
    uint32_t c = crc32(buf.data() + start, buf.size() - start);
    for (int i = 0; i < 4; i++) buf.push_back(static_cast<uint8_t>(c >> (8 * i)));

    std::string tmp = temp_path(path);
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

bool SimApp::load(const char* path) { return try_load(path) == LoadResult::Ok; }

LoadResult SimApp::try_load(const char* path) {
    FILE* f = fopen(path, "rb");
    if (!f) return errno == ENOENT ? LoadResult::Missing : LoadResult::Unreadable;
    // The core block, then a trailer of at most 4 + 1 + 16 * 97 + 4 bytes. Anything beyond is not ours to read.
    constexpr size_t MAX_FILE = SAVE_BYTES + 4 + 1 + THOUGHT_QUEUE * TRAILER_ENTRY + 4;
    std::vector<uint8_t> buf(MAX_FILE);
    size_t n = fread(buf.data(), 1, buf.size(), f);
    bool read_error = ferror(f) != 0;
    fclose(f);
    if (read_error) return LoadResult::Unreadable;

    // pet::load writes its outputs only on Ok, so a failed load leaves this object exactly as it was.
    LoadStatus st = pet::load(buf.data(), n, creature_, timeline_, log_);
    if (st == LoadStatus::BadVersion) {
        // The core checks the version byte before the checksum, so garbage that happens to start with "PETS" also
        // lands here. Only a file whose checksum is right is "intact, from another version" (to be left alone);
        // anything else is damaged (and gets moved aside, never deleted).
        bool intact = n >= SAVE_BYTES && crc32(buf.data(), SAVE_BYTES - 4) ==
                          (static_cast<uint32_t>(buf[SAVE_BYTES - 4]) | (static_cast<uint32_t>(buf[SAVE_BYTES - 3]) << 8) |
                           (static_cast<uint32_t>(buf[SAVE_BYTES - 2]) << 16) | (static_cast<uint32_t>(buf[SAVE_BYTES - 1]) << 24));
        return intact ? LoadResult::OtherVersion : LoadResult::Damaged;
    }
    if (st != LoadStatus::Ok) return LoadResult::Damaged;

    // The trailer is optional and only holds waiting thoughts: if it is missing or damaged, load without them.
    qhead_ = queued_ = 0;  // thoughts shown before the save belong to the old run
    const uint8_t* t = buf.data() + SAVE_BYTES;
    size_t avail = n - SAVE_BYTES;
    if (avail >= 4 + 1 + 4 && memcmp(t, TRAILER_MAGIC, 4) == 0) {
        size_t count = t[4];
        size_t body = 4 + 1 + count * TRAILER_ENTRY;
        if (count <= THOUGHT_QUEUE && avail >= body + 4) {
            uint32_t want = static_cast<uint32_t>(t[body]) | (static_cast<uint32_t>(t[body + 1]) << 8) |
                            (static_cast<uint32_t>(t[body + 2]) << 16) | (static_cast<uint32_t>(t[body + 3]) << 24);
            if (crc32(t, body) == want) {
                for (size_t i = 0; i < count; i++) {
                    const uint8_t* e = t + 5 + i * TRAILER_ENTRY;
                    Thought& q = queue_[i];
                    q.anim = e[0];
                    memcpy(q.text, e + 1, ENTRY_TEXT_BYTES);
                    q.text[ENTRY_TEXT_BYTES - 1] = '\0';
                }
                queued_ = count;
            }
        }
    }
    // Never let the clock sit behind the creature: the core would treat that as a clock reset and stop decaying.
    if (creature_.last_tick > now()) start_ += creature_.last_tick - now();
    target_ms_ = sim_ms_;  // a carried remainder from before the load does not belong to the loaded state
    return LoadResult::Ok;
}

}  // namespace pet
