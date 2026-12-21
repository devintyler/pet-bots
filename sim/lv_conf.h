// LVGL configuration for the simulator. Only what differs from LVGL's defaults is set here;
// everything else comes from lv_conf_internal.h. The firmware gets its own file later with the same UI options.
#ifndef LV_CONF_H
#define LV_CONF_H

#define LV_COLOR_DEPTH 16

#define LV_USE_STDLIB_MALLOC LV_STDLIB_BUILTIN
/* 4 MB: a full-screen ARGB snapshot (480x480x4 = 0.9 MB) must fit. The sim has RAM to spare. */
#define LV_MEM_SIZE (4 * 1024 * 1024)
#define LV_USE_STDLIB_STRING LV_STDLIB_BUILTIN
#define LV_USE_STDLIB_SPRINTF LV_STDLIB_BUILTIN

#define LV_USE_OS LV_OS_NONE   /* one thread: the web build has none either */
#define LV_USE_LOG 0

#define LV_FONT_MONTSERRAT_14 1  /* the only font for now */
#define LV_FONT_DEFAULT &lv_font_montserrat_14

#define LV_USE_SNAPSHOT 1      /* headless tests read the screen back through this */

#define LV_USE_SDL 1
#define LV_SDL_INCLUDE_PATH <SDL2/SDL.h>
#define LV_SDL_ACCELERATED 0   /* software renderer: works with the dummy video driver (no display) too */
#define LV_SDL_DIRECT_EXIT 0   /* closing the window must return to our loop, not call exit() */

#endif
