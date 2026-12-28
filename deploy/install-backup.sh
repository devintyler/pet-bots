#!/usr/bin/env bash
# Switches the nightly copy off this machine on. No root needed. It sends nothing now.
#   deploy/install-backup.sh --show    only prints what it would install
#   deploy/install-backup.sh           puts the unit and the timer in place and starts the timer
set -euo pipefail
cd "$(dirname "$0")/.."
HERE=$PWD
UNITS=${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user
stop() { echo "$*" >&2; exit 1; }

unit() { sed "s|@CHECKOUT@|$HERE|g" "deploy/$1"; }
if [ "${1:-}" = --show ]; then unit pets-backup.service; echo; unit pets-backup.timer; exit 0; fi
[ $# = 0 ] || stop "usage: deploy/install-backup.sh [--show]"

[ "$(id -u)" != 0 ] || stop "Run this as yourself, not with sudo."
[[ "$HERE" != *[[:space:]%\|\&]* ]] || stop "The path $HERE has a character in it that a unit file cannot hold."
[ -d .git ] || stop "This is a worktree. Run it in the main checkout: the saved world is there."
[ -f data/world.sqlite ] || stop "There is no saved world in $HERE/data: this is not the owner's checkout."
# Asks the bucket what it holds: fails if the setup is missing or wrong, or `init` has not been run.
[ -f "${PETS_BACKUP_CONFIG:-$HOME/.config/pets-home/backup.env}" ] || stop "Copies are not set up yet. See deploy/README.md."
/usr/bin/node world/tools/backup.ts list >/dev/null || stop "Put that right first. See deploy/README.md."

mkdir -p "$UNITS"
for f in pets-backup.service pets-backup.timer; do unit $f > "$UNITS/$f"; done
systemctl --user daemon-reload
systemctl --user enable --now pets-backup.timer

cat <<END

Switched on: every night at about 04:40. To send the first one now and see that it works:
  systemctl --user start pets-backup && node world/tools/backup.ts list
END
