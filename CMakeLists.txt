cmake_minimum_required(VERSION 3.20)
project(pet_bots CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Must come before any target is created: add_compile_options() only affects targets defined after it, and the code
# under test (core, shell) is a library defined below.
# -DPET_SANITIZE=ON builds everything with AddressSanitizer and UBSan (tools/test_asan.sh does that for the tests).
option(PET_SANITIZE "Build with AddressSanitizer and UBSan" OFF)
if(PET_SANITIZE)
  add_compile_options(-fsanitize=address,undefined -fno-omit-frame-pointer -fno-sanitize-recover=undefined)
  add_link_options(-fsanitize=address,undefined)
endif()

# Two builds from one source tree: the desktop one (tests + pet_sim, SDL2 from the system) and the browser one
# (emcmake: only pet_web, SDL2 from Emscripten's port). Everything outside the platform glue is shared.
if(EMSCRIPTEN)
  add_compile_options(-sUSE_SDL=2 -fexceptions)  # exceptions: the demo timeline loader catches JSON errors
  add_link_options(-sUSE_SDL=2 -fexceptions)
endif()

include(FetchContent)
# Every fetched dependency is pinned to a release tag.
if(NOT EMSCRIPTEN)
  FetchContent_Declare(doctest
    GIT_REPOSITORY https://github.com/doctest/doctest.git
    GIT_TAG v2.4.11)
  FetchContent_MakeAvailable(doctest)
endif()
FetchContent_Declare(json
  URL https://github.com/nlohmann/json/releases/download/v3.11.3/json.tar.xz)
FetchContent_MakeAvailable(json)

# The core: no I/O, no floats, no heap. Sources are picked up by glob so each task just adds a file.
file(GLOB CORE_SRC CONFIGURE_DEPENDS core/src/*.cpp)
add_library(pet_core STATIC ${CORE_SRC})
target_include_directories(pet_core PUBLIC core/include)
target_compile_options(pet_core PUBLIC -Wall -Wextra -Werror)

# The shell's pure part (no LVGL, no SDL): sprite sheets, animation, the app logic. Compiled into the sim and,
# later, the firmware.
file(GLOB SHELL_SRC CONFIGURE_DEPENDS shell/*.cpp)
add_library(pet_shell STATIC ${SHELL_SRC})
target_include_directories(pet_shell PUBLIC shell)
target_link_libraries(pet_shell PUBLIC pet_core)
target_compile_options(pet_shell PUBLIC -Wall -Wextra -Werror)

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
if(NOT EMSCRIPTEN)
  find_package(SDL2 REQUIRED)
  target_link_libraries(lvgl PUBLIC SDL2::SDL2)
endif()

# The LVGL scene (shared with the firmware later), and the sim's SDL glue, snapshot helper and key handling.
add_library(pet_ui STATIC shell/ui/scene.cpp)
target_include_directories(pet_ui PUBLIC shell shell/ui)
target_link_libraries(pet_ui PUBLIC pet_shell lvgl::lvgl)

add_library(pet_sim_support STATIC sim/platform_sdl.cpp sim/snapshot.cpp sim/input.cpp)
target_include_directories(pet_sim_support PUBLIC sim)
target_link_libraries(pet_sim_support PUBLIC lvgl::lvgl pet_core pet_ui)

if(EMSCRIPTEN)
  # ---- Browser build ----
  # The sprite sheet and demo timeline are baked into index.data (preloaded into the page's virtual file system
  # at the same paths main.cpp looks for), so the page loads nothing from anywhere else.
  add_executable(pet_web sim/main.cpp sim/demo_timeline.cpp sim/state_lock.cpp)
  target_link_libraries(pet_web PRIVATE pet_ui pet_sim_support nlohmann_json::nlohmann_json)
  target_compile_definitions(pet_web PRIVATE PET_ART_DIR="/art" PET_SIM_DIR="/sim")
  set_target_properties(pet_web PROPERTIES
    OUTPUT_NAME index SUFFIX .html RUNTIME_OUTPUT_DIRECTORY ${CMAKE_BINARY_DIR}/web)
  target_link_options(pet_web PRIVATE
    # "SHELL:" keeps each flag with its value; plain options would be de-duplicated (the repeated flag would vanish).
    "SHELL:--shell-file ${CMAKE_SOURCE_DIR}/sim/web/shell.html"
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/art/placeholder/blob.psheet@/art/placeholder/blob.psheet"
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/sim/demo_timeline.json@/sim/demo_timeline.json"
    -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=33554432)
  return()
endif()

# ---- Desktop build: tests and pet_sim ----

file(GLOB TEST_SRC CONFIGURE_DEPENDS core/tests/*.cpp)
add_executable(pet_tests ${TEST_SRC})
target_link_libraries(pet_tests PRIVATE pet_core doctest::doctest)
target_include_directories(pet_tests PRIVATE ${doctest_SOURCE_DIR})

enable_testing()
add_test(NAME core_tests COMMAND pet_tests)

# Golden traces: the runner is the only place that uses nlohmann/json besides the sim (never the core).
add_executable(trace_runner tools/trace_runner/main.cpp)
target_link_libraries(trace_runner PRIVATE pet_core nlohmann_json::nlohmann_json)

file(GLOB TRACE_FILES CONFIGURE_DEPENDS ${CMAKE_SOURCE_DIR}/traces/*.json)
add_test(NAME golden_traces COMMAND trace_runner ${TRACE_FILES})

file(GLOB SHELL_TEST_SRC CONFIGURE_DEPENDS shell/tests/*.cpp)
add_executable(pet_shell_tests ${SHELL_TEST_SRC})
target_link_libraries(pet_shell_tests PRIVATE pet_shell doctest::doctest)
target_include_directories(pet_shell_tests PRIVATE ${doctest_SOURCE_DIR})
target_compile_definitions(pet_shell_tests PRIVATE PET_ART_DIR="${CMAKE_SOURCE_DIR}/art")
add_test(NAME shell_tests COMMAND pet_shell_tests)

# Tests for the sim's pure helpers (no LVGL needed).
add_executable(pet_sim_tests sim/tests/test_frame_stats.cpp sim/tests/test_demo_timeline.cpp sim/tests/test_state_lock.cpp sim/tests/main.cpp sim/demo_timeline.cpp sim/state_lock.cpp)
target_link_libraries(pet_sim_tests PRIVATE pet_core nlohmann_json::nlohmann_json doctest::doctest)
target_include_directories(pet_sim_tests PRIVATE sim ${doctest_SOURCE_DIR})
target_compile_definitions(pet_sim_tests PRIVATE PET_SIM_DIR="${CMAKE_SOURCE_DIR}/sim")
add_test(NAME sim_tests COMMAND pet_sim_tests)

add_executable(pet_scene_tests sim/tests/test_scene_headless.cpp sim/tests/test_input_headless.cpp sim/tests/scene_main.cpp)
target_link_libraries(pet_scene_tests PRIVATE pet_ui pet_sim_support doctest::doctest)
target_include_directories(pet_scene_tests PRIVATE ${doctest_SOURCE_DIR})
target_compile_definitions(pet_scene_tests PRIVATE PET_ART_DIR="${CMAKE_SOURCE_DIR}/art")
add_test(NAME scene_tests COMMAND ${CMAKE_COMMAND} -E env --unset=DISPLAY $<TARGET_FILE:pet_scene_tests>)

add_executable(pet_sim sim/main.cpp sim/demo_timeline.cpp sim/state_lock.cpp)
target_link_libraries(pet_sim PRIVATE pet_ui pet_sim_support nlohmann_json::nlohmann_json)
target_compile_definitions(pet_sim PRIVATE PET_ART_DIR="${CMAKE_SOURCE_DIR}/art" PET_SIM_DIR="${CMAKE_SOURCE_DIR}/sim")

# No display at all: DISPLAY and WAYLAND_DISPLAY unset and SDL forced to x11 (otherwise SDL may find another way to
# open a window and the test would prove nothing). The same command fails without --headless and works with it,
# so the flag is what makes the no-display run possible.
set(NO_DISPLAY_ENV ${CMAKE_COMMAND} -E env --unset=DISPLAY --unset=WAYLAND_DISPLAY SDL_VIDEODRIVER=x11)
add_test(NAME sim_probe_headless COMMAND ${NO_DISPLAY_ENV} $<TARGET_FILE:pet_sim> --probe --headless --frames 60)
set_tests_properties(sim_probe_headless PROPERTIES PASS_REGULAR_EXPRESSION "frames=60 ")
add_test(NAME sim_probe_without_headless_flag_fails_cleanly COMMAND ${NO_DISPLAY_ENV} $<TARGET_FILE:pet_sim> --probe --frames 60)
set_tests_properties(sim_probe_without_headless_flag_fails_cleanly PROPERTIES WILL_FAIL TRUE)  # exit code only
