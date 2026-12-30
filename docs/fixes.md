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
| I40 | P3 | The owl sounds like a pan pipe, not like an owl. The pitch seems right, the pattern is wrong: perhaps just two hoos. After hearing A, B and C: one more take, copying a sample the owner gave. Decided (12-30): the night plays C and D, one or the other at random | taken |
| B26 | P2 | (Noticed by a builder) The Opus model id the game names for new looks (`mind/models.ts`) is not one the API reference lists: check it before the first paid heart 6 look, which would otherwise fail | open |
| I42 | P2 | Putting a thing away (in its room, or out in the world): it throws it up into the air instead of setting it on the ground; may need a partly new movement | taken |
| I43 | P2 | (Heart 7) When it remembers an answer right, the owner can still confirm it, to give it approval | taken |
| B27 | P2 | (Heart 9 round) In the consoling scene the friend hugged thin air, not close to the sad one; right after a reload. Check the staged scene and the real thing | taken |
| B28 | P2 | (Tree) In an opened room, the creature whose room it is must be visible, also in the dark | taken |
| I44 | P2 | With nothing else on its mind (heart 9), a thought may also be about the questions it asked and the answers, for variety | taken |
| I45 | P3 | (Test home) A staged scene can be overtaken by something real (a creature raised by a scene went to its first transformation first): a scene should hold the other moments back | open |
| I46 | P2 | Heart 8 needs more: it is not easy to tell that it is first at the front. What to add is to be agreed. Decided (12-30): it tries to get to the owner first and brings them something, a little needy ("I waited for you and brought you this"); no notice. Also (12-30): a drawing of the owner on its room wall, and a rhythm game it teaches: it hops a rhythm and the owner taps it back | open |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
