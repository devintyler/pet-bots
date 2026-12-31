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
| B34 | P2 | (Test world, maybe the real one; since before the new interface) After the home starts there is no sound for a while | to try (ui-fix-1): two causes. The browser lets no page sound before the first touch, which we cannot change; and our first tune then waited 4 s more. Now the sound begins by itself where the browser allows it, otherwise it is built and waits, and the first tune comes about 1 s after the first tap. See it: open the home, tap once anywhere |
| B35 | P2 | (New shop and basket) Closing them shows a white outline of the old panels for a moment as they fade; perhaps only panels on the right | to try (ui-fix-1): the fading copy had lost the wooden look and fell back to the pale box of the phone. Close shop and basket: only wood fades |
| B36 | P2 | (Once, not reproduced) After tapping a thing in the basket and closing everything with Esc, the outline of the thing stayed in the world though its pane was gone: check how what is shown is kept track of | open: what was seen was not reproduced (about 75 tries: Esc in nine orders and speeds, named, asked to throw away, dragged, with a card, slowed processor). One way it can happen was found and closed (ui-fix-1): the vine round the thing went only with the last drawn picture, so if the page stopped drawing just then it stayed; now it goes by the clock. Whether that was it is not known. If it is seen again: what was tapped just before, and does it stay |
| B37 | P2 | (Tree card) A thing tapped in its basket cannot be closed again | to try (ui-fix-1): it did close, but only by "Leave it", the tab or Esc; there was no cross, and tapping the thing again did nothing. Now a cross on the board and a tap on the thing put it back. If something else was meant, set it back to open |
| B38 | P2 | (In the tree) Choosing a creature that is not inside shows the old card and does not take the view to it | to try (ui-fix-1): the view leaves the tree, follows the creature and opens its new card. If a creature walks out by itself while its card is open, the view stays and the card changes to the vine one |
| B39 | P2 | (New shop) A click on its background closes it | to try (ui-fix-1): taps went through the wood to the home behind it. Wood of shop and basket holds them now. A tap on the home beside the panel still closes it, as before; Settings stay open, as wanted |
| B40 | P2 | (All new cards) On closing, the drawn parts fade fast and the words slower, so words stand alone for a moment | to try (ui-fix-1): the drawn half was hidden at the next picture instead of fading. Words, glass and leaves go together in a quarter of a second |
| I53 | P2 | While a creature still thinks about your last message, show that it is thinking and do not let another be sent | to try (ui-fix-1): the line says "... is thinking", dots stand in the place of the arrow, nothing can be sent; what is typed stays. After a minute without an answer one may send again |
| I54 | P2 | The cards open a little slowly, the tree card most: speed them all up a little, that one more | to try (ui-fix-1): until all words are there, measured on the small server: card 1.9 s before, 1.15 s now; tree card 2.1 s before, 0.7 s now (its words waited in a long row, not for the wood). Shop, basket, thing and settings a third quicker |
| I55 | P2 | Volume sliders for the interface's own sounds: the main ones and the secondary ones | to try (ui-fix-1): Settings, Volumes: "Buttons and panels" and "Hovering and leaves". They begin where "Movement and things" stands on that device, which they followed until now. Not shown on a phone, whose small panels make no sound |
| I56 | P2 | The tone on hovering over things may clash with the other sounds and the music and become much: talk about another kind before changing | open, a choice for the owner: listen to `docs/reviews/2026-12-31-sounds.html` (three ticks for wood, three leaves for the vine cards, beside today's tone). Nothing changed in the game |
| I57 | P2 | The rustle in the cave sounds like dripping water and is not liked: another idea | open, a choice for the owner: the same page has crystal, gravel or sand, and whisper, two of each. Nothing changed in the game |
| I58 | P2 | (New face row) The sign for a broken heart reads as a plain green heart: make it look broken | to try (ui-fix-1): two green halves that lean apart, with a jagged gap. It means jealous, as before; the small row of a phone has its own sign and is unchanged |
| B41 | P2 | In Sit back, while following somebody inside the tree, there is no way out of the tree | to try (ui-fix-1): the door did lead out, but Sit back pulled the view in again at once, to the creature it was watching. Going somewhere yourself (the door, the ring, a face, a tab at the edge, a card from the hearts) now ends Sit back until you press it again. Only moving the view a little pauses it, as before |
| B42 | P2 | Holding on the door, another way through, or anything that takes a hold shows the wind sign; it should not | to try (ui-fix-1): no wind sign on the tree door, on the ring, or inside the tree on its door, fire and rooms. A finger that the door has let in does nothing more until it is lifted. On open ground the wind is as before |
| B43 | P2 | (New shop and basket) They cover some of the top buttons: lower each a bit; and on a screen that is not tall the whole interface should scale down | taken (ui-fix-1) |
| B44 | P2 | (Tree card) With a creature there, tapping a thing in the basket shows the words "Leave it" and "More" before their bubbles are drawn: bubble first, words just after, as elsewhere | taken (ui-fix-1) |
| I59 | P2 | The chosen hover sounds go into the game: wood "Knuckle" (a little lower, level with the others), cave "Sand" (starts at once, as quick as the others, a short tail so it is not like the leaves, may overlap like shifting sand); all at the loudness today's sounds have. The vine choice is still to be told | taken (ui-fix-1) |
| I61 | P2 | A card can cover creatures, above all on the left in the tree when zoomed in: while a card is open give the view more room on that side, bring the one in question into sight, and let the owner pan into the empty space; either side, and check the other places too. To be agreed first | open |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
