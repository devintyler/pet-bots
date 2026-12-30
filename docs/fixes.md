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
| I42 | P2 | Putting a thing away (in its room, or out in the world): it throws it up into the air instead of setting it on the ground; may need a partly new movement | to try: Scenes, "Out in the glade, a present taken from its room": at the end it bends, springs up and throws the present high; it flies over to the tree's door and twinkles there. In its room ("A present: it carries it home") it flies onto its place on the shelf, which shows it only once it lands. Without a room it comes down on the creature itself. Motion not watched by the builder (the test browser draws one frame a second): judge the arc and speed |
| I43 | P2 | (Heart 7) When it remembers an answer right, the owner can still confirm it, to give it approval | to try: Scenes, "Seven hearts: brings you the thing you like" or "an old answer right at last": after it says it, "right?" with the pictures and its answer marked; tap that one: "I knew it!", a hop and a dance. It does not count as the day's question |
| B27 | P2 | (Heart 9 round) In the consoling scene the friend hugged thin air, not close to the sad one; right after a reload. Check the staged scene and the real thing | to try: Scenes, "Sad, and a friend comes over", several times in a row without reloading: the friend reaches the sad one and hugs it. Cause: the page did not move a creature that a scene set down elsewhere while an old act was still playing. The real consoling was checked in the world (the friend gets there), not on a page |
| B28 | P2 | (Tree) In an opened room, the creature whose room it is must be visible, also in the dark | to try: Scenes, "Its shelf" and "Asleep in their rooms", by night: the opened room has a soft light of its own, and its owner is clearly seen on the cushion. In the shelf scene it had walked out of the tree before the room opened; it now stays. Others outside the room stay hidden |
| I44 | P2 | With nothing else on its mind (heart 9), a thought may also be about the questions it asked and the answers, for variety | to try: Scenes, "Nine hearts: its thoughts as it goes about": while it has nothing else on its mind, now and then (a spell of 45 s, about a third of them) the thought is one of your answers, a thing or a deed, and the card says "On its mind: what you told it: ..." (format 33) |
| I45 | P3 | (Test home) A staged scene can be overtaken by something real (a creature raised by a scene went to its first transformation first): a scene should hold the other moments back | to try: in a test home, play any scene: for 3 minutes after it is set, no heart moment from points and no transformation begins; they come afterwards. The heart 6 scene is not held |
| I46 | P2 | Heart 8 needs more: it is not easy to tell that it is first at the front. Decided (12-30): it tries to get to the owner first and brings them something, a little needy; no notice. Also: a drawing of the owner on its room wall, and a rhythm game it teaches (it hops, the owner taps it back). Built on `hearts-12` (not merged): test home, Scenes, the four "Eight hearts" lines (first to you with something; its moment and the rhythm game; it starts the game; tapped back right three times; tapped wrong once), and any room of one at 8 hearts for the drawing | to try |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
