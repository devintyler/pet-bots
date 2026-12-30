# toasting a marshmallow

## Why
A small, cosy happening by the fire in the tree, and something new to watch (the owner finds the repeats dull).

## Decisions (2026-12-30)
- A creature sitting by the fire holds a marshmallow on a stick over the flames; it turns from white to golden.
- Three endings: golden (most often: blows on it, eats it, happy wiggle, a bit left on its face); catches fire and is
  saved (wide eyes, puffing, eats the black one, pulls a face); catches fire and is lost (drops into the fire, a sad look
  at the empty stick).
- A friend at the fire watches, and helps blow it out: the owner prefers the friend to be the helper. The owner can also
  help by tapping, though they will mostly watch; with nobody there and no tap, the creature tries alone and can fail.
- Mostly from the afternoon into the night. At most once a day each. The marshmallow just appears: nothing to buy, no
  hearts, no sharing yet, no model call.

## Where it stands
Samples first, on a page the owner can play and choose from; nothing in the game until they have chosen.

## Samples (branch `marsh-1`, being built)
- Page `home/marsh/`: the game's TreeHome (game mode), renderer, lens, stage, Sounds and TreeSound; Steepwell toasts at fire seat 0
  (the only example with hands in front: Beware is four-legged and carries on its back), Selvedge is the friend at seat 4.
- `story.ts` plain steps for the three endings, with and without a friend; `rescue` for the owner's tap (alone only).
- `stick.ts`: the stage holds a small hidden "grip" stick so the hands close; a long ink stick is drawn from the hands to
  the marshmallow; the marshmallow is one ink drawing whose `aColor` is rewritten each frame (browning A even, B from below and
  turned with a card flip, C puffs up); its flame is `flames()` from the tree; smoke and breath are stage signs.
- `moves.ts`: the page's own scripts, plugged in only on this page as the act `wait` with words `marsh:<move>`.
- `noises.ts`: sizzle, whistle (B), catch, blow, splash; the rest is the game's sound. `choices.ts`: five topics, kept in
  localStorage, sent to `home/tools/choose-server.ts` (page `marsh`) into `choose-results/`.
- Checking: `/tmp/marsh-tools/film.mjs` (headless Chromium from ~/.cache/ms-playwright, GPU flags, 25 s warm-up). Served on
  127.0.0.1:8871 while working. Phone framing is the hard part: the seats are about 2.9 apart.
