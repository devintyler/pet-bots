# the room-opening ceremony

## Why
The owner wants the third heart to feel special. Today the room lights up, tries two colours and settles on its own,
and the creature dances if it is free.

## What the owner asked for
- It happens while they are there. Every creature goes into the tree, also those without a room, and watches.
- A construction animation, then the room pops into place.
- The creature chooses its first colours and says why. Everyone parties. Then they go about their business.

## Decisions (2027-01-01)
- It waits for the owner: a "room is ready" notice they tap.
- Until then the room counts as still being built, so that the creature does not try to go inside.
- Claude writes why it chose the colour: a small paid call once for each creature. **Show the prompt first.**

- Creatures that already have a room get a ceremony too, one at a time; their room looks unfinished until the tap.

- The jingle is C, "The tree opens", at its full length. The other three takes are deleted; the listening page stays in `reviews/`.

## Where it stands
All of it is built (2027-01-01, branch `ceremony-2`), not merged, for the owner to try in the test home. **The prompt waits for their yes**
(`mind/PROMPTS.md`, "Why it takes that colour for its room"), and then `--paid rooms` has to be added to the game's service file.
Without it the creatures say plain words of the game's own. No paid call was made.

## The second slice: the real thing (built 2027-01-01, branch `ceremony-2`)
**How it goes.** Third heart → what it will choose and say is settled, unseen → "…'s room is ready" → a tap takes the view into the
tree, and only then it begins → gathering (about 5 s), building, pop, in it goes → **choosing (8 s):** it looks at two colours, each
coming some way up the wall and going again, hops at the third, and says why → the colour draws back to its feet and spreads over all,
with the jingle → party → 42 s after the gathering it is over.

**Where it is made.** `world/ceremony.ts` (the line, the tap, seen or not), `world/choosing.ts` (colours and words), `mind/room.ts` and
`mind/prompts/room.ts` (the call), `waitForOpenings` in `world/tree.ts` (old worlds), `home/notices-words.ts` and `toRoom` in `home/page.ts`
(the notice), `home/ceremony/play.ts` (the page). Format 40 (`ready`, `room-opens`, `open-room`).

**Decided by the builder, for the owner to change**
- **All rooms that exist already look unfinished at once**, from the moment the game runs this, and are opened one after the other: the
  oldest first, a newly earned one before them. The next notice comes 5 minutes after the last party. The other way (each only when its
  turn comes) would have taken a finished room apart before the owner's eyes.
- A room that was there gets **the very colours it had**, and its things; only the reason is new.
- A new room: code offers four wall colours (the two nearest the creature's own, two by dice, none a neighbour's); the rest of the room is code's.
- **Seen or not:** if no page of the owner shows the tree for 12 seconds before the party begins, it is called off and the notice comes
  back; a restart of the server counts the same. After the party has begun it counts as seen.
- The notice closed with its cross comes back after 20 minutes. Tapping the unfinished room in the tree opens it too, and the door of the
  tree opens also while the only room is one that waits.
- While it goes on: no goodbye, no egg, no transformation, no scene begins (the first two say why); its own creature cannot be picked
  up or startled; anybody else can, and walks back. Talking waits.
- The old little moment (the room lights up, tries two colours, the creature dances) is gone: the ceremony takes its place.
- An existing room that waits still takes presents in, out of sight, so that nothing has to leave it. Its creature stays out.

**Traps**
- In tests and scenes a room is no longer built by three hearts alone: `openAtOnce` (tree.ts) does it. `makeLife({ hearts })` calls it.
- What it will choose and say is in the saved world long before: `treeNow` tells the page field by field, never the whole room.
- The reason is an ordinary `say` of the world, so that bubble, babble, privacy and album work by themselves. The page's own acts leave
  one that speaks alone (`busy`).
- A screenshot of the page takes seconds: pictures of it have to come from a screencast, or everything is long over.

**The first paid answer was refused (B65, 2027-01-02).** Which check it was is lost: the service drops what is printed, so the reason is now
an error line (`askWhy` in `world/server.ts`). Two checks did not fit the question: a model that copies the whole line of an offer ("honey yellow
(honey, …)") was refused, and ten words, as many as are asked for, may be more than the 60 letters of a bubble. Both are accepted now
(`paintMeant`, `heardWhy` in `world/choosing.ts`). With one colour on offer how it is written does not matter; only an answer that names
another of our paints is refused, for its words are about that one. The prompt is as it was. `mind/tools/trial-room.ts --one` is that form.

## The first slice: the building animation (built 2027-01-01, branch `ceremony-1`, from `hearts-tree`; for the owner to comment on)
Only a scene of the test home: Scenes, "Three hearts: the room opens". Ordinary play, prompts and saved formats are as they were.

**What happens**, in seconds after everybody has gathered (`STEPS` in `shared/ceremony.ts`; the gathering before it takes 3 to 9.5):
0 lights rise from the fire and fly to the tools; 2 hammer and saw wake, the rough old boards draw in to posts; 3 three boards, one by one,
then a run of ten; 11 one board hangs by a nail, swings, falls, and is put back; 13.5 the saw trims the crooked tops; 16 quiet, the tools
lie down, light shows between the boards; 18.3 the pop, in new bare wood; 19.6 chest, shelf and cushion pop up; 20.8 its creature goes in;
**23 `chooses`: the place for the choosing**, now only 0.7 s (`CHOOSING`; all after it moves along); then its colours spread from its
feet; 25.6 party, petals in the room's colours; 34 over.

**How it is made**
- `shared/ceremony.ts`: the steps, and who stands where (`watchSpots`: near, both sides, hiding nothing). `CeremonyNow` is what the page is
  told; now it comes as the answer to the scene, later it can be a piece of news as `toasting` is.
- `world/ceremony.ts`: brings all in (who is outside waits behind the door, sleepers wake first), keeps them there (`atCeremony`, asked first in
  `takeTurn`), holds the room back as "being built" until the pop (`heldBack`, in `tendTree`), sends its creature in. (Since the second slice in the saved world.)
- `home/tree/hollow/raising.ts`: the drawing, worked out from the time alone, so it can be joined or left at any moment.
- `home/ceremony/play.ts`: the view, dust, sounds (`noises.ts`), and what the creatures do (`choreography`): acts they already had, played
  on the page's stage while the world keeps them standing, as the marshmallow does.
- In `surfaces.ts`: `uBloom` (how far the colours have spread) and `uOpen` (boards drawn in to posts).

**Decided by the builder, for the owner to change**
- Nobody is seen to build: lights from the fire wake the tools. One small mishap, so that they can all be frightened and laugh.
- It pops up in bare wood and gets its colours only when its creature stands in it; otherwise the choosing would have nothing to show.
- While it is built the room has its high far wall, as when it is opened, wherever it is in the ring; afterwards it goes back.
- The tree darkens and the music rests in the quiet before the pop. Sounds are wood, a saw, leaves and one round pop; no melody.
- The scene hides the line with its name meanwhile.

**Second round (after the owner had watched it; they love it)**
- **Every place in the ring:** each "Again" takes the next room round the ring, the farthest back first. Looked at in a home of four and one of
  eleven, PC and phone, front rooms above all. The raised wall holds everywhere: it stands behind the room, so it hides neither creature nor
  furniture, only other rooms' backs. No other staging for front rooms is needed. Repaired: in a side room the view cut off its outer edge in the quiet
  before the pop; in a full tree everything was small (only watchers within 5 of the room count for the view now); some stood half behind the wall's
  corner; black beside the trunk is old wood now.
- The wall sinks to its everyday height while the view draws back, as when an opened room closes. A front room then has no window or
  shelf to be seen in the whole tree; opened, it has both. That is how the ring is drawn, not the ceremony.
- **Music when it is done:** four takes to choose from on `docs/reviews/2027-01-01-room-jingle.html` (C was chosen). It begins with the colours and lands as the party begins; not at the pop, which has its
  own sound and the gasps. The owner tried C at full length and is content (2027-01-01).

**Looking at one second of it** without playing it through: `node tools/look.ts … --room-at 18.5` (`docs/testing.md`). The world begins it in the middle
(`inTheMiddle` in `world/ceremony.ts`), test homes only. When the steps or the seats change, a test holds both ways against each other.

**Traps**
- A page's act for a creature that still walks stops it on the spot: `busy` leaves it out. One that is scorched on its way comes late:
  `roundFire` keeps clear of the flames from every side.
- Making a drawing takes a moment: the chest, shelf and cushion are made unseen during the gathering, so that the pop does not stutter.
- `smoothstep` with its edges the wrong way round fills what it should draw a line in (the floors of unbuilt rooms are black for that reason).

Shipped 2027-01-01: the code is in the real game, unwired (only the test home's scene plays it). Backup before it:
`data/copies/replaced-before-ceremony-animation.sqlite`.
