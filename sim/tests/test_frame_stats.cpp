#include "doctest/doctest.h"
#include "frame_stats.h"

TEST_CASE("empty_stats_are_zero") {
    FrameStats s;
    CHECK(s.count() == 0);
    CHECK(s.min_us() == 0);
    CHECK(s.avg_us() == 0);
    CHECK(s.p99_us() == 0);
}

TEST_CASE("p99_of_known_samples") {
    FrameStats s;
    for (uint32_t i = 1; i <= 100; i++) s.add(i);
    CHECK(s.count() == 100);
    CHECK(s.min_us() == 1);
    CHECK(s.avg_us() == 50);  // 5050 / 100, integer
    CHECK(s.p99_us() == 99);
}

TEST_CASE("ring_keeps_last_512") {
    FrameStats s;
    for (uint32_t i = 0; i < 1000; i++) s.add(1000 + i);  // 1000..1999
    CHECK(s.count() == 512);
    CHECK(s.min_us() == 1000 + (1000 - 512));  // the oldest 488 samples are gone
}
