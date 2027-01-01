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
| B45 | P2 | (New card) A creature that goes from the tree outside (or back) while its card is open and you are not following: the card rebuilds in the other style in the middle of what you are doing, and then a click outside no longer closes it. Wanted: the card stays as it is until closed and opened again, and closes on a click outside | to try (ui-fix-1): not following, the open card stays exactly as it is, with what is open in it, until it is closed and opened anew; "Room" still shows its (empty) room and leads back, "Follow" goes out after it. Following it, chosen as before: the view goes along and the card changes with the place, which closes what was open in it. A click outside: in the tree every tap was taken by the tree and never closed a card; now a tap on floor, wall, fire or a room closes it as everywhere, and still does what it does |
| I69 | P3 | Phone, row of faces: a long name is cut short (seen in the emulated phone with an 11 letter name) | open |
| B49 | P2 | With the hearts panel open, clicking a creature (seen in the cave) opens its card behind the panel | to try (ui-fix-5): open Hearts, then click a creature, or its face at the bottom: the hearts close and the card stands alone |
| B50 | P2 | Hearts, say to all and the album do not change with the place: they keep one look, and in the tree show the cave one. Each needs to follow glade, cave and tree, with a real tree version | to try (ui-fix-5): open Hearts, Say to all or the Album and go from the glade to the cave and into the tree: each changes while open, and in the tree stands on carved wood. The same for the basket, the shop, naming a spot, a second egg, changed, grown, one thing, the bar under a memory, and all of it on the phone |
| I70 | P2 | Hearts panel: drop the line at the bottom about tapping for a card (the panel itself is good) | to try (ui-fix-5): open Hearts |
| I71 | P2 | Full album: a kept moment shows "Kept" in yellow, as the watching screen does (keeping from the watching screen works well) | to try (ui-fix-5): press Keep in the album: it turns yellow. Same cause as B51 |
| B51 | P2 | Full album: taking a Keep back, the "are you sure" button is blank | to try (ui-fix-5): in the album press Kept on a moment older than five days: red, with the words readable |
| I72 | P2 | Hovering a place's nameplate moves it a lot: make it a subtle shift | to try (ui-fix-5): click a spot in the glade and hover the "Name it" tag: it lifts by 2 px. It was this tag; the name signs in the tree do not react to the mouse |
| B52 | P2 | The x on a world notice has an oval outline: it should be a circle | to try (ui-fix-5): the next gold notice with a long line (a second egg about to open, for example) |
| I73 | P2 | The lines along the bottom saying what goes on are a little hard to read in the glade, maybe the cave too: a stronger background | to try (ui-fix-5): darker letters on a denser mist, in the glade, the cave and the tree |
| B53 | P2 | Clicking a creature far off to one side but in the same area moves the view toward it without centring it, so it can end up off screen; clicking off and again then centres it. Likely the slide that keeps panels off creatures | to try (ui-fix-5): look far to one side and click the face, at the bottom, of somebody out of the picture: it ends in the middle |
| B54 | P2 | Dragging a creature into the tree with its card open does not change the card to the tree one (from the glade it seemed to become the cave one) | to try (ui-fix-5): open a creature's card and carry the creature in through the door of the tree: the card turns to wood while you still hold it |
| B55 | P2 | Seen on Steepwell facing left or right: when clapping, shocked or otherwise crossing its arms before its face, the back arm comes in front of the body, flips, or seems to grow from the mouth. Laughing with a hand over the mouth looks better. Check all creatures. **Done:** it was all creatures whose head and body are one (blobs and floaters). Turned to the side, the far arm now stays behind the body and only its hand shows past the front edge; an arm changes sides only while its hand is beside the body, so clapping no longer flips. Facing you, and creatures with a head of their own: as before. To see it: follow Steepwell while it watches somebody (it claps, gasps and laughs), or open `/draw/look/arms.html` | to try |
| B56 | P3 | Stacking stones: the first stone floats a little above the floor (most visible in the cave). **Done:** floating creatures put the stones at the height they hover at; now stones, tumbling rocks and scooped leaves start from the ground. To see it: a floating creature (Rustlewhirl) that builds, in the cave or outside | to try |
| I74 | P2 | Phone bar: Follow/Following is confusing (unclear which creature it takes when several are on screen): put Hearts in its place | open |
| I75 | P2 | Phone: with many more creatures, the row of faces scrolls sideways | open |
| I76 | P2 | Dragging or panning sometimes grabs a creature or thing by accident: taking hold should need a short press and hold, with a sign that it is held. On phone and PC (seen more on the phone). Four things must stay apart: a tap, petting (which already holds for 200 ms first), picking up, and panning, which must touch nobody. Agreed: a swipe only pans; a hold of about 250 ms takes hold (it perks up); then rubbing back and forth pets, pulling it away picks it up, with a generous margin; things too; the brush stays instant. To be tried for a while | open |
| I77 | P2 | Phone: the creature card can be a bit smaller all over, to leave more room to see the creature | open |
| B57 | P2 | Top left, the "+n" of what is new opens its little panel, but "less" does not close it: it opens again (phone, by tap or click) | open |
| B58 | P2 | Phone, creature card, Friends: names are cut off at the bottom, and "like each other" sits against the bottom edge | open |
| I78 | P2 | Phone: dragging a creature a long way is slow: the view should move faster the longer it is held at one side | open |
| I79 | P2 | Phone (iPhone 17): the picture is rather slow and jerky, though everything works. Find out why; improve (owner: to think through later) | open |
| B59 | P2 | The rhythm drum's sounds no longer match: notes seem to overlap or cut each other off (of four notes only every other one was heard, on the PC) | open |
| B60 | P2 | World notice: the x is a circle now but not centred in it | taken |
| B61 | P2 | The Friends view (card in the tree and in daylight) still cuts off creatures' names: the text is clipped at the top | taken |
| B62 | P2 | While a creature is an egg (changing), its room vanishes from the tree; the room should stay | taken |
| I80 | P2 | Friends view: clicking a creature's name there should bring the view to that creature | taken |
| B48 | P3 | (Noticed by a builder) The interface sounds were meant to have a soft room echo that has been silent in Chrome all along (`home/ui/sound.ts` hands it over before filling it), so every sound was chosen without it. Repairing it changes how all of them sound: the owner to decide | open |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
