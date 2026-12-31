# the interface, redesigned

## Why
The whole interface (creature card, shop, hearts, basket, album, settings, subtitles and other pop-up text) is somewhat
cosy but looks early-stage, much less polished than the game. What the owner finds wrong: a plain outline on a white
background; no organisation (the card most of all: content stacked in, messy and crowded); flat, plain type, plain even
where coloured; does not match the surroundings or feel cosy. It should also be fun to touch and have life in it, sound
included. Also known: the card covers the creature while talking on a phone; the heart 9 thoughts feel thin in it; the
settings are overwhelming (sections, important things on top, the small panel on the home rewritten with it).

## Wanted
- Cosy, maybe squishy, fantasy, cute; childlike wonder without being made for children. Never formal or stiff.
- Lean on the game's fantasy: woodland in the glade, glowing crystal in the cave is one idea; one look everywhere is also
  fine. Wide open.
- Grown-up things like parchment scrolls: probably fall flat, avoid.

## Learned
- The card now (`home/card.ts`, `#card` in `home/index.html`, up to 72% of the screen's height): face, name, feeling;
  hearts; "on its mind"; Follow, Brush, Its room, More; the talk line and chat. Under More: note, want, wish, basket,
  room things, its question, what it knows, friends. Styles: `home/page.css`, `home/paper.css`.
- The game does not finish loading in a plain headless browser: screenshots need
  `--enable-gpu --ignore-gpu-blocklist --use-angle=gl-egl` and about 25 s. Put that in the next design brief.

## Decisions (2026-12-30)
- Each screen gets its own treatment and talk, tied together by one design system.
- Fable makes the samples and plans the work. If its first round misses, try a round with Opus 5.6
  (`claude-opus-5-6`, which the owner has found good with this world). No 5.5 sessions at all.
- Order: brainstorm first (cheap, so nothing is built that they would reject); then five styles that differ a lot; then
  three more drawn from their favourites. The creature card is the main example, with a corner of the shop and a
  subtitle over the game. Then screen by screen, the card first. Behaviour stays; look, motion and sound change.

## Reaction to both rounds (2026-12-30)
- Neither yet. Fable's: too formal, not polished (they read it as a proof of concept). Opus's: too childish and kitschy,
  the look of a cheap phone game.
- Liked in Opus's: quick actions near the hand on a phone (crucial there); much better animation and sound (so Opus
  builds whatever is chosen); the quilt (coziest and most interesting); it sits better in the world.
- Missing: far more of the game's fantasy (growing vines, magic, crystals, flowers, weather, glow), between the two in
  tone.
- **They play mostly on the PC.** The phone-first pictures came from the design session's brief, not their wish: show
  PC first, phone second.
- Pages: Fable `docs/reviews/2026-12-30-interface-ideas.html`; Opus on branch `ui-ideas-opus` (2 MB, unmerged), served
  by unit `pets-ideas` on port 8874.

## The aim for round two (2026-12-30)
- A blend: Ori (the right kind of magic), Spiritfarer (how text is organised), Ghibli (coziness and natural elements,
  but not its paper flatness or less cute side). Inspiration only, nothing copied.
- Childish means: candy colours, thick outlines, big letters and large solid shapes; text too big; items like a kids'
  game that is not polished (Toadstools and Crystal stone most: an early-2000s pet-site feel).
- PC: a **left side panel**, as much room as its contents need and blocking nothing (open to other ideas; a bottom
  pop-up would likely feel strange).
- Things like vines grow and then settle; touching the panel's parts then gives further animation.

## Where it stands
Round two is with the owner: `http://100.78.201.111:8874/round2.html` (unit `pets-ideas`; on branch `ui-ideas-opus`,
`docs/reviews/2026-12-30-interface-card-round2.html`). Five cards on PC, keys 1 to 5: Moonvine, Quilt by lamplight,
Still water, The nook, Morning mist (along the bottom). "More" is gone: everything at most one click away. Waiting for
their reaction. Then: phone, shop and the rest. Still to ask: what they open the card for, what to keep and drop.
