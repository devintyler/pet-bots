# deploy: the home starts by itself

After a reboot of the mini PC, and again when it has died. Installed since 2026-12-24. The options are in `pets-home.service`:
port 8802 on the home address and the Tailscale one, the deep glade, and all five paid jobs (`scenes`, `away`, `wishes`, `forms`, `eggs`);
`data/` of the main checkout.

| File | What it does |
| --- | --- |
| `pets-home.service` | The systemd user unit, with the options in it |
| `before-start.sh` | Runs before every start: one server only, the right time, the network is there |
| `install-autostart.sh` | Puts the unit in place and switches it on. It does not start or stop the game |
| `pets-backup.service`, `.timer` | Every night, a copy of the home off this machine. **Off until you set it up** (below) |
| `install-backup.sh` | Switches the nightly copying on |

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

A second start by hand while it runs does no harm any more: it is refused. **To put back a copy of the world:** stop it, then
`node world/tools/restore.ts` (`world/README.md`), then start it.

## Copies off this machine (Backblaze)
Every night at about 04:40 the home's newest nightly copy goes to a bucket of yours as **one file**, encrypted on this machine
(`gpg`, AES256) before it leaves, with Backblaze's `b2` tool: the same way as your other backups, and it uses the same `b2`
(`~/.local/share/xfriend-offsite/venv/bin/b2`; `PETS_B2` names another). **Nothing is sent until you have done these steps.**

**The password in step 4 is the key to the copies. Backblaze cannot read them without it, and neither can you: if you lose it,
the copies are lost.** It has to exist somewhere that is not this machine, or it dies with the disk.

| Goes | Stays here |
| --- | --- |
| the newest nightly copy of the world (creatures, their history, settings, anything you named or said) | `.env` and the model keys |
| what was spent | the owner's link (`owner-key`) and the password's hash |
| the kept moments | the server's logs |
| the studio's eggs and forms | the other local copies (older nights, `before-…`, `replaced-…`) |
| `inbox.jsonl`, your notes from the admin panel | the code (it is on GitHub), your sound mix and marks in the checkout |

The world is taken from the home's own finished nightly copy, which is checked to open, never from the database while it runs.
The file is opened again here before it is sent, and not sent if it does not read back. It is a few megabytes.

**Your part, once** (in the main checkout):
1. At backblaze.com, **B2 Cloud Storage**: a **Private** bucket (Object Lock off), and an **Application Key** for **that bucket
   only**, **Read and Write**. It shows a `keyID` and an `applicationKey`, the second one only once.
2. **Old files.** Each night has a file of its own, and nothing here deletes any. On the bucket, **Lifecycle Settings →
   Use custom rules**: file name prefix `home/`, **days from uploading to hiding: 60**, **days from hiding to deleting: 1**. So
   the last two months stay, and older ones go by themselves. (Without the rule they pile up and are paid for.)
3. Make the settings file, readable by you alone: `mkdir -p -m 700 ~/.config/pets-home`, then
   `(umask 077; nano ~/.config/pets-home/backup.env)` with three lines:

       PETS_BACKUP_BUCKET=YOUR-BUCKET
       PETS_BACKUP_KEY_ID=the keyID
       PETS_BACKUP_KEY=the applicationKey

   (The first version had `PETS_BACKUP_REPOSITORY=s3:…/BUCKET/home` there instead. That still works: the bucket is taken from it.)
4. Make the password: `(umask 077; openssl rand -base64 33 > ~/.config/pets-home/backup-password)`. Show it once with
   `cat ~/.config/pets-home/backup-password` and **put it into your password manager now.**
5. `node world/tools/backup.ts run`, then `node world/tools/backup.ts check`.
6. Switch it on: `deploy/install-backup.sh`

**Looking after it.** Nothing tells you by itself when it stops working, so look now and then:

| To | Do |
| --- | --- |
| see the files in the bucket | `node world/tools/backup.ts list` |
| see that the last run went well, and when the next is | `systemctl --user status pets-backup; systemctl --user list-timers pets-backup.timer` |
| read its errors | `journalctl --user -u pets-backup -e` |
| download the newest and read it back | `node world/tools/backup.ts check` |
| switch it off | `systemctl --user disable --now pets-backup.timer` |

**Getting a home back.** With only the bucket name, a key for it and the password:
1. Put `backup.env` and `backup-password` back as in steps 3 and 4, the password **from your password manager** (do not make a
   new one). A new application key is fine.
2. On a new machine: the code with `npm ci`, and the `b2` tool. Stop the home, and on a new machine **do not start it yet**:
   what is already there is never written over.
3. `node world/tools/backup.ts fetch` (the newest; for another, its name from `list`: `fetch NAME`)
4. `node world/tools/restore.ts fetched-world-DAY.sqlite`, with the name that `fetch` printed.
5. Start the home. On a new machine: put your model key into `.env` again, use the new owner's link, set the password again,
   and only then switch the nightly copying on.

**By hand, without this code:** download the newest file of the `home/` folder from the bucket on backblaze.com (or
`b2 file download b2://BUCKET/home/NAME here.gpg`), then in an empty folder
`gpg -d here.gpg | tar -xzf -` (it asks for the password). `copies/world-DAY.sqlite` is the world: a SQLite file, which
`node world/tools/restore.ts` can take once it is put among the `copies/` of a data folder with the name `fetched-world-DAY.sqlite`.
The rest is `copies/spending.sqlite`, `copies/moments.sqlite`, `copies/studio/` and `inbox.jsonl`: put them in `data/`.

## Good to know
- **It starts with your login.** This PC logs you in by itself after a reboot, so that is enough. If you log out, it stops. It would
  go on with `loginctl enable-linger`, but lingering is off on purpose on this machine, so the script leaves that alone.
- **After a long time off** the page opens at once and shows its loading picture until the missed time is worked out: about two seconds
  for each day.
- **Without internet after a reboot** it waits, and tries again and again, until the clock has been set.
- **It runs the files as they are in the main checkout** at that moment, also when a session has just changed them.
- **After five failed starts in ten minutes** it stays off: read the errors, then `systemctl --user reset-failed pets-home` and start it.
- **`kill` by hand** ends it cleanly, and it stays off. Only a crash brings it back.
