#include "snapshot.h"
#include <cstdio>
#include <cstring>
#include "pet/persist.h"  // crc32: PNG chunks use the same CRC-32 as our save files

bool snapshot_rgb(lv_obj_t* obj, Pixels& out) {
    lv_draw_buf_t* buf = lv_snapshot_take(obj, LV_COLOR_FORMAT_ARGB8888);
    if (!buf) return false;
    out.w = static_cast<int>(buf->header.w);
    out.h = static_cast<int>(buf->header.h);
    out.rgb.assign(static_cast<size_t>(out.w) * out.h * 3, 0);
    for (int y = 0; y < out.h; y++) {
        const uint8_t* row = buf->data + static_cast<size_t>(y) * buf->header.stride;
        for (int x = 0; x < out.w; x++) {  // ARGB8888 is stored as B, G, R, A bytes
            uint8_t* d = &out.rgb[(static_cast<size_t>(y) * out.w + x) * 3];
            d[0] = row[x * 4 + 2];
            d[1] = row[x * 4 + 1];
            d[2] = row[x * 4 + 0];
        }
    }
    lv_draw_buf_destroy(buf);
    return true;
}

namespace {

void put32(std::vector<uint8_t>& v, uint32_t x) {  // big-endian, as PNG wants
    for (int s = 24; s >= 0; s -= 8) v.push_back(static_cast<uint8_t>(x >> s));
}

void chunk(std::vector<uint8_t>& png, const char* type, const std::vector<uint8_t>& data) {
    put32(png, static_cast<uint32_t>(data.size()));
    std::vector<uint8_t> body(type, type + 4);
    body.insert(body.end(), data.begin(), data.end());
    png.insert(png.end(), body.begin(), body.end());
    put32(png, pet::crc32(body.data(), body.size()));  // the CRC covers the type and the data
}

}  // namespace

bool write_png(const char* path, const Pixels& p) {
    // Raw image data: each row starts with a filter byte (0 = none).
    std::vector<uint8_t> raw;
    raw.reserve(static_cast<size_t>(p.h) * (p.w * 3 + 1));
    for (int y = 0; y < p.h; y++) {
        raw.push_back(0);
        raw.insert(raw.end(), &p.rgb[static_cast<size_t>(y) * p.w * 3], &p.rgb[static_cast<size_t>(y) * p.w * 3] + p.w * 3);
    }
    // zlib wrapper around "stored" deflate blocks of at most 65535 bytes each.
    std::vector<uint8_t> z = {0x78, 0x01};
    uint32_t a = 1, b = 0;  // Adler-32
    for (uint8_t c : raw) { a = (a + c) % 65521; b = (b + a) % 65521; }
    for (size_t off = 0; off < raw.size() || off == 0;) {
        size_t n = raw.size() - off < 65535 ? raw.size() - off : 65535;
        bool last = off + n >= raw.size();
        z.push_back(last ? 1 : 0);
        z.push_back(n & 0xFF); z.push_back(n >> 8);
        z.push_back(~n & 0xFF); z.push_back((~n >> 8) & 0xFF);
        z.insert(z.end(), raw.begin() + off, raw.begin() + off + n);
        off += n;
        if (last) break;
    }
    put32(z, (b << 16) | a);

    std::vector<uint8_t> png = {0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    std::vector<uint8_t> ihdr;
    put32(ihdr, p.w);
    put32(ihdr, p.h);
    ihdr.insert(ihdr.end(), {8, 2, 0, 0, 0});  // 8 bits, RGB, deflate, no filter scheme, no interlace
    chunk(png, "IHDR", ihdr);
    chunk(png, "IDAT", z);
    chunk(png, "IEND", {});

    FILE* f = fopen(path, "wb");
    if (!f) return false;
    bool ok = fwrite(png.data(), 1, png.size(), f) == png.size();
    return (fclose(f) == 0) && ok;
}

bool snapshot_png(lv_obj_t* obj, const char* path) {
    Pixels p;
    return snapshot_rgb(obj, p) && write_png(path, p);
}
