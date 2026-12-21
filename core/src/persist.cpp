#include "pet/persist.h"
#include "pet/needs.h"

namespace pet {

namespace {

constexpr uint8_t MAGIC[4] = {'P', 'E', 'T', 'S'};

struct Writer {
    uint8_t* p;
    void u8(uint8_t v) { *p++ = v; }
    void u16(uint16_t v) { u8(uint8_t(v)); u8(uint8_t(v >> 8)); }
    void u32(uint32_t v) { u16(uint16_t(v)); u16(uint16_t(v >> 16)); }
};

// Reads from a buffer whose length was checked up front, so no bounds checks are needed here.
struct Reader {
    const uint8_t* p;
    uint8_t u8() { return *p++; }
    uint16_t u16() { uint16_t lo = u8(); return uint16_t(lo | (uint16_t(u8()) << 8)); }
    uint32_t u32() { uint32_t lo = u16(); return lo | (uint32_t(u16()) << 16); }
};

bool level_ok(uint16_t v) { return v <= LEVEL_MAX; }

}  // namespace

uint32_t crc32(const uint8_t* data, size_t len) {
    // Bitwise, table-free: slow but tiny, and a save is a few KB written rarely.
    uint32_t crc = 0xFFFFFFFFu;
    for (size_t i = 0; i < len; i++) {
        crc ^= data[i];
        for (int b = 0; b < 8; b++) crc = (crc >> 1) ^ (0xEDB88320u & (0u - (crc & 1u)));
    }
    return ~crc;
}

size_t save(const Creature& c, const Timeline& tl, const Log& log, uint8_t* buf, size_t cap) {
    if (cap < SAVE_BYTES) return 0;
    Writer w{buf};
    for (uint8_t m : MAGIC) w.u8(m);
    w.u8(CONTRACT_VERSION);

    for (int i = 0; i < NEED_COUNT; i++) w.u16(c.level[i]);
    for (int i = 0; i < NEED_COUNT; i++) w.u32(c.frac[i]);
    w.u8(uint8_t(c.stage));
    w.u32(c.last_tick);
    w.u32(c.last_touch);
    w.u32(c.asleep_from);
    w.u32(c.asleep_to);

    w.u8(tl.count);
    for (int i = 0; i < TIMELINE_CAPACITY; i++) {
        Entry e{};  // unused slots are written as zeros, so the block never carries stale bytes
        if (i < tl.count) e = tl.entries[i];
        w.u32(e.id);
        w.u32(e.at);
        w.u8(uint8_t(e.kind));
        w.u8(uint8_t(e.gate_need));
        w.u16(e.gate_min);
        w.u8(e.anim);
        w.u8(e.sound);
        w.u32(e.replaces);
        for (int k = 0; k < ENTRY_TEXT_BYTES; k++) w.u8(uint8_t(e.text[k]));
    }
    w.u8(tl.played_count);
    w.u8(tl.played_head);
    for (int i = 0; i < TIMELINE_CAPACITY; i++) w.u32(tl.played_ids[i]);

    w.u8(log.head);
    w.u8(log.count);
    for (int i = 0; i < LOG_CAPACITY; i++) {
        const LogRecord& r = log.records[i];
        w.u32(r.id);
        w.u32(r.ran_at);
        w.u8(uint8_t(r.outcome));
        for (int k = 0; k < NEED_COUNT; k++) w.u16(r.levels[k]);
    }

    w.u32(crc32(buf, size_t(w.p - buf)));
    return size_t(w.p - buf);
}

LoadStatus load(const uint8_t* buf, size_t len, Creature& out_c, Timeline& out_tl, Log& out_log) {
    if (len < 5) return LoadStatus::TooShort;
    for (int i = 0; i < 4; i++)
        if (buf[i] != MAGIC[i]) return LoadStatus::BadMagic;
    // Version before length and CRC: a future format may well have another size, and "wrong version" is
    // the more useful answer than "too short".
    if (buf[4] != CONTRACT_VERSION) return LoadStatus::BadVersion;
    if (len < SAVE_BYTES) return LoadStatus::TooShort;

    Reader tail{buf + SAVE_BYTES - 4};
    if (crc32(buf, SAVE_BYTES - 4) != tail.u32()) return LoadStatus::BadCrc;

    // Parse into local copies: a half-valid block must never leave the caller's state half-overwritten.
    Creature c{};
    Timeline tl{};
    Log log{};
    Reader r{buf + 5};

    for (int i = 0; i < NEED_COUNT; i++) {
        c.level[i] = r.u16();
        if (!level_ok(c.level[i])) return LoadStatus::OutOfRange;
    }
    for (int i = 0; i < NEED_COUNT; i++) {
        c.frac[i] = r.u32();
        if (c.frac[i] >= DECAY_SCALE) return LoadStatus::OutOfRange;
    }
    uint8_t stage = r.u8();
    if (stage > uint8_t(Stage::Asleep)) return LoadStatus::OutOfRange;
    c.stage = Stage(stage);
    c.last_tick = r.u32();
    c.last_touch = r.u32();
    c.asleep_from = r.u32();
    c.asleep_to = r.u32();
    if (c.asleep_from > c.asleep_to) return LoadStatus::OutOfRange;

    tl.count = r.u8();
    if (tl.count > TIMELINE_CAPACITY) return LoadStatus::OutOfRange;
    for (int i = 0; i < TIMELINE_CAPACITY; i++) {
        Entry e{};
        e.id = r.u32();
        e.at = r.u32();
        uint8_t kind = r.u8();
        uint8_t gate = r.u8();
        e.gate_min = r.u16();
        e.anim = r.u8();
        e.sound = r.u8();
        e.replaces = r.u32();
        for (int k = 0; k < ENTRY_TEXT_BYTES; k++) e.text[k] = char(r.u8());
        if (i >= tl.count) continue;  // unused slot: contents ignored, stays zero
        if (e.id == 0 || kind > uint8_t(Kind::Sound) || gate >= uint8_t(Need::Count) || e.gate_min > LEVEL_MAX ||
            e.text[ENTRY_TEXT_BYTES - 1] != '\0')
            return LoadStatus::OutOfRange;
        if (i > 0 && e.at < tl.entries[i - 1].at) return LoadStatus::OutOfRange;  // merge relies on order
        e.kind = Kind(kind);
        e.gate_need = Need(gate);
        tl.entries[i] = e;
    }
    tl.played_count = r.u8();
    tl.played_head = r.u8();
    if (tl.played_count > TIMELINE_CAPACITY || tl.played_head >= TIMELINE_CAPACITY) return LoadStatus::OutOfRange;
    // The ring fills from slot 0, so until it is full the next write slot equals the count.
    if (tl.played_count < TIMELINE_CAPACITY && tl.played_head != tl.played_count) return LoadStatus::OutOfRange;
    for (int i = 0; i < TIMELINE_CAPACITY; i++) tl.played_ids[i] = r.u32();

    log.head = r.u8();
    log.count = r.u8();
    if (log.count > LOG_CAPACITY || log.head >= LOG_CAPACITY) return LoadStatus::OutOfRange;
    for (int i = 0; i < LOG_CAPACITY; i++) {
        LogRecord& rec = log.records[i];
        rec.id = r.u32();
        rec.ran_at = r.u32();
        uint8_t outcome = r.u8();
        for (int k = 0; k < NEED_COUNT; k++) rec.levels[k] = r.u16();
        if (outcome > uint8_t(Outcome::Dropped)) return LoadStatus::OutOfRange;
        rec.outcome = Outcome(outcome);
        for (int k = 0; k < NEED_COUNT; k++)
            if (!level_ok(rec.levels[k])) return LoadStatus::OutOfRange;
    }

    out_c = c;
    out_tl = tl;
    out_log = log;
    return LoadStatus::Ok;
}

}  // namespace pet
