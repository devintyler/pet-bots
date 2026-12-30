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
| I43 | P2 | (Heart 7) When it remembers an answer right, the owner can still confirm it, to give it approval | to try: Scenes, "Seven hearts: brings you the thing you like" or "an old answer right at last": after it says it, "right?" with the pictures and its answer marked; tap that one: "I knew it!", a hop and a dance. It does not count as the day's question |
| I44 | P2 | With nothing else on its mind (heart 9), a thought may also be about the questions it asked and the answers, for variety | to try: Scenes, "Nine hearts: its thoughts as it goes about": while it has nothing else on its mind, now and then (a spell of 45 s, about a third of them) the thought is one of your answers, a thing or a deed, and the card says "On its mind: what you told it: ..." (format 33) |
| I45 | P3 | (Test home) A staged scene can be overtaken by something real (a creature raised by a scene went to its first transformation first): a scene should hold the other moments back | to try: in a test home, play any scene: for 3 minutes after it is set, no heart moment from points and no transformation begins; they come afterwards. The heart 6 scene is not held |
| B29 | P2 | The test scene for heart 7, an old answer right at last, does not start, however often it is pressed | to try (hearts-13): in a home played in for a while nothing lay about any more (eaten, kept in rooms, carried off), so the world refused it each time. Now two little things are laid down beside it first, others step aside, and nobody chases it during its moment; the same for the other heart 7 scenes and "tries to remember". A press while another scene still plays now says so instead of doing nothing. See it: press it a few times in the test home |
| I47 | P2 | (Talking) The answer showed in the chat but the creature did not say it out loud, probably busy with something else: it stops and says it, and the chat keeps it. Cause: in a scene it said nothing at all, and the view could stay elsewhere while it walked off. Now it turns to you, thinks a moment, says it; a scene waits for it; in your hand it says it there; asleep or changing it says it after, within 3 minutes. To see: talk to it while it plays in a scene, or walks off | to try |
| B30 | P2 | While the full settings page is open, things happen behind it unnoticed: the home should behave as when the tab is left (not counted as watching, moments wait) | open |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
