// Runs golden traces (traces/*.json) against the core and compares with what each trace expects.
// nlohmann/json is used here only: the core itself never sees JSON.
//
//   trace_runner TRACE.json...   exit 0 only if every expectation of every trace matches exactly
//   trace_runner --print-enums   print the name tables, for the Python test that checks them against enums.json
//
// Semantics a trace relies on: steps run in order; after every step the device log is drained into one
// running list (like a sync would), and ids shown by `run` steps are collected in another. An `expect`
// block compares the state after step `after`: stage, levels, the whole log so far, the ids played so far.
#include <cstdio>
#include <cstring>
#include <fstream>
#include <string>
#include <vector>
#include <nlohmann/json.hpp>
#include "pet/needs.h"
#include "pet/timeline.h"

using json = nlohmann::json;
using namespace pet;

namespace {

// Name tables. The index is the enum value; contract/enums.json must list the same names in the same order.
const std::vector<std::string> NEED_NAMES = {"Hunger", "Energy", "Boredom", "Closeness"};
const std::vector<std::string> STAGE_NAMES = {"Active", "Drowsy", "Asleep"};
const std::vector<std::string> KIND_NAMES = {"Thought", "Make", "Activity", "Sound"};
const std::vector<std::string> OUTCOME_NAMES = {"Done", "Botched", "Skipped", "Dropped"};
const std::vector<std::string> ACTION_NAMES = {"Feed", "Pet", "Play"};

int index_of(const std::vector<std::string>& names, const std::string& s) {
    for (size_t i = 0; i < names.size(); i++)
        if (names[i] == s) return int(i);
    throw std::runtime_error("unknown name in trace: " + s);
}

json record_json(const LogRecord& r) {
    return {{"id", r.id}, {"ran_at", r.ran_at}, {"outcome", OUTCOME_NAMES[int(r.outcome)]},
            {"levels", std::vector<int>(r.levels, r.levels + NEED_COUNT)}};
}

Entry entry_from_json(const json& j) {
    Entry e{};
    e.id = j.at("id");
    e.at = j.at("at");
    e.kind = Kind(index_of(KIND_NAMES, j.at("kind")));
    e.gate_need = Need(index_of(NEED_NAMES, j.at("gate_need")));
    e.gate_min = j.at("gate_min");
    e.anim = j.at("anim");
    e.sound = j.at("sound");
    e.replaces = j.at("replaces");
    std::string text = j.at("text");
    std::strncpy(e.text, text.c_str(), ENTRY_TEXT_BYTES - 1);  // merge() terminates it anyway
    return e;
}

// Returns the number of mismatches (0 = pass).
int run_trace(const json& t, const std::string& file) {
    if (t.at("contract_version") != CONTRACT_VERSION) {
        std::printf("%s: contract_version %s, core is %d\n", file.c_str(), t["contract_version"].dump().c_str(),
                    CONTRACT_VERSION);
        return 1;
    }
    const json& start = t.at("start");
    Creature c = make_creature(start.at("t"));
    for (int i = 0; i < NEED_COUNT; i++) c.level[i] = start.at("levels").at(i);
    c.last_touch = start.at("last_touch");
    Timeline tl{};
    Log log{};
    std::vector<LogRecord> all_log;
    std::vector<uint32_t> played_ids;

    int bad = 0;
    const json& steps = t.at("steps");
    const json& expects = t.at("expect");

    // A trace that checks nothing must not pass: every expect must point at a real step, and the last step
    // must be checked, so no step can run without ever reaching an expectation.
    if (expects.empty() || steps.empty()) {
        std::printf("FAIL %s: needs at least one step and one expect\n", file.c_str());
        return 1;
    }
    size_t last_checked = 0;
    for (const json& ex : expects) {
        size_t after = ex.at("after");
        if (after >= steps.size()) {
            std::printf("FAIL %s: expect after=%zu but there are only %zu steps\n", file.c_str(), after, steps.size());
            bad++;
        } else if (after > last_checked) {
            last_checked = after;
        }
    }
    if (last_checked != steps.size() - 1) {
        std::printf("FAIL %s: steps after step %zu are never checked by an expect\n", file.c_str(), last_checked);
        bad++;
    }
    if (bad) return bad;

    for (size_t i = 0; i < steps.size(); i++) {
        const json& s = steps[i];
        Seconds now = s.at("t");
        const std::string op = s.at("do");
        if (op == "tick") {
            tick(c, now);
        } else if (op == "feed" || op == "pet" || op == "play") {
            // "feed" -> "Feed": the trace uses lower case verbs, the name table the enum names.
            std::string name = op;
            name[0] = char(name[0] - 'a' + 'A');
            act(c, Action(index_of(ACTION_NAMES, name)), now);
        } else if (op == "load_timeline") {
            std::vector<Entry> in;
            for (const json& e : s.at("entries")) in.push_back(entry_from_json(e));
            merge(tl, in.data(), in.size());
        } else if (op == "run") {
            Entry shown[TIMELINE_CAPACITY];
            size_t n = run_due(c, tl, log, now, shown, TIMELINE_CAPACITY);
            for (size_t k = 0; k < n; k++) played_ids.push_back(shown[k].id);
        } else {
            throw std::runtime_error("unknown step: " + op);
        }
        LogRecord out[LOG_CAPACITY];
        size_t n = drain_log(log, out, LOG_CAPACITY);
        all_log.insert(all_log.end(), out, out + n);

        for (const json& ex : expects) {
            if (ex.at("after") != i) continue;
            json actual = {{"stage", STAGE_NAMES[int(c.stage)]},
                           {"levels", std::vector<int>(c.level, c.level + NEED_COUNT)},
                           {"log", json::array()},
                           {"played", played_ids}};
            for (const LogRecord& r : all_log) actual["log"].push_back(record_json(r));
            for (const char* key : {"stage", "levels", "log", "played"}) {
                if (ex.at(key) == actual.at(key)) continue;
                bad++;
                std::printf("MISMATCH %s (%s), after step %zu (%s at t=%u), field '%s'\n  expected: %s\n  actual:   %s\n",
                            file.c_str(), t.at("name").get<std::string>().c_str(), i, op.c_str(), now, key,
                            ex.at(key).dump().c_str(), actual.at(key).dump().c_str());
            }
        }
    }
    return bad;
}

}  // namespace

int main(int argc, char** argv) {
    if (argc == 2 && std::strcmp(argv[1], "--print-enums") == 0) {
        json j = {{"Need", NEED_NAMES}, {"Stage", STAGE_NAMES}, {"Kind", KIND_NAMES},
                  {"Outcome", OUTCOME_NAMES}, {"Action", ACTION_NAMES}};
        std::printf("%s\n", j.dump().c_str());
        return 0;
    }
    if (argc < 2) {
        std::fprintf(stderr, "usage: trace_runner TRACE.json... | --print-enums\n");
        return 2;
    }
    int bad = 0;
    for (int a = 1; a < argc; a++) {
        try {
            std::ifstream in(argv[a]);
            if (!in) throw std::runtime_error("cannot open file");
            int b = run_trace(json::parse(in), argv[a]);
            std::printf("%s %s\n", b == 0 ? "ok  " : "FAIL", argv[a]);
            bad += b;
        } catch (const std::exception& e) {
            std::printf("FAIL %s: %s\n", argv[a], e.what());
            bad++;
        }
    }
    return bad == 0 ? 0 : 1;
}
