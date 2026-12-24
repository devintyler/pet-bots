#!/usr/bin/env bash
# Runs before every start of the home (pets-home.service). It changes nothing. It fails if the home should not start now.
# Usage: before-start.sh ADDRESS DATA_FOLDER
set -euo pipefail
ADDRESS=$1
DATA=$(realpath "$2")
say() { echo "before-start: $*" >&2; }

# 1. Two servers on one saved world break it: the first one can then never save again. So look who has the file open. This
#    also finds a server that is still catching up and does not listen on its port yet.
holders=$(find /proc/[0-9]*/fd -lname "$DATA/world.sqlite" 2>/dev/null | cut -d/ -f3 | sort -u | tr '\n' ' ' || true)
if [ -n "$holders" ]; then
    say "the saved world is already open in process ${holders% }. Stop that one first."
    exit 1
fi

# 2. After a reboot the clock can be wrong until the network has told it the time (the clock in this PC was over 8 hours slow on
#    2026-12-24). The home works out the time it has missed, so it must not start from a wrong one.
# 3. The home network may take a moment too, and the server can only listen on an address that is there.
for ((i = 0; i < 120; i++)); do
    clock=$(timedatectl show -p NTPSynchronized --value)
    network=$(ip -o addr show to "$ADDRESS" 2>/dev/null)
    [ "$clock" = yes ] && [ -n "$network" ] && exit 0
    [ "$i" = 0 ] && say "waiting for the right time and for the address $ADDRESS"
    sleep 5
done
say "after ten minutes: clock set by the network: $clock; address $ADDRESS: ${network:+there}${network:-missing}"
exit 1
