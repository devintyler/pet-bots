// A lock file next to the state file, so two running sims cannot save over each other.
#pragma once
#include <string>

// Holds `<state>.lock` with flock() until destroyed. The kernel drops an flock when its process dies, so a crashed
// sim never leaves a stale lock behind (a plain "lock file exists" check would).
class StateLock {
public:
    StateLock() = default;
    ~StateLock();
    StateLock(const StateLock&) = delete;
    StateLock& operator=(const StateLock&) = delete;

    // Takes the lock, creating the state's folder if needed. Already holding it counts as success. On failure `why`
    // says what to tell the owner ("another pet_sim is using ..." or the system's reason).
    bool acquire(const std::string& state_path, std::string& why);

private:
    int fd_ = -1;
};
