# Fixes: bugs and improvements

Small things, fixed in rounds by one agent that takes all open ones together (the `fixes` skill). Big features are in
[backlog.md](backlog.md). **Every bug or improvement goes here the moment it is said.** An item leaves only when the owner has
seen it work (or drops it).

Priority: **P1** broken or in the way · **P2** wanted soon · **P3** someday.
State: `open` · `taken` (a round has it) · `to try` (in the game) · removed when confirmed.

## Bugs
| Id | P | What the owner saw | State |
| --- | --- | --- | --- |
| B5 | P2 | The game says somebody is all clean while small spots of dirt are still on it: clear them all when it counts as clean | to try: brush somebody muddy until the bar says it is clean: the last spots go in that same moment |
| B6 | P2 | Zoomed in on things at the back (in the glade, from about the second step), they stay blurred | to try: in the glade, pinch or scroll in on the bank behind: it is sharp. Only the scenery behind stays soft |
| B7 | P2 | The wind from a swipe only blows along the lowest walkway, also when the swipe is much higher | to try: hold, then swipe high up (by the tree’s branches): leaves and streaks fly along that line, and only what is that high feels it |
| B8 | P2 | A creature shows sadness, even crying, while it also plays or looks cheerful. The owner does not know why: the model's writing, or a feeling we lack falling back to the nearest one. Looked at on 12-27: in the recent scenes the model chose no odd feelings, and it cannot invent one. Likely causes, not reproduced: code makes whoever ends a scene without a thing that somebody else took sit sad, also when the story was a friendly trade (`keepsTheEnd` in `world/scenes.ts`); the same kind of take may bring on "fell out" (`world/upset.ts`). Confirmed by the owner on 12-27: after a trade, one sat sad while holding the new thing. Belongs with the hearts and feelings rework | to try: after a trade or a present nobody sits there sad or comes to you as fallen out, and a dance or a laugh is not done with a sad face. What things mean between creatures is left to the hearts rework |
| B9 | P2 | Creatures still stand right in front of one another (seen in the cave, two sharing a moment with a jar while a third is almost wholly hidden behind them) | to try: watch three of them: whoever ends up hidden takes a step aside a moment later, unless it is in a scene just then (then after it) |
| B10 | P2 | Watching a moment again, the same line shows twice, one above the other: show it once | to try: watch a kept scene from the Album: its line stands once, under the picture |
| B12 | P3 | (Seen by a builder, read in the code) A wave at somebody busy interrupts it; if it then does not wave back, it has dropped what it was doing for nothing and starts something else | to try: wave at somebody who is in the middle of making or doing something with its hands: it carries on and finishes; a wave at an idle one still turns it |
| B13 | P1 | A creature stays stuck: seen with Moonbrim inside the old tree's hollow for hours (12-28), while scenes gave it things to do that played without it ever leaving. **Reproduced on a copy:** it stood exactly on the edge of the ground there, and `findPath` (`world/walk.ts`) finds no way from a point on an edge, even with nobody about; a hair inside, it does. It is so on every patch, not only the tree. A likely way of getting there: a drop outside the ground is put exactly on the edge (`ontoGround`, whose comment says a little way in). The fix is that both go a little way in, with a test over every edge; nothing should be able to stay stuck | to try: anybody standing on the edge of the ground (the tree's hollow too) walks again, and what is dropped outside the ground lands a little inside. Watch whoever was stuck there: it walks off at its next scene or habit |
| B14 | P2 | A tap elsewhere closes the other cards and windows, but the shop's stays open: it should close too (left over from I13) | taken |

## Improvements
| Id | P | What | State |
| --- | --- | --- | --- |
| I9 | P2 | Zoomed in close on a creature, it notices being looked at: looks back, maybe says something; a moment for the two of you | to try: pinch or scroll close to one and leave the view there for three seconds: it looks out at you, often says something, and waves. Not while it is in a scene, and once in 5 minutes each |
| I11 | P2 | The echo stone: a scene acted out in front of it gets annoying. Somebody not in a scene should be intrigued and try it for a short while; somebody in a scene gets a fright, runs off from it and then carries on | to try: in the cave, when a scene is played before the echo stone: who speaks jumps, runs off and goes on; somebody not in it may come to call to the stone |
| I12 | P2 | Creatures should be able to swap what lies on the shelf (check first whether they can) | to try: they could not before. Now one may put its own thing in the place of another’s on the shelf and keep that one. What you put up, and what stood there already, stays; so it shows only after they have put things up anew |
| I13 | P2 | The card of a creature or a thing stays open when the settings are opened or the view goes to the glade or the cave. It should close: in most cases any tap elsewhere closes it (not panning, and not on that creature or thing itself) | to try: with a card open, tap Settings, Basket, Sit back or the way to the cave: it closes |
| I14 | P2 | The shelf is theirs to arrange (6 places only): they may swap or take down what the owner put there too, and what the owner takes down they may decide about as well; nothing of the owner's is held back from them there | to try: put things on the shelf and watch over an hour or more: now and then one swaps yours for its own, or takes one down. Take one down yourself and leave it lying: one may put it back or keep it. Nothing that stood there is thrown away; your basket stays yours |
| I15 | P2 | The tests that judge by chance (the pace comparison above all: a few lucky worlds, minutes each run) cost builders most of an hour when they fail: make them steady and short | to try: builders should lose less time on failures that have nothing to do with their change. The long pace comparison is about half as long; a full run takes about 3 minutes as before |
| I16 | P2 | Two sound mixes to start from, one for the iPhone and one for the desktop, chosen by the kind of device and not by browser (no Android for now). The phone's silent switch stays the way to mute it | to try: both mixes start as before. On the phone and on the PC, mix by ear and press Copy these settings: the line begins with iPhone or desktop. Send both to become the two new defaults |
| I17 | P2 | Watching a kept moment from the Album, there is a button back to the Album, not only the way home | to try: watch a kept moment from the Album: the bar has an Album button beside Back home that returns to the list. On a narrow phone the bar wraps to two rows (not seen in a browser by the builder) |
| I18 | P2 | A tap on a creature's wish goes to the shop window, where the owner can get the thing for that creature in particular; it is given to it right away, and the view goes there to see it | taken |

## To try
| What | Since |
| --- | --- |

On 12-27 the owner took everything that was waiting for them as resolved (B1 to B3, I1 to I8, I10, the sound mix,
jealousy from farther, incubating eggs); they say so if something looks wrong.
Confirmed later: the phone no longer reloads (B4), and sound on the phone works (B11, it needed the silent switch off).
