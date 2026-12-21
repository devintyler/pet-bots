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

# ---- Simulator (Plan 2) ----
# The shell's pure part (no LVGL, no SDL): sprite sheets, animation, the app logic. Compiled into the sim and,
# later, the firmware.
file(GLOB SHELL_SRC CONFIGURE_DEPENDS shell/*.cpp)
add_library(pet_shell STATIC ${SHELL_SRC})
target_include_directories(pet_shell PUBLIC shell)
target_link_libraries(pet_shell PUBLIC pet_core)
target_compile_options(pet_shell PUBLIC -Wall -Wextra -Werror)

file(GLOB SHELL_TEST_SRC CONFIGURE_DEPENDS shell/tests/*.cpp)
add_executable(pet_shell_tests ${SHELL_TEST_SRC})
target_link_libraries(pet_shell_tests PRIVATE pet_shell doctest::doctest)
target_include_directories(pet_shell_tests PRIVATE ${doctest_SOURCE_DIR})
target_compile_definitions(pet_shell_tests PRIVATE PET_ART_DIR="${CMAKE_SOURCE_DIR}/art")
add_test(NAME shell_tests COMMAND pet_shell_tests)

# Tests for the sim's pure helpers (no LVGL needed).
add_executable(pet_sim_tests sim/tests/test_frame_stats.cpp sim/tests/test_demo_timeline.cpp sim/tests/main.cpp sim/demo_timeline.cpp)
target_link_libraries(pet_sim_tests PRIVATE pet_core nlohmann_json::nlohmann_json doctest::doctest)
target_include_directories(pet_sim_tests PRIVATE sim ${doctest_SOURCE_DIR})
target_compile_definitions(pet_sim_tests PRIVATE PET_SIM_DIR="${CMAKE_SOURCE_DIR}/sim")
add_test(NAME sim_tests COMMAND pet_sim_tests)

# LVGL, pinned to a release tag; our lv_conf.h lives in sim/. Demos, examples and ThorVG are not needed.
set(LV_BUILD_CONF_PATH ${CMAKE_SOURCE_DIR}/sim/lv_conf.h CACHE PATH "" FORCE)
set(CONFIG_LV_BUILD_DEMOS OFF CACHE BOOL "" FORCE)
set(CONFIG_LV_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(CONFIG_LV_USE_THORVG_INTERNAL OFF CACHE BOOL "" FORCE)
FetchContent_Declare(lvgl
  GIT_REPOSITORY https://github.com/lvgl/lvgl.git
  GIT_TAG v9.3.0
  GIT_SHALLOW TRUE)
FetchContent_MakeAvailable(lvgl)
find_package(SDL2 REQUIRED)
target_link_libraries(lvgl PUBLIC SDL2::SDL2)


# Runs with no display at all (DISPLAY unset), as CI would.
add_test(NAME sim_probe_headless COMMAND ${CMAKE_COMMAND} -E env --unset=DISPLAY $<TARGET_FILE:pet_sim> --probe --headless --frames 60)
set_tests_properties(sim_probe_headless PROPERTIES PASS_REGULAR_EXPRESSION "frames=60 ")

# The LVGL scene (shared with the firmware later), the sim's snapshot helper, and the headless scene tests.
add_library(pet_ui STATIC shell/ui/scene.cpp)
target_include_directories(pet_ui PUBLIC shell shell/ui)
target_link_libraries(pet_ui PUBLIC pet_shell lvgl::lvgl)

add_library(pet_sim_support STATIC sim/platform_sdl.cpp sim/snapshot.cpp sim/input.cpp)
target_include_directories(pet_sim_support PUBLIC sim)
target_link_libraries(pet_sim_support PUBLIC lvgl::lvgl pet_core pet_ui)

add_executable(pet_scene_tests sim/tests/test_scene_headless.cpp sim/tests/test_input_headless.cpp sim/tests/scene_main.cpp)
target_link_libraries(pet_scene_tests PRIVATE pet_ui pet_sim_support doctest::doctest)
target_include_directories(pet_scene_tests PRIVATE ${doctest_SOURCE_DIR})
target_compile_definitions(pet_scene_tests PRIVATE PET_ART_DIR="${CMAKE_SOURCE_DIR}/art")
add_test(NAME scene_tests COMMAND ${CMAKE_COMMAND} -E env --unset=DISPLAY $<TARGET_FILE:pet_scene_tests>)

add_executable(pet_sim sim/main.cpp sim/demo_timeline.cpp)
target_link_libraries(pet_sim PRIVATE pet_ui pet_sim_support nlohmann_json::nlohmann_json)
target_compile_definitions(pet_sim PRIVATE PET_ART_DIR="${CMAKE_SOURCE_DIR}/art" PET_SIM_DIR="${CMAKE_SOURCE_DIR}/sim")
