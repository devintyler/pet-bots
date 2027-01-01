# ui-build-7: the phone, and the drum

## Why
The interface is redesigned on wide screens; narrow screens still have the old look (`ui-build.md`, `card-settings.md`).
The phone is an iPhone 17 (Safari, 402 x 874, with its bars about 402 x 700). Not talked through: they mostly play on the
PC; on the phone quick actions near the hand are crucial. `?phone=old` on `/home/` must give the look of today.
The wide look must not change. Nothing a player can do is lost. No paid calls, no install, no push, no merge.

## Learned
- "Is there room beside the home" and "is it the new look" are two questions; `WIDE` was the answer to both (`ui/screen.ts`).
- Shop (560 x 748), basket (600 x 776) and tree card (476 x 750) are painted at fixed sizes. Scaled to a phone their words and crosses
  are too small, so shop and basket have measures of their own (`CUTS`), and the tree card is the phone's sheet on wood.
- A phone loaded all of `home/ui/*.ts` and the letters already: the new look adds two small style sheets, `phone-bar.ts` and `sheet-card.ts`.
- One element can have several canvases in front of it (four cards): `data-of` on `.ui-under` says whose each is.
- `tree-card.css` gives open parts a height without saying for which card: `phone.css` has to take it back.
- `:where(.grown)` in place of a media query keeps the weight of a rule the same.

## Decisions (the builder's, for the owner to change)
- At the foot: faces that scroll sideways, the ring to the other side at their end; under them on a vine Say, Follow, Basket, the jar of
  sparks (shop), More. More: Hearts, Album, Sit back, Settings. Sideways all is in one row.
- Follow means whoever has a card, else whoever is nearest the middle; pressed again it stops. Not inside the old tree.
- Say starts with All, or with whoever is followed; a row of faces changes that. One with nine hearts is talked with on its card.
- One sheet at a time. With a card the faces stay and the vine goes; every other sheet covers the bar. The picture moves up so that
  whoever the sheet is about stands above it (`liftFor` in `beside.ts`).
- What is open on the card takes the place of Follow, Brush and the line; its tab pressed again brings them back.
- A thing opened from the basket: shut it, and the basket is back. A thing pulled out of basket or card: what it came from goes, so that it can be let go of anywhere.
- No blur behind the glass on a phone, for speed: it is denser instead.
- Settings: the whole chest, as on the PC; a drawer lies over it. The card in the tree shows no picture of its room: "Room" goes there.
- The drum: a carved drum in the creature's colours, on a pane like the bubbles; the rhythm as beads on a thread. On both.

## Rejected
- Scaling the wide panels down; panels above the whole bar (nothing of the home would be left).

## Checked (Chromium, iPhone 14 emulated with touch, 390 x 664 and 750 x 342)
Every panel opened by touch, day, night, cave, tree, visitor; all touch targets 44 px or more; a made-up keyboard of 300 px; scrolling a panel does
not move the home; dragging out of the basket; frame time at CPU x4 the same as before (14 to 15 ms, 60 a second); styles and places of a
wide screen and of `?phone=old` compared with the version before: the same. Pictures: `/home/devin/pets-test/ui-phone-pictures/`.

## Not checked
A real iPhone, Safari (WebKit is not installed), its real keyboard, notch and bars; the sounds by ear; more than four creatures in
the row; talking at nine hearts and a real transformation on a phone.

## Where it stands
Built and committed on `ui-build-7`. Not pushed, not merged. Next: the owner tries it in the test home.
