#include "demo_timeline.h"
#include <cstring>
#include <fstream>
#include <nlohmann/json.hpp>

namespace {

// The strings are the contract's enum names (contract/enums.json); the position is the core's enum value.
template <size_t N>
bool lookup(const std::string& s, const char* const (&names)[N], int& out) {
    for (size_t i = 0; i < N; i++)
        if (s == names[i]) { out = static_cast<int>(i); return true; }
    return false;
}

const char* const KINDS[] = {"Thought", "Make", "Activity", "Sound"};
const char* const NEEDS[] = {"Hunger", "Energy", "Boredom", "Closeness"};

// Reads an integer field that must lie in [lo, hi].
int64_t num(const nlohmann::json& j, const char* key, int64_t lo, int64_t hi) {
    int64_t v = j.at(key).get<int64_t>();
    if (v < lo || v > hi) throw std::out_of_range(key);
    return v;
}

}  // namespace

bool load_demo_timeline(const std::string& path, uint32_t start_unix, std::vector<pet::Entry>& out) {
    std::ifstream f(path);
    if (!f) return false;
    try {
        nlohmann::json doc = nlohmann::json::parse(f);
        std::vector<pet::Entry> entries;
        for (const auto& j : doc.at("entries")) {
            pet::Entry e{};
            int kind, need;
            if (!lookup(j.at("kind").get<std::string>(), KINDS, kind)) return false;
            if (!lookup(j.at("gate_need").get<std::string>(), NEEDS, need)) return false;
            e.id = static_cast<uint32_t>(num(j, "id", 1, UINT32_MAX));
            e.at = static_cast<pet::Seconds>(start_unix + num(j, "at_offset_s", 0, 30LL * 86400));
            e.kind = static_cast<pet::Kind>(kind);
            e.gate_need = static_cast<pet::Need>(need);
            e.gate_min = static_cast<uint16_t>(num(j, "gate_min", 0, pet::LEVEL_MAX));
            e.anim = static_cast<uint8_t>(num(j, "anim", 0, 255));
            e.sound = static_cast<uint8_t>(num(j, "sound", 0, 255));
            e.replaces = static_cast<uint32_t>(num(j, "replaces", 0, UINT32_MAX));
            const std::string text = j.at("text").get<std::string>();
            // The device buffer holds 95 bytes plus the NUL; longer text is cut, as the core would.
            strncpy(e.text, text.c_str(), pet::ENTRY_TEXT_BYTES - 1);
            entries.push_back(e);
        }
        out = std::move(entries);
        return true;
    } catch (const std::exception&) {  // not JSON, a missing key, a wrong type, or a value out of range
        return false;
    }
}
