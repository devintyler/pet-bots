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
| B32 | P2 | (Marshmallow, test home) With a friend there, the toaster does not hold the stick over the fire: it has it close to its face. Alone it is right | to try (marsh-1): Scenes → “A marshmallow, …, with a friend”: the marshmallow is held at the edge of the flames, away from its face, at any seat |
| I49 | P2 | (Marshmallow) Friend and toaster always across from each other: two marshmallow seats, one on each side of the fire and slightly in front, as on the first samples; the friend must never be behind the toaster | to try (marsh-1): the same scenes: the two sit across the fire, a little in front; anybody else at the fire moves to the back. On an upright phone both are whole in the scene's view, small |
| I50 | P2 | (Marshmallow) The bit left on the face stays as a white dot and reads as a mistake | to try (marsh-1): “A marshmallow, golden, …”: a toasted dab on the cheek after the first bite; a few seconds after the last a pink tongue licks it off |
| I51 | P2 | (Marshmallow) As the stick appears it is much too long, looking stretched, then slides back to its size. It should come out already its right size, only while a marshmallow is being made, and be gone otherwise | to try (marsh-1): any “A marshmallow, …” scene: nothing in its hands while it sits down; the stick slides out at its own length as the marshmallow pops onto it, never stretched; gone at the end, and at once when the toast is broken off |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
