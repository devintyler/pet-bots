#include <unistd.h>
#include <filesystem>
#include <string>
#include "doctest/doctest.h"
#include "state_lock.h"

namespace fs = std::filesystem;

struct LockDir {
    fs::path dir = fs::temp_directory_path() / ("pet_lock_test_" + std::to_string(getpid()));
    LockDir() { fs::create_directories(dir); }
    ~LockDir() { fs::remove_all(dir); }
};

TEST_CASE("a_second_lock_on_the_same_state_file_is_refused_until_the_first_is_released") {
    LockDir d;
    std::string state = (d.dir / "state.bin").string();
    std::string why;
    {
        StateLock a;
        REQUIRE(a.acquire(state, why));
        StateLock b;
        CHECK_FALSE(b.acquire(state, why));
        CHECK(why.find("another pet_sim") != std::string::npos);
    }
    StateLock c;  // the first one is gone (a crashed process releases its lock too: the kernel does it)
    CHECK(c.acquire(state, why));
}

TEST_CASE("different_state_files_do_not_conflict") {
    LockDir d;
    std::string why;
    StateLock a, b;
    CHECK(a.acquire((d.dir / "one.bin").string(), why));
    CHECK(b.acquire((d.dir / "two.bin").string(), why));
}

TEST_CASE("acquiring_twice_on_one_object_is_harmless") {
    LockDir d;
    std::string why;
    StateLock a;
    CHECK(a.acquire((d.dir / "state.bin").string(), why));
    CHECK(a.acquire((d.dir / "state.bin").string(), why));
}

TEST_CASE("an_unusable_folder_is_reported") {
    StateLock a;
    std::string why;
    CHECK_FALSE(a.acquire("/proc/definitely/not/there/state.bin", why));
    CHECK_FALSE(why.empty());
}
