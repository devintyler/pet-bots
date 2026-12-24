#!/usr/bin/env bash
# Lets the home start by itself. No root needed. It never starts, stops or restarts the game: the steps for that are
# printed at the end, and stand in deploy/README.md.
#   deploy/install-autostart.sh --show    only prints the unit it would install
#   deploy/install-autostart.sh           puts it in place and switches it on for the next login or reboot
set -euo pipefail
cd "$(dirname "$0")/.."
HERE=$PWD
NAME=pets-home.service
UNITS=${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user
stop() { echo "$*" >&2; exit 1; }

unit() { sed "s|@CHECKOUT@|$HERE|g" deploy/$NAME; }
if [ "${1:-}" = --show ]; then unit; exit 0; fi
[ $# = 0 ] || stop "usage: deploy/install-autostart.sh [--show]"

[ "$(id -u)" != 0 ] || stop "Run this as yourself, not with sudo."
[[ "$HERE" != *[[:space:]%\|\&]* ]] || stop "The path $HERE has a character in it that a unit file cannot hold."
[ -d .git ] || stop "This is a worktree. Run it in the main checkout: the saved world is there."
[ -f data/world.sqlite ] || stop "There is no saved world in $HERE/data: this is not the owner's checkout."
[ -d node_modules/three ] || stop "Run 'npm ci' here first."
/usr/bin/node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 18) ? 0 : 1)' || stop "/usr/bin/node has to be 22.18 or newer."

mkdir -p "$UNITS"
unit > "$UNITS/$NAME"
systemctl --user daemon-reload
systemctl --user enable "$NAME"

cat <<END

Installed. It will start by itself from the next login or reboot on. Nothing was started or stopped now.
To hand over to it right away (the home is gone for a moment):
  1. See who runs the game now:   pgrep -af 'node world/main.ts 8802'
  2. Stop that one:               kill NUMBER      (up to a minute; wait until step 1 shows nothing)
  3. Start it the new way:        systemctl --user start pets-home
  4. See that it runs:            systemctl --user status pets-home
END
