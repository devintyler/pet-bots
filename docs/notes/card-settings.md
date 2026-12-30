# the interface, redesigned

## Why
The whole interface (card, shop, hearts, basket, album, settings, subtitles and other pop-up text) is somewhat cosy but
looks early-stage, less polished than the game.
The heart 9 thoughts work but feel thin in the card; on a phone the card covers the creature while talking; the
settings page is overwhelming (it needs sections, the important things on top, and the small panel on the home rewritten
with it).

## Learned
- The card now (`home/card.ts`, `#card` in `home/index.html`, up to 72% of the screen's height): face, name, feeling;
  hearts; "on its mind"; Follow, Brush, Its room, More; the talk line and chat. Under More: note, want, wish, basket,
  room things, its question, what it knows, friends.

## Decisions
- Each screen gets its own treatment and talk, tied together by one design system (2026-12-30).
- Fable makes the samples and plans the work (the owner has the tokens for it).

## Where it stands
Interviewing the owner for the brief. Proposed: first the shared look, shown on the card, a piece of the shop and a
subtitle; then screen by screen, the card first.
