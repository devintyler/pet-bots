#!/usr/bin/env bash
# Switches the nightly copy off this machine on: one line in your crontab, like the other backups. No root needed. It sends
# nothing now. cron starts with the machine, with nobody logged in; a night the machine is off is left to the next one.
#   deploy/install-backup.sh --show    only prints the line it would add
#   deploy/install-backup.sh           adds it, once
set -euo pipefail
cd "$(dirname "$0")/.."
HERE=$PWD
LOG=$HOME/.config/pets-home/backup.log
MARK='# pets-home backup'
stop() { echo "$*" >&2; exit 1; }

line="40 4 * * * cd $HERE && { date; /usr/bin/node world/tools/backup.ts run; } >> $LOG 2>&1 $MARK"
if [ "${1:-}" = --show ]; then echo "$line"; exit 0; fi
[ $# = 0 ] || stop "usage: deploy/install-backup.sh [--show]"

[ "$(id -u)" != 0 ] || stop "Run this as yourself, not with sudo."
# cron reads % as a new line, and the path goes in unquoted.
[[ "$HERE" != *[[:space:]%\'\"\;\&\|]* ]] || stop "The path $HERE has a character in it that a crontab line cannot hold."
[ -d .git ] || stop "This is a worktree. Run it in the main checkout: the saved world is there."
[ -f data/world.sqlite ] || stop "There is no saved world in $HERE/data: this is not the owner's checkout."
[ -f "${PETS_BACKUP_CONFIG:-$HOME/.config/pets-home/backup.env}" ] || stop "Copies are not set up yet. See deploy/README.md."
# Asks the bucket what it holds: fails if the setup is wrong, or the key cannot list it.
/usr/bin/node world/tools/backup.ts list >/dev/null || stop "Put that right first. See deploy/README.md."

# Every other line of the crontab stays as it is.
old=$(crontab -l 2>/dev/null || true)
{ [ -z "$old" ] || printf '%s\n' "$old" | grep -vF "$MARK" || true; echo "$line"; } | crontab -

echo "Switched on: every night at 04:40. What each run said: $LOG"
