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
- **Combined and waiting for the owner to try** (2026-12-29): branch `hearts-tree` (worktree
  `.claude/worktrees/hearts-tree`), format 27, 729 tests (both feedback rounds; B22, I28-I34 to try): hearts steps 1, 2, 4, 5 and the tree home's first round with
  the chosen look (Deep, "picture" fire). Not on `main`. Test home: unit `pets-hearts-test`, port 8840 (home and
  Tailscale), on a copy of the world in `~/pets-test/combined`, "Set hearts" in All settings.
- Later rounds of the tree: gifts on shelves, sleeping there, giving presents away, the golden thing, look changes.
  Later steps of hearts: questions (5, 7), first transformation at 6, talking and thoughts (9), the golden tenth,
  the card, pairs. Then the world is reset.
- The look pages: units `pets-tree`, `pets-tree-away` (port 8816) may be stopped once the tree in the game is judged.
