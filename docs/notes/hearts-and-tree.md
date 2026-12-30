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
- **In the real game since 2026-12-30 afternoon:** gifts and sleeping, thoughts at 9, the fix round, heart 8, the
  sparkle throw, talking (on, `--paid talk`) and answers said aloud (format 35). Test home: unit `pets-hearts-test`,
  port 8840, reset to a fresh copy of the real world.
- **Unconfirmed by the owner:** I40, I43, I44, I47, B29 (in the checklist). To revisit: the drum tapping.
- **To check before a first heart 6 look:** the Opus model id in `mind/models.ts` (B26).
- **Backup:** on since 2026-12-29: a crontab line at 04:40, `b2` and `gpg`; first copy sent and read back. Log in
  `~/.config/pets-home/backup.log` (keys there: never print). The owner sets the bucket's lifecycle rule.
- **Not noted done:** food from the hand at 2, "follows your finger" at 4.
- **Later:** talking (after the trial), the golden tenth, pairs; tree: giving presents away, the golden thing, look
  changes. The pass over everything "to try" has its checklist (`docs/to-try.md`). After all hearts, the reset.

## Heart 8, built (builder, 2026-12-30; branch `hearts-12` from `hearts-tree`, not merged)
Format 35 in a commit of its own. No paid call, no prompt changed. To see: the test home's Scenes, the "Eight hearts" lines.
- **First to you with something:** back after an hour or more, one at 8 springs up (also out of its long sleep: before, it
  only counted when awake, which after hours away it never is) and runs to the middle of the front with something it holds, or a
  small thing it makes on the spot; says "I waited for you. I brought you this" (one of five, made imperfect), with the thing's
  picture; sets it down before you and looks up, shy and loving. The others set off 3.4 to 4.4 s later. Nobody takes it for two
  hours; taking it into your basket makes it proud. Under an hour away: only first, as before.
- **A drawing of you** on the high part of its room wall, clear of the shelf, from 8 hearts (page only, `home/tree/hollow/
  drawing-of-you.ts`): crayon and pencil on a tilted paper, you and it holding hands; pose, hair, clothes, colours, corner
  doodle, hearts, tilt and tape or pin come from its id and colours. In the whole tree it shows on the back rooms only (the front
  rooms' walls are too low, like the shelf).
- **The rhythm game** (`world/rhythm.ts`, `home/drum.ts`): it says "copy me!", hops 3 or 4 even beats (then one with a gap, then a
  longer one), each landing a wooden tok and a note; a drum in its colours comes up with dots spaced like the rhythm. Your taps
  tik a fifth higher; any pace counts, each tap may be off by about a third of the shortest gap. Right: delight and the next one
  (three a game, then a dance). Wrong: "almost!", it hops it again. Untapped for about a minute, or four misses: "later", no harm.
  Every game counts once as playing with you. A notice "X wants you to copy its hops!" from its first hop.
- Choices to confirm: an hour away before it brings something; it makes a new small thing each time (they can pile up: the others
  may tidy them after two hours); the drawing just appears at 8, with no moment of making it; front rooms in the whole tree do not
  show it; the game every 150 minutes at most for one, 45 between any two; the drum's place at the bottom middle.

## hearts-13 (2026-12-30): I42, B29, B28 after the owner tried them
- **I42:** out of its room a thing put away takes the shelf's throw and is gone at its top in a small burst of sparkles
  (`Thing.putAway(null)`, the stage's burst); the page's `awayTo` only answers inside the tree now (no more door).
- **B29:** the cause was the world, not the page: after some play no two things lay near it, so `right-at-last` (and
  `forgets`, `remembers`, `tells`) were refused on every press. They now lay two little things down; others step aside;
  a chase may not break into a heart moment (`acts.ts`). The page says when a press waits for another scene.
- **B28:** the room owner is seen anywhere inside the tree while its room is opened (`TreeVisit.seen`).
- Screenshots: headless Chromium needs the GPU (`--enable-gpu --ignore-gpu-blocklist --use-angle=gl-egl`) and about 25 s
  to warm up; a recorded video, cut into frames with ffmpeg, catches fast motion that screenshots miss.

## hearts-14 (2026-12-30): I47, the answer said out loud
- **Reproduced** (`world/talk-busy.test.ts`): free, walking, carrying a thing home and inside the tree it already spoke. In a
  scene it said nothing (the card alone had it), and the page did not follow it, so one that walked off while you typed spoke
  off screen. Held in your hand it said only its first bubble.
- **Now** an answer is something it owes (`talk.owes`, `speaksUp` in `talk.ts`): it turns to you, thinks "hmm…" a moment if
  you did not see it think, and says it. Its own doings are dropped; what is seen through (its heart moment, a game, being
  upset) goes on after the answer; a thing changing hands lands first. In a scene the scene waits, the others look at it,
  a beat it was walking in is played again, and the scene goes on to its end. In your hand it says all of it, without moving.
- **Where it cannot:** asleep it is let sleep; changing, hatching, at a goodbye or an egg's opening, in the bath or unpacking
  a wish it waits. In each it says it once that is over, if within 3 minutes (`OWES_FOR`); the card has it in any case.
- A newer answer while it is still saying the last follows it. The page now follows whom you talk with once a line is sent.
- Choices to confirm: the 3 minutes; that it drops its own doings rather than going on with them; following on each line.
