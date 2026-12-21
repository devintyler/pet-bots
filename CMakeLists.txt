cmake_minimum_required(VERSION 3.20)
project(pet_bots CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

include(FetchContent)
# Every fetched dependency is pinned to a release tag.
FetchContent_Declare(doctest
  GIT_REPOSITORY https://github.com/doctest/doctest.git
  GIT_TAG v2.4.11)
FetchContent_MakeAvailable(doctest)

# The core: no I/O, no floats, no heap. Sources are picked up by glob so each task just adds a file.
file(GLOB CORE_SRC CONFIGURE_DEPENDS core/src/*.cpp)
add_library(pet_core STATIC ${CORE_SRC})
target_include_directories(pet_core PUBLIC core/include)
target_compile_options(pet_core PUBLIC -Wall -Wextra -Werror)

file(GLOB TEST_SRC CONFIGURE_DEPENDS core/tests/*.cpp)
add_executable(pet_tests ${TEST_SRC})
target_link_libraries(pet_tests PRIVATE pet_core doctest::doctest)
target_include_directories(pet_tests PRIVATE ${doctest_SOURCE_DIR})

enable_testing()
add_test(NAME core_tests COMMAND pet_tests)

# Golden traces: the runner is the only place that uses nlohmann/json (never the core).
FetchContent_Declare(json
  URL https://github.com/nlohmann/json/releases/download/v3.11.3/json.tar.xz)
FetchContent_MakeAvailable(json)
add_executable(trace_runner tools/trace_runner/main.cpp)
target_link_libraries(trace_runner PRIVATE pet_core nlohmann_json::nlohmann_json)

file(GLOB TRACE_FILES CONFIGURE_DEPENDS ${CMAKE_SOURCE_DIR}/traces/*.json)
add_test(NAME golden_traces COMMAND trace_runner ${TRACE_FILES})
