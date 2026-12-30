# hearts and the tree home

## Why
Hearts did too little and felt invisible. The owner wants behaviour to change, something lasting at each stage, and a
journey with a saving-up and a celebration at the top, without the game getting boring. The tree home opens room for
much later play. They judge look, motion and sound themselves.

## Learned
- What holds is written in full at the end of `docs/decisions.md` and in `docs/reviews/2026-12-28-hearts.md` and
  `-tree-home.md`.
- The first tree page (flat shapes, Sonnet) looked strange and cheap to the owner; the concept was good. Built the way
  the glade is built (three.js, lamps, ink, lens, living creatures) it reads as the same world. For look work, give the
  task to Opus and say the bar is the game itself.
- The hearts groundwork has not been seen on a phone width.

## Decisions
- Ladder: 1-2 shy; 3 a room in the tree (no longer shy); 5 asks questions, forgets; 6 first transformation; 7 remembers;
  9 talking and its thoughts; golden 10th from a dear shop item, ceremony, new look, footsteps in every outfit.
- Tree: rooms round an always-lit fire, spread against the trunk wall (space between is fine), 1.5-2x larger than the
  first Deep, the tree growing with them, at a slant; zoom and pan like the glade. Door held only briefly; leaving is
  entering reversed. Small flickering fire in stones, little light, quiet sound. An opened room takes the whole screen.
  Dark room: tools lie still and silent. No room lamp, no mushrooms or lanterns overhead. Silent to the outside.
- A room's look changes at most once a week. Gifts can be taken back; rarely given away (switch).
- Golden look: try code and Opus and compare (the Opus one is paid: show the prompt first).

## Rejected
- Tune, star, glass sign, hiding spot, keepsake: each less special, or it crowded the phone or the home.
- A large ring that slowly fills: it must grow with the rooms. Rooms shoulder to shoulder: too small for it.
- A lamp in the middle: a fire instead. Seen from straight above: at a slant instead.

## Where it stands
- **In the real game since 2026-12-29** (owner's yes): tree home round one, both feedback rounds, hearts steps 1, 2, 4,
  5. The four creatures had 1 or 2 hearts, so all are shy and no room is built yet.
- **In the test copy, waiting for the owner:** hearts 4 to 8 and the card (`hearts-tree`, format 28; unit
  `pets-hearts-test`, port 8840, world in `~/pets-test/combined`). Not on `main`.
- Later rounds of the tree: gifts on shelves, sleeping there, giving presents away, the golden thing, look changes.
  Later steps of hearts: questions (5, 7), first transformation at 6, talking and thoughts (9), the golden tenth,
  the card, pairs. Then the world is reset.
- The look pages: units `pets-tree`, `pets-tree-away` (port 8816) may be stopped once the tree in the game is judged.

## Hearts steps 4 and 5 (builder, 2026-12-29; branch `worktree-bridge-cse_01SC1RTEsijpdUv1joE3WLa4`, not merged)
- **Built:** the moment a heart fills (`world/moment.ts`, `home/heart-moment.ts`, `home/heart-notes.ts`; format 26: news `heart`, word
  `try-heart`) and shyness at 0 to 2 hearts (`world/shy.ts`). The README of `world/` and `home/` say how. "Try a heart" and quick
  buttons 0/1/2/3 are in the admin panel of a test home (below "Set hearts").
- **Decided by the builder:** shyness numbers (1, 0.65, 0.35 for 0, 1, 2 hearts); a grab at under 3 hearts is refused with "it wriggles free"
  (the deed still counts); a stroke at 0 and 1 hearts counts and the creature scurries off; at 2 it holds still, then scurries off pleased;
  jealousy only from 3 hearts; from 3 it comes to the front and waves on your arrival (also after a short absence). At 0 hearts the
  others' ideas come a quarter as often and it "watches from behind". The moment waits (the heart is not counted as reached) if you were
  not looking. A creature that is carried, asleep, stroked, upset or in a scene shows only the page's heart, not the creature's own part.
- **Hooks for the room at heart 3:** server `AFTER_THE_MOMENT[3]` (`world/moment.ts`), page `AFTER_BURST[3]` (`home/heart-moment.ts`).
- **Not done:** food from the hand at 2, drifting nearer while you stroke another, hiding a minute after a grab; the brush does not make it
  shy; the moment at 9 is look-and-wave only (no thought yet: that is step 9).
- **Looked at in a browser, 360 and 390 wide:** the nine hearts and the golden outline on the card and in the Hearts panel fit, nothing
  overflows. Motion and sound are the owner's to judge.
- **Tests:** older tests that pick up or stroke a fresh creature now give it hearts first (`makeLife({ hearts: 3 })`).

## Fix round on the test copy: B18, B21, I20 to I27 (builder, 2026-12-29; branch `hearts-fixes`, from `hearts-tree` with `main` merged in, not merged)
What they share: most are **where a creature may be, and how it takes your hand while it does not know you yet**. Shyness
(I20, I21) is one rule on both sides: the world decides (`world/owner.ts`, `world/shy.ts`), the page shows it at once
(`home/hand.ts`). The tree (I22 to I25, B21, I27) is one rule: in the tree one is in its own room, by the fire, or visiting a
friend who is in; nowhere else for long, never in the flames (`whereInTree` in `world/tree.ts`).
- **"Shy" is fewer than three hearts** (`NO_LONGER_SHY`, now in `shared/together.ts` so the page knows it too). I21 is taken as
  hearts 0 and 1: at 2 it already holds still for a stroke and leans in, as decided. I20 applies to all under three.
- **I20:** a shy one is lifted (the server now says yes), comes a short way on a lead behind the finger (0.5 lengths or 0.6 s),
  then struggles in the hand (`struggle` in `draw/acts/index.ts`: a movement of its own, a touch of the drawing,
  `Stage.touch(id, 'struggle')`, for reuse), pops free with a pop made by code (`pop`, `wriggle` in `home/move-sounds.ts`),
  lands a little to the side, and the world has it startle (chirp and "!"), run a few steps, say a line (`wriggled` in
  `world/words.ts`, by code, its imperfect English) and look back. Popped free it is never brought together with anybody or
  put in the tub. If the page never lets go, it is free after 5 s.
- **I21:** at 0 and 1 hearts a stroke is enjoyed for 2 s (`SHY_STROKE`), then it says a line (`tooMuch`) and runs off; let go
  sooner, it scurries off pleased. The page stops petting once it has run from under the finger.
- **I22:** the fire has flames (`flamesFor`) and seats round it at a comfortable distance (`fireSeat`, `seatFor`; shared/tree.ts).
  Whoever is in the flames, walked or put down: the page shows `scorch` (little flames as hearts are, a "!", a fizz `sizzle`,
  a hop), the world has it jump out (`scorched`) and then go on with the tree's ideas.
- **I23:** held over its own built room for a second, the room lights up as if it were home (`TreeHome.welcome`), and letting
  go puts it on its cushion (`TreeVisit.landing`, `landsInTree`); then it stays and sits. Other rooms do not.
- **I24:** going in, it goes home (most), sits by the fire (about a quarter), or visits a friend in its room (now and then,
  bond 0.2 or more; only while the friend is in: the visit ends when the friend goes out). Whoever stands about anywhere
  else for 10 s (put down, a saved world, a reload) picks one of those or goes out (`keepsMoving`, run every turn; the count
  lives only while the world runs, so after a reload it simply starts again).
- **I25:** the fire is named like the snowman: the key `tree-fire` (`TREE_FIRE`), nameable while the tree has rooms; a tap on
  the fire inside opens its card. Private as every given name is (`world/names.ts`); creatures say it as they say names.
- **B18:** a moved thing set `noticed` on everybody in sight, taken up whenever each next had a new idea, minutes later.
  Reproduced (`world/noticed.test.ts`: 3 took it up, 2 of them over 20 s late). Now the nearest notices often and a second
  one sometimes, at once; nobody else, and nobody later.
- **B21:** inside, a carried creature held over the door at the bottom for 0.7 s goes out with you to the glade, as at the
  portal (`#carryInside` in `home/tree/visit.ts`).
- **I27:** the nook keeps its arch and light; only its back panel became a wooden wall with the door in it (door 0.72 of its old
  size, `home/scenery/landmarks.ts` `doorWall`, `home/tree/door.ts`). Resting, sleeping and being put down there are allowed
  again (a `nook` sleep point in glade-deep.json); nobody strolls there by chance (`somewhere`). Whoever goes through the door,
  or out of the nook, squeezes past those resting in it (`wayTo`), so nobody is kept in or out. The portal starts at z -2.88, just
  in front of the door. A hold on a creature by the door is the creature's; the door around it still opens.
- **Found on the way:** a way into or out of the tree could be blocked for good by those sitting inside (a creature stood by
  a wall for ever): inside the tree, creatures now squeeze past each other. A forms ceremony could meet in the tree: never now.
- **I26:** "Scenes" in a test home (`home/scenes.ts`, `world/staged.ts`, `shared/staged.ts`, owner-only `POST /scene`, refused
  unless `--test-hearts`). Hand scenes send real touches to the page and show a soft fingertip. "Set hearts" stays.
- **Looked at** in headless Firefox at 390x844, frame by frame (`/tmp/hf-frames/`, `/tmp/hf-nook-frames/`, not kept). Not
  checked: a real iPhone and touch, sound by ear, real speed (screenshots slow the page), naming the fire end to end.
- **Still rough:** a "chair" thought shows for a few seconds after somebody is put down in the tree (an older reaction to being
  put down); the "!" is hard to see against the flames; a staged spot at the front can be behind the snow bank; the room's
  glow is a soft overlay on the screen, not light in the room; holding a creature over the nook for 0.7 s sends it home, so to
  put one down in the nook let go quickly (the owner may want only the upper door to count).
- No paid call, no model prompt changed, no saved format changed (the scenes use an owner-only route, not a word). One place
  text was added (the nook), which scene prompts may read like the other spots.

## Second feedback: B22, I28 to I34 (builder, 2026-12-29; branch `hearts-tree-2`, not merged)
- **Carrying in (B22, I30, I31):** reproduced with real pointer events: held at the glade door, the page sent `go-home`, the
  hand let go, the view jumped into its opened room and the world walked it in from the door. Now `TreeVisit.#carry` swings
  the door and `goIn(null, true)` takes the view to the whole tree and calls `through(doorInside.z)`, so the hand goes on
  holding it (as at the portal). The inside door ignores it until the finger has left the door once (`#armed`). Only one
  whose room is built is taken in; any other still gets `go-home` (set down outside). `WELCOME` is 0.6 s.
- **Going out (I29):** a `.door-glow` overlay on the inside door grows with the 0.7 s hold (`#doorGlow`), like the room's glow.
- **Little flames (I28):** the `flame` sign (`draw/paint/signs.ts`) is a still copy of the "picture" fire's shape and colours
  (`fshape`). The old one was drawn upside down.
- **Indoors only (I32):** the outdoor things came from two places: a creature put down inside went on with the plan it had
  outside (`drop` keeps the plan), and `pace.ts` stretches any calm stay with a pastime that can be `build` or `practise`
  (and `play` with nothing in hand turns into `practise`, acts.ts). Now `landsInTree` always gives it a tree plan;
  `inItsRoom` (tree.ts) picks one of: a thing of its own out of its basket, played with and put back; sitting and thinking of
  its best friend; a line to itself (`room` in words.ts) or to you if you look (`roomYou`); a nap; sitting. Visits get
  `aVisit` (a line to the friend, `visit`, a laugh, a thought). In the tree `pastime` gives a sit, and `occupy` leaves a long
  sit alone there (otherwise the sit was cut up for ever: that broke the cave and tree tests until fixed).
- **I34:** put down anywhere inside with a built room, it looks about and then `somewhereInside` (home, fire, a friend in);
  its stay starts then. **I33:** `SHY_WAY` 1.1, `SHY_UP` 0.55 (upwards counts half), `SHY_TIME` 1.5 s (hand.ts).
- **Scenes:** "Carried home, onto its cushion", "Carried in, put down anywhere", "Carried out through the door" (staged
  `carry-in`, `carry-out`); the grab scene pulls farther; glade scenes wait until the creature is on the screen (on a phone
  the view was still on its way and the fingertip pressed far off the screen).
- **Looked at** in headless Firefox (Playwright of the npx cache, its firefox-1586 by path) at 1280x800 and 390x844, frames
  in `/tmp/ht2-frames/` (not kept). Not checked: a real phone and touch, sound, a nap and a thing played with in the browser
  (world tests cover them), real speed.
- No paid call, no model prompt changed, no saved format changed; `shared/staged.ts` gained two names (not saved).

## Third round: I30, I31 again, I35, B23 (builder, 2026-12-29; branch `hearts-tree-3`, from `hearts-tree`, not merged)
- **I30, reproduced** with the scene and with a real mouse (Firefox, own test home): the page sent the cushion's exact spot,
  but the drawing came down at floor height (middle y 0.47 instead of about 1.0). `onCushions` (`home/tree/visit.ts`) moved
  the world's news and walks onto the cushion's patch, not the page's own `release` (nor the landing mark of `carry`). Now
  both go through it too; a test in `home/tree/game.test.ts` fails without it. Seen at all four places round the trunk
  (back left and right, front left and right), each on top of its cushion. Not the drift and not the drawing's rest.
- **I31:** `WELCOME` 0.3 s (was 0.6), the `.room-glow` fade 0.15 s (was 0.45). Measured with a real mouse: lit at 0.31 s.
- **I35:** `nameAt` (`home/tree/hollow/inside.ts`) puts every name just under the front edge of its room's floor as it is
  seen on the screen (the lowest point of the floor's rim), whole tree and opened room alike. The look page uses the same.
  Looked at 1280x800 and 390x844 with four rooms: nothing covered, nothing cut off.
- **B23:** the "?" curl was ended by a hard cut (`r=.5` for a quarter of the ring), flat and without ink. The tear and drop tips
  (`p.y>.95`) and the leaf's ends (`abs(p.y)>1`) were cut the same way. Now each ends round and inked; the leaf is measured
  as an egg-shaped ellipse with the same outline. Looked at enlarged with the real shader in a bare WebGL page.
- **Not checked:** a real phone and touch; real speed; more than four rooms (names of rooms side by side could meet: the game,
  unlike the look page, does not move one name away from another); signs at their real size over a creature (only enlarged).
  The tear and drop still have a small step in their ink where the sides meet the round bottom; it was there before.

## The middle of the ladder: hearts 4 to 8, the card (builder, 2026-12-29; branch `hearts-4` from `hearts-tree`, not merged)
- **Built, in order:** format 28 (own commit: `asks` on an act, the word `answer`, `together.each.knows`/`.asks`; `shared/questions.ts`);
  hearts 4, 5, 7, 8 (`world/you.ts`, `world/questions.ts`, tables in `world/ideas/you.ts`) with the question bubble (`home/bubbles.ts`);
  heart 6 and the wardrobe's rule (`world/forms.ts`, `world/wardrobe.ts`); the card and the hearts panel (`home/card.ts`, `home/together.ts`).
  How each works: `world/README.md` ("Hearts 4 to 8", "Heart 6") and `home/README.md`.
- **Decided by the builder (for the owner to confirm):** 3 questions in 7 days, 20 h apart; at 5 an answer kept a day and wrong half the time;
  at 7 the last 8 kept; answering is worth 2 points and shares the daily count with opening a present / naming a thing; the throwing game is
  drag-to-throw, up to 4 fetches; heart 8's "usual hour" is 3 of the last 14 visits within an hour, and it waits from half an hour before to a
  quarter after; heart 6's look is ordered at 5.5 hearts, its egg can be tapped 20 s after it wraps; a given-up look is retried after 3 days,
  3 times at most; the wardrobe changes on about half the days at a moment by day, a new look is worn 2 days first (was 5); the hearts panel no
  longer lists pairs (they are in each card under "With the others"); visitors' pages get no question pictures and no "knows".
- **Circular imports:** the idea tables must live only in `world/ideas/you.ts`; imported from anywhere else, IDEAS loads half-way and breaks.
- **Scenes** (test home): the throwing game; a question; trying to remember and getting it wrong; an old answer right at last; bringing what you
  like; telling a friend; first at the front; the first transformation (needs `--practice-forms` too: the first press orders the look from the
  pretend model, the next press some minutes later plays it). Heart moments 4, 5, 6, 7 also carry their new parts.
- **Looked at** in headless Firefox at 390x844 and 1280x800 (frames in `/tmp/h4/shots/`, not kept): the question bubble and its tap, trying to
  remember, the game, first at the front, the egg of heart 6 opening with the others round it, the card short and unfolded, the hearts panel.
- **Not checked:** a real phone and touch, sound, real speed, the moment of 7 played in full in the browser (tests cover it), "tells a friend"
  and "brings what you like" in the browser, the wardrobe's daily change in the browser, the card's open-question buttons by eye.
- **Paid run not made.** A real heart 6 look needs `--paid forms`: the same calls as a second egg today (`studio/PROMPTS-FORMS.md`): Opus
  (`claude-opus-5-6`, effort high), 2 to 4 calls, about $0.12 to $0.30 a look (my guess $0.22), never over the per-creature setting ($1).
- **Not done:** heart 9, the golden tenth, pairs; "follows your finger" at 4; the question's words are blurred a little but stay readable.

## Fifth round: B24, B25, I36, I37, I38 (builder, 2026-12-29; branch `hearts-5` from `hearts-tree`, not merged)
- **I37:** one question a day at most (a day of the home, from 4 in the morning), and only on about 6 days in 10 (`ASKS_ON`,
  `asksOn` in `world/questions.ts`, dice of its own from its name and the day: nothing saved). "Trying to remember" is not
  counted: it is its own idea (rest 5 minutes while an answer is kept); the owner may want it limited too.
- **I36, reproduced with real drags in Firefox:** three causes. Let go near another creature, the thing was lent to it
  (`#near` in `home/hand.ts`); flung to the right, it fell into the basket by the front (`furniture`); on a phone it lay at
  the very front, behind the snow bank, with nothing to take. Now the page knows what a creature waits for (`invites` of a
  creature, format 29) and lets go of that thing only as a throw (not lent, not into the basket or shelf; the Basket button
  still keeps it); it plays 0.6 m back from the front (`playsAt`); it fetches 3 times, then stops asking. The owner had
  mainly not seen the Scenes entry (planner); the scene now lets you throw, and after 6 s the fingertip drags it on the page;
  with nothing lying about here it sets one down (staging only). In the real game nothing to throw here means no game.
- **I38:** the world marks where the asking begins and where it is over (`game` on a step, `game()` and `gameGoesOn()` in
  `world/you.ts`); the page is told `invites` only while it asks. It asks 7 times (a line, a wave or a hop, a look of 6 to 8 s
  as `takes`, since a long stay is turned into a pastime by `occupy`), then "ok. later", tosses the thing by itself and puts it
  down; 'throw it for me' rests 90 minutes. The notice (`home/notices-words.ts`, `seen`: shown also while on screen) leads
  there on a tap, out of the tree first (`goOut(then)`) or into the cave. Measured in the browser: asked from 27 s to 113 s.
- **B25:** `onShow` (`world/room.ts`) covers transformations too (sitting down to wrap, the egg, a pair's meeting and whirl);
  `aside` (the hatching's seats, now shared, out to 5.5 m) places heart 6's gathering, which used a half ring in front of the
  egg; `clearTheView` at each part moves whoever is near and before it or more than a third behind others (`SHOWN`). At a
  hatching being close no longer counts as being there, and `NEAR` (eggs.ts) is 5.8 m so the outer seats count (they were
  fetched again and again, and left as soon as it hatched). `world/aside.test.ts`, twelve creatures, failed on the old code
  for all three kinds. The hatching measure (`world/tools/pace.ts`) counts going off from each one's seat: with ten at home
  somebody stood before the egg or newcomer 3% of the time (was 12%).
- **B24, measured in Firefox** (`requestAnimationFrame` timed from an init script; hidden simulated by holding frames back
  and reporting `document.hidden`, since headless Firefox never hides a tab; a temporary probe in `frame()`, not kept):
  visible, the first wrap had a frame of 120 to 145 ms in `forms.update` (the egg's portrait for its card: shaders made, then
  thrown away with it) and one of 85 to 95 ms drawing (two new programs, the egg's ink with `creature` and its own). Now the
  stage draws one egg in the first picture under the loading screen and keeps it hidden (`warmUp`, `warmed` in
  `draw/stage.ts`): no frame over 60 ms at the wrap. Hidden 5 s and back: two frames of 60 to 300 ms each on the phone page
  (`?lean`: it rebuilds the scenery and canvas it released when hidden) and one of 270 ms on desktop. Left as it is: the
  release keeps phones from reloading the page (B4); spreading the rebuild would be a change of its own.
- **For scripts** (test homes only): `window.scenes` in `home/scenes.ts` (`play`, `on`, `ask`, `glade`, `fling`, `tree`).
- **Looked at** in headless Firefox at 1280x800 and 390x844 (frames in `/tmp/h5/shots/`, not kept): the throwing game by
  real drags (mouse, and touch-type pointer events), the notice here, off screen, from the tree and the cave, giving up; heart
  6 round the egg and coming out at desktop width; sitting down to wrap at phone width. **Not checked:** a real phone and
  touch, sound, real speed; the egg and the hatching at phone width by eye (tests cover positions); a pair's whirl in the
  browser (tests); the cave's fence: there the thing set down 0.6 m back lies just behind the fence, still visible above it.
- No paid call, no model prompt changed. Format 29 (`invites` of a creature); `shared/staged.ts` may name a `thing`.

## Sixth round: I17, I39, I40, I41 (builder, 2026-12-29; branch `hearts-6` from `hearts-tree`, not merged)
- **I17, reproduced by real clicks** (headless Firefox, own test home with four creatures, `/tmp/h6/scripts/i17.cjs`): Album,
  a moment, then "Album" left the Album shut. Failed before on desktop and phone, in the glade, the cave and the tree, during a
  replay and after it ended. Cause: a kept moment comes with its own welcome, which says `may: 'look'`; after the replay the room
  still says so until the home's next welcome, and `Album.ask()` (called by `open()`) closes the panel for a visitor. Now the
  Album remembers whether the room said `act` before the replay (`#was`), forgotten once the room says `act` again. All 12 cases
  (2 widths x 3 places x during/after) open the Album. The view still comes back to the glade after a replay from the tree (as before).
- **I41:** at 2 hearts `sees` (upset.ts) makes it jealous `shyly`: it stops where it is, peeks (secret look) at the one under the
  hand, sulks, peeks again, now and then glances at you; never a hop, wave, push, trick or present. `JEALOUS_FROM` 2; from 3 as before;
  at 1 nobody. Format 30 (own commit): `shy` of `upset`, so the page only ever sulks (with its peeks over the shoulder) or shows the
  secret look, never the "here! here!" moves (they showed in the gaps between acts). Found: two in a transformation were made jealous
  of each other by your hand at 2 hearts, which delayed the change (a forms test): those taking part in a transformation are never jealous now.
- **I39** (`world/console.ts`): newly sad (`Life.feels` asks for a `low` 1.5 s later) and free, it sits with it 20 to 30 s in three
  parts with a sad look between (a landing leaf wakes it from one part only; `occupy` leaves the plan alone), at most once in 6
  minutes. In 6 of 10 times one friend within 9 m who is free and idle (not giving or playing, not at 0 hearts, not the one it fell out
  with) stops, looks over and comes (`comfortSteps`, plan `comes to console`); with no room to reach it, a word from where it stands.
  Once the friend is with it and gentle (hug, pat, word, gift) it brightens ('cheered up': a loving look, a line `comforted`, a hug,
  nod or hop, a glad sit). Never a crowd (`consoledBy` keeps the ordinary `comfort` idea off one that has somebody coming). The sad one
  and the friend see it through (habits.ts), so an invitation does not carry the sad one off. Nothing lasting; bonds as before.
- **I40** (`home/owl.ts`): the old call was three pure tones that each started at once and died away like a blown note. Kinds to compare:
  A `two` (two hoots, 0.42 s and 0.56 s, 0.32 s apart), B `close` (hoo-hoo 0.26 s and 0.34 s, throatier), C `long` (short, pause, long
  wavering one), and `pipe` (the old one). Each hoot swells in, scoops up a little and sags at the end, has a little of the octave
  above filtered soft, and a faint throat flutter. **The night still plays the old one** (`OWL_IN_GAME = 'pipe'`) until the owner
  chooses: a one-word change. Test home: Scenes, the row "Owl: A B C old" plays one call each, at any hour.
- **Scenes** (test home): "Two hearts: jealous, shyly" (the fingertip strokes one, the jealous one is a step to its right) and "Sad,
  and a friend comes over to console it" (`jealous-shy`, `console` in shared/staged.ts).
- **Tests:** the shelf test (things.test.ts) chose seed 9 by hand as one where the dice let them show something within three days;
  the new laters shift the dice, and seed 1 does it now (seeds 2 and 4 do not). Chance, not a cause.
- **Owl, measured, not heard** (each kind rendered offline in Firefox with the page's own `owl.ts`, `/tmp/h6/scripts/owl.cjs`;
  "heard" means over a tenth of the top loudness): A two hoots, 0.37 s and 0.48 s heard, 0.38 s apart, top pitch 361 and 353 Hz
  sagging to 350 and 339, loudest about 40 % in, octave above at 11 % of the tone. B 0.22 s and 0.29 s, 0.18 s apart, 368 and 361 Hz,
  octave 16 to 18 %. C 0.20 s, then 0.62 s later 0.71 s, 364 and 350 Hz sagging to 332. The old one: three tones of 0.25, 0.13 and
  0.34 s, all at 361 Hz, no octave at all (a pure tone). The start pitch could not be measured (autocorrelation reads an octave
  low while the swell is still very quiet). Same peak loudness as the old one; how loud it seems was not judged.
- **Looked at** in headless Firefox at 1280x800 and 390x844 (frames in `/tmp/h6/shots/`, not kept): both new scenes at both widths;
  the Album case by case. Changes after looking: the shy one's "here! here!" moves in the gaps between acts (now `shy`); the jealous
  one was placed behind a bush and then hidden behind the stroked one's ears on a phone (now beside it on open ground, others sent a
  few steps off, and the view goes to it after the stroke). **Not checked:** a real phone and touch, sound by ear, real speed (the
  frames were slowed by screenshots), the consoling arising by itself in a long-running home (tests cover it), the old `comfort`
  idea's own visits (unchanged, apart from never making a crowd).
