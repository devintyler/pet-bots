# hearts and the tree home

## Why
Hearts did too little and felt invisible. The owner wants behaviour to change, something lasting at each stage, and a
journey with a saving-up and a celebration at the top, without the game getting boring. The tree home opens room for
much later play. They judge look, motion and sound themselves.

## Learned
- What holds is written in full at the end of `docs/decisions.md` and in `docs/reviews/2026-12-28-hearts.md` and
  `-tree-home.md`. How the parts work: the READMEs of `world/` and `home/`. The builders' round-by-round detail is in
  this file's history before 2026-12-29 22:45.
- For look work give the task to Opus and say the bar is the game itself (a first flat tree page looked cheap).
- Where things are: shyness `world/shy.ts`, `home/hand.ts`; the moment `world/moment.ts`, `home/heart-moment.ts`;
  hearts 4 to 8 `world/you.ts`, `world/questions.ts`, `world/ideas/you.ts` (idea tables only there, or a circular
  import loads IDEAS half-way); heart 6 and wardrobe `world/forms.ts`, `wardrobe.ts`; card `home/card.ts`,
  `together.ts`; tree `world/tree.ts`, `shared/tree.ts`, `home/tree/`; staged scenes `home/scenes.ts`, `world/staged.ts`.
- Jealousy stopped happening in the owner's home because it needs 3 hearts and all four creatures had 1 or 2.
- Coming back to a hidden page on a phone hitches (it rebuilds what it released, which stops reloads): left as is.

## Decisions
- Ladder: 1-2 shy; 3 a room in the tree (no longer shy); 4 starts games; 5 asks questions, forgets; 6 first
  transformation; 7 remembers; 8 first at the front; 9 talking and its thoughts; golden 10th from a dear shop item,
  ceremony, new look, footsteps in every outfit.
- Jealousy: shy and from a distance at 2 (being built, I41), in full from 3. Shy ones still run off from long petting.
- Questions: at most one a day for each creature, not every day; "trying to remember" does not count. At 5 an answer
  is kept a day and often mixed up; from 7 the last 8 are kept.
- The throwing game: fetches 3 times; a notice that leads there when tapped (the view never moves by itself); keeps
  asking about 90 s, then tries again much later.
- A new look is worn 2 days before it may change. Heart 6 looks are paid without asking ($0.12 to $0.30 each).
  Chance second eggs only after the heart 6 one (built that way; the owner was told and shipped it, not said outright).
- Tree: rooms round an always-lit fire, spread against the trunk wall, tree growing with them, at a slant; zoom and
  pan like the glade; door held briefly; leaving is entering reversed; silent to the outside; an opened room takes the
  screen; room names at the bottom; room lights after 0.3 s of holding; a glow on the inside door when carrying out.
- In one's own room only indoor things. Visits only while the friend is in. Dropped in, the first wish is inside.
- A room's look changes at most once a week. Gifts can be taken back; rarely given away (switch).
- Golden look: try code and Opus and compare (the Opus one is paid: show the prompt first).

## Rejected
- Tune, star, glass sign, hiding spot, keepsake: each less special, or it crowded the phone or the home.
- A large ring that slowly fills (it must grow with the rooms); rooms shoulder to shoulder (too small).
- A lamp in the middle (a fire instead); seen from straight above (at a slant instead).
- Asking before each heart 6 look: the cost is too small to matter to the owner.
- Three questions a week: one a day at most instead. Moving the camera by itself to the throwing game.

## Where it stands (2026-12-29, about 22:45)
- **In the real game:** tree home round one with all feedback rounds, hearts 1 to 8, the card, fixes up to I38
  (format 29). Backup from just before hearts 4 to 8: `data/copies/replaced-before-hearts-8.sqlite`.
- **Moved in 2026-12-30:** I17, I39, I41 and the owl variants A, B, C (the night keeps the old call). I40: a builder
  (`hearts-7`) is copying the owner's sample as variant D. Test home: unit `pets-hearts-test`, port 8840.
- **Backup:** on since 2026-12-29: a crontab line at 04:40, `b2` and `gpg`; first copy sent and read back. Log in
  `~/.config/pets-home/backup.log` (keys there: never print). The owner sets the bucket's lifecycle rule.
- **Not noted done:** food from the hand at 2, "follows your finger" at 4.
- **Later:** heart 9 (thoughts, then talking: prompt shown before any paid call), the golden tenth, pairs; tree
  rounds: giving presents away, the golden thing, look changes (gifts on shelves and sleeping there: built on
  `hearts-8`, below, waiting for the owner). Then one pass over
  everything "to try" (the owner wants this now the tree is in), and after all hearts the reset.

## Tree round: gifts in a room, sleeping there (builder, branch `hearts-8`, 2026-12-30 night; done, not merged)
From `hearts-tree`. No paid call. Format 31 (`room` of a thing) in a commit of its own.
- **Gifts, world:** a thing `in` a creature with `room: true` is in its room, not its basket (`baskets.ts`: `basketOf` is
  the four-place basket only, `roomThings`, `ownThings`, `belongsInRoom` = from you, for it, not food, room built). `keep`
  puts it there; `tendTree` → `carriesIn` sweeps the rest in (old saves, given while asleep, the moment of heart 3) and back
  out if "Set hearts" unbuilds the room. Others can never take a thing out of a basket (run.ts `hold`), so only it does;
  it takes room things out anywhere ('look into its basket', `inItsRoom`). A present handed over is often carried home at
  once (`carriesHome`, reply `gift`, weight 2.5 of ~5.5). Taking back = `keepThing`; `takeFrom` gives only a small "oh"
  (reply `taken back`) if it is in the tree, nothing if out. A goodbye sends room things to your basket. Points once: was
  already so (`fond.given`).
- **Gifts, page:** in the game the shelf is `piece.shelves()` (two boards, 4 each, at x 0.3 z -0.7, lower board 0.57 room
  radii) with each gift as its glade `ItemDrawing` (half-height 0.16 world, smaller kept); the 9th on are in the chest, a
  "+N" tag over it in an opened room (`.tree-chest`). Tap a gift in an opened room → its thing card, "Take it back". The
  creature's card has "In its room" (tap or drag to your basket). Look page keeps the made-up shelf.
- **Sleep, world:** `tree.ts` `sleepsAtHome` (one roll a night, noon to noon, HOME_NIGHTS 0.65), `bedAtHome` (from
  habits.ts `toBed`; a present in its hands is carried home), `nightInside` (woken at night: fire or window, back to bed),
  `morningOut` (habits.ts `nightTurn`). `treeIdea` keeps one that sleeps at home in at night. Energy is near 0 for
  everybody by night, so "a sleepy one sleeps outside" is the dice plus those that nodded off outside (habits.ts).
- **Sleep, page:** asleep = last act a nap, or stance nap/sleep (page.ts `names`); room wall dimmer (`uLit` 0.62); HTML
  Zs (`.tree-zz`, `TreeHome.sleepers`, `Inside3D.overSleeper`), bigger in an opened room (`body.room-open`). A quilt was
  tried and dropped: sleepers lie low and it covered their faces.
- **Opened room:** `stage.dim` (draw/stage.ts, shared/drawing.ts) and `TreeVisit.seen`: creatures of other rooms fade
  with their rooms, with shadows, signs and bubbles. It was a fault already: they floated in the black.
- **Scenes added:** gift-home + gift-give, gifts-shelf, gift-out, "Taking a present back" (page taps a gift, presses the
  button), bed-home, asleep-home, "a tap wakes it". `glade()` goes out again if the page still had the creature inside. A
  scene started while the page is still going into the tree on load can fail once: "Again" works.
- **Trying it:** test home on its own port and data folder; `TZ=Asia/Tokyo` before `node world/main.ts` gives daylight
  at night here (the page takes the server's clock). Scratch scripts were in `/tmp/h8-tools` (`film.ts`), not kept.
- **Not checked:** a real phone (only Firefox at 390 x 844), sound, a full night in real time, many gifts in a 12-room
  ring, the look page (unchanged).

## Heart 9, the free half (builder, 2026-12-30 night; branch `hearts-9` from `hearts-tree`, not merged)
- **Thoughts built.** Format 32 (`shared/mind.ts`: `mind` news, `minds` of the welcome; 31 left to `hearts-8`). The world
  (`world/mind.ts`) reads one thought per creature at nine hearts from its real state, most pressing first: the end of its
  ninth moment (you), held or stroked (you), jealous, cross, missed you, the thing to throw, low, what it is doing or setting
  out for, its wish, a shop want, longing, sleepy, and otherwise you. Told only when it changes, held at least 4 s (not for
  you, a quarrel or jealousy). Owner pages only (`called.ts` YOURS; album skips it). Asleep: none (dreams show).
- **Page:** `home/minds.ts` draws the bubble (portraits, the aim signs, and "you" as an open hand with a heart);
  `home/minds-words.ts` says when it shows (card open or followed, view not farther than 13, no other bubble over it; the
  first one shows anywhere) and writes the card's "On its mind: …" line. The ninth moment's last look is 3.5 s now.
- **Scenes:** four "Nine hearts" entries in the test home's list. A test home needs `--with steepwell --with selvedge`
  (one creature alone refuses the quarrel and jealousy scenes).
- **Talking, prepared only:** `docs/reviews/2026-12-30-talking.md`, for the owner's yes. No model call made.
- **Not checked:** sound (none added); the inside of the tree; real phones (software rendering only, slow at 1280 wide);
  how often "you" as the idle thought feels right over days.
