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

## Chosen from round two (2026-12-30, the owner's first take)
"Much better"; the animation and sound are right ("nailed it"). One family, by what is being shown:
| What | Style |
| --- | --- |
| A creature's card | **Moonvine**, with a day version and a night version |
| The same, in the cave | **Still water** (whether the creature's place or the viewer's decides: open) |
| Shop; basket in a like way; card in the tree; maybe the main settings | **The nook** |
| Along the bottom: list of creatures, album, maybe hearts | **Morning mist** (kept, places still being found) |

Quilt is out. Still to fix: text a little too small now; the panel is still cluttered and poorly organised. Show only
what is needed and let more be opened; give every kind of thing its place before drawing more.
Pages: branch `ui-ideas-opus` (`2026-12-30-interface-card-round2.html`), served by unit `pets-ideas`, port 8874.

## The card (2026-12-30)
- Opened mainly to **follow or find** a creature; then its status, what it is thinking, and whether it asks for something.
- Moonvine is only a little crowded; the trouble is that it reads as a block of text with nothing set apart.
- Everything that can be touched is a magical button, never a text link (also yes/no on a wish, and the bottom row).
- Proposed and generally agreed: always shown: name, feeling, hearts, on its mind, talk (one line that opens to the chat),
  Follow, Brush, Room; a glowing bud only while it asks or wishes; tabs Things, Friends, About; a corner menu for name
  and voice, wardrobe, what happened, goodbye.

- The row of little faces is how they find a creature; it stays one click away. Idea: a small or very low strip of
  Morning mist along the bottom.

## Chosen from round three (2026-12-30)
- **Clearings** with **Low mist**, for day, night and cave.
- Keep for elsewhere: Branches and Wreath, "on a branch". **"Where they are"** is wanted as an option to switch on.
- Changes asked: Follow is an outline like Brush and Room until following (growing leaves and flower stay); "it asks"
  bud slower, and its request stays open (now closes and reopens); the talk chat can be collapsed; "say goodbye" a deep
  red of the theme; hearts, not dots, for friends, and hearts, not flowers, for the creature's own; sounds liked, but
  Follow/Brush/Room and Things/Friends/About need different pitches (use those of the hearts); a short closing sound.

## The shop and basket (2026-12-30)
- Both on the right, the card on the left, so they can be open together.
- Shop: a quick browse now and then, mostly when a creature asks for something; only its plainness bothers them. The
  snail awake and part of it (may be redrawn in the game); up to 8 things, not 4 (shelves; things off the top shelf);
  "Pay with sparks" moves to settings. May grow later.
- Basket: to see what they have and take something out; should feel like it holds no end of things. Deleting a thing
  belongs with the thing's own pane.

## Every surface still to restyle
Nook: shop (and one item of it), basket, the thing pane, card in the tree, settings (and who has left, name and voice).
Morning mist: face row (done with the card), album and replay, who likes whom.
Not yet given a style: speech bubbles and captions, notices ("happening now"), "new since you were here", name this,
say to everyone, egg, grown, changed, goodbye, brushing, sign-in, loading, markers at the screen's edge, the admin
panel and To do page.

## Chosen from the Nook's first half (2026-12-30)
- **Shop: The hollow.** Changes: no lamp at the top by day; louder hover on things; the title on one line; each slot its
  own tone.
- **Basket: Knotholes**, as it is.
- **Thing pane:** all nice, but they may want to "swing back the other way" since it is an object: meaning not yet asked.
- Everywhere: the leaf rustle repeats itself; vary it more.

## Nook, first half (2026-12-30)
Shop: **The hollow** (no lamp by day, louder hover, title on one line, a tone for each place). Basket: **Knotholes**, as
is. Both pages: more varied leaf rustle, loudness evened (some stay softer). Thing pane: being decided; it is for any
thing in the world too, so nearer the creature cards (Branches suggested). The menu-stays-open bug is fixed (`3099dc7`).

## The thing pane (2026-12-30)
Branches, as for creatures' cards but smaller (a thing has little to say), the vine turned round so it grows from the
thing and looks attached. A thing in the world: by day, night and cave. From the basket or shop: beside that panel.
Delete deep red, asks once more.

## Sound, for the whole interface (2026-12-30)
Two groups: the sounds of pressing and opening, and **secondary sounds** (leaf rustles, hovers) that sit a little
under them, through one level setting. Vary repeats; each slot or button its own pitch; a short closing sound.

## Settings and the tree card (2026-12-30)
- They change very little: quick mute on top (other sound controls collapsed), and "Pay with sparks" among the quick
  ones. Everything else is semi-permanent: a "tweaks" part of the one large settings place; To do and status may move
  there too. The small panel and the full page become one, well organised and collapsed; nothing is lost. Its own Opus.
- Tree card: a creature in the tree has the card in the Nook manner, room and things up front; may grow later.
- Kept for later: the thing pane's **Arbour** version (they like swinging it with the mouse).

## Where it stands
With the owner: `8874/tree.html` (One hollow, Knothole, Two rooms; `ui-thing` `36fbb47`) and `8874/settings.html`
(A chest of drawers, Shelves that fold, The long board; `ui-settings` `a38970f`, its own note `notes/ui-settings.md`
there). Chosen already: card, shop, basket, thing pane (`round3`, `nook`, `thing`; branches `ui-ideas-opus`,
`ui-thing`). None merged: keep the branches. Then Morning mist (album), the other surfaces, the phone, then into the
game. Any served sample page must take only known values from its address.
