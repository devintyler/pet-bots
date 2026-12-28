# Fixes: bugs and improvements

Small things, fixed in rounds by one agent that takes all open ones together (the `fixes` skill). Big features are in
[backlog.md](backlog.md). **Every bug or improvement goes here the moment it is said.** An item leaves only when the owner has
seen it work (or drops it).

Priority: **P1** broken or in the way · **P2** wanted soon · **P3** someday.
State: `open` · `taken` (a round has it) · `to try` (in the game) · removed when confirmed.

## Bugs
| Id | P | What the owner saw | State |
| --- | --- | --- | --- |
| B5 | P2 | The game says somebody is all clean while small spots of dirt are still on it: clear them all when it counts as clean | taken |
| B6 | P2 | Zoomed in on things at the back (in the glade, from about the second step), they stay blurred | taken |
| B7 | P2 | The wind from a swipe only blows along the lowest walkway, also when the swipe is much higher | taken |
| B8 | P2 | A creature shows sadness, even crying, while it also plays or looks cheerful. The owner does not know why: the model's writing, or a feeling we lack falling back to the nearest one. Looked at on 12-27: in the recent scenes the model chose no odd feelings, and it cannot invent one. Likely causes, not reproduced: code makes whoever ends a scene without a thing that somebody else took sit sad, also when the story was a friendly trade (`keepsTheEnd` in `world/scenes.ts`); the same kind of take may bring on "fell out" (`world/upset.ts`). Confirmed by the owner on 12-27: after a trade, one sat sad while holding the new thing. Belongs with the hearts and feelings rework | taken |
| B9 | P2 | Creatures still stand right in front of one another (seen in the cave, two sharing a moment with a jar while a third is almost wholly hidden behind them) | taken |
| B10 | P2 | Watching a moment again, the same line shows twice, one above the other: show it once | taken |
| B4 | P2 | The game often reloads on the phone after another app has been in front | with "load only what is looked at" (backlog) |

## Improvements
| Id | P | What | State |
| --- | --- | --- | --- |
| I9 | P2 | Zoomed in close on a creature, it notices being looked at: looks back, maybe says something; a moment for the two of you | taken |
| I11 | P2 | The echo stone: a scene acted out in front of it gets annoying. Somebody not in a scene should be intrigued and try it for a short while; somebody in a scene gets a fright, runs off from it and then carries on | taken |
| I12 | P2 | Creatures should be able to swap what lies on the shelf (check first whether they can) | taken |
| I13 | P2 | The card of a creature or a thing stays open when the settings are opened or the view goes to the glade or the cave. It should close: in most cases any tap elsewhere closes it (not panning, and not on that creature or thing itself) | taken |

## To try
| What | Since |
| --- | --- |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
