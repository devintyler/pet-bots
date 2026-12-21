// Loads sim/demo_timeline.json. The only place besides the trace runner that uses JSON: the core never sees it.
#pragma once
#include <cstdint>
#include <string>
#include <vector>
#include "pet/types.h"

// Reads the entries, turning each "at_offset_s" into start_unix + offset. All or nothing: any malformed
// entry (unknown kind, a field out of range, a missing key) fails the whole file and leaves `out` untouched.
bool load_demo_timeline(const std::string& path, uint32_t start_unix, std::vector<pet::Entry>& out);
