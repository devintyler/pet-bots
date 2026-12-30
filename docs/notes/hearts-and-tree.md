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
- **In the real game since 2026-12-30:** I17, I39, I41, and the owl D as the night's call (the owner judges it by ear).
- **In the test copy only, built overnight, waiting for the owner:** gifts on room shelves and sleeping in rooms
  (format 31), heart 9's thoughts (format 32). Talking is only written up (`reviews/2026-12-30-talking.md` on
  `hearts-tree`): no call without the owner's yes. Test home: unit `pets-hearts-test`, port 8840.
- **To check before a first heart 6 look:** the Opus model id in `mind/models.ts` (B26).
- **Backup:** on since 2026-12-29: a crontab line at 04:40, `b2` and `gpg`; first copy sent and read back. Log in
  `~/.config/pets-home/backup.log` (keys there: never print). The owner sets the bucket's lifecycle rule.
- **Not noted done:** food from the hand at 2, "follows your finger" at 4.
- **Later:** talking (after the trial), the golden tenth, pairs; tree: giving presents away, the golden thing, look
  changes. The pass over everything "to try" has its checklist (`docs/to-try.md`). After all hearts, the reset.

## Fix round hearts-10 (2026-12-30, branch `hearts-10` from `hearts-tree`, not merged)
I40, I42 to I45, B27, B28 of `fixes.md`; I46 waits for the owner. No paid call. Format 33 (a thought `told`).
- **I40:** `OWLS_IN_GAME` C and D, `nightOwl()` picks one per call (`home/owl.ts`).
- **I42:** put away by a creature, a thing flies up in a high arc to where it belongs and is gone there (`Thing.putAway`,
  stage `awayTo`/`flying`; page: its place on the room's shelf in the tree (`shelfSpot` in `hollow/inside.ts`), the tree's
  door outdoors if near, else back onto the creature). The shelf shows it only once it has arrived. The creature springs
  up from its bend and watches it go (`put` in `draw/acts/with-things.ts`).
- **I43:** from 7, after getting one right (and at the end of its 7 moment), "right?" with the pictures and its answer
  marked; a tap says yes ('right' reaction), not counted as a question (`rightStep` in `world/questions.ts`).
- **B27:** cause: the page ignored a creature's new place from the world while an act was still playing (a scene's stage
  setting), so the sad one stayed where an old walk left it. Fix in `stage.creature` (`MOVED`). The real consoling was
  checked in the world: the friend reaches it.
- **I44:** with nothing else on its mind, in 45 s spells, about a third are of an answer you gave (`musing` in
  `world/mind.ts`); the "thoughts" scene gives it two answers.
- **I45:** `life.staged` (not saved): for 3 minutes after a scene is set, real heart moments are put off and forms tend
  nothing (not for the "sixth" scene).
- **B28:** reproduced in the shelf scene: put on its cushion, it walked out of the tree before the room had opened, so the
  room was empty; by night a sleeper was murky. Now the scene keeps it sitting 90 s, an opened room has a soft light of
  its own (`lamps` in `home/tree/game.ts`), and its owner at home is always seen in it (`seen` in `tree/visit.ts`).
- Not looked at: a room mid-zoom on this slow browser shows the creature full size over a small room (only a still
  between frames, not judged); the "Scenes" button overlaps the gift icon at 390 wide (as before this round).
- Headless Chromium here renders about one frame a second: motion could not be watched, only stills and numbers.
