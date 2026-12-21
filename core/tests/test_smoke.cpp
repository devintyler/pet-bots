#include <doctest/doctest.h>
#include "pet/types.h"

TEST_CASE("contract version is 1") {
    CHECK(pet::CONTRACT_VERSION == 1);
}
