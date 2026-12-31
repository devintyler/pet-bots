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

## Where it stands
Fable's brainstorm (`docs/reviews/2026-12-30-interface-ideas.html`, artifact
https://claude.ai/artifact/VpYCreuodQ7RAocaqvatkd): the owner picked **Grown** and **Stitched**, judging by looks alone
(they did not read the text: future pages show, not explain). Pocket toy is liked for the handheld talk later.
Opus 5.6's round is with the owner too (branch `ui-ideas-opus`, not merged: the page is 2 MB of pictures;
`docs/reviews/2026-12-30-interface-ideas-opus.html` there): Toadstools, Lantern light, Under the quilt, Crystal stone,
Jelly, over real screenshots, far more finished than Fable's sketches. Served for them by unit `pets-ideas`,
`http://100.78.201.111:8874/` (scratchpad copy; stop it once picked). After the owner has seen it: three fuller samples
drawn from the favourites of both rounds.
Still to ask before the card's own design: what they open it for, how much of the creature to see meanwhile (suggested:
a short panel at the bottom, the view moving the creature above it), what to keep and drop.
