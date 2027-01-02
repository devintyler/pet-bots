# The list

**Every request, bug and idea goes here first, the moment it is said.** The design session keeps it: a line is added when
asked, marked when a session takes it, and moved to "To try" when it is in the game. It leaves the list only when the
owner has seen it work, or drops it. After every merge the design session says what is next.

Priority: **P1** broken or in the way · **P2** wanted soon · **P3** someday. The order within a part is the order of work.

Bugs and small improvements are in [fixes.md](fixes.md), and are done in rounds. This list is for features.

## Next, in order
| # | P | What |
| --- | --- | --- |
| 1 | P2 | A room-opening ceremony at three hearts (below; `notes/room-ceremony.md`) |
| 2 | P2 | The rest of the hearts work: presents given away, the golden thing at ten, rooms that change, feelings below zero, kinds of friendship, special days, the dust-ball tussle, found eggs |
| 3 | P2 | A bigger world: a meadow and an orchard, walking between parts, 10 to 12 at home |
| 4 | P3 | A home that changes: big things from the shop, corners of their own, customs |
| 5 | P3 | Coming and going: letters, days out, guests |

## Asked for, to be designed with the owner first
**Feelings between creatures that go below zero (P2, asked 2026-12-30)**
- Five hearts in each direction: two can grow to dislike each other, not only grow closer. It is for variety.
- With it, more things that lower the hearts (today only a taking and a shove do). The pace is looked at again then.

**Homes in the big tree, what is left (asked 2026-12-28):** presents given away, the golden thing, the room's look
changing. The rooms, the shelf, sleeping there, and talking and thoughts at nine hearts are in the game.

**New things in the world, and less repeating (P2, a larger one, asked 2026-12-29; goes with the bigger world, item 3)**
- The same small happenings (snow falling on their heads, butterflies landing) come round so often that watching gets
  boring: space them out more.
- Bring in new happenings. They need not be complicated: they can come with new items, or with big new features.

**The drum tapping at heart 8, revisited (P3, asked 2026-12-30)**
- Heart 8 works well; the design and the way the tapping is built want another look later.

**Left over from the interface redesign (P3):** "Where they are", a little map of where each creature is, as an option
to switch on; the thing pane that swings with the mouse (the Arbour look); the rhythm drum's look once more.

## Later and ideas (P3, not scheduled)
- The pocket device: a core part of the game; first a trial on the phone. Wants a planning talk of its own.
- One small question a day; drawing them something; something wanted for a week; a show; a screen of its own; a picture
  sent when something happens; somebody else looking in; a photo button.
- A leap over somebody; shared food; a towel after the bath; creatures that buy things; ear shapes and markings.
- Creatures dreaming of a kept moment; dreams written by the model (a trial of about 2 cents); speech that improves as
  they grow.
- A better long memory and personality (from the review of 2026-12-25).
- A reset of the world to the first egg, at the very end (how: `archive/backlog-2026-12-24.md`).

**Asking it to do something (P2, asked 2026-12-31)**
- Typing something like "go do this" to a creature makes it go and do it. Needs the talking to tell a request from
  chat (a change to the paid prompt, to be shown first) and a short list of things it can be asked: come here, go and
  sit by the fire, play with that toy, go to bed, and the like; not "follow me".

**Understanding what you say (P2, asked 2026-12-31)**
- A message to a creature got no real reply, only a line at the bottom saying it was not sure what you meant, which
  tells nothing. To be improved.

**A room-opening ceremony at three hearts (P2, asked 2027-01-01; built on `ceremony-2`, for the owner to try: `notes/room-ceremony.md`)**
- While the owner is there, everybody goes into the tree and watches the room being built; it pops into place; the
  creature chooses its first colours and says why; a party; then everyday life again.

**Asked 2026-12-31, for later**
- **Playing at a play place (P2):** call a creature over to it (the song crystals; the fire for a marshmallow), or when
  one is there, tapping and playing with the place makes others want to join and drop what they do; or drag one onto it,
  making room. Few places now, more later.
- **Its mood on the card (P3):** how it feels overall, shown with a cute little face.
- **A garden to tend (P2, larger):** in the glade or a new part; creatures tend it; tended well it grows and gives food,
  with a big harvest that everyone comes to while the owner is watching; neglected, it dies and they start over. Perhaps
  by season, with a buffer week so plants do not change overnight.
- **A swing or playground (P3)** in a new part, to play on together.
- **New parts open with numbers (P2, with the bigger world):** only after a certain number of creatures, and then the
  cap of 12 can rise.
- **The fire answers a tap (P3):** it grows a little and throws embers; creatures react with wonder or fright.
- **Sadness that lasts (P2, to be designed):** a little more of it, such as a falling-out that stays until it is mended.
  Attention from the owner or others cheers one up for a while, only mending it makes it happy again; perhaps the owner
  drags the two together and helps.

## Upkeep
| P | What |
| --- | --- |
| P3 | Changing the password should ask for the current one; a spend limit in the Claude Console (only the owner) |
| P3 | A slow DeepSeek uses up the day's money on paper (the owner decides) |
| P3 | Thin the log (about 3,000 events a day); the running game gets a checkout of its own |
| P3 | A phone can hitch when a new creature or item first appears |
| P3 | Code: `draw/stage.ts` is long; two money logs; no test opens the page in a browser; the status page says nothing about memory |
| P3 | Quicker rounds, only where it costs nothing in catching bugs (asked 2027-01-01): look for long tests; draw a scene at a chosen second for screenshots rather than playing it through; wait for the page to say it is ready rather than a fixed 30 s; have a builder merge `main` before its last test run, so the same run is not done twice |
