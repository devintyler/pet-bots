#!/usr/bin/env bash
# Build everything, run the C++ tests (ctest) and the Python contract tests.
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${PET_PY:-/home/devin/pet-env/bin/python}
cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug > build.log 2>&1 || { cat build.log; rm -f build.log; exit 1; }
rm -f build.log
cmake --build build -j > /dev/null
ctest --test-dir build --output-on-failure
# pytest exits 5 when it collects no tests (true until Task 2); that is not a failure.
"$PY" -m pytest tests/py -q || [ $? -eq 5 ]
