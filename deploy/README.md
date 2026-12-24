# deploy: the home starts by itself

After a reboot of the mini PC, and again when it has died, with the same options as when it was started by hand:
`8802 192.168.50.92 --place home/places/glade-deep.json --paid scenes --paid away --paid wishes`, and `data/` of the main checkout.

| File | What it does |
| --- | --- |
| `pets-home.service` | The systemd user unit, with the options in it |
| `before-start.sh` | Runs before every start: one server only, the right time, the network is there |
| `install-autostart.sh` | Puts the unit in place and switches it on. It does not start or stop the game |

## Switching it on
In the main checkout (`/home/devin/Friend/pet-bots`), after this is in `main`:
1. `deploy/install-autostart.sh --show` prints what would be installed. Then `deploy/install-autostart.sh`.
2. Stop the game that was started by hand: `pgrep -af 'node world/main.ts 8802'`, then `kill NUMBER`. Wait until the first
   command shows nothing any more (up to a minute).
3. `systemctl --user start pets-home`

Without steps 2 and 3 it takes over at the next reboot.

## From then on
| To | Do |
| --- | --- |
| see how it is | `systemctl --user status pets-home` |
| read its errors | `journalctl --user -u pets-home -e` |
| restart it, for instance after a merge | `systemctl --user restart pets-home` |
| stop it until the next reboot | `systemctl --user stop pets-home` |
| change the options | change `pets-home.service`, run the install script again, restart |
| get the owner's link | `echo "http://192.168.50.92:8802/owner?key=$(cat data/owner-key)"` (a secret; it is not written to the log) |
| undo all of this | `systemctl --user disable --now pets-home && rm ~/.config/systemd/user/pets-home.service` |

**Never start it by hand while it runs.** A second server on the same `data/` stops the first one from ever saving again
(`docs/reviews/2026-12-24-checkup.md`, finding 1). `before-start.sh` guards only what systemd starts.

## Good to know
- **It starts with your login.** This PC logs you in by itself after a reboot, so that is enough. If you log out, it stops. It would
  go on with `loginctl enable-linger`, but lingering is off on purpose on this machine, so the script leaves that alone.
- **After a long time off** the page takes a while to come: the time that was missed is worked out first (15 to 40 seconds for one to
  three days, measured on a busy PC).
- **Without internet after a reboot** it waits, and tries again and again, until the clock has been set.
- **It runs the files as they are in the main checkout** at that moment, also when a session has just changed them.
- **After five failed starts in ten minutes** it stays off: read the errors, then `systemctl --user reset-failed pets-home` and start it.
- **`kill` by hand** ends it cleanly, and it stays off. Only a crash brings it back.
