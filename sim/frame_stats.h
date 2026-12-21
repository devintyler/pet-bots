// Frame-time statistics over the last 512 frames. Fixed size, no heap, integer math only.
// The numbers (microseconds) are the evidence for smoothness; how it looks over VNC is not.
#pragma once
#include <algorithm>
#include <cstdint>

struct FrameStats {
    static constexpr uint32_t RING = 512;

    void add(uint32_t frame_us) {
        samples_[head_] = frame_us;
        head_ = (head_ + 1) % RING;
        if (count_ < RING) count_++;
    }
    uint32_t count() const { return count_; }
    uint32_t min_us() const {
        if (count_ == 0) return 0;
        return *std::min_element(samples_, samples_ + count_);
    }
    uint32_t avg_us() const {
        if (count_ == 0) return 0;
        uint64_t sum = 0;
        for (uint32_t i = 0; i < count_; i++) sum += samples_[i];
        return static_cast<uint32_t>(sum / count_);
    }
    // 99th percentile by the nearest-rank method: the sample at rank ceil(0.99 * n).
    uint32_t p99_us() const {
        if (count_ == 0) return 0;
        uint32_t tmp[RING];
        std::copy(samples_, samples_ + count_, tmp);
        uint32_t rank = (count_ * 99 + 99) / 100;  // ceil(n * 99 / 100), at least 1
        std::nth_element(tmp, tmp + (rank - 1), tmp + count_);
        return tmp[rank - 1];
    }

private:
    // Not a sorted list: while count_ < RING the valid samples are [0, count_); after that all slots are.
    uint32_t samples_[RING] = {};
    uint32_t head_ = 0;
    uint32_t count_ = 0;
};
