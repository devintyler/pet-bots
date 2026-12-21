// doctest main for the headless scene tests: starts LVGL once on SDL's dummy video driver (no display needed).
#define DOCTEST_CONFIG_IMPLEMENT
#include "doctest/doctest.h"
#include "platform.h"

int main(int argc, char** argv) {
    sim::platform_init(480, 480, /*headless=*/true);
    return doctest::Context(argc, argv).run();
}
