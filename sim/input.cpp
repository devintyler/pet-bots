#include "input.h"

void handle_key(Controls& c, uint32_t key) {
    switch (key) {
        case 'f': case 'F': c.app->press(pet::Action::Feed); break;
        case 'p': case 'P': c.app->press(pet::Action::Pet); break;
        case 'l': case 'L': c.app->press(pet::Action::Play); break;
        case '1': case '2': case '3': case '4': c.app->set_speed(static_cast<int>(key - '1')); break;
        case 'm': case 'M':
            c.shape = c.shape == pet::Shape::Square ? pet::Shape::Round : pet::Shape::Square;
            c.scene->set_shape(c.shape);
            break;
        case 's': case 'S': c.save_requested = true; break;
        case 'q': case 'Q': case LV_KEY_ESC: c.quit = true; break;
        default: break;
    }
}

static void on_key(lv_event_t* e) {
    handle_key(*static_cast<Controls*>(lv_event_get_user_data(e)), lv_event_get_key(e));
}

void install_key_handler(lv_group_t* group, lv_obj_t* screen, Controls* c) {
    lv_group_add_obj(group, screen);  // the first object in a group has the focus, and the focus gets the keys
    lv_obj_add_event_cb(screen, on_key, LV_EVENT_KEY, c);
}
