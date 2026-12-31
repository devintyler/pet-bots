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
| B36 | P2 | (Once, not reproduced) After tapping a thing in the basket and closing everything with Esc, the outline of the thing stayed in the world though its pane was gone: check how what is shown is kept track of | open: what was seen was not reproduced (about 75 tries: Esc in nine orders and speeds, named, asked to throw away, dragged, with a card, slowed processor). One way it can happen was found and closed (ui-fix-1): the vine round the thing went only with the last drawn picture, so if the page stopped drawing just then it stayed; now it goes by the clock. Whether that was it is not known. If it is seen again: what was tapped just before, and does it stay |
| I53 | P2 | While a creature still thinks about your last message, show that it is thinking and do not let another be sent | to try (ui-fix-1): the line says "... is thinking", dots stand in the place of the arrow, nothing can be sent; what is typed stays. After a minute without an answer one may send again |
| I56 | P2 | The tone on hovering over things may clash with the other sounds and the music and become much: talk about another kind before changing | open, a choice for the owner: listen to `docs/reviews/2026-12-31-sounds.html` (three ticks for wood, three leaves for the vine cards, beside today's tone). Nothing changed in the game |
| I57 | P2 | The rustle in the cave sounds like dripping water and is not liked: another idea | open, a choice for the owner: the same page has crystal, gravel or sand, and whisper, two of each. Nothing changed in the game |
| I58 | P2 | (New face row) The sign for a broken heart reads as a plain green heart: make it look broken | taken (ui-fix-1): too wide; use the broken heart that shows above their heads, sized as the earlier sign |
| B43 | P2 | (New shop and basket) They cover some of the top buttons: lower each a bit; and on a screen that is not tall the whole interface should scale down | taken (ui-fix-1) |
| B44 | P2 | (Tree card) With a creature there, tapping a thing in the basket shows the words "Leave it" and "More" before their bubbles are drawn: bubble first, words just after, as elsewhere | taken (ui-fix-1) |
| I59 | P2 | The chosen hover sounds go into the game: wood "Knuckle" (a little lower, level with the others), cave "Sand" (starts at once, as quick as the others, a short tail so it is not like the leaves, may overlap like shifting sand); all at the loudness today's sounds have. The vine choice is still to be told | taken (ui-fix-1) |
| I61 | P2 | A card can cover creatures, above all on the left in the tree when zoomed in: while a card is open give the view more room on that side, bring the one in question into sight, and let the owner pan into the empty space; either side, and check the other places too. Agreed 2026-12-31: move the view only when the one in question would be covered; while a card is open the owner can pan past the edge; on closing it slides back unless they moved it | taken (ui-fix-1): the plan is agreed |
| B45 | P2 | (New card) A creature that goes from the tree outside (or back) while its card is open and you are not following: the card rebuilds in the other style in the middle of what you are doing, and then a click outside no longer closes it. Wanted: the card stays as it is until closed and opened again, and closes on a click outside | taken (ui-fix-1) |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
