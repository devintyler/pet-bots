#include "pet/timeline.h"
#include "pet/config.h"
#include "pet/needs.h"

namespace pet {

namespace {

bool is_pending(const Timeline& tl, uint32_t id) {
    for (int i = 0; i < tl.count; i++)
        if (tl.entries[i].id == id) return true;
    return false;
}

bool was_played(const Timeline& tl, uint32_t id) {
    for (int i = 0; i < tl.played_count; i++)
        if (tl.played_ids[i] == id) return true;
    return false;
}

void remove_at(Timeline& tl, int index) {
    for (int i = index; i + 1 < tl.count; i++) tl.entries[i] = tl.entries[i + 1];
    tl.count--;
}

void remember_played(Timeline& tl, uint32_t id) {
    tl.played_ids[tl.played_head] = id;
    tl.played_head = uint8_t((tl.played_head + 1) % TIMELINE_CAPACITY);
    if (tl.played_count < TIMELINE_CAPACITY) tl.played_count++;
}

void push_log(Log& log, const LogRecord& rec) {
    log.records[log.head] = rec;
    log.head = uint8_t((log.head + 1) % LOG_CAPACITY);
    if (log.count < LOG_CAPACITY) log.count++;
}

// Must accept exactly what persist.cpp's load() accepts, or a timeline that merged fine would be lost
// on the next boot. (The contract schema also caps gate_min at 1000.)
bool valid(const Entry& e) {
    return e.id != 0 && e.kind <= Kind::Sound && e.gate_need < Need::Count && e.gate_min <= LEVEL_MAX;
}

// Did the creature sleep through the moment `at`? Decided from when the entry came due, never from the
// stage at poll time, so a touch that wakes the creature before the poll cannot let old entries play.
bool slept_through(const Creature& c, Seconds at) {
    if (uint64_t(at) >= uint64_t(c.last_touch) + ASLEEP_AFTER_S) return true;  // asleep right now
    return at >= c.asleep_from && at < c.asleep_to;                              // asleep before the last wake
}

}  // namespace

uint8_t merge(Timeline& tl, const Entry* in, size_t n) {
    uint8_t added = 0;
    for (size_t k = 0; k < n; k++) {
        Entry e = in[k];
        e.text[ENTRY_TEXT_BYTES - 1] = '\0';  // the brain's buffer is not trusted to be terminated
        if (!valid(e) || was_played(tl, e.id) || is_pending(tl, e.id)) continue;

        if (e.replaces != 0) {
            for (int i = 0; i < tl.count; i++) {
                if (tl.entries[i].id == e.replaces) {
                    remove_at(tl, i);
                    break;
                }
            }
            // Remember the cancelled id like a played one: if the brain re-sends the old entry in an
            // overlapping timeline (or sends it later in the same batch) it must not come back.
            if (!was_played(tl, e.replaces)) remember_played(tl, e.replaces);
        }

        // Insert after any entries with the same `at`, so equal times keep their arrival order.
        int pos = tl.count;
        while (pos > 0 && tl.entries[pos - 1].at > e.at) pos--;
        if (pos >= TIMELINE_CAPACITY) continue;  // full, and later than everything pending: dropped
        int last = tl.count < TIMELINE_CAPACITY ? tl.count : TIMELINE_CAPACITY - 1;  // slot to shift into
        for (int i = last; i > pos; i--) tl.entries[i] = tl.entries[i - 1];
        tl.entries[pos] = e;
        if (tl.count < TIMELINE_CAPACITY) tl.count++;  // when full, the shift overwrote the latest entry
        added++;
    }
    return added;
}

size_t run_due(Creature& c, Timeline& tl, Log& log, Seconds now, Entry* played, size_t cap) {
    tick(c, now);
    size_t shown = 0;
    while (tl.count > 0 && tl.entries[0].at <= now) {
        const Entry& e = tl.entries[0];
        Outcome outcome;
        if (now - e.at > LATE_WINDOW_S) {
            outcome = Outcome::Dropped;  // missed it: say so once in the log, do not play it late
        } else if (slept_through(c, e.at)) {
            outcome = Outcome::Dropped;  // dropping (not holding) means waking never replays old entries
        } else if (c.level[int(e.gate_need)] < e.gate_min) {
            outcome = e.kind == Kind::Make ? Outcome::Botched : Outcome::Skipped;
        } else {
            outcome = Outcome::Done;
        }

        bool visible = outcome == Outcome::Done || outcome == Outcome::Botched;
        if (visible && shown >= cap) break;  // no room to show it: leave it pending

        LogRecord rec{};
        rec.id = e.id;
        rec.ran_at = now;
        rec.outcome = outcome;
        for (int i = 0; i < NEED_COUNT; i++) rec.levels[i] = c.level[i];
        push_log(log, rec);
        remember_played(tl, e.id);
        if (visible) played[shown++] = e;
        remove_at(tl, 0);
    }
    return shown;
}

size_t drain_log(Log& log, LogRecord* out, size_t cap) {
    size_t n = log.count < cap ? log.count : cap;
    int oldest = (log.head + LOG_CAPACITY - log.count) % LOG_CAPACITY;
    for (size_t i = 0; i < n; i++) out[i] = log.records[(oldest + i) % LOG_CAPACITY];
    log.count = uint8_t(log.count - n);
    return n;
}

Seconds timeline_end(const Timeline& tl) {
    return tl.count == 0 ? 0 : tl.entries[tl.count - 1].at;
}

}  // namespace pet
