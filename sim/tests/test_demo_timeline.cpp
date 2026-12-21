#include <unistd.h>
#include <cstdio>
#include <string>
#include "doctest/doctest.h"
#include "demo_timeline.h"
#include "pet/timeline.h"

TEST_CASE("the_committed_demo_timeline_loads_and_every_entry_is_accepted_by_the_core") {
    std::vector<pet::Entry> v;
    REQUIRE(load_demo_timeline(std::string(PET_SIM_DIR) + "/demo_timeline.json", 1'800'000'000, v));
    CHECK(v.size() >= 10);
    pet::Timeline tl{};
    CHECK(pet::merge(tl, v.data(), v.size()) == v.size());  // none rejected (ids, enums)
    CHECK(v[0].at == 1'800'000'000 + 3600);                  // offsets are added to the start time
    CHECK(std::string(v[0].text).size() > 5);
}

TEST_CASE("missing_or_malformed_file_is_reported_not_thrown") {
    std::vector<pet::Entry> v;
    CHECK_FALSE(load_demo_timeline("/nonexistent/demo.json", 0, v));
    CHECK_FALSE(load_demo_timeline(std::string(PET_SIM_DIR) + "/lv_conf.h", 0, v));  // not JSON
    CHECK(v.empty());
}

TEST_CASE("a_bad_entry_rejects_the_whole_file") {
    std::string p = "/tmp/pet_demo_bad_" + std::to_string(getpid()) + ".json";
    FILE* f = fopen(p.c_str(), "w");
    fputs(R"({"entries":[{"id":1,"at_offset_s":5,"kind":"Dance","gate_need":"Hunger","gate_min":0,"anim":0,"sound":0,"replaces":0,"text":"x"}]})", f);
    fclose(f);
    std::vector<pet::Entry> v;
    CHECK_FALSE(load_demo_timeline(p, 0, v));  // "Dance" is not a kind
    remove(p.c_str());
}
