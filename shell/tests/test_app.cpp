#include <sys/stat.h>
#include <sys/wait.h>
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

TEST_CASE("a_day_in_one_frame_loses_nothing") {
    // A whole simulated day in one advance() call is walked in steps of at most the core's late window, so no
    // entry is ever "hours late": every one plays (the earlier version dropped them unseen).
    SimApp app(START);
    auto v = thoughts(30);
    app.load_timeline(v.data(), v.size());
    app.set_speed(3);
    app.advance(1000);
    Log log = app.log();
    CHECK(log.count == 30);
    for (int i = 0; i < log.count; i++) CHECK(log.records[i].outcome == Outcome::Done);
    CHECK(app.now() == START + 86400);
}

// Frames of a given length at 86400x: 1 ms of real time is 86 simulated seconds, so a 33 ms frame is 47 minutes,
// longer than the core's 30 minute late window.
static void run_frames_at_max_speed(uint32_t frame_ms, int entries) {
    SimApp app(START);
    std::vector<Entry> v;
    for (int i = 1; i <= entries; i++) v.push_back(thought(i, START + 60 + i * 97, "x"));  // spread over ~1.7 h
    app.load_timeline(v.data(), v.size());
    REQUIRE(app.timeline().count == entries);
    app.set_speed(3);
    for (int f = 0; f < 200; f++) app.advance(frame_ms);  // far past every entry
    Log log = app.log();
    INFO("frame " << frame_ms << " ms");
    CHECK(log.count == entries);
    int done = 0;
    for (int i = 0; i < log.count; i++) done += log.records[i].outcome == Outcome::Done;
    CHECK(done == entries);  // none dropped
}

TEST_CASE("no_entry_is_dropped_at_86400x_whatever_the_frame_length") {
    run_frames_at_max_speed(25, 64);
    run_frames_at_max_speed(33, 64);
    run_frames_at_max_speed(50, 64);
    run_frames_at_max_speed(1000, 64);
}

TEST_CASE("work_per_call_is_capped_and_the_remainder_is_carried") {
    SimApp app(START);
    app.set_speed(3);
    app.advance(10'000);  // 10 real seconds = 10 simulated days in one call: more than one call may do
    Seconds after_first = app.now();
    CHECK(after_first > START);
    CHECK(after_first < START + 10 * 86400);  // capped: not all of it in one call
    for (int i = 0; i < 20; i++) app.advance(0);  // the carried remainder is worked off by later calls
    CHECK(app.now() == START + 10 * 86400);       // and the clock ends up exact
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
    REQUIRE(bytes.size() == SAVE_BYTES + SimApp::TRAILER_BYTES_EMPTY);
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
    CHECK(second.size() == SAVE_BYTES + SimApp::TRAILER_BYTES_EMPTY);  // replaced whole, never a mix or a short file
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

TEST_CASE("waiting_thoughts_survive_a_save_and_load") {
    TmpDir tmp;
    SimApp a(START);
    std::vector<Entry> v;
    for (int i = 1; i <= 12; i++) v.push_back(thought(i, START + i, ("waiting " + std::to_string(i)).c_str(), i % 5));
    a.load_timeline(v.data(), v.size());
    a.set_speed(1);
    a.advance(1000);  // all 12 played and queued, none shown yet
    REQUIRE(a.pending_thoughts() == 12);
    REQUIRE(a.timeline().count == 0);  // they have left the timeline: only the queue still holds them
    REQUIRE(a.save(tmp.path("state.bin").c_str()));

    SimApp b(START);
    REQUIRE(b.load(tmp.path("state.bin").c_str()));
    CHECK(b.pending_thoughts() == 12);
    char buf[ENTRY_TEXT_BYTES];
    int anim;
    for (int i = 1; i <= 12; i++) {
        REQUIRE(b.pop_thought(buf, sizeof buf, &anim));
        CHECK(std::string(buf) == "waiting " + std::to_string(i));
        CHECK(anim == i % 5);
    }
    CHECK_FALSE(b.pop_thought(buf, sizeof buf, &anim));
}

TEST_CASE("a_damaged_queue_trailer_costs_only_the_queue") {
    TmpDir tmp;
    SimApp a(START);
    Entry e = thought(1, START + 1, "hello");
    a.load_timeline(&e, 1);
    a.set_speed(1);
    a.advance(1000);
    REQUIRE(a.pending_thoughts() == 1);
    REQUIRE(a.save(tmp.path("state.bin").c_str()));
    auto bytes = slurp(tmp.path("state.bin"));
    bytes[SAVE_BYTES + 6] ^= 0x01;  // inside the trailer
    { std::ofstream f(tmp.path("state.bin"), std::ios::binary); f.write(bytes.data(), bytes.size()); }
    SimApp b(START);
    CHECK(b.try_load(tmp.path("state.bin").c_str()) == LoadResult::Ok);  // the core state is intact
    CHECK(b.pending_thoughts() == 0);
}

TEST_CASE("a_file_without_a_trailer_still_loads") {
    TmpDir tmp;
    SimApp a(START);
    REQUIRE(a.save(tmp.path("state.bin").c_str()));
    fs::resize_file(tmp.path("state.bin"), SAVE_BYTES);  // as written before the trailer existed
    SimApp b(START);
    CHECK(b.try_load(tmp.path("state.bin").c_str()) == LoadResult::Ok);
}

TEST_CASE("try_load_tells_the_failures_apart") {
    TmpDir tmp;
    SimApp a(START);
    REQUIRE(a.save(tmp.path("good.bin").c_str()));
    SimApp b(START);
    CHECK(b.try_load(tmp.path("missing.bin").c_str()) == LoadResult::Missing);

    auto bytes = slurp(tmp.path("good.bin"));
    auto write = [&](const char* name, const std::vector<char>& d) {
        std::ofstream f(tmp.path(name), std::ios::binary);
        f.write(d.data(), d.size());
    };
    auto damaged = bytes;
    damaged[200] ^= 1;
    write("damaged.bin", damaged);
    CHECK(b.try_load(tmp.path("damaged.bin").c_str()) == LoadResult::Damaged);
    write("short.bin", std::vector<char>(bytes.begin(), bytes.begin() + 100));
    CHECK(b.try_load(tmp.path("short.bin").c_str()) == LoadResult::Damaged);
    write("empty.bin", {});
    CHECK(b.try_load(tmp.path("empty.bin").c_str()) == LoadResult::Damaged);

    // An intact file from another contract version: not damaged, so the caller must not touch it.
    auto other = bytes;
    other[4] = static_cast<char>(CONTRACT_VERSION + 1);
    uint32_t crc = crc32(reinterpret_cast<const uint8_t*>(other.data()), SAVE_BYTES - 4);
    for (int i = 0; i < 4; i++) other[SAVE_BYTES - 4 + i] = static_cast<char>(crc >> (8 * i));
    write("other.bin", other);
    CHECK(b.try_load(tmp.path("other.bin").c_str()) == LoadResult::OtherVersion);
    // The same version byte without a matching checksum is just a damaged file.
    auto garbled = other;
    garbled[SAVE_BYTES - 1] ^= 0x55;
    write("garbled.bin", garbled);
    CHECK(b.try_load(tmp.path("garbled.bin").c_str()) == LoadResult::Damaged);
    write("magic_only.bin", std::vector<char>{'P', 'E', 'T', 'S', '-', 'x'});
    CHECK(b.try_load(tmp.path("magic_only.bin").c_str()) == LoadResult::Damaged);

    if (getuid() != 0) {  // root ignores file modes
        write("locked.bin", bytes);
        chmod(tmp.path("locked.bin").c_str(), 0);
        CHECK(b.try_load(tmp.path("locked.bin").c_str()) == LoadResult::Unreadable);
        chmod(tmp.path("locked.bin").c_str(), 0600);
    }
    CHECK(b.try_load(tmp.path("good.bin").c_str()) == LoadResult::Ok);
}

TEST_CASE("two_processes_saving_to_the_same_file_never_fail") {
    // The temp file name is per process, so two sim instances cannot trample each other's half-written file.
    TmpDir tmp;
    std::string p = tmp.path("state.bin");
    SimApp seed(START);
    REQUIRE(seed.save(p.c_str()));
    pid_t kids[2];
    for (int k = 0; k < 2; k++) {
        kids[k] = fork();
        REQUIRE(kids[k] >= 0);
        if (kids[k] == 0) {
            SimApp me(START + k);
            int failed = 0;
            for (int i = 0; i < 300; i++) failed += !me.save(p.c_str());
            _exit(failed ? 1 : 0);
        }
    }
    for (pid_t kid : kids) {
        int status = 0;
        waitpid(kid, &status, 0);
        CHECK(WIFEXITED(status));
        CHECK(WEXITSTATUS(status) == 0);  // every save of every process succeeded
    }
    SimApp check(START);
    CHECK(check.load(p.c_str()));  // and whichever won, the file is whole
}

TEST_CASE("the_clock_stops_at_the_end_of_32_bit_time_instead_of_wrapping") {
    constexpr uint32_t NEAR_END = 0xFFFFFFFFu - 100'000;
    SimApp app(NEAR_END);
    app.set_speed(3);
    Seconds last = app.now();
    for (int i = 0; i < 5; i++) {
        app.advance(1000);
        CHECK(app.now() >= last);  // never goes backwards
        last = app.now();
    }
    CHECK(app.now() == SimApp::CLOCK_MAX);
    CHECK(app.clock_clamped());
    CHECK(app.creature().last_tick == SimApp::CLOCK_MAX);
    int hunger = app.creature().level[HUNGER];
    app.advance(1000);  // stopped: nothing moves any more
    CHECK(app.creature().level[HUNGER] == hunger);

    // A state saved at the limit loads as "now is the limit", not as a 57-year gap or a clock reset.
    TmpDir tmp;
    REQUIRE(app.save(tmp.path("state.bin").c_str()));
    SimApp later(START);
    REQUIRE(later.load(tmp.path("state.bin").c_str()));
    CHECK(later.now() == SimApp::CLOCK_MAX);
    CHECK(later.creature().level[HUNGER] == hunger);
}

TEST_CASE("a_normal_clock_is_not_clamped") {
    SimApp app(START);
    CHECK_FALSE(app.clock_clamped());
    app.set_speed(3);
    app.advance(1000);
    CHECK_FALSE(app.clock_clamped());
}

// ---- save() when something goes wrong after (or while) the temp file is written ----
// The old file must be exactly as it was, the failure must be reported, and no temp file may be left behind.
// The earlier "save_is_atomic" only saw saves succeed, so writing straight to the target, or ignoring write
// errors, would have passed it.

static std::vector<std::string> leftovers(const std::string& dir) {  // anything that looks like a temp file
    std::vector<std::string> v;
    for (auto& e : fs::directory_iterator(dir))
        if (e.path().filename().string().find(".tmp") != std::string::npos) v.push_back(e.path().filename().string());
    return v;
}

TEST_CASE("a_save_that_cannot_create_its_temp_file_reports_failure_and_keeps_the_old_file") {
    if (getuid() == 0) return;  // root ignores directory modes
    TmpDir tmp;
    std::string p = tmp.path("state.bin");
    SimApp a(START);
    REQUIRE(a.save(p.c_str()));
    auto old = slurp(p);
    a.set_speed(2);
    a.advance(1000);  // the state to save now differs from the file
    chmod(tmp.dir.c_str(), 0555);  // no new files in this folder; the existing file itself stays writable
    bool saved = a.save(p.c_str());
    chmod(tmp.dir.c_str(), 0755);
    CHECK_FALSE(saved);  // writing straight into the target would "succeed" here: it must not
    CHECK(slurp(p) == old);
    CHECK(leftovers(tmp.dir.string()).empty());
}

TEST_CASE("a_save_whose_rename_fails_reports_failure_and_cleans_up") {
    TmpDir tmp;
    std::string p = tmp.path("state.bin");
    fs::create_directories(p);  // the target is a directory: the temp file is written fine, the rename cannot succeed
    { std::ofstream(p + "/inside") << "x"; }
    SimApp a(START);
    CHECK_FALSE(a.save(p.c_str()));
    CHECK(fs::is_directory(p));
    CHECK(fs::exists(p + "/inside"));
    CHECK(leftovers(tmp.dir.string()).empty());
}

TEST_CASE("a_write_error_is_reported_and_the_old_file_survives") {
    TmpDir tmp;
    std::string p = tmp.path("state.bin");
    SimApp a(START);
    REQUIRE(a.save(p.c_str()));
    auto old = slurp(p);
    // Make the temp file a link to /dev/full, where every write fails with "no space left on device".
    fs::create_symlink("/dev/full", SimApp::temp_path(p));
    a.set_speed(2);
    a.advance(1000);
    CHECK_FALSE(a.save(p.c_str()));  // ignoring write errors would rename the bad temp file over the good one
    // Check the link first: reading it if it were there would never end (/dev/full is an endless stream of zeros).
    REQUIRE_FALSE(fs::is_symlink(p));
    CHECK(slurp(p) == old);
    CHECK(leftovers(tmp.dir.string()).empty());
}
