#!/usr/bin/env bash
# The C++ tests that need no window (core, golden traces, shell, sim helpers) under AddressSanitizer + UBSan,
# in their own build folder. The exactly-sized buffers in the parser tests only bite under a sanitizer.
set -euo pipefail
cd "$(dirname "$0")/.."
cmake -S . -B build-asan -DCMAKE_BUILD_TYPE=Debug -DPET_SANITIZE=ON > build-asan.log 2>&1 || { cat build-asan.log; rm -f build-asan.log; exit 1; }
rm -f build-asan.log
cmake --build build-asan -j --target pet_tests trace_runner pet_shell_tests pet_sim_tests > /dev/null
ASAN_OPTIONS=detect_leaks=0 ctest --test-dir build-asan --output-on-failure -R 'core_tests|golden_traces|shell_tests|sim_tests'
