#include <unistd.h>
#include <algorithm>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <string>
#include <vector>
#include "doctest/doctest.h"
#include "app.h"
#include "pet/config.h"
#include "pet/persist.h"

using namespace pet;
namespace fs = std::filesystem;

constexpr uint32_t START = 1'800'000'000;  // an arbitrary "now" (December 2026)
constexpr int HUNGER = static_cast<int>(Need::Hunger);

static Entry thought(uint32_t id, uint32_t at, const char* text, uint8_t anim = 0) {
    Entry e{};
    e.id = id;
    e.at = at;
    e.kind = Kind::Thought;
    e.gate_need = Need::Hunger;
    e.gate_min = 0;
    e.anim = anim;
    strncpy(e.text, text, ENTRY_TEXT_BYTES - 1);
    return e;
}

static std::vector<Entry> thoughts(int n, uint32_t first_at = START + 1) {
    std::vector<Entry> v;
    for (int i = 1; i <= n; i++) v.push_back(thought(i, first_at + i, ("t" + std::to_string(i)).c_str()));
    return v;
}

// A scratch directory for save files, removed at the end of the test.
struct TmpDir {
    fs::path dir;
    TmpDir() {
        dir = fs::temp_directory_path() / ("pet_app_test_" + std::to_string(getpid()) + "_" + std::to_string(counter()++));
        fs::create_directories(dir);
    }
    ~TmpDir() { fs::remove_all(dir); }
    std::string path(const char* name) const { return (dir / name).string(); }
    static int& counter() { static int n = 0; return n; }
};

static std::vector<char> slurp(const std::string& p) {
    std::ifstream f(p, std::ios::binary);
    return std::vector<char>(std::istreambuf_iterator<char>(f), {});
}

TEST_CASE("one_real_second_at_3600x_is_one_hour") {
    SimApp app(START);
    app.set_speed(2);  // 3600x
    int before = app.creature().level[HUNGER];
    app.advance(1000);
    CHECK(before - app.creature().level[HUNGER] == 20);  // DECAY_PER_HOUR[Hunger]
    CHECK(app.now() == START + 3600);
}

TEST_CASE("press_feed_raises_hunger_and_resets_since_action") {
    SimApp app(START);
    CHECK(app.since_action_ms() > 1'000'000);  // never acted: a large number, so no "recent action"
    app.set_speed(3);                          // 86400x
    app.advance(500);                          // half a day: hunger falls
    int low = app.creature().level[HUNGER];
    REQUIRE(low < 1000);
    app.set_speed(0);
    app.press(Action::Feed);
    CHECK(app.creature().level[HUNGER] == std::min<int>(LEVEL_MAX, low + FEED_GAIN));  // capped at 1000
    CHECK(app.creature().level[HUNGER] > low);
    CHECK(app.since_action_ms() == 0);
    app.advance(700);  // real time, whatever the speed
    CHECK(app.since_action_ms() == 700);
}

TEST_CASE("86400x_with_30_due_entries_is_bounded") {
    SimApp app(START);
    auto v = thoughts(30);
    app.load_timeline(v.data(), v.size());
    app.set_speed(3);
    app.advance(16);  // one 60 fps frame at 86400x = ~23 minutes: every entry is inside the late window
    CHECK(app.pending_thoughts() <= 16);
    Log log = app.log();
    CHECK(log.count == 30);  // every due entry ran and was logged, none left behind
    for (int i = 0; i < log.count; i++) CHECK(log.records[i].outcome == Outcome::Done);
    CHECK(app.timeline().count == 0);
}

TEST_CASE("a_day_in_one_frame_drops_late_entries_and_queues_nothing") {
    SimApp app(START);
    auto v = thoughts(30);
    app.load_timeline(v.data(), v.size());
    app.set_speed(3);
    app.advance(1000);  // a whole day passes in one call: the entries are hours late
    CHECK(app.pending_thoughts() == 0);
    Log log = app.log();
    CHECK(log.count == 30);
    for (int i = 0; i < log.count; i++) CHECK(log.records[i].outcome == Outcome::Dropped);
}

TEST_CASE("thought_queue_is_fifo_and_capped") {
    SimApp app(START);
    auto v = thoughts(20);
    app.load_timeline(v.data(), v.size());
    app.set_speed(3);
    app.advance(16);
    REQUIRE(app.pending_thoughts() == 16);  // the 4 oldest were dropped
    char buf[ENTRY_TEXT_BYTES];
    int anim = -5;
    for (int i = 5; i <= 20; i++) {
        REQUIRE(app.pop_thought(buf, sizeof buf, &anim));
        CHECK(std::string(buf) == "t" + std::to_string(i));
    }
    CHECK_FALSE(app.pop_thought(buf, sizeof buf, &anim));
}

TEST_CASE("pop_thought_reports_the_anim_cue_and_truncates_to_cap") {
    SimApp app(START);
    Entry e = thought(1, START + 1, "a long thought indeed", 3);
    app.load_timeline(&e, 1);
    app.set_speed(1);
    app.advance(1000);  // 60 s
    char small[6];
    int anim = -1;
    REQUIRE(app.pop_thought(small, sizeof small, &anim));
    CHECK(std::string(small) == "a lon");  // always NUL-terminated
    CHECK(anim == 3);
}

static void same_state(const SimApp& a, const SimApp& b) {
    for (int i = 0; i < NEED_COUNT; i++) {
        CHECK(a.creature().level[i] == b.creature().level[i]);
        CHECK(a.creature().frac[i] == b.creature().frac[i]);
    }
    CHECK(a.creature().last_tick == b.creature().last_tick);
    CHECK(a.creature().last_touch == b.creature().last_touch);
    CHECK(a.timeline().count == b.timeline().count);
    CHECK(a.log().count == b.log().count);
}

TEST_CASE("save_then_load_roundtrips_state_and_timeline") {
    TmpDir tmp;
    SimApp a(START);
    auto v = thoughts(10, START + 100000);  // most of them still pending
    v[0].at = START + 5;
    a.load_timeline(v.data(), v.size());
    a.set_speed(1);
    a.advance(2000);  // 120 s: the first one runs
    a.press(Action::Pet);
    REQUIRE(a.save(tmp.path("state.bin").c_str()));

    SimApp b(START);
    REQUIRE(b.load(tmp.path("state.bin").c_str()));
    same_state(a, b);
    CHECK(b.timeline().count == 9);
    CHECK(b.log().count == 1);
}

TEST_CASE("missing_state_file_fails_to_load") {
    TmpDir tmp;
    SimApp a(START);
    CHECK_FALSE(a.load(tmp.path("nope.bin").c_str()));
}

TEST_CASE("damaged_state_file_is_rejected_and_not_overwritten") {
    TmpDir tmp;
    SimApp good(START);
    good.set_speed(2);
    good.advance(1000);
    REQUIRE(good.save(tmp.path("state.bin").c_str()));
    auto bytes = slurp(tmp.path("state.bin"));
    REQUIRE(bytes.size() == SAVE_BYTES);
    bytes[100] ^= 0x55;
    { std::ofstream f(tmp.path("state.bin"), std::ios::binary); f.write(bytes.data(), bytes.size()); }

    SimApp app(START);
    app.set_speed(2);
    app.advance(500);
    SimApp copy_before = app;  // the app must be exactly as it was
    CHECK_FALSE(app.load(tmp.path("state.bin").c_str()));
    same_state(app, copy_before);
    CHECK(slurp(tmp.path("state.bin")) == bytes);  // the damaged file is left alone for the owner
}

TEST_CASE("truncated_state_file_is_rejected") {
    TmpDir tmp;
    SimApp a(START);
    REQUIRE(a.save(tmp.path("state.bin").c_str()));
    fs::resize_file(tmp.path("state.bin"), SAVE_BYTES - 1);
    SimApp b(START);
    CHECK_FALSE(b.load(tmp.path("state.bin").c_str()));
}

TEST_CASE("save_is_atomic") {
    TmpDir tmp;
    std::string p = tmp.path("state.bin");
    SimApp a(START);
    REQUIRE(a.save(p.c_str()));
    auto first = slurp(p);

    a.set_speed(2);
    a.advance(1000);
    REQUIRE(a.save(p.c_str()));
    auto second = slurp(p);
    CHECK(second.size() == SAVE_BYTES);  // replaced whole, never a mix or a short file
    CHECK(second != first);
    CHECK_FALSE(fs::exists(p + ".tmp"));  // the temp file was renamed away
    SimApp b(START);
    REQUIRE(b.load(p.c_str()));
    same_state(a, b);

    // A save that cannot even create its temp file reports failure and leaves the old file as it was.
    std::string bad = tmp.path("no_such_dir/state.bin");
    CHECK_FALSE(a.save(bad.c_str()));
    CHECK(slurp(p) == second);
}

TEST_CASE("speed_change_keeps_the_clock_continuous") {
    SimApp app(START);
    app.advance(1000);  // 1x
    CHECK(app.now() == START + 1);
    app.set_speed(2);
    app.advance(1000);
    CHECK(app.now() == START + 1 + 3600);
    app.set_speed(1);  // 60x: 10 ms is 0.6 s, so the fraction must be carried, not lost
    app.advance(10);
    CHECK(app.now() == START + 1 + 3600);
    app.advance(10);
    CHECK(app.now() == START + 1 + 3600 + 1);
}

TEST_CASE("set_speed_clamps_a_bad_index") {
    SimApp app(START);
    app.set_speed(99);
    app.advance(1000);
    CHECK(app.now() == START + 86400);  // the fastest, not a crash or a wild jump
    app.set_speed(-3);
    app.advance(1000);
    CHECK(app.now() == START + 86400 + 1);  // the slowest
}

TEST_CASE("load_after_a_fast_forward_continues_the_clock_from_the_saved_time") {
    // Saved while the sim was days ahead of real time; loaded in a new run that starts at real "now" again.
    // The clock must resume at the saved time, not jump back (which would freeze the creature's decay).
    TmpDir tmp;
    SimApp a(START);
    a.set_speed(3);
    a.advance(1000);  // one simulated day
    a.press(Action::Pet);
    REQUIRE(a.save(tmp.path("state.bin").c_str()));

    SimApp b(START);
    REQUIRE(b.load(tmp.path("state.bin").c_str()));
    CHECK(b.now() == a.now());
    b.set_speed(2);
    int before = b.creature().level[HUNGER];
    b.advance(1000);  // an hour of sim time passes, so decay resumes normally
    CHECK(before - b.creature().level[HUNGER] > 0);

    // A state saved in the past loads without moving the clock: the creature lives through the gap.
    SimApp c(START + 100 * 86400);
    REQUIRE(c.load(tmp.path("state.bin").c_str()));
    CHECK(c.now() == START + 100 * 86400);
}
