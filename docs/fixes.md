# Fixes: bugs and improvements

Small things, fixed in rounds by one agent that takes all open ones together (the `fixes` skill). Big features are in
[backlog.md](backlog.md). **Every bug or improvement goes here the moment it is said.** An item leaves only when the owner has
seen it work (or drops it).

Priority: **P1** broken or in the way · **P2** wanted soon · **P3** someday.
State: `open` · `taken` (a round has it) · `to try` (in the game) · removed when confirmed.

## Bugs
| Id | P | What the owner saw | State |
| --- | --- | --- | --- |

## Improvements
| Id | P | What | State |
| --- | --- | --- | --- |
| I16 | P2 | Two sound mixes to start from, one for the iPhone and one for the desktop, chosen by the kind of device and not by browser (no Android for now). The phone's silent switch stays the way to mute it | to try: both mixes start as before. On the phone and on the PC, mix by ear and press Copy these settings: the line begins with iPhone or desktop. Send both to become the two new defaults (the owner comes back to this later) |
| I19 | P2 | An easier way to sign in than the long owner link: the owner's own Tailscale devices signed in by themselves, and a short password (4 characters are enough) for anything else; plain when one is only looking | to try: (1) open the home over Tailscale from your own phone or PC (the `--also` address, not the home network): it opens as yours, with no link and no typing; a friend's shared-in device, a tagged one, the home-network address and a Tailscale serve/Funnel address still only look. (2) Admin panel → Signing in: the password may be 4 characters; a tick “My own Tailscale devices sign in by themselves” turns the recognition off. “Sign out every other browser” now signs your own Tailscale devices out only until their next visit of the page. (3) A visitor sees “Only looking · tap to sign in” in the corner, opening to a password field or to how to get one; the long link still works. Not seen: a real Tailscale device (the tests use a pretend daemon) (the owner comes back to this later) |

## To try
| What | Since |
| --- | --- |
| B26 | P2 | (Noticed by a builder) The Opus model id the game names for new looks (`mind/models.ts`) is not one the API reference lists: check it before the first paid heart 6 look, which would otherwise fail | checked 2026-12-30: the free model list for the pets key includes the id, so nothing to change; its price and a real look call are not proven |
| B30 | P2 | While the full settings page is open, things happen behind it unnoticed: the home should behave as when the tab is left (not counted as watching, moments wait) | to try (hearts-15): on a phone the Settings window fills the screen; while it is open the home now counts as left, as a hidden tab does, and what waited comes when it is closed. On a PC it stands at the side and still counts as watching; "All settings" was already counted as away. See it: on the phone, open Settings for a while: no scene begins behind it, and when it closes they come as after returning to the tab; a PC that shows the home meanwhile still counts |
| I48 | P2 | Playing a kept moment ("See it again") covers the live home, so it should count as looking away, as the settings on a phone do (B30) | to try (hearts-15): while a kept moment plays, on a phone and on a PC, the home counts as left, as a hidden tab does, also while its last picture stands; with "Back home" (or Album) it is watching again and what waited comes as after returning to the tab. See it: play one from the Album for a while: no scene begins in the live home meanwhile, and coming back is greeted as a return |
| B31 | P3 | (Noticed by a builder) The test about many guests and the owner getting in (`world/safety.test.ts`) failed once in a full run (33 let in, 30 expected) and passed alone 15 of 15 | open |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
