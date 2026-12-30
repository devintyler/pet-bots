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
| I40 | P3 | The owl sounds like a pan pipe, not like an owl. The pitch seems right, the pattern is wrong: perhaps just two hoos. After hearing A, B and C: one more take, copying a sample the owner gave. Decided (12-30): the night plays C and D, one or the other at random | to try: at night in the glade, listen a while: the owl is sometimes C, sometimes D, at random each call (Scenes, "Owl" still plays each on its own) |
| B26 | P2 | (Noticed by a builder) The Opus model id the game names for new looks (`mind/models.ts`) is not one the API reference lists: check it before the first paid heart 6 look, which would otherwise fail | open |
| I42 | P2 | Putting a thing away (in its room, or out in the world): it throws it up into the air instead of setting it on the ground; may need a partly new movement. Seen (12-30): on the shelf it works well. Out of the room: the same throw, and at the top of its arc it vanishes in sparkles | to try (hearts-13): out of the room (glade or cave) it is the shelf's throw, and at the top the thing is gone in a small burst of gold sparkles, with a little heart over the creature. In the tree it still flies to its shelf. See it: Scenes → "Out in the glade, a present taken from its room to play with" (it puts it away at the end). Seen in recordings at 390 (glade) and 1280 (cave); against snow the sparkles are softer |
| I43 | P2 | (Heart 7) When it remembers an answer right, the owner can still confirm it, to give it approval | to try: Scenes, "Seven hearts: brings you the thing you like" or "an old answer right at last": after it says it, "right?" with the pictures and its answer marked; tap that one: "I knew it!", a hop and a dance. It does not count as the day's question |
| B28 | P2 | (Tree) In an opened room, the creature whose room it is must be visible, also in the dark. Seen again (12-30): the room owner is still not visible when outside the room, in the dark | to try (hearts-13): with its room opened, its owner is drawn wherever it is inside the tree (walking to or from the room, by the fire, at the door, in the dark round the room); the others still only in the room, and nobody once out in the glade. See it: Scenes → "Its shelf", then let it walk off to the fire with the room open. On a phone the opened room fills the screen, so by the fire it is out of the picture there (the chip at the edge shows where) |
| I44 | P2 | With nothing else on its mind (heart 9), a thought may also be about the questions it asked and the answers, for variety | to try: Scenes, "Nine hearts: its thoughts as it goes about": while it has nothing else on its mind, now and then (a spell of 45 s, about a third of them) the thought is one of your answers, a thing or a deed, and the card says "On its mind: what you told it: ..." (format 33) |
| I45 | P3 | (Test home) A staged scene can be overtaken by something real (a creature raised by a scene went to its first transformation first): a scene should hold the other moments back | to try: in a test home, play any scene: for 3 minutes after it is set, no heart moment from points and no transformation begins; they come afterwards. The heart 6 scene is not held |
| I46 | P2 | Heart 8 needs more: it is not easy to tell that it is first at the front. Decided (12-30): it tries to get to the owner first and brings them something, a little needy; no notice. Also: a drawing of the owner on its room wall, and a rhythm game it teaches (it hops, the owner taps it back). Built on `hearts-12` (not merged): test home, Scenes, the "Eight hearts" lines (first to you with something; its moment and the rhythm game; it starts the game; tapped back right three times; tapped wrong once), and any room of one at 8 hearts for the drawing | to try |
| B29 | P2 | The test scene for heart 7, an old answer right at last, does not start, however often it is pressed | to try (hearts-13): in a home played in for a while nothing lay about any more (eaten, kept in rooms, carried off), so the world refused it each time. Now two little things are laid down beside it first, others step aside, and nobody chases it during its moment; the same for the other heart 7 scenes and "tries to remember". A press while another scene still plays now says so instead of doing nothing. See it: press it a few times in the test home |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
