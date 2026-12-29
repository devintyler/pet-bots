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
- Hearts groundwork (steps 1-2): branch `worktree-bridge-cse_01SC1RTCHTAqD1FpzmrzL8Wm`, format 25, not merged. Test
  home with `--test-hearts --data <folder not called data>`. Next steps of the ladder wait for the owner.
- Tree looks: branch `worktree-bridge-cse_01SC1RTEzBwA1XCRC5LQMHUZ`, not merged. Four looks behind a "Look" button:
  Deep (3D, recommended: matches the game, cheapest to bring in, about 2-3 sessions), Storybook, Lanterns, the first
  try. Served on port 8816 by user units `pets-tree` and `pets-tree-away` from that worktree (stop both once judged).
  **The look is final:** Deep with the "picture" fire, commit 3441735 on `worktree-bridge-cse_01SC1RTFGaQcsLntc7nHFn65`
  (not merged; `tree-look.md` there says how it is built). The owner said to build (2026-12-29): the tree into the game
  (Opus, format 27) and hearts steps 4-5 (Sonnet, format 26), both on the hearts groundwork, neither merged until
  tried. B17 goes with the tree. The glade's drag jump and thump wait for them to test (B15, B16).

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
