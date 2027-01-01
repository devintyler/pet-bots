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

## Where it stands
The flow is agreed (2027-01-01): about 40 seconds (notice, gathering, building, colour and why, party); an egg waits;
sleepers wake, also at night; kept in the album. First slice built: the building
animation, watched from the Scenes button, for the owner to comment on. Then the rest.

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
  `takeTurn`), holds the room back as "being built" until the pop (`heldBack`, in `tendTree`), sends its creature in. In memory only.
- `home/tree/hollow/raising.ts`: the drawing, worked out from the time alone, so it can be joined or left at any moment.
- `home/ceremony/play.ts`: the view, dust, sounds (`noises.ts`), and what the creatures do (`choreography`): acts they already had, played
  on the page's stage while the world keeps them standing, as the marshmallow does.
- In `surfaces.ts`: `uBloom` (how far the colours have spread) and `uOpen` (boards drawn in to posts).

**Decided by the builder, for the owner to change**
- Nobody is seen to build: lights from the fire wake the tools. One small mishap, so that they can all be frightened and laugh.
- It pops up in bare wood and gets its colours only when its creature stands in it; otherwise the choosing would have nothing to show.
- While it is built the room has its high far wall, as when it is opened, wherever it is in the ring; afterwards it goes back.
- The tree darkens and the music rests in the quiet before the pop. Sounds are wood, a saw, leaves and one round pop; no melody.
- The scene takes the room farthest back, always the same one, and hides the line with its name meanwhile.

**Not done**: notice and waiting, words and choosing, existing rooms, album, a page loaded in the middle (it sees them stand there).

**Traps**
- A page's act for a creature that still walks stops it on the spot: `busy` leaves it out. One that is scorched on its way comes late:
  `roundFire` keeps clear of the flames from every side.
- Making a drawing takes a moment: the chest, shelf and cushion are made unseen during the gathering, so that the pop does not stutter.
- `smoothstep` with its edges the wrong way round fills what it should draw a line in (the floors of unbuilt rooms are black for that reason).
