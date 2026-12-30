# hearts and the tree home

## Why
Hearts did too little and felt invisible. The owner wants behaviour to change, something lasting at each stage, and a
journey with a saving-up and a celebration at the top, without the game getting boring. The tree home opens room for
much later play. They judge look, motion and sound themselves.

## Learned
- What holds is written in full at the end of `docs/decisions.md` and in `docs/reviews/2026-12-28-hearts.md`,
  `-tree-home.md` and `2026-12-30-talking.md`. How the parts work: the READMEs of `world/` and `home/`. Builders'
  round-by-round detail is in this file's history before 2026-12-30 evening.
- Look work goes to Opus, the game itself as the bar.
- Where things are: shyness `world/shy.ts`; hearts 4 to 8 `world/you.ts`, `questions.ts`, `rhythm.ts`, `ideas/you.ts`
  (idea tables only there); heart 6 `world/forms.ts`; thoughts `world/mind.ts`; talking `world/talk.ts`,
  `mind/prompts/talk.ts`; tree `world/tree.ts`, `home/tree/`; staged scenes `home/scenes.ts`, `world/staged.ts`.
- A test home's world is a copy of the real one: anything counted from it (spending) includes the real home's past.
- Builders' screenshots: headless Chromium needs `--enable-gpu --ignore-gpu-blocklist --use-angle=gl-egl` and about
  25 s to warm up; recorded video catches motion that stills miss.

## Decisions
- Ladder: 1-2 shy (jealous shyly from 2); 3 a room in the tree; 4 starts games; 5 asks questions, forgets; 6 first
  transformation; 7 remembers; 8 reaches you first with a gift, a drawing of you in its room, a rhythm game; 9 talking
  and thoughts; golden 10th from a dear shop item, ceremony, new look, footsteps in every outfit.
- Talking: may fib but says "i think" and does not remember it; about 12 words; said aloud and kept in the card's chat
  (last six lines, gone after ten quiet minutes; a longer chat was offered, not answered). Haiku only.
- Questions at most one a day each. Throwing game: 3 fetches, notice leads there. Heart 6 looks paid without asking.
- Money: real game $6 a day, $30 a month, $2 a creature; talking 1000 lines a day; test home $2 a day, $20 in all.
  Send one real call through anything paid before saying it is on.
- Tree: rooms round an always-lit fire, at a slant; silent outside; opened room takes the screen, its owner always seen;
  indoor things only in one's room; visits only while the friend is in. Gifts can be taken back; rarely given away.
- Putting a thing away is a toss: onto the shelf in its room, else gone in sparkles.
- Golden look: try code and Opus and compare (Opus is paid: show the prompt first).

## Rejected
- Tune, star, glass sign, hiding spot, keepsake: less special, or crowding the phone or home.
- A slowly filling ring; rooms shoulder to shoulder; a lamp in the middle; seen from straight above.
- Asking before each heart 6 look; three questions a week; moving the camera by itself to a game.
- restic for the off-site copy (b2 and gpg, as the owner's other backups).

## Where it stands (2026-12-30, evening)
- **All of hearts 1 to 9 and the tree so far are in the real game, talking on** (format 35). Every checklist item is
  confirmed. Backup from before the last move: `data/copies/replaced-before-talk.sqlite`.
- **Test home:** unit `pets-hearts-test`, port 8840, reset to a fresh copy of the real world; runs from worktree
  `.claude/worktrees/hearts-tree` (branch `hearts-tree`, same as `main` in code). Old test world kept in `~/pets-test/`.
- **Nightly copy:** crontab 04:40, `b2` and `gpg`; ran by itself on 12-30. Log `~/.config/pets-home/backup.log`
  (keys in that folder: never print).
- **Next batch:** B30 (full settings page should count as looking away). B26 needs no change: the Opus id is on the
  model list (its price and a real look call are not proven). Later improvements: the drum tapping (redesign), the card and settings redesign, less
  repeating and new things in the world.
- **Later:** the golden tenth, pairs; tree: giving presents away, the golden thing, look changes; heart 2 food from
  the hand and heart 4 "follows your finger" not built. After all hearts, the reset (new eggs are paid: ask).
