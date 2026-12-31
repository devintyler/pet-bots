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
| B31 | P3 | (Noticed by a builder) The test about many guests and the owner getting in (`world/safety.test.ts`) failed once in a full run (33 let in, 30 expected) and passed alone 15 of 15 | open |
| B33 | P2 | (New card) A second or two after the card opens everything shifts up: the text starts out of place, then snaps. The same with its menu and lower tabs | to try (ui-build-1) |
| I52 | P2 | (New card) It sits too high on the left, crowding the icons there: lower it a little | to try (ui-build-1) |
| B34 | P2 | (Test world, maybe the real one; since before the new interface) After the home starts there is no sound for a while | taken (ui-fix-1) |
| B35 | P2 | (New shop and basket) Closing them shows a white outline of the old panels for a moment as they fade; perhaps only panels on the right | taken (ui-fix-1) |
| B36 | P2 | (Once, not reproduced) After tapping a thing in the basket and closing everything with Esc, the outline of the thing stayed in the world though its pane was gone: check how what is shown is kept track of | taken (ui-fix-1) |
| B37 | P2 | (Tree card) A thing tapped in its basket cannot be closed again | taken (ui-fix-1) |
| B38 | P2 | (In the tree) Choosing a creature that is not inside shows the old card and does not take the view to it | taken (ui-fix-1) |
| B39 | P2 | (New shop) A click on its background closes it | taken (ui-fix-1) |
| B40 | P2 | (All new cards) On closing, the drawn parts fade fast and the words slower, so words stand alone for a moment | taken (ui-fix-1) |
| I53 | P2 | While a creature still thinks about your last message, show that it is thinking and do not let another be sent | taken (ui-fix-1) |
| I54 | P2 | The cards open a little slowly, the tree card most: speed them all up a little, that one more | taken (ui-fix-1) |
| I55 | P2 | Volume sliders for the interface's own sounds: the main ones and the secondary ones | taken (ui-fix-1) |
| I56 | P2 | The tone on hovering over things may clash with the other sounds and the music and become much: talk about another kind before changing | taken (ui-fix-1) |
| I57 | P2 | The rustle in the cave sounds like dripping water and is not liked: another idea | taken (ui-fix-1) |
| I58 | P2 | (New face row) The sign for a broken heart reads as a plain green heart: make it look broken | taken (ui-fix-1) |
| B41 | P2 | In Sit back, while following somebody inside the tree, there is no way out of the tree | taken (ui-fix-1) |
| B42 | P2 | Holding on the door, another way through, or anything that takes a hold shows the wind sign; it should not | taken (ui-fix-1) |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
