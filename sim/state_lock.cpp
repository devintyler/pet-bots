#include "state_lock.h"
#include <fcntl.h>
#include <sys/file.h>
#include <unistd.h>
#include <cerrno>
#include <cstring>
#include <filesystem>

StateLock::~StateLock() {
    if (fd_ >= 0) close(fd_);  // closing releases the flock
}

bool StateLock::acquire(const std::string& state_path, std::string& why) {
    if (fd_ >= 0) return true;
    std::error_code ec;
    std::filesystem::create_directories(std::filesystem::path(state_path).parent_path(), ec);
    std::string lock_path = state_path + ".lock";
    int fd = open(lock_path.c_str(), O_RDWR | O_CREAT | O_CLOEXEC, 0600);
    if (fd < 0) {
        why = "cannot create the lock file " + lock_path + ": " + strerror(errno);
        return false;
    }
    // LOCK_NB: do not wait for the other instance, just find out.
    if (flock(fd, LOCK_EX | LOCK_NB) != 0) {
        why = errno == EWOULDBLOCK ? "another pet_sim is using " + state_path + " (lock held on " + lock_path + ")"
                                   : "cannot lock " + lock_path + ": " + strerror(errno);
        close(fd);
        return false;
    }
    // The pid is only a hint for a human reading the file; the lock itself is the flock.
    std::string pid = std::to_string(getpid()) + "\n";
    if (ftruncate(fd, 0) == 0) (void)!write(fd, pid.data(), pid.size());
    fd_ = fd;
    return true;
}
