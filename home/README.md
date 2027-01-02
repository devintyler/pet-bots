# home: the page

What the owner opens on PC and phone. Built by the **home page and sound** session (`docs/briefs/home.md`).

**Owns**
- The page, the camera, touch, bubbles, and the blur and glow over the whole picture.
- The place: its scenery, and `home/places/*.json`, which say where one can walk (`shared/place.ts`). `world/` reads
  those files.
- Sound: babble voices, small noises, the sounds of the place and of moving, and music.
- The admin panel, the status page, and the owner's "To do" page.

**Uses:** a `Stage` from `draw/` (`shared/drawing.ts`), and the news from the server or from a recording
(`shared/messages.ts`).

**What the view does by itself**
- Come close to somebody and stay (`gaze.ts`): the world is told (`look-at`), and it may look back and say something.
- Brought near by hand with nobody looked at, everything one can stand on is sharp, also at the back (`sharpNear` in `eye.ts`).
- A swipe's wind blows at the height of the line that was swiped (`shared/wind.ts`).
- A card closes on any tap elsewhere: taps into the home through `chosen` in `page.ts`, buttons and panels by one listener there.

**Must not touch**
- `draw/`, `world/`, `mind/`, `studio/`.
- It never decides what happens. It may react to a touch at once, but what it means comes from the server.
- It shows only creatures that the server or a recording sends, and never makes one up.

## Trying it

```
node tools/serve.ts 8803 192.168.50.92     only the page; it needs a recording
  /home/?recording=stroll                  Steepwell visits every spot of the glade
  /home/?recording=behind                  some stand and walk behind things, to be seen through them; with &area=cave, the cave.
                                           One hides and one naps: those stay unseen. &through=off shows it solid
  /home/?recording=hatching                an egg is tapped, everybody comes, and they welcome the newcomer
  /home/?recording=deep                    eight ordinary minutes with three creatures
  /home/?recording=swim                    they go for a swim in the pond
  /home/?recording=goodbye                 a party at the gate, and somebody leaves
  /home/?recording=grown                   somebody has grown: the sign at the top left, and its card
  /home/?recording=cave                    eight ordinary minutes in the crystal cave
  /home/?recording=forms                   a second egg (a day of it in half a minute), the question, a wardrobe, and two that match
  /home/?recording=pair                    two friends whirl round each other until they match; with &area=cave, the sign that says so
  /home/?recording=steepwell-alone         ten real minutes; also two-together, star
  /home/?recording=calm                    ten quiet minutes: each stays with what it is doing (acted); `calm-before`: as the world is today
  /home/?recording=told                    scenes, each with its line at the bottom
  /home/?recording=sitting-back            the view goes by itself to whoever does the most
  /home/?recording=finger                  try your finger and your word: touch scenery, hold and swipe for wind, name the rock or a frog, say a line
  /home/?recording=calls                   four far apart talk at once, one in the cave: what shows at the edges, words and later thoughts (on a phone add &view=yours)
  /home/?recording=eggs                    an egg that waits for room (tap it), a second egg that grows, and one that is ready
  /home/?recording=upset-jealous           you stroke one, the others want your eye and sulk by turns; also upset-fell-out, upset-left-alone
                                           (/draw/look/upset.html shows the three close up)
  /home/?recording=wind                    a gust every few seconds over big and small and things that lie about
  /home/?recording=dream                   a night: they dream, one after the other (on a phone add &view=yours to keep the view still)
      &near=6 &view=big-moments            how near the view comes, and who moves it (only here)
      &look                                as somebody who may only look
      &hour=21                             at another time of day
      &area=cave                           begins in the cave, with the recording `cave`
      &season=summer                       in another season
      &phone=old                           a phone, or a small window, as it was before the new interface
  /home/bench/                             one tap: what building the place costs on this device (with the speed server below);
                                           `node home/bench/measure.ts` gives the same numbers for this machine
  /home/bench/?parts=3                     (or 4) the glade two or three times beside the cave: can a phone hold more parts, and
                                           does the page live through a trip to another app (parts.ts; with the speed server)
      &memory                              what the page holds, and whether it lives through a trip to another app (memory-panel.ts;
                                           numbers go to the speed server). &keep=all: a phone as it was before; &lean: a PC as a phone
      &speed                               how fast this device draws it (speed.ts). The first 90 seconds are recorded from the first picture
                                           on and sent by themselves; the button is the longer test. To get the numbers, serve the page with
                                           `node home/tools/speed-server.ts 8810 ADDRESS` (kept in speed-results/); from another
                                           server, such as a scratch game, add &report=8810
  /home/voices/                            every voice with every feeling, and three creatures for each kind
node world/main.ts 8802 192.168.50.92 --place home/places/glade-deep.json     the real thing
  /home/   /home/admin/   /home/status/   /home/left/   /home/todo/
```

**The place is the deep glade** (`places/glade-deep.json`); change that file by hand. The crystal cave is in the same file, as a second
*area*: it lies at x = 88 to 112, far to the right in the same measure, and a join with `by: portal` leads there from the stone ring. So a
spot alone says where somebody is, and an older saved world gets the cave by itself. `glade.json` is the older one without the bank,
the pond to swim in and the branches: it stays so that worlds saved in it still load. A recording carries its own copy of the
place: if one should show a changed place, make it again with `world/tools/record.ts` or `tools/stroll.ts`.

## How it works

```
server or recording -> link.ts / replay.ts -> room.ts -> stage (draw/)   -> lens.ts -> screen
                                                  \-> bubbles.ts -> sounds.ts
hand.ts, card.ts, settings-form.ts -> words back to the server
```

## The interface that grows (`ui/`)
A creature's card and the row of faces are drawn as living
things: Moonvine by day and by night, Still water in the cave, and carved wood for whoever is in the old tree. `kept-settings.ts` reads and changes the settings for all of them.
**Wide screens and phones** (`ui/screen.ts`): from 1000 x 600 panels stand beside the home. Anything smaller is a phone: the same panels as
sheets from below, one at a time, and a bar at the foot (`ui/phone-bar.ts`). `screenIs.wide` asks for room, `screenIs.grown` for the look;
`?phone=old` shows a phone as it was before. All places and sizes of a phone are in `ui/phone.css`, which comes last.
Shop and basket have measures of their own for it (`CUTS`), upright and sideways.
How it was built: `docs/notes/ui-build.md`, for the phone `docs/notes/ui-build-7.md`.

| File | What it does |
| --- | --- |
| `ui/paint.ts` | Light, leaves, stems that grow, leaves that sway, sparks |
| `ui/themes.ts` | The looks (day, night, cave, and the Nook's two), and which one is worn when (`lookAt`) |
| `ui/pieces.ts` | A button, a heart, the bud that opens |
| `ui/sound.ts` | Every sound of the interface. `SECONDARY` is the one level for leaves and hovers. `UI` in `sounds.ts`: all of it beside the game; it follows the slider "Movement and things" and "Mute all" |
| `ui/panel.ts` | What a panel stands on: glass and a canvas under it, opening and closing, the loop that stops when nothing moves. The top of the file says which `data-` marks it reads |
| `ui/creature-card.ts` | The card "Clearings". It **moves** the parts of `#card` into its frame and back, so whatever fills them by id works in both forms |
| `ui/screen.ts`, `ui/phone.css` | What kind of screen this is, where a sheet's foot is (bar, keyboard, the line at the bottom of an iPhone: the event `foot`), and everything a phone has in other measures |
| `ui/phone-bar.ts` | The foot of a phone: Say, Follow, Basket, Shop and More on a vine; who hears what you say; `data-up`, which sheet is up |
| `ui/board.ts` | The carved board, with bark and moss, that the small panels and a phone's card stand on in the old tree |
| `ui/sheet-card.ts` | The card of a creature on a phone, in glass, or in wood in the old tree |
| `ui/drum.css` | The drum of the rhythm game |
| `ui/arrange.ts` | Moves the parts of a panel into its grown frame, dresses its buttons, and puts all of it back |
| `ui/leave.ts` | How every panel goes away: hidden at once, and a copy of it fades |
| `ui/thing-pane.ts`, `ui/fly.ts` | One thing, "Climbing": a vine round the thing (or round its picture in the basket or on a card) with what can be done hanging on it. It goes along when the view moves. `together.ts` still decides what can be done |
| `ui/nook.ts`, `ui/shop-wood.ts` | What the shop and the basket stand on: a hollow in an old tree, painted once per look, with moss, ivy, ferns and buttons |
| `ui/hollow.ts`, `ui/keeper.ts` | The shop, "The hollow", and the snail in it, awake: its eyes follow your hand, it is glad or sorry. `shop.ts` still decides what is for sale and buys |
| `ui/knothole.ts` | Your basket, "Knotholes": one shelf that winds inwards, so it holds any number of things. Wheel or two buttons |
| `ui/tree-card.ts`, `ui/tree-card.css` | The other form of that card, for whoever is in the old tree: "One hollow". Its wood, its room with its things, the boards that come down. Both forms have the same parts (`Form`) |
| `ui/tree-wood.ts` | The wood of the card in the tree and of the settings: boards, shelves, moss, ropes, a woven basket. `shop-wood.ts` looks a little different (its shelves, boards and lamp), so the two stay apart |
| `ui/settings.ts`, `ui/settings.css` | The settings, "A chest of drawers": built anew each time it opens, inside `#sheet`. Rows from `settings-form.ts`; "To do", "Who has left", the status, signing in, set hearts and "see a change" from the same boxes as the pages (`todo/todo-box.ts`, `left/left-box.ts`, `status/status-box.ts`, `admin/`) |
| `ui/settings-words.ts` | In which drawer every setting is, and what it is called there. **A new setting needs a place here** (a test says so) |
| `ui/wood-controls.ts` | Switches, sliders, drawers, planks, the bell and the jar: a small canvas under an ordinary button or slider |
| `ui/face-row.ts` | The row "Low mist", around the same buttons as the small row |
| `ui/top-row.ts`, `ui/hangings.ts` | The buttons at the top and "Say to all", small things that hang from a twig, and a trumpet flower |
| `ui/clearing.ts`, `ui/pop-ups.ts` | The small panels: hearts, the line to all, a name for a spot, the second egg, changed, grown. They follow the `hidden` of their element, so whoever shows or hides one need not know of them. While one is open it changes with the place you are in (`look`, told by page.ts) |
| `ui/bits.ts` | Glass drops: what is new, the word beside the album, "Only looking" |
| `ui/mist.ts`, `ui/meadow.ts` | The album and watching again, "Morning mist"; in the old tree a wall of boards |
| `ui/loading.css` | The loading screen: a vine grows in place of the bar |
| `ui/ui.css`, `ui/creature-card.css`, `ui/thing-pane.css`, `ui/nook.css` | Colours, letters, panes and buttons for all panels; the card with its row; the thing; the shop and the basket |

A new panel: put `data-b`, `data-pane` and `data-step` on its parts, give `Panel` a `Shape` (where its vines run), call `open` and `close`.
The rules in `page.css` with `:where(#card:not(.vine))` or `:where(body:not(.mist))` in front are for the old forms only; `:where` adds no weight. The same with `:where(#shop:not(.on-wood))` and `:where(#basket:not(.on-wood))` (`nook` and `nook-day` are names of looks, never of a form).
The shop and the basket are at the right and stay open beside a creature's card; the settings stand in the same place, so opening one closes the other; on a phone everything closes everything else, as before.

| File | What it does |
| --- | --- |
| `page.ts` | Ties the parts together; every frame |
| `link.ts`, `replay.ts` | The connection, and a recording that looks the same from the inside |
| `album.ts`, `album.css` | See it again: the "Album" button, the moments of the last five days, five a day, and playing one, also at twice the speed. The server keeps and chooses them (`world/album.ts`) |
| `loading.ts` | The screen while the page loads. Small, and first |
| `room.ts`, `clock.ts` | Who and what is here; news is shown at its own moment, by the server's clock |
| `eye.ts` | The camera, as plain sums |
| `director.ts` | Who moves the view when you do not (`feel.view`): what it goes to, and how that is framed. Plain sums |
| `caption.ts` | The line that says what is going on, while a scene plays |
| `dreaming.ts`, `dreams.ts` | What sleepers dream: which picture and how long; and the bubble |
| `tools/story-recordings.ts` | Makes the four recordings above. Lines and dreams are added by hand there |
| `edge.ts`, `edge-place.ts` | At the edge of the screen: who is out of sight and speaking (face and words), or has just thought of something or set off (face and picture), and an egg that is ready. Out of sight: less than 6/10 of it inside the middle 8/10 of the width, and then it has no bubble either. Thoughts: small, 3.5 s, two at most, only where speech leaves room. A tap goes there. A line to all still reaches whoever is on the screen at all |
| `hand.ts`, `ground.ts` | Touch, and where something lands that is let go of |
| `touches.ts`, `scenery/flecks.ts` | Scenery that answers a finger, and the gust: where each drawn thing is, and what flies off it |
| `own-sheet.ts` | A creature's own page, in its card (owner only): rename it, and set its voice a little higher, lower, quicker or slower, with a button to hear it |
| `words.ts` | Naming and saying: the lines on the cards, your own words at the edge, the tag that offers or asks for a name |
| `grown.ts`, `grown-words.ts` | The card for somebody who has grown: how it was and how it is, and a few words |
| `together.ts` | The hearts panel (one row for each creature, its ladder of hearts; a tap opens its card), your basket, the card about a thing, and the row of what is new: one line, the rest behind "+N" |
| `forms.ts`, `forms-words.ts` | Second eggs, the question when somebody comes out, and the wardrobe on the card |
| `furniture.ts` | Where the basket and the shelf of the home are on the screen: to let go there, and to tap the basket |
| `arrive.ts` | Waiting until the view has arrived, for what should be seen from its start |
| `shop.ts` | The panel of the shop, the button with your sparks, and the switch that makes everything free |
| `notices.ts`, `notices-words.ts` | The sign at the top: what is about to happen, counting down, and the way there. The picture never goes there by itself |
| `drum.ts` | The drum of the rhythm game at heart 8: up while one in the part on the screen hops a rhythm or waits for your taps; its landings light the dots, your taps tik and go to the world, which judges them |
| `aim-signs.ts` | Small pictures of places and deeds, for the thought of whoever sets off |
| `ceremony/` | A room in the old tree is built before everybody's eyes (`play.ts`: view, dust, what the creatures do; `noises.ts`), drawn by `tree/hollow/raising.ts`, by the steps of `shared/ceremony.ts`, whenever the world says so (`room-opens`). `toRoom` in `page.ts` goes there from the notice (`docs/notes/room-ceremony.md`) |
| `heart-moment.ts`, `heart-notes.ts` | **The moment a heart fills:** a heart rises over the creature and bursts into small ones (bigger for 3, 6, 9, 10, golden for 10); the notes, a step higher for each heart, made by code. `AFTER_BURST` is where heart 3's room hooks in |
| `bubbles.ts`, `card.ts` | What is written over the picture. Always plain text. A question (`asks` of an act) is a bubble with two or three pictures to tap, the owner's page only. The card (its small form): face, name, one feeling with its reason (`feelingWords`), its ladder of hearts, Follow / Brush / Its room / More; More holds its note, wants and wishes, its open question, what it knows about you, the others, basket, wardrobe and the rest |
| `babble.ts` | Words to syllables, melody and feeling, and the manner of each creature (from its name): only sums |
| `tools/takes/` | The four takes of the music for two who match that the owner chose from ("the night sky", now in `music.ts`), and what makes a listening page |
| `music.ts` | The music for a goodbye and for two who whirl, as notes and how they are played |
| `sign-in.ts` | The note "Only looking" in the corner: tapped, it asks for the owner's password |
| `voices.ts`, `sounds.ts` | From those sums to sound; the small noises, and what ties the rest together |
| `tunes.ts` | Three quiet tunes for each part of the day as notes, the soft piano and the pan flute. A tune twice, a pause of 15 to 30 s, then the next, with the flute over the piano and answering it in turns; each repeat a little changed. It fades out for big events (`bigEvent`) and for a ceremony's own music. An undercurrent (`MUSIC_LEVEL`) |
| `ambience.ts` | The place: birds, crickets, an owl, the pond, wind, drips in the cave, by hour, season, weather and where the view is |
| `owl.ts` | The owl's call: the kinds to compare (A two soft hoots, B hoo-hoo close, C short and long, the old "pan pipe"), and which the night plays (`OWL_IN_GAME`) |
| `mixer.ts` | This device's volumes (everything, music, surroundings, voices, movement and things; on a wide screen also the interface's buttons and panels, and what is heard in passing), kept in the browser; in the Settings panel with "Mute all", "Little body sounds" (the bubbles of a soft body), "Keep playing in the background" (off: a page out of sight is silent) and "Copy these settings". The starting levels are `DEFAULTS` there, one mix for iPhones and iPads and one for everything else (`kindOf`); the copied line says which it is from. `feel.volume` is not used |
| `vary.ts` | No two alike: how a repeated sound shifts in pitch, loudness and length, and versions of it that never come twice running |
| `output.ts` | The one way to the speaker: louder for a phone, a compressor, and a soft ceiling so that nothing clips |
| `move-sounds.ts` | Flapping, dancing, shaking off, stomping, sneaking, flopping and the rest. `draw/motion/mover.ts` says when, mostly by itself (`#listen`) |
| `lens.ts`, `pace.ts` | Blur (more of it near by), glow and colours; fewer pixels when it is slow; at most 60 pictures a second on a phone |
| `speed.ts`, `tools/speed-server.ts` | Measuring on a phone, and taking the numbers. Never part of the game server |
| `through.ts` | Scenery in front of somebody is drawn as a grid of dots: who counts, and where the window is (see below) |
| `scenery/` | The place. `glade.ts` says what stands where, `plants.ts` and `landmarks.ts` are the drawings, `grounds.ts` ground and water, `bank.ts` and `front.ts` what lies behind and in front, `stall.ts` the shop and the bathtub, `snail.ts` its keeper, which moves, `cave.ts` and `rocks.ts` the cave, `portal.ts` the light in the ring, `air.ts` everything that flies |
| `settings-form.ts`, `admin/`, `status/` | Controls made from `shared/settings.ts`. `admin/try-forms.ts`: one transformation now, which costs money. `admin/signing.ts`: the password, and signing other browsers out. `todo/`: the two lists of `docs/`, a box for a bug or an idea, and "Works" or "Still broken" (served by `world/todo.ts`) |
| `left/` | Who has left: everybody who was said goodbye to |
| `tools/browser.ts` | A Firefox without a window that a script can steer: open, touch, take a picture |

**Two areas, one picture:** only one is shown (`eye.area`), and each has its scenery, lamps and light in `scenery/scenery.ts`, built when it is
first looked at (on a phone only the one that is shown is held: "Memory" below). `travel` in `page.ts` changes over, under a short veil: by the button at the bottom right, a tap on the ring, a portrait
of somebody over there, following somebody through, or holding somebody in front of the ring for a moment. The server is told which
one is shown. A new area is an entry in `AREAS` (`scenery/scenery.ts`), with `cave.ts` as the example.

**From where:** a sound comes from its side of the screen (`panOf`) and is a little quieter the farther it is from the view. In the cave
voices and noises also get a soft reverb (`CAVE` in `sounds.ts`).

**The echo** in the cave is made by the page alone: whoever says something beside the point `echo-stone` is heard three times more (`ECHOES` in `sounds.ts`, `speak` in `page.ts`).

**Seasons:** `scenery/season.ts` holds the colours and the light of all four; `paintFor` sets them before a place is built, and the glade is
built anew when the season changes. What there is only in the snow is in `winterThings` (`glade.ts`). The real one follows the calendar
(`shared/season.ts`); under "Settings" the owner can choose another, and `&season=autumn` in the address shows one without saving anything.
`scenery/weather.ts` draws rain and snow (one call for the graphics card, half as much on a phone) over areas without a roof;
`&weather=storm` shows it without the world. The setting "Rain, snow and gusts of wind" switches it all off.
The cave is always the same. Places are built in steps (`yield`), so that the loading screen can move in between.

**Shapes worked out ahead:** most of the time of building goes into puffing up the shapes, and a phone is slow at it. The page
fetches them ready from `/made/surfaces-<season>`; the server makes that file once for a season and for the code as it is, in a
low-priority process of its own (`tools/made.ts`, `home/tools/make-surfaces.ts`; about 4 s and 0.5 GB of memory on the mini PC, 2
to 3 MB kept in `made/`). A shape is found by its outline (`draw/ink/made.ts`), so whatever is missing or out of date the page
works out itself. New creatures and things are not covered. When there is no file yet (after a change of the code, or in a new
season), a phone waits for it; a PC asks with `?if-ready`, builds by itself and has it the next time.

**A new place** is a file in `places/` and a builder in `scenery/`, entered in `BUILDERS` (`scenery/scenery.ts`). Without a
builder it becomes a plain meadow. If a point moves in `glade-deep.json`, what belongs to it moves in `glade.ts`.

**Bringing two together:** somebody who is held still over another one for a moment gets a sign on that one. Letting go then makes them
do something with each other; moving the hand away ends it.

**Your finger on the scenery:** a tap on a point with `touch` in the place does its thing at once (`touches.ts`; the frog near water
hops, a lamp goes out for two minutes) and tells the server. Where the drawing differs from the point on the ground is the table `DRAWN`
there: it moves with `glade.ts` and `cave.ts`. A tap on any point also shows a small tag "Name it". The shake and the lean of grass are two
numbers in the ink shader (`uJolt`, `uGust` in `draw/ink/light.ts`). **A gust:** rest a finger on nothing until a swirl shows, then swipe;
a swipe without resting still moves the view.

**Names and lines** (`words.ts`, the owner's page only): a line on the card of a thing and of a creature, a small card for a visitor or a
spot. The line on a creature's card is for that one alone; the button "Say to all" beside the portraits sends who is on the screen.
Whoever heard a line looks up (`heard`), and your own words at the edge say who that was. How many lines are left comes from the server.

**Things:** a tap on a thing opens its card, and a present opens at once. A thing let go of over the basket button goes into the basket.
Signs on the round portraits: a tear for whoever feels left alone, a small cloud with a star for whoever has a wish or wants a thing out of the shop.

**The shelf and your basket** stand in the glade (`shelf` and `basket` in the place). The stage draws what is in them: up to six things on the shelf, and the newest five of your basket peeking out. A thing let go of on either goes there; a tap on the basket opens it.

**The stall:** four things on the counter and four on the shelf behind it (`onCounter` in `shared/shop.ts`). The snail on its roof is awake (`scenery/snail.ts`).

**Giving what was wished for** (`toSee`, `gladden` in `page.ts`, `arrive.ts`): everything closes, the view goes to that creature, wherever in the home it
is, and only when it stands in the middle is the gift sent, so that its joy is seen from the start. In the old tree the view comes up to it too
(`bringTo`). Nothing is paid before it is sent. Dragged onto it, it is sent at once: it is in the picture already.

**The shop:** a tap on the stall, on something on it, or on the button with the star opens the panel. **A spark** is taken with a tap. **The brush** is on the
card of a creature: then one rubs, until "Done" or Escape. **The bathtub:** whoever is held in front of it and let go of sits in it (`#overTub` in `hand.ts`).

**The view:** following comes to `feel.near` (9), and nothing comes nearer to anybody: great moments, the portraits, the card and sitting back stop there too (only a pinch comes closer). With "big moments" it glides only to a big scene, an egg, a present for you, a goodbye; sitting back also to whoever does the most (`director.ts`). "Sit back" switches it for this page, and a phone held upright starts that way. Whenever you move the view it is yours for 45 seconds. A scene is framed as a whole, but not from farther than 16: past that, with whoever speaks.

**The focus** lies on whoever is looked at (followed, with an open card, or shown by the view), also at the back; with several, all of them are sharp (`sharpOn` in `eye.ts`).

**Panning:** a finger takes the ground with it at once, and a swipe carries on (`fling` in `eye.ts`, `SWIPE` in `hand.ts`, `SLOWS`
in `eye.ts`). The mouse glides after, without swipes.

**Touch:** a tap pokes. A swipe that starts at once only pans, whatever it starts on. Resting 250 ms takes hold (it perks up, a ring shows); then
rubbing back and forth strokes, and pulling it well away picks it up (`grip.ts` decides which, `grip.test.ts` has the cases). A thing is
dragged after the same hold; the brush needs none. Let go of in motion, somebody or something drifts a little on (`#landing` in
`hand.ts`). A thing let go of on a creature is
given. Dragging the ground moves the view.

Carried upwards, somebody goes back into the depth: it is always over the ground that is seen under its feet (`spotSeen` in
`ground.ts`), and lands there. So it can be put on the bank, on a branch or into the pond.

**See-through scenery** (`through.ts`, shader in `draw/ink/through.ts`; the setting "Scenery in front of somebody turns
see-through"): a soft round window on each creature that is awake and in the picture, and on eggs; in it, fixed scenery that
is nearer than they are is drawn as half its dots. Only what is large: trees with their leaves and vines, the tree house, the stall
and the cave's pillars (`large: true` where they are put into the place). Bushes, reeds, leaf heaps, rocks, mushrooms and
burrows stay solid. Sleepers only when followed, tapped or shown; lying things only with their
card open; whoever hides only when followed or tapped. Whatever is near their feet stays whole. At most eight windows. Only
the scenery under a window wears the see-through shader, because a shader that may discard is slower, most of all on a phone.
Water, floors, the light in the stone ring and what is drawn once on cards stay as they are.

**Coming back:** a hidden page gets no frames while its news pile up. After more than three seconds nothing of that is played:
the page asks for a new `welcome`, holds its last picture for that moment, and shows everybody where they are now. The loading
screen comes back only after half an hour away, or when the answer takes more than a second and a half (`comeBack` in `page.ts`).

**Memory:** a phone throws away a page that holds much, above all behind another app, so there (`lean` in `page.ts`):
only the area that is shown is built, and another is built on the way to it, under the veil (`rebuild`); the far cards let go
of their smoothing once drawn, a `Still` of what it collected, and the page of its copy of shapes the graphics has
(`THRIFT` in `draw/ink/thrift.ts`, `scenery/thrift.ts`); out of sight the cards, ground, shadow, lens passes and canvas are
given back and made again with the next picture. If the graphics loses its memory, the area is built anew. A PC keeps
everything. Numbers: `docs/reviews/2026-12-27-phone-memory.md`.

**Where you were:** the area, the place and zoom, who is followed and "Sit back" are kept in the browser every second
(`view.ts`), and a page loaded anew within 12 hours begins there. An open card, album or setting does not come back. An
`&area=` in the address wins.

**Speed:** what this page holds is built and drawn once behind the loading screen (`buildAll` in `page.ts`). A phone (a coarse pointer)
draws at most 60 times a second, and new portraits one at a time (`oneAtATime`). The pixels are what costs, not the triangles. First the fine smoothing of edges goes, then sharpness. The size is
only changed just before drawing, so no frame is blank.

## Talking at nine hearts (`talk.ts`)
Where talking is on (`talks` of the welcome) and it has nine hearts, its card has a line to talk on instead of the line to say
something: the lines of this visit above it (yours right, its left, made-up ones in italics), three dots while it thinks, and
"Tired of words today" when there are no more answers. What it kept shows in "Knows about you" with a quotation mark. The answer is
said over its head too. On a phone the keyboard lifts the card (page.css) and the line scrolls into view.

## Its thoughts at nine hearts (`minds.ts`, `minds-words.ts`)

`room.minds` holds what each one at nine hearts has on its mind (`mind` news, owner pages only). `MindBubbles` draws one picture
bubble over the head of the one whose card is open or that the view follows, only if the view is not farther than `NEAR_ENOUGH`
(13; following is 9) and no other bubble, dream or rising heart is over it; the first thought at the end of the ninth heart's moment
shows wherever one looks from, rising slowly. Pictures: portraits, the aim signs (`aim-signs.ts`), and "you" as an open hand with a
heart. It floats a little and waits until its portraits are drawn. The card's "On its mind: …" line (`mindWords`) sits under its
hearts. Test home: the four "Nine hearts" scenes.

## The homes in the old tree, in the game (`tree/game.ts`, `visit.ts`, `door.ts`)

The inside of the old tree is an area of the place like the cave (`tree`, see `shared/tree.ts`), drawn in the look the owner
chose (Deep, the "picture" fire, the round cushion) by the game's own renderer, lens, camera and stage, so the creatures in it
are the real ones and everything done to them works there too.
- **The door** (`door.ts`): planks on the glade's old tree that swing on their hinge, with a round window up the trunk for
  each built room (lit in the room's colour while its creature is in, dark while it is out). A short tap knocks, as on the
  hollow before; holding it 0.45 s opens it and the view goes in. "Its room" on a creature's card goes in and opens that
  room. A creature held over the door for 0.7 s takes you in with it, still in your hand, to the whole tree, if its room is
  built (otherwise `go-home` sets it down outside, looking at the door): let go anywhere and it is in the tree there; held
  over its own room for 0.3 s the room glows (a 0.15 s fade), and letting go puts it on its cushion. Inside, held over the door, a glow on
  the door grows until it goes out with you (`.door-glow`). It stays shut until the first room is built.
- **Inside** (`visit.ts`, `game.ts`): `Inside3D` of the look page in its game mode (no renderer, lens or stage of its own;
  everything in `root`, larger by 1 / FOLK and placed in the world with the door always at the same spot; the shaders draw
  their patterns in the tree's own measure through `TREE_AT`). The hand moves the tree's own view (`eye.inner`), nothing
  moves it by itself. A tap on what is drawn of a room opens it; a tap anywhere on an opened room keeps it; a tap outside
  closes it; a tap on the door goes out. The names are labels over the picture, moved only when they move.
- **The stage** gets the place with a patch for each cushion (`onCushions`): whoever stands on its cushion sits on top of it.
- **Sound**: outdoors silent inside (`sounds.around({ tree })`), the music and creatures go on, the low thumps of feet are
  soft steps there; the fire, the door and the whoosh of a room come from `tree/sound.ts` in its game mode, through the
  game's slider for the place.
- **Light**: the rooms' and the door's light is worked out in a box of its own (`bakeLamps(…, deep)`), again only when a
  room's light changes, and only the newest is kept. On a phone the glade is kept while the tree is shown (`addArea`), so
  going in and out never waits.
- **Its shelf**: in the game a shelf of two boards (`pieces.shelves`) with what the owner gave it standing on it, each the
  drawing it is in the glade, made to fit (`GIFT_SIZE`); more than eight: the chest has a "+N" tag in an opened room
  (`.tree-chest`). A tap on one in an opened room opens its card, with "Take it back". The creature's card has "In its room".
- **Asleep at home**: the room is dimmer, and Zs rise over the sleeper (`.tree-zz`, HTML over the picture, so they read on
  a phone from the whole tree); a sleeper is one whose last act is a nap, or whose stance is nap or sleep.
- **An opened room is all there is**: the creatures elsewhere in the tree fade with their rooms (`stage.dim`, `visit.seen`),
  their shadows, signs and bubbles too.
- `window.treeVisit` is a handle for scripts (`goIn`, `goOut`, `onScreen`, `where`, `home`).

## Toasting a marshmallow (`toasting/`, and the samples in `marsh/`)

**In the game** (`toasting/play.ts`): the world says what is being toasted (`toasting` news, world/toasting.ts) and keeps the toaster
and its friend sitting; the page plays the steps of `shared/toasting.ts` with the owner's picks on the game's own stage. Their
words are the game's bubbles, so one out of sight shows at the side of the screen like anybody who speaks. A page that comes in
late joins in the middle. Alone and burning, "Tap the flame to help!" stands over the flame (owner's page, the tree shown); a tap
on the flame or the marshmallow as drawn (`first` of hand.ts: before the creature under the finger) puffs at once and tells the
world (`help-toast`), which decides. `window.toasting.flames()` is for scripts. Test home: the six "A marshmallow, …" scenes.

| File | What it does |
| --- | --- |
| `toasting/play.ts` | What the world says, played: the stick and marshmallow, the moves, the bubbles, the sounds, the tap |
| `toasting/stick.ts` | The stick and the marshmallow in the game's ink. With hands in front the stick goes through the far hand (a small hidden stick held by the stage makes the hands close), with a short end beyond it; a four-legged one, which carries things on its back, holds the stick's end in its mouth and lays it down to blow on it and eat. The marshmallow's colours are rewritten every frame from how toasted it is; its flame is the tree fire's flame shader |
| `toasting/moves.ts` | The creatures' marshmallow moves, written as the game's acts are: the act `wait` with words `marsh:<move>` plays them |
| `toasting/noises.ts` | The marshmallow's own sounds (sizzle, catching, breath, the splash), into the game's sound |

**The samples** (`marsh/`): one page to judge the versions by eye and ear, the game's tree, fire and creatures, nothing of the game
uses it. Steepwell toasts with its hands, Beware ("Mouth") with the stick in its mouth; Selvedge is the friend, beside it. Serve it
with the little server that also takes the owner's picks: `node home/tools/choose-server.ts PORT ADDRESS`, then `/` there (it leads
to `/home/marsh/`). What is sent lands in `choose-results/`. It plays the owner's picks unless others are picked on the page. Address
bits: `?ending=lost&alone&hour=night&toaster=beware&auto`, `&close`, `&quiet`. `window.marsh.play(ending, { friend, hour, picks, toaster })`
and `marsh.tapFlame()` are for scripts. `marsh/choices.ts`: the five matters of taste.

## The tree home, a look (`tree/`)

A page of its own for judging how homes in the old tree should look, before anything is built into the game (step 1 of
`docs/reviews/2026-12-28-tree-home.md`). It uses made-up creatures and keeps nothing on a server; a choice of look (`tree-look`) and
of fire (`tree-fire`) stays in this browser. Nothing in the game or its saved formats uses it. Serve it with
`node tools/serve.ts PORT ADDRESS`, then open `/home/tree/`. Address bits: `?look=deep` (or `book`, `paper`, `first`), `&start=ring&rooms=12`,
`&room=3` (close), `&hour=night`, `&fire=2`, `&fires`, `&memory`, `&door=open`. The "Look" button goes through the four.
`node home/tree/stills.ts FOLDER [looks]` takes pictures of each at phone and PC sizes; contact sheets are in `docs/img/tree-home/looks/`.

**Four looks of the inside, one ring.** All keep what is decided (a tight ring that grows with each room, a slant a little higher than the
glade, the fire in the middle, the door in the gap, rooms being built with a hammer and saw, each room's wall colour, pattern, lamp and rug).
- **Deep** (`hollow/`): built the way the glade is built: one three.js scene with the game's own light (`draw/ink/light.ts`), its lens
  (`home/lens.ts`: depth, glow, the hour's colours), drawings in its ink, and the creatures alive on its stage. The walls stand round each room as
  real geometry. Second round, after the owner's notes: the rooms are larger and stand spread out against the trunk's wall (`spreadFor`), the
  trunk growing with them; a small fire in a ring of stones that flickers; no lamps in the rooms (each has an unseen soft light); the view is
  dragged, pinched and wheeled as in the glade; a tap anywhere on a room brings it to fill the screen while everything else goes black (its
  neighbours fade, they do not walk off); one fire only, so no "Fires" sheet. Third round: the creatures come and go through the door
  now and then (out to the door and fading as at the portal, in from it and home; `&still` stops that for pictures); they sleep on a
  pillow of their own colour on the rug (`PILLOWS` in look.ts), with a chest in the left corner; the fire widens with the tree and its
  tongues stay in place, four ways of moving to choose from ("Calm fire", `&flames=`); a tap counts only what is really drawn there;
  panning is the glade's (no second smoothing, the same limits); the game's music plays inside and out, creatures' steps and voices
  are heard, inside with the echo of a small wooden room.
- **Storybook** (`book.ts`) and **Lanterns** (`paper.ts`): drawn with a canvas pen, on the ground plan of `flat.ts`; ink and watercolour on paper,
  and layers of cut paper with the lamps shining through cut-out patterns.
- **First try** (`paint.ts`): the first mock-up, unchanged, to compare.
- The glade's side, with the door, is the game's engine for every look (`hollow/outside.ts`).

| File | What it does |
| --- | --- |
| `ring.ts`, `look.ts` | Where the rooms stand (a tight circle, the door in the gap, the slant), how high a room's wall stands at each point (`rimHeight`), and how a room looks (wall, pattern, lamp, rug, never like its neighbour): plain sums, tested in `ring.test.ts` |
| `looks.ts` | The list of looks, and the name tags they share (at least 12 points, never over each other) |
| `hollow/inside.ts`, `surfaces.ts`, `pieces.ts` | The 3D look: the scene and its camera; the trunk, floor, cut edge, room floors and walls worked out on the graphics card; the small things in the game's ink |
| `hollow/outside.ts` | The old tree from the glade, its door swinging on its hinge, a window for each room |
| `flat.ts`, `book.ts`, `paper.ts` | The two pen looks: the shared ground plan, view, order, taps and kept pictures (`Kept`); and the two painters |
| `paint.ts`, `outside.ts`, `fires.ts` | The first try; the four fires as drawings for the "Fires" sheet |
| `people.ts` | Twelve made-up creatures, the game's own stage drawn once as small pictures, for the pen looks |
| `sound.ts` | The game's music (`tunes.ts`), and the creatures' voices and moves as the game makes them (`voices.ts`, `move-sounds.ts`); the door (a light wooden knock, a hinge that sticks and slips, the latch); the fire, a rumble that is barely there under a clear crackle now and then; a short echo of a wooden hollow inside; snoring (rooms being built are silent); outside it is the game's own `ambience.ts`. Phone rules as `home/page.ts` |
| `memory.ts` | Adds up what the page holds: the "Memory" button |
| `tree.ts` | The page: state, the door (held 0.6 s, a quick swing and walk in; going out is the same backwards), touches and the hand's gestures for Deep, buttons, the fire sheet, the look switch |
