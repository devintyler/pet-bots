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
| I69 | P3 | Phone, row of faces: a long name is cut short (seen in the emulated phone with an 11 letter name) | to try: open the home on the phone; each face is as wide as its name, so a long one is whole |
| I74 | P2 | Phone bar: Follow/Following is confusing (unclear which creature it takes when several are on screen): put Hearts in its place | to try: on the phone Hearts is the second button of the bar; More has Album, Sit back, Settings; Follow is on the card |
| I75 | P2 | Phone: with many more creatures, the row of faces scrolls sideways | to try (with made-up faces so far): it scrolled already; new: the row fades out at the end where there are more, and whoever is chosen comes into it |
| I76 | P2 | Dragging or panning sometimes grabs a creature or thing by accident: taking hold should need a short press and hold, with a sign that it is held. On phone and PC (seen more on the phone). Four things must stay apart: a tap, petting (which already holds for 200 ms first), picking up, and panning, which must touch nobody. Agreed: a swipe only pans; a hold of about 250 ms takes hold (it perks up); then rubbing back and forth pets, pulling it away picks it up, with a generous margin; things too; the brush stays instant. To be tried for a while | to try, phone and PC: swipe across somebody (only the view moves); rest on it until a ring of light shows, then rub (petted) or pull it well away (picked up); a thing the same way |
| I77 | P2 | Phone: the creature card can be a bit smaller all over, to leave more room to see the creature | to try: the card on the phone is about 50 px lower (266 in place of 316) |
| B57 | P2 | Top left, the "+n" of what is new opens its little panel, but "less" does not close it: it opens again (phone, by tap or click) | to try: top left, press "+n", then "Less": it stays closed |
| B58 | P2 | Phone, creature card, Friends: names are cut off at the bottom, and "like each other" sits against the bottom edge | to try: on the phone, a card, Friends: names whole, and room under "like each other" |
| I78 | P2 | Phone: dragging a creature a long way is slow: the view should move faster the longer it is held at one side | to try: on the phone, hold something at the side of the screen: the view starts as fast as before and is about three times as fast after two seconds |
| I79 | P2 | Phone (iPhone 17): the picture is rather slow and jerky, though everything works. Find out why; improve (owner: to think through later) | open; a first part to try: opening a card holds the picture up much less. Measured in an emulated iPhone with a CPU four times slower, not on the real one: the new interface costs 0.1 to 0.2 ms of a picture of 17 ms, so it is not the cause, and `?phone=old` costs the same. Nearly all is the world: about half handing over the drawing (196 calls, 720,000 triangles), a third moving the creatures. What is left, and what it would cost in looks: `docs/notes/ui-fix-6.md`. First to find out on the real phone: is Low Power Mode on (Safari then draws 30 a second), and the numbers of `&speed` |
| B59 | P2 | The rhythm drum's sounds no longer match: notes seem to overlap or cut each other off (of four notes only every other one was heard, on the PC) | to try: the rhythm game at eight hearts (Scenes: "it starts the rhythm game"): every beat is heard. Cause: the drum sounds when it lands, and it hopped too high to be down in time for the next beat, so that hop was left out. Also so in the real game until this is merged; the new interface sounds had no part in it |
| B60 | P2 | World notice: the x is a circle now but not centred in it | to try: any notice at the top: the cross is drawn now, in the middle of its circle |
| B61 | P2 | The Friends view (card in the tree and in daylight) still cuts off creatures' names: the text is clipped at the top | to try: a card, Friends, in the glade, the cave and the tree, PC and phone: names whole with one line under them or three |
| B62 | P2 | While a creature is an egg (changing), its room vanishes from the tree; the room should stay | to try: Scenes, "Six hearts: the first transformation"; while it is an egg, look into the old tree: its room is there as it was, with its name. Before, it also came back in other colours. The saved world is as before |
| B63 | P2 | While a creature is an egg, a notice about it (hearts went up) shows only its first letter instead of its picture. The notice also vanished for a while and came back as it hatched (like B62, the room) | to try: Scenes, "Six hearts: the first transformation"; while it is an egg, and while that opens: what is new (top left), Hearts, and Friends on another's card all show it as its egg with its name, and then with its new face. Pressed there, the view goes to the egg. It was gone because the world listed only who is out of an egg |
| B64 | P2 | Pressing a friend on a card goes to that creature, but it ends up well to the right of the middle, not centred (the same as B53) | to try: on a wide screen open a card, move the view until that creature is far out of the picture, then press a friend on the card, a face in the row or a row in Hearts: it stands in the middle. Cause: the picture is shifted so that a card hides nobody, and the next one kept the shift of the one before, up to half a screen. In the old tree the view still moves only by hand |
| B65 | P2 | Room words: the first paid answer in the real game was not accepted (plain words stood in; the second try, ten minutes on, was accepted). Why cannot be seen: the service drops what the server prints (`StandardOutput=null`). Send the reason where the journal keeps it, and try the one-colour question of an existing room | open |
| I81 | P2 | Giving a creature something it wanted (from the shop): close the shop and bring the view to it, so that its response is seen | open |
| I82 | P3 | (Noticed by a builder) What goes wrong with eggs and transformations is also lost, since the service drops what is printed: pass `console.error` as `log` in `world/models.ts` (two places) | open |
| I80 | P2 | Friends view: clicking a creature's name there should bring the view to that creature | to try: a card, Friends, press one: the view goes to it and its card opens, also out of the tree |
| B48 | P3 | (Noticed by a builder) The interface sounds were meant to have a soft room echo that has been silent in Chrome all along (`home/ui/sound.ts` hands it over before filling it), so every sound was chosen without it. Repairing it changes how all of them sound: the owner to decide | open |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
