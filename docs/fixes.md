# Fixes: bugs and improvements

Small things, fixed in rounds by one agent that takes all open ones together (the `fixes` skill). Big features are in
[backlog.md](backlog.md). **Every bug or improvement goes here the moment it is said.** An item leaves only when the owner has
seen it work (or drops it).

Priority: **P1** broken or in the way · **P2** wanted soon · **P3** someday.
State: `open` · `taken` (a round has it) · `to try` (in the game) · removed when confirmed.

## Bugs
| Id | P | What the owner saw | State |
| --- | --- | --- | --- |
| B1 | P1 | Dragging a creature or thing: right if the mouse stops before letting go, still wrong if the mouse is moving as it lets go. Wanted: a small, gentle drift on in the direction of the movement (a soft throw), and no jumping back | taken |
| B2 | P2 | A creature sometimes plays with nothing: the same play as with a thing, emotes too, but nothing is there | taken |
| B3 | P2 | Tapping "Something to see again" (top right) does nothing; it should open the album | taken |
| B5 | P2 | The game says somebody is all clean while small spots of dirt are still on it: clear them all when it counts as clean | open |
| B6 | P2 | Zoomed in on things at the back (in the glade, from about the second step), they stay blurred | open |
| B7 | P2 | The wind from a swipe only blows along the lowest walkway, also when the swipe is much higher | open |
| B8 | P2 | A creature shows sadness, even crying, while it also plays or looks cheerful. The owner does not know why: the model's writing, or a feeling we lack falling back to the nearest one. Looked at on 12-27: in the recent scenes the model chose no odd feelings, and it cannot invent one. Likely causes, not reproduced: code makes whoever ends a scene without a thing that somebody else took sit sad, also when the story was a friendly trade (`keepsTheEnd` in `world/scenes.ts`); the same kind of take may bring on "fell out" (`world/upset.ts`). Belongs with the hearts and feelings rework | open |
| B4 | P2 | The game often reloads on the phone after another app has been in front | with "load only what is looked at" (backlog) |

## Improvements
| Id | P | What | State |
| --- | --- | --- | --- |
| I1 | P2 | Sounds for sparkles, question marks and exclamation marks (hearts have one now) | taken |
| I2 | P2 | The little orbs they build look like snow: fine outside, wrong in the cave. There they should be rocks, which tumble down instead of fading away | taken |
| I3 | P2 | The snowman at the front of the glade should be tappable and nameable | taken |
| I4 | P2 | Watching a moment again: a stronger vignette | taken |
| I5 | P2 | Watching a moment again: a 2x speed | taken |
| I6 | P2 | "Something to see again" (top right) is to say "New memory!" | taken |
| I7 | P2 | Sound from where it is: a voice comes from its side of the screen, and farther from the view is a little quieter (today it seems to come from the middle) | taken |
| I8 | P2 | In the cave, voices and sounds have a subtle reverb | taken |
| I9 | P2 | Zoomed in close on a creature, it notices being looked at: looks back, maybe says something; a moment for the two of you | open |
| I10 | P2 | The test suite has grown large: tidy it and find a way of testing that takes less time and fewer tokens (today: the whole of it, several minutes, on every merge and in every building session) | open |

## To try
| What | Since |
| --- | --- |
| The owner's sound mix as the default | 12-27 |
| Jealousy from farther (the owner is keeping an eye on it) | 12-27 |
| Eggs incubating and growing (with the next egg) | 12-27 |

Confirmed on 12-27 and removed: the second round of sound, asking for things from the shop, the flashback look (see I4, I5),
name and voice settings.
