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
  Owner picked Deep and the stone fire. Round five (commit c8545c5 on `worktree-bridge-cse_01SC1RTFGaQcsLntc7nHFn65`,
  session `session_01SC1RTFGaQcsLntc7nHFn65`) is served on port 8816: four fires to choose, a tufted cushion, a whoosh.
  The same session is fixing speckles on a side flame and the flat foot of the flames. Then the owner judges. The glade's
  drag jump and thump wait for them to test (B15, B16). How Deep is built: `tree-look.md` on that branch.
