# The pace of the hearts

## Why
After a few days of play the owner wanted to know that hearts are not too fast and cannot be gamed. Interacting should
count for more than being there.

## Learned
- A day's 12 points were full in under a minute (arriving, three taps, three strokes): heart 9 on day 26, where the plan
  said about day 39. A tap counted as play. Dragging one thing counted for every creature near it. An open, untouched page
  earned 4 a day.
- Creature to creature: up to 6 a day (5 to 7 by how well two get on). Two watched 2 hours a day had 3 hearts by day 10.
  They also move while the owner is away, though in a simulation with no visits they stalled near 2.
- They can already fall: a taking -3, a shove -2, each once a day, at most one heart a day.
- A hatching or a transformation only happens while the owner is there, so points for being there are automatic.

## Decisions
**With you** (`POINTS_FROM_YOU` in `world/bonds.ts`). A day holds **10**. Only signing in moves them; they never fall.
Seven weeks was long, and the owner may not sign in daily.

| What | Points | Times a day |
| --- | --- | --- |
| Stroke | 2 | 3 |
| Brush or bath | 2 | 1 |
| Give a gift | 2 | 1 |
| Give it something bought for it | 3 | 1 |
| Give what it asked for, or grant its wish | 4 | 1 |
| Feed (favourite food) | 2 (3) | 1 |
| Put out its marshmallow | 2 | 1 |
| Comfort it when lonely | 2 | 1 |
| Play a game it asked for (throwing, its rhythm) | 2 | 2 |
| Answer its question; open its present or take what it brought | 2 | 1 |
| Name something it made | 1 | 1 |
| Say something to it | 1 | 1 |
| Lend it something to hold | 1 | 2 |
| Drag it around | 1 | 2 |
| Zoom in, follow or sit back (one shared count) | 1 | 2 |

- **Nothing:** a tap, an open page, arriving, a hatching or transformation.
- A thing dragged near creatures counts only as the game one of them asked for.
- The same thing given still counts once in its life. Points already earned stay.
- Talking at heart 9 needs no weight: points earn nothing past there.

**Between creatures:** **4** a day instead of 6 (3 hearts in about 13 days at the fastest, 5 in about 39). They go on
moving while the owner is away: coming back to changes is part of the fun.

## Rejected
- 12 or 8 a day with you: 10 chosen.
- 2 a day between creatures: slower than wanted once more things lower them.
- Freezing creature hearts while away: the owner likes to find things changed.
- Points for being there at a hatching or transformation: they could not be missed.

## Where it stands
**Built** on 2026-12-30 (format 38: `quiet` of `look-at`), not yet in the running game. No paid call, no model prompt changed.
- The builder's choices: food bought in the shop counts as food, not as a bought thing; things bought before this count as
  gifts; "Sit back" counts only once pressed, since an upright phone starts that way; a tap no longer lifts loneliness;
  growing up and the life story still count taps and lending as games, so creatures develop as before.
- Seen in a browser (PC and upright phone sizes): "Sit back" reaches the world, a page left alone sends nothing.

Later, in `backlog.md`: five hearts below zero between creatures, with more things that lower them.
