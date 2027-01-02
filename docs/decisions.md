# Decisions and where things stand

What holds now, short. **The newest decision wins.** Last brought up to date 2026-12-24.

The full log of 2026-12-22 to 24, with every session's notes and everything that was replaced since, is in
`docs/archive/decisions-2026-12-22-to-24.md`. Look there for the reason behind something.

**Adding to this file:** the owner's decisions go into the part they belong to, with the date, and replace what they change. What a session built goes
in a few lines at the end, under "Newest session notes"; how it works belongs in the README of its folder. When a note there is old, it moves to the archive.

## Where things stand (2026-12-25)
- **The game runs** on the mini PC as the unit `pets-home`, port 8802, in the deep glade with the crystal cave, with paid scenes, away stories,
  wishes, transformations and new eggs. Everything built so far is in `main`.
- **Growing up is on** (owner, 2026-12-25), with a sign that somebody has grown, from the next start after the merge.
- **To read:** the review of the whole game, `docs/reviews/2026-12-25-fable.md`, with questions for the owner at its end.

**Order agreed (owner, 2026-12-24):** 1. shop and care, 2. the smaller items, 3. housekeeping. All ideas go in before the owner lives with it for a while. Then the reset to
the first egg; the handheld later.

## Waiting for the owner
- **Judge by eye and ear:** most of the newer motion and sounds. No session can do this.
- **Whether to make loading on the phone much faster** (see the phone speed session at the end).
- Correct the PC's hardware clock, which is hours slow.
- Talk about: whether the world should be larger, or whether the cave is enough.

## Phone speed (owner, 2026-12-24 and 25)
- **The phone to build for is an iPhone 17,** for now.
- **At most 60 pictures a second, on phones only.** The PC keeps its higher rate and loses nothing.
- **Panning on the phone must keep up with the finger,** and a quick swipe travels farther. The mouse stays as it is (2026-12-25).

## Copies of the world (owner, 2026-12-25)
- **Copies off the mini PC's disk will go to Backblaze,** later, when the owner is home. Nothing is set up yet.

## The game
- **Every game idea stays:** eggs, store, items and gifting, requests, development, transformation. None is cut or shrunk. What each is for stands in
  `docs/design.md`.
- **Carefree.** No death and no lasting harm. Negative emotions are wanted, including sadness when the owner is away, because it feels more real.
- **Watching counts as attention.** A creature may still choose to nap.
- **One owner.** Others may only look, and are told so. A second owner was considered and set aside.
- **Signing in with a short password** (owner, 2026-12-25): a tap on the note "Only looking" asks for it, and the right one makes that browser the owner's,
  as the printed link does, which keeps working. It is set in the admin panel from a signed-in browser.
- **No breeding.**
- **Start:** one creature, then one a day; 3 at home to begin with (a setting). When the home is full, an egg rests in the nest and never spoils.
- **Eggs are random.** Nothing the owner likes is passed on; they say goodbye to creatures they do not like.
- **Away:** life goes on for 3 days (a setting), then everyone sleeps. Up to 5 bigger stories a day, 2 to 3 hours apart. On coming back the owner most wants
  to find creations and new friendships, as tangible things in the world and not as a wall of text.
- **Bonds:** full hearts take weeks. The owner's bond shapes temperament and expressions; friendships shape habits and looks. Bonds also change how two act together.
- **Bringing two together:** hold one over another for a moment, a sign appears, letting go starts something.
- **Wishes** are thought up by a model. A granted one arrives as a present to open.
- **Goodbye:** a clear question first, then a party at the gate. Nothing about the creature is deleted. A goodbye may be tried and undone by putting back a copy of the world.
- **Store:** a small random stock. Try **sparks**, with a quick switch that turns them off: the count is kept and everything in the store is free.
- **What they call you** is a setting, empty at first and private. With a name in it, the companies whose models are asked get to see it.
- **Speech that improves as a creature grows** is a future idea, not for now.

### Transformations (owner, 2026-12-24)
- **Second egg:** the original form stays recognizable: colour changes and something added, little taken away. The owner can decline the new form and go
  back; **a declined form is never put on again by the creature itself.**
- **How often:** the first after at least one week and with **three** hearts; three days between two for the whole home, about ten for the same creature; pairs
  accordingly more often. All of it is in the admin panel, "Transformations".
- **Only while the owner is really watching,** with a sign that shows in both parts of the place, for hatchings too. The sign comes about **15 seconds ahead**; the
  owner chooses whether to go there. **The camera is never taken there by itself.**
- **Two change together:** from whatever forms they have then, with music, a build-up and a whirlwind. It ends on a new friend, a fight or time.
- **Wardrobe:** every earned form is kept. The creature chooses what to wear; the owner's choice holds for one day and can be changed at any time.
- **Things may be taken away** from a creature, out of its hands or its basket. It may pout, and nothing of that lasts.

### Living with round 1 (owner, 2026-12-26, as relayed by the design session; not heard by this session directly)
- **Idling.** The activities may be somewhat too long, but the owner wants to live with that first (so they are not shortened). Some creatures
  sit or stand for a long time only looking around, which could soon get boring: they spend that time doing a specific activity, and plain
  sitting or looking round lasts only briefly.
- **Dirt:** they get dirty much too fast. Made clean, a creature stays clean for at least a few hours without any care, about 6.
- **Lending and giving:** an item handed to a creature (dragged onto it) is used and then put down; a gift ("give to") is kept. Food is eaten.
- **The camera** on a creature is still too close: following is farther back, and nothing that goes to a creature comes nearer.
- **Blur:** the focus goes to whoever is looked at, also at the back of the glade.

## Look, sound and feel
- **The music for two who match is "the night sky"** (owner, 2026-12-25), of the four takes in `home/tools/takes/`.
- **Living drawings,** drawn by code from a short record. The painted art was set aside; the tag `original-painted-pipeline` keeps it.
- **Creatures** should not resemble a real animal too closely and lean far into fantasy, with a clear theme that can be read. Three special parts with a reason
  beat many without one. **None is shown that was not looked at first.**
- **Turn-around:** a thin card flip, depth visible only during the flip, spinning the way the creature faces. **Eyes** follow with the whole face; a record may choose the
  pupils. **Speed 0.7, blur 0.15, volume 1.0;** all of them settings.
- **Backdrops** are cozy and full of life; creatures may be a little harder to find. Hide where an object meets the ground behind something in front of it.
- **Liked, keep:** the slightly wrong, childlike words; going to things and not always finding them; noticing and waving at the owner; the sounds; petting; the hatching ceremony
  and the welcomes; a butterfly that lands on a head. More of that last kind: things in the world that act on a creature and that it answers to.
- **Home:** the deep glade (`home/places/glade-deep.json`), with the crystal cave through the stone ring. Seasons follow the calendar.

## Models and money
- **Everyday scenes: DeepSeek at low thinking, one scene for each question, with Haiku as the backup** (owner, 2026-12-23; before that it was the other way round).
  Haiku looks back at night. Opus makes creatures. Which model does what is a setting.
- **$30 a month** for the pets, adjustable. Limits are changed only by the owner's hand and never follow the code.
- **While building and testing, every paid run needs its own go,** with the prompts shown first. The monthly budget does not replace that.
- **Tests that settled it:** Opus makes creatures well if it looks at them (7 of 12 liked, against 1 of 12 blind). Scenes by a model beat dice 10 times out of 12.

## Technology
- TypeScript everywhere, one SQLite file, no build step (`docs/architecture.md`). C++ only on the handheld.
- The page stays on the home network and Tailscale. Only the handheld gets its own narrow way in.
- **The handheld is a core part of the experience.** How it draws is to be tested on the owner's phone first; films made ahead are an idea, not a decision.

## Working notes
- **The game** is started from the main checkout with `setsid nohup`, and logs to `data/server.log`:
  `node world/main.ts 8802 192.168.50.92 --place home/places/glade-deep.json --paid scenes --paid away --paid wishes`
- **Never start a second server on the same `data/`.** It is refused now. While the home runs, nothing else can read `data/world.sqlite`: look into a copy.
- **Merging:** merge `origin/main` into the worktree, resolve `decisions.md`, **commit**, `npm test`, try it on another port with a copy of `data/`, push, then update the main
  checkout and restart the game. Check that the push worked. New code makes its own copy of the world before it starts on it; to go back,
  `node world/tools/restore.ts`.
- **Test pages:** port 8799 serves `build-web/web/` of the main checkout (`tools/web_serve.sh`). Leave both alone; stop it when the owner says.
- **Looking without a screen:** Firefox without a window (`home/tools/browser.ts`, `draw/look/firefox.ts`). The owner's eyes are the real check for motion.
- **Sessions:** nobody can approve anything while the owner sleeps, so launch before then. Remote Control holds 32 sessions; archive finished ones when a launch stays pending.
- **What worked with the owner:** short messages with a question at the end, stills looked at before the owner sees them, and a session's claims checked
  before they are passed on.

## Newest session notes
Older ones are in the archive. "Not merged" in the archive means at the time of writing: everything in it is in `main` now.

### Cave, third round (2026-12-24, branch `build/cave3`)
The owner's notes on the cave. No paid call was made. What the builder chose; the owner may overrule it:
- **More going on:** small bats that flutter about and hang upside down under the ledges, a frog at the pool, and fireflies, at any hour. Up to
  seven at a time in the cave, and the first come within seconds when one looks there. Creatures watch, talk about and draw them.
- **They stay:** whoever comes into the cave stays about a quarter of an hour at least, and about six minutes in the glade before going again.
  Only something it needs over there, or feeling left alone, brings it back sooner. In trials: 16 to 18 minutes, before that often two or three.
  The share of time in the cave is now about a third, from a quarter.
- **Going together:** if nobody is over there, it asks somebody along three times out of five. The other one comes in about three of four cases.
- **Only in the cave:** five **singing crystals** (each landing beside them rings the next note; also a small concert with a bow), and a **deep dark
  hole that answers:** they call into it, and the word comes back twice, fainter each time.
- **Nothing floats:** crystals on the walls sit in nests of rock on the pillars, those above grow out of rock that comes down from the ceiling,
  and the mushroom shelves grow out of moss.
- **The front** has beds of mushrooms and crystals, mossy stones, a second small pool and a forgotten cart full of crystals.
- **The burrows** have walls all round now, like the hollow of the old tree.
- **Fault found and fixed:** two on the narrow log could stand so close that neither could move, and an egg then hatched without them. Now they
  squeeze by each other.
- **Format 8.** Open pages load themselves again after the restart.
- Open: the sound of the crystals and the echo, and the flight of the bats, are not judged.

### What they call you (2026-12-24, branch `build/bonds4`)
- **A setting in the admin panel,** "What they call you", empty at first: then everything is as before, to the letter. With a name in it,
  they use it in about a third of the lines that are meant for the owner (greeting, missing, thanking, wishes, a lonely word, a song,
  goodbye), and never when they talk to each other. A name is always said right, though everything around it may come out wrong.
- **The models** are told it in one short paragraph, for scenes, away stories and nights. So the name goes to the companies whose models
  are asked (`mind/PROMPTS.md`, "If they have a name for you"). Not for wishes or new creatures.
- **It is private:** it stands only in the saved world and its copies. Inside the world only a sign stands for it. The name
  is filled in when something is sent to the owner's own page; a visitor's page gets "you" (`world/called.ts`), also for earlier names.
- At most 20 letters. If it is changed or emptied, a thought or diary line from before may hold the old one for about a week.

## Transformations and wardrobe session (2026-12-24, branch `build/forms`, not merged)
What now exists, and choices the builder made that the owner may overrule. **No paid call was made,** and the running game was not touched.
- **Off until `--paid forms`** is written at the start. Without it nobody transforms; what has already begun, and every wardrobe, goes on.
- **A second egg:** at the earliest after three weeks at home and with three hearts for you, again after 45 days, and at most one in ten days for all
  together. Opus draws the form first. Then the creature feels it coming for some hours, goes to the nest, wraps itself up in leaves, and lies there as
  an egg in its own colours for 18 to 28 hours. It waits for your tap, also for days. Everybody comes, as for any egg, and they know who it is.
- **Recognizable by rule, not by hope:** the code keeps name, face, body, skin, arms, legs, voice, temperament and way of moving. Opus chooses colours and
  what grows on it; at least one thing must be added, and at most one old part may go. It always starts from the original, also for a third form.
- **Shaped by its life:** Opus gets a few lines counted by code: what was done with it most, its best friend, what it loves, has made and keeps.
- **Keep it, go back, or decide later.** No answer for three days counts as keeping. A form you went back from stays in the wardrobe, and it never puts that
  one on by itself; if you put it on, it counts as wanted again.
- **Pairs:** two who are each other's best friend, close, and two weeks after the last pair at the earliest. Only additions, on whatever they wear. It ends
  after four to eight days, with a new best friend, or often (one in three) with a quarrel. Afterwards only you can put the look on again.
- **Wardrobe:** on the card, once there is more than the original. In the morning it changes its mind about one day in three, but wears a new form for five
  days first. Your choice holds for three days.
- **To try one now:** "Try a transformation" in the admin panel. It asks once more, because it costs money. The egg can then be tapped after ten minutes.
- **Cost:** about 30 cents for a second egg and 40 for a pair (the six forms of the ideas page cost 16 to 28 cents each), never more than "Dollars for one
  new creature or transformation". Every prompt is in `studio/PROMPTS-FORMS.md`. These words have not been tried with Opus.
- **Preview:** `/home/?recording=forms`. The storm form in it was drawn by Opus for the ideas page; the pair was written by the session.
- **To know:** with growing up on, another form shows only its numbers (size, voice, moves), and no scarf or colour from a friend: it is worn as it was looked at.
- **Format 9** (8 is taken by `build/cave3`). Open pages load themselves again after the restart. The saved world loads.
- Open: nobody has judged the motion or heard it. The second egg looks like any egg, in the creature's colours.
- Owner on the transformation preview: start only while watching; a world notification; pair changes with music, build-up and
  a whirlwind; a chosen form holds one day; far more frequent; after these changes switch on `--paid forms` and `--paid eggs`.
  Also: an item being given must be drawn in front; show what a creature is setting out to do.
- Second egg timing: at least one week and **three** hearts. Agreed: a declined form is never put on by the creature itself.
- New notes: the cave's echo hole reads like a portal (make it clear, move it in); the owner wants to take items from a
  creature (hands or basket) and give them to another or put them out.

## The game's own service (2026-12-24)
The mini PC ran out of memory and Linux took down the whole Remote Control service, the game with it. The game now runs as a
transient user unit of its own: `systemd-run --user --unit=pets-game --collect --working-directory=<main checkout>
-p Restart=on-failure ... node world/main.ts <the usual options>`, log appended to `data/server.log`. Restart after a merge:
`systemctl --user restart pets-game`. It does not survive a reboot (`deploy/` still not installed). Do not start the game
from inside a Claude session's own processes.
- Autostart installed (owner approved, 2026-12-24): the game is now the user unit `pets-home` (replaces the transient unit
  above). Restart after a merge: `systemctl --user restart pets-home`. To change its options: edit
  `deploy/pets-home.service`, run `deploy/install-autostart.sh` in the main checkout, restart. It writes no `server.log`;
  errors go to `journalctl --user -u pets-home`. Keep at most two building sessions at once (memory).

## The echo stone (2026-12-24, branch `build/cave4`, not merged)
- The dark round hole at the far right of the cave was meant for the echo and looked like a second portal. It is gone. Now an **old mossy stone
  with a face, shut eyes and an open mouth** stands left of the great crystal. Whoever calls to it stands beside it; the stone says the words
  again, three times: ghostly pale bubbles and rings come out of its mouth, smaller and fainter each time, and one hears the same voice,
  lower and hollow, with a trail.

### Transformations and wardrobe (2026-12-24, merged)
No paid call was made. What the builder chose; the owner may overrule it:
- **Off until `--paid forms`** is written at the start. What has already begun, and every wardrobe, goes on without it.
- **A second egg:** Opus draws the form first. Then the creature feels it coming for some hours, goes to the nest, wraps itself up in leaves, and lies there as an egg
  in its own colours for 18 to 28 hours. It waits for a tap, also for days. The page then asks: keep it, go back, or decide later (after three days: kept).
- **Recognizable by rule:** the code keeps name, face, body, skin, arms, legs, voice, temperament and way of moving. At least one thing must be added, and at most one
  old part may go. It always starts from the original.
- **"Really watching"** means: the page is open, and the mouse was moved or something touched in the last four minutes.
- **Ahead of time:** they meet, or it goes to the nest, before anything is said. Then the sign counts down from 15, also if one looks at the spot already. If one is
  carried away meanwhile the sign goes, and a new one comes later. When it is over there is none. Darkness and music only for whoever has it in the picture.
- **Two that match** walk to an open spot half way between them. About 13 seconds of rising wind, darkness round them, and spinning; a flash; 5 seconds to come to rest.
  The music is written to those times. They match for two to four days. Nobody can pick them up, and no egg or goodbye can begin meanwhile.
- **The sign at the top** also says when an egg is ready to hatch, to the owner only. It can be closed, and is not there if one sees the place already.
- **What somebody is setting out for** is a small thought on ways that take more than a few steps: whom or what it goes to, the kind of place, or what it will do there.
  At most every 18 seconds for each, and once more half way on very long ways. No model is asked for it.
- **Taking something away** works with a drag out of its hands or its basket on the card: into the home, to somebody else, or into your basket.
- **Cost:** about 30 cents for a second egg and 40 for a pair. A home of three: about $4 to $5 a month at the pace it starts with. `studio/PROMPTS-FORMS.md`.
- **Previews:** `/home/?recording=pair` and `/home/?recording=forms`; with `&area=cave` one sees the sign.
- **Tests used 2.6 GB** in one file, because they kept weeks of news in memory. Fixed: 0.3 GB. The game itself does not grow: 20 days stay at 15 MB.
- **Format 13** (`build/forms3`; 11 was the whirl, 12 the shop). Open pages load themselves again after the restart. The saved world loads.
- Open: motion and music are not judged by eye and ear, and nothing was tried on a real phone. Opus has not been asked with these words yet.
- New note, not done here: the cave's echo hole reads like a portal; make it clear and move it in.
- Owner, 2026-12-24: the sleeping snail shopkeeper is liked. **Performance on the phone is now poor**: to be worked on.
- **Music for two who match:** four takes to choose from at http://192.168.50.92:8799/music/ (also opens as a file; made by `node home/tools/takes/render.ts FOLDER`).
  The game keeps the old one until the owner picks. Nobody has heard them yet: the tuning and the timing are checked by numbers.

### Shop and care session (2026-12-24, branch `build/shop`, not merged)
What now exists, and choices the builder made that the owner may overrule. **No paid call was made,** and the running game was not touched.
- **The snail's shop** stands right of the lamp post: four places on the counter, two for food, one for something odd, and one more, now and then an egg. New
  every morning; in the afternoon only the empty places are filled. 19 kinds of food and 15 odd things, some only in their season. Tap the stall, or the star at
  the top. What you take goes into your basket, and its card asks at once whom it is for.
- **An egg** (30 sparks, on about one morning in four, for a day and a half) is one of the finished ones, so there is one only if some are in reserve. The nest
  comes first, the first three are never for sale, and with an egg in the nest there is none in the shop. **Buying one can lead to a new paid egg**, but only
  as before: with `--paid eggs`, room at home, and within the budget.
- **Surprises by the model:** when nobody needs a new wish, one of the three calls a day of `--paid wishes` thinks up something for the counter. Same prompt,
  no new kind of call.
- **Sparks:** little stars that content creatures leave behind; a tap takes them. In trials with three creatures and an hour and a half of watching a day: about three a day if you only watch, 12 to 14 if you also brush and stroke them.
  Food costs 2 to 4, odd things 4 to 9. At most eight lie about. You begin with five.
- **The switch** "Pay with sparks" is in the shop and in the admin panel. Off: everything is free, no new ones come, and those you have and those that
  lie about are kept.
- **Dirt** comes by itself, and quicker from puddles, leaves and handicraft: after a day or two without care one sees it well. It is only to be seen, and
  a clean one leaves a few more sparks. Nobody asks for a bath, except whoever has just had half a one by itself.
- **Washing:** the brush (on the card, then rub), the bathtub between puddle and pond (hold somebody in front of it), or the pond. In the tub it splashes, sings
  and comes out shining. By themselves they only get the worst off.
- **Food** is a present, and nobody gets hungry. Each has a taste it loves and one it finds odd, to be found out. After three helpings it keeps the next for later.
  They also eat berries, petal soup and moon biscuits that they made or wished for.
- **What it had looked at in the shop** it cannot forget: given that, it is as glad as over a granted wish.
- **Format 12.** Open pages load themselves again after the restart. The saved world loads; everybody begins a little dusty.
- The points of the place that a scene model is told changed by two lines (the shop and the tub).
- Open: motion and sounds are not judged, and nothing was tried on a real phone.
- For whoever works on the speed on a phone: this adds a stall and a tub to the glade, and some more work in the shader for a dirty creature. Not measured.

## Where things stand (design session, 2026-12-24 afternoon)
- Merged and live: shop with sparks and care, transformations and wardrobe, cave echo stone, eggs and forms on.
- Running: `pet-bots build: transformations and wardrobe` on `build/forms3` (notice 15 s ahead, no forced camera, four takes of
  the transformation music at port 8799 `/music/`; the owner picks).
- Open for the owner: should one spare egg always be kept for the shop (up to $1 each)? Performance on the phone. Then the
  smaller items. At most two building sessions at once.

### The snail, holding still, and being clean (2026-12-24, branch `build/shop2`, not merged)
The owner's notes on shop and care. No paid call was made. What the builder chose; the owner may overrule it:
- **The snail** is drawn anew: a round face with shut eyes and a smile, a small paper hat above them, and an apron with a star and a pocket. It breathes, its head
  sinks and comes up with a start, a bubble grows at its nose and bursts, and when you buy something it opens one eye.
- **Stroked or brushed, a creature stays where it is** for as long as you go on, and is alive meanwhile. Then it looks at you once and goes on with what it was
  doing, also to the place it was walking to. In a scene the others wait. When the brush pauses, it waits four seconds. A goodbye, and somebody
  about to change, are never held up by it: they show that they like it and go on.
- **Fault found and fixed:** whoever was stopped on its way was drawn walking on to its old goal, although the world had long stopped it. That was so for every
  interruption, not only for stroking, and may be why some of them seemed to slide back.
- **Clean:** the brush makes soap bubbles. With the last speck a light runs over the creature, stars and bubbles fly, it rings, the bar says so, and the creature jumps
  and says it. Whoever is quite clean gleams for a moment now and then, and the card says "Clean and shining."
- **No new format number:** the new word `let-be` is only sent by new pages. Reload an open page after the restart.
- Open: motion and the new sound are not judged.

### Phone speed session (2026-12-25, branch of the session, not merged)
No paid call was made; the running game was not touched.
- **Built:** on phones at most 60 pictures a second; everything built and drawn once behind the loading screen (the owner tried both and found it clearly better
  than building at the first visit); portraits one at a time; a finger moves the view at once, with swipes. For everybody: things that lie still are not redrawn,
  lamp light is kept, files are sent compressed and only again when changed. The PC otherwise behaves as before.
- **Measured on the iPhone 17:** drawing 2 to 4 ms a picture; movement from 8.9 to 3.5 ms a frame; Lockdown Mode is off. Sharpness 1.25 and no 60 limit felt the same
  to the owner: **both stay as they are, and no more work on look or frame rate for now.**
- **Loading takes long on the phone** (when first measured) (about 24 s of building). `/home/bench/` shows that puffing up the shapes is most of it
  (about two thirds, estimated). The likely way: work the shapes out ahead on the mini PC and send them (about 5 MB before compression); the look stays. Not built.
- **Measuring:** `&speed` in the address and `/home/bench/` (`home/README.md`).
- **Owner, 2026-12-25: try working the shapes out ahead on the mini PC. Built** (`home/README.md`, "Shapes worked out ahead"). Scenery made from the file is byte for
  byte the same as scenery worked out on the spot, in all four seasons; against before, some numbers differ in the last place (at most 0.000008 of a creature's height).
  On the mini PC building takes half as long. **The gain on the phone is not measured yet.**
### The smaller items and some housekeeping (2026-12-25, not merged)
No paid call was made, and the running game was not touched. What the builder chose; the owner may overrule it:
- **Basket and shelf:** a basket in the glade (the newest five of yours peek out; tap opens it, drop a thing on it). The shelf holds six; you put things
  there, creatures show some of what they make, only you take them down.
- **Names:** a scene may name what is made (`words` with `make`; one new line in the scene prompt). Never your name.
- **Weather:** every half hour to two hours, for 6 to 16 minutes, only while somebody looks: snow or snowstorm in winter, else rain (less in summer).
  A switch in the admin panel. The snowman is built in four pieces, lasts 20 hours, and a storm may take its face off.
- **Falling leaf or clump of snow, soap bubbles:** they land on heads and noses.
- **Nobody at the page:** after an hour without a touch a scene only every 15 minutes.
- **Saved world:** it notes the format of the code that saved it, and older code refuses it.

### Owner, 2026-12-25
- Phones are specified for the iPhone 17. Sharpness and the 60-a-second limit on phones stay as they are; the PC keeps its higher rate.
- The game is reachable over Tailscale too (`--also`), tailnet only. The Funnel on port 10000 belongs to something else: leave it.
- Creatures should make 1 to 2 things a day each, with fewer drawings; the row of new things must show that there is more.
- Next extras: spare egg in the shop, dust-ball tussle, eggs that creatures find. The others are saved in `backlog.md`.
- The new scene prompt (names for made things, weather, snowman, shelf) is approved for paid use.

### Fewer things, the row of new things, a spare egg (2026-12-25, not merged)
No paid call was made. What the builder chose; the owner may overrule it:
- **One or two things a day each** (which of the two changes from day to day), wherever it comes from, wishes of their own included. A habit makes at
  most one every five hours. In trials: from 6 to 9 a day to about 1.5.
- **A drawing** only after six other things: from 37 to 51 % to about 12 %.
- **Words for the models** about making less are in a commit of their own and wait for the owner's approval.
- **The row of new things** is one line with a "+N" button that unfolds all of them; up to 24 are told to the page (it was 7).
- **A spare egg** for the shop is kept with `--paid eggs`, also while the home is full.
### Password and music (2026-12-25, not merged)
No paid call was made, and the running game was not touched. What the builder chose; the owner may overrule it:
- **Password:** at least 6 characters (4 since I19); only a slow salted hash of it in `data/owner-password`. After 3 wrong tries from one address, or 10 from anywhere, one
  waits 5 seconds, then twice as long each time, up to an hour for that address and 10 minutes for all together. The wait holds for the right password too, so somebody
  at home who keeps guessing can keep this way shut; the link and browsers already signed in are not affected.
- **Signed-in browsers stay signed in** when it is changed or removed. "Sign out every other browser" makes a new owner key, so the old link stops working too; the next start prints the new one.
- **Music:** made by the browser from the notes of the take, not from its file. It follows the moment of matching; its last chord outlasts the ceremony, as in the take.
- Open: not heard on a speaker, and nothing was tried on a real phone.
- The wording about making less (one or two things a day, drawings rarer) is approved for paid use.
- Password sign-in does not ask for the current password to change it: to be sorted out later.
- A review of the whole game by Fable was started once all of the above was live.

### The review, and a cleanup of the code (2026-12-25, branch of the session, not merged)
No paid call was made, and the running game was not touched. Nothing in how the game behaves, looks, saves or counts money has changed.
- **The review** is `docs/reviews/2026-12-25-fable.md`. It recommends and builds nothing; its questions for the owner are at its end.
- **Cleanup:** `world/ideas.ts` is split into `world/ideas/` with one step on a line (the same events line for line in trials); `perform` says in
  which order it decides; the stand-in for the drawings and a few unused functions are gone; the price of Opus, reading a key and `CallFailed`
  exist once; notes and documents are up to date. `mind/PROMPTS.md` and `studio/PROMPTS.md` are made anew, with every prompt the same to the letter.
- **Left for the owner:** the two spending logs, `art/`, and splitting `draw/stage.ts` (the review, part 0).
- **No new format number.** The saved world loads as before.
- After Fable's review (`reviews/2026-12-25-fable.md`): its cleanup is merged. To be built now: a scene is asked for on arrival and paid answers are
  kept (about 5 to 15 cents a day more, approved), faster loading on the PC, and growing up switched on, with a sign that somebody has grown.

### Faster loading on the PC, and growing up (2026-12-26, branch of the session, not merged)
No paid call was made, and the running game was not touched. What the builder chose; the owner may overrule it:
- **Loading:** the scenery lists are filled directly (the same bytes), and a PC now does as a phone does: shapes worked out ahead, both areas built and
  drawn behind the loading screen, nothing built afterwards. A PC does not wait for the shapes file to be made. Measured in a browser on the mini PC,
  which was busy: the half-second to second freezes after loading are gone; the time until the screen goes is about the same when the machine is
  quiet and can be longer when it is busy, since both areas are now behind it.
- **Growing up** is on from the start, also for the running home, unless the setting was ever changed by hand.
- **The sign** is the first of what is new: the creature's picture, a sprout and "grew!". Its card shows before and now, and a few words.
  `/home/?recording=grown` shows it without the world.
- **Never across a face:** creatures whose head and body are one get nothing at the neck, and only small things on top; no bows for anybody.
- **Format 16.** Open pages load themselves again after the restart.

### Ask on arrival, keep the answer (2026-12-26, branch of the session, not merged)
No paid call was made, and the running game was not touched. Approved by the owner (2026-12-25, about 5 to 15 cents a day more). What the builder chose; the
owner may overrule it (details in `world/README.md`):
- **A question 5 seconds after you look,** not if one went out in the last 5 minutes, and at most 30 such questions in 24 hours.
- **A paid answer is kept** for 15 minutes for your next visit, then played without you.
- **"Just before"** has no bare feelings, tells each thing once, and keeps what you did in the last 10 minutes. No words of the prompts changed.
- **While a question is out** one creature stops with a thought bubble of dots.
- A wish is no longer asked for in the first minute of a visit, so that it is not in the way of the scene.
- Owner, 2026-12-26: a clean creature gets the "all clean" moment once and then looks like anybody: no gleam now and then. Voices should be cuter and
  bubblier (samples to choose from), and the small picture over a head before a bounce is unclear (it reads as a basketball).

### Ideas for the whole experience (2026-12-26, branch of the session, not merged)
No paid call was made, and the running game was not touched. No code changed.
- **The ideas** are in `docs/reviews/2026-12-26-ideas.md`, with four mock-up pictures beside it. Nothing in it is built or decided; its last table
  is the five I would build first.
- Some of them go against settled points, and say so where they do: sitting back (the view moves by itself, only when switched on), one typed line
  to them, guests in place of everybody staying, and whether the small chip is the right body for the pocket.

### Owner, 2026-12-26, on the ideas (as relayed by the design session; not heard by this session directly)
- **The ideas document is the whole view they wanted.** To be built, by Sonnet sessions that the design session launches and merges: the line that says
  what is going on, sitting back, a world that answers a touch, jealousy (1a, 1b, 2c, 4b); dreams (1d); naming things together with saying things to
  them, where the model decides what they do about it (2a + 2e); a home that changes: big things from the shop, corners of their own, arriving bit by
  bit, customs, the sound of the home (3a to 3e); kinds of friendship (4a); days when the rules are different (4d), to be tested.
- **Not the weather of the real world** (3f).
- **The view may go to an important scene by itself again,** as long as the viewer can still pan away. This reopens "the camera is never taken there
  by itself" (2026-12-24); the plan proposes one setting with three positions, for the owner to choose.
- **Those who leave are not gone** (5b): only one that stayed at least three days writes afterwards; one that was not liked can be dismissed quickly.
  A loved one may ask after about a week to come back, and the owner chooses.
- **Going off for a day** (5c): yes, and the owner can call it back, in case that one is wanted for the pocket.
- **Guests** (5a): liked. **And the home should hold about ten or more,** by a world that grows sideways; arriving bit by bit could start from a
  narrow world that widens. Perhaps design the full world first and hide parts.
- **The handheld:** the phone first as a trial. **The ESP32 stays** (cheap, portable, easy to extend); a simplified pixel version of a creature is
  fine on the go. At home and on the phone's hotspot the device has the internet and reaches the mini PC for model answers; only with neither is it alone.
- **Time estimates for model sessions were far too long:** leave them out.
- What was not mentioned stays on the list (`docs/backlog.md`).

### The plan for building them (2026-12-26, branch of the session, not merged)
No paid call was made, the running game was not touched, and no code changed.
- **`docs/plan-2026-12-26.md`:** six rounds, each with a world-side and a page-side builder that meet only in `shared/`; a design for each item; what
  the owner looks at between rounds; what it does to phone speed; every new prompt and five paid trials (about 30 cents, cap one dollar), none run.
- **Where it differs from what was asked:** the world grows by new parts to the left and right of the glade, walked into at the edge, because one
  longer strip does not fit the formats, the shadows or a phone's memory; guests come after the bigger home and matter at its limit; twelve at home
  is the most the formats hold; a short goodbye is proposed for one that was never liked. Its part 8 has nine questions for the owner.

### Owner, 2026-12-26, on the plan (as relayed by the design session; not heard by this session directly)
- **Move forward with `docs/plan-2026-12-26.md`.** On its questions (proposed by the design session, not objected to): the view goes to big moments by
  itself and a phone held upright sits back, and anybody can pan away, **which replaces "the camera is never taken there by itself" of 2026-12-24**;
  the world grows by parts to the left and right; a short goodbye for one that was never liked; twelve at home at most, following the room there is;
  guests on; five said lines a day, to both model companies; each paid trial just before its round; the first "different" days are king, the snail
  sleeps in and the great hide; the reset stays at the end, with the arrivals shown earlier in a second, empty home; the dust-ball tussle and eggs
  that are found go into round 3.
- **The view is a little too close** when it locks on to somebody or shows a scene: a touch farther back, to see more around them.
- **Too much happens at once.** Creatures should stay with what they are doing for a while and enjoy it, and not move on the moment a sequence is
  done. After a hatching everybody should wait, watch and go on with it, not be distracted at once. It should also save money.

### The pace, studied and planned (2026-12-26, branch of the session, not merged)
No paid call was made, the running game was not touched, and no code changed.
- **Measured** in a simulated home of three, watched for two hours: half of all ideas last under 18 seconds and none three minutes; each creature
  begins 56 to 82 an hour; something new begins somewhere every 15 to 22 seconds; a third of the time is walking and 1 to 2 % sitting still; after a
  hatching the welcome is over in 10 to 21 seconds and within a minute one of them was 9 steps away.
- **Planned, first in round 1** (`docs/plan-2026-12-26.md`, "staying in the moment"): an idea gets a middle (again, settle, move on); glances apart
  from breaks; one centre of liveliness at a time; an afterglow after big moments (four to six minutes round a newborn); scenes fitted in, six minutes
  apart, with the cast keeping the end; one setting to turn, where 0 is as today; a tool and a test that hold the aims, which every later round must
  pass. Everyday scenes then cost a little under half. Also: following from a distance of 7 instead of 5.6, as a setting.


### Round 1, world side (2026-12-26, branch of the session, not merged)
No paid call was made, and the running game was not touched. What the builder chose; the owner may overrule it:
- **Staying in the moment** (`world/pace.ts`, `world/after.ts`; the setting `pace.calm`, 0 is as before). `node world/tools/pace.ts` prints the table.
  Three at home: half of all ideas now last over 80 seconds (16 to 18 before), walking 13 % (33 %), a hatching keeps everybody about six minutes (under one).
  Not met: 4.4 to 4.9 acts a minute each (aim 3 to 4; 3.5 to 3.9 without scenes), and with ten at home something new begins somewhere every 14
  seconds (the aim of 40 to 60 cannot hold together with 20 to 30 ideas an hour for each).
- **Far fewer ideas are rolled,** so what comes seldom was given more weight (`OFTENER`), puddles and leaves make dirtier, and whoever sits on a
  ledge can be squeezed past. Over weeks hearts, skill, sparks, dirt and making come out about as before; baths are fewer (about 5 in three weeks, from 8).
- **Scenes** come every six minutes (the new start), counted from when their cast has kept the end of the last one.
- **The line and dreams:** format 17, sent by the server. The page side shows them.
- **Words for the models are written and switched off** (`mind/prompts/approved.ts`): `line` and `fromWhereTheyAre` wait for trial 1, `dreams` for trial 3.
  Until then real scenes come without a line and dreams are picked by code.
### Round 1, the page side (2026-12-26, branch of the session, not merged)
No paid call was made and the running game was not touched. Built against recordings; the server's new news is the world side's. What the builder chose;
the owner may overrule it (`home/README.md`):
- **The view** follows from 7 (`feel.near`); the line, the three ways of moving the view with "Sit back", and dream bubbles are built.
- **A scene is framed from 13 at most:** a cast that stands far apart would be dots on a phone, so then the view stays with whoever speaks and those near.
- **Sitting back, a scene does not wait** out the 12 seconds that the view otherwise stays with one.
- **Staying:** what somebody was busy with stays on its mind after the act. No new pose for lying on the belly: it slumps comfortably where it sits.
- Owner, 2026-12-26: after trial 1 (11 cents), the scene line (prompt A) and "starts from what they are doing" (J) are switched on. Dreams wait for trial 3.

### Living with round 1: what was built (2026-12-26, branch of the session, not merged)
No paid call was made, and the running game was not touched. What the builder chose; the owner may overrule it:
- **Idling:** a new verb `busy` (`draw/acts/busy.ts`). Plain waiting went from 66-71 % of the time to 10-13 %, and stretches over 10 seconds
  from over half the time to 1 %. Acts a minute went up a little (3 at home: 4.4-4.9 to 4.6-5.3). How long they stay with things is as before.
- **Dirt:** six clean hours after the brush, the tub, or being let down into the pond (their own swim does not count). Puddles and leaves dirty as
  they did before the pace (the pace had made them 3.5 times as strong).
- **Lending:** the bond counts it as playing (less than a gift). Whose the thing is does not change. It is used for half a minute or so and set
  down where the creature is, also if it came from your basket. It is never put into a basket, wrapped, shelved or given away by the one who
  borrowed it; if that one leaves or wraps itself up, the thing stays behind. A parcel can only be given. A gift always ends in its basket,
  also if something comes in between; with a full basket, the oldest thing not from you (else the oldest) is set down to make room.
- **The view:** follows from 9 (the setting now goes to 14); big moments from 9 too, not nearer; the first view 10.5; a scene is framed from 16 at
  most. A tap or "Follow" goes to 9 also from closer by. Only pinching comes nearer.
- **Focus:** followed, card open, or shown by the view; several at once are all sharp. It costs a phone nothing more.
- **Formats 18.** Open pages load themselves again after the restart. The saved world loads.
- Open: the motion of the new pastimes is judged by stills only. On a phone held upright the card covers the creature it is about, as before.

### See-through scenery (2026-12-26, branch `worktree-bridge-cse_01SC1RTFy8xEHjypMiZFdHZb`, not merged)
The owner asked to try it: what stands in front of a creature turns see-through, "maybe 50% with a dot matrix". No paid call was made.
- **What the builder chose; the owner may overrule it:** a soft round window on each one, not the whole tree; half the dots; awake
  creatures and eggs; sleepers only when followed, tapped or shown; whoever hides stays a secret unless followed or tapped.
- **On by default;** the switch is under "Look", and `&through=off` in the address. Preview: `/home/?recording=behind`.
- **Cost:** about 1 to 1.5 ms a picture on the mini PC's graphics (13 to 15 ms without), PC and phone size. Not measured on the phone.

### Voices and little pictures to choose (2026-12-26, branch of the session, not merged)
No paid call was made, the running game was not touched, and nothing in the game has changed.
- **Owner:** the voices mostly sound gritty and alike, none really cute and bubbly; many samples first, then the creatures' voices are changed. The picture
  for "play" reads as a basketball.
- **Why gritty (measured):** the breath is white noise, and part of it goes to the speaker unfiltered (`voices.ts`, `breathe` into `throat`): in shy and
  sleepy lines, and in about one creature in three. Every syllable also has a small step in loudness (a click). No clipping and no aliasing.
- **To choose:** 20 candidate voices beside today's, and new pictures for eight signs, on `home/choose/` (`home/README.md`), served by the transient unit
  `pets-choose` on port 8815, Tailscale only, from the session's worktree. What is sent lands in `choose-results/` there.
- Open: nobody has heard the candidates, and nothing was tried on an iPhone.

### Second round of choosing (2026-12-26, branch of the session, not merged)
- **Owner:** today's voices are much better than the 20 new ones, and feel like the talk in animal village games, which they like; but they are static and
  gritty. So: the same character, cleaner, with more variation in pitch, intonation and cadence. The new timbres are dropped.
- **Pictures chosen and put into `home/aim-signs.ts`:** water, portal, nest (on a smaller base), shelf, gate, sit, give.
- **On the page now:** each of today's voices cleaned and in six kinds of variation; second pictures for play, hide, stroll, eat, make, dance and an empty
  nest; and three layouts for a face and a deed in one thought. The game's bubble is not changed yet.
- An empty-nest picture will need a sign name of its own (`shared/messages.ts`, `world/aims.ts`).

### Owner, 2026-12-26, evening
- **Voices:** every newly designed voice was set aside. Today's voices stay, with the noise and syllable ticks removed, a gentle smoothing for the
  buzzy kinds (hum, growl, squeak), and the owner's own slider settings for the creatures they tuned.
- **Thought pictures:** chosen over two rounds, with the action and face side by side; one more pass for "play" (perhaps "make").
- **Round 2 of the plan is to start.**

### How the voices sound (owner, 2026-12-26)
The owner kept the game's voice over every newly designed one, and asked only for less grit. After trying it on a tuning page:
- **No noise in any voice:** no breath and no noise before consonants; the step halfway through each syllable is eased so that it does not tick.
- **Buzzy voices are rounded off** (saw and square waves: hum, growl, squeak): overtones fade above 3.2 kHz and the record's wobble counts up
  to 0.5. It goes by the wave (`home/voices.ts`), so new creatures get it too. Coo, chirp and chime keep their tone and wobble.
- **No rattle**, for a growl or for a cross voice.
- **The owner's slider settings go in too:** pitch, speed, gaps, tune, variety, brightness and punch, as saved on the page. They are data of
  the creature (`voice.tuned` in its record, format 19), not code. The tuned examples have them in their files; whoever is not tuned, and
  every new creature, has only the rules above.
- **The creatures in the saved world** get theirs from `node world/tools/tune-voices.ts SETTINGS.json --data data`, with the home stopped
  (it keeps a copy first). Done for the owner's three on 2026-12-26; merged and running.
- Measured, not listened to: the game gives the same samples as the page.

### Thought pictures, built (2026-12-26, branch of the session, not merged)
No paid call was made, and the running game was not touched.
- **In the game:** every chosen picture. A face and an action stand side by side, the same size. A nest with no egg shows the nest with a feather;
  the page decides that itself, so `shared/` and `world/` are as before.
- **"play" is the bouncing ball for now** (picked, with one more pass asked for). "stroll" is still the old footsteps.
- **To choose:** four new pictures for "play" (each shows somebody playing), four for "make", four corrections of the footprints, on `home/choose/`,
  served by the transient unit `pets-choose-signs` on port 8816, Tailscale only, from the session's worktree.
- The pages of the earlier rounds are gone from `home/choose/`.

### Thought pictures, the last choices (owner, 2026-12-26)
- **"play" keeps the bouncing ball,** over the four pictures of somebody playing.
- **"make" is the painting:** a picture on an easel with a brush.
- **"stroll" is the footsteps with each print mirrored.**
- All three are in `home/aim-signs.ts`, on the session's branch (not merged). Nothing is left to choose; `home/choose/` is no longer served.

### Round 2, world side (2026-12-26, branch of the session, not merged)
No paid call was made, and the running game was not touched. **Format 20** (the plan said 18, which was taken). What the builder chose;
the owner may overrule it (details in `world/README.md`):
- **Touch:** 16 points of the deep glade answer. The front pool has no named point and does not; adding one would add a line to the
  places a model is told. A touch counts as half a stroke for whoever answers.
- **Jealousy:** all who see it and have a heart for you, not only one.
- **Names:** things, points and kinds of visitor. A creature asks for a name only for what it has just made, not for things found: nothing
  turns up to be found yet. Unanswered, it picks one from a short list in the evening.
- **A said line** waits until a running scene is over. It is refused at night if the one spoken to sleeps, and while calls are paused.
- **Prompt B is written and switched off** (`yourWord`). Trial 2 is `node mind/tools/trial-word.ts`, not run.
- Open: nothing of it has been seen in a browser; the page side is not built.

### Round 2 tried, and trial 2 run (owner, 2026-12-27)
- **Saying things:** the owner wants two ways: something that **everybody on the screen** hears, and something **one creature** hears.
  (Today the speech button is heard by the one nearest the front; a creature's card already speaks to that one.)
- **What is said off the screen** should show at the edge of the screen, with a small face of who says it, on their side, so
  that the owner can decide to go and watch.
- **Jealousy cannot be seen.** It ran, but looked like watching. Wanted: a new face and animations for it, sulking that reads,
  and trying to get the owner's attention.
- **Wind and petting:** a swipe turned into moving the view. Fixed the same day: the wind keeps the finger, petting starts
  after 200 ms and the wind after 250. Not yet tried by the owner.
- Naming works. Whether creatures notice names cannot be told while the new words are off.
- **Bench, on the phone:** three parts drew at full speed, but the page was thrown away when the owner went to another app;
  four parts did not get built.
- **Trial 2 run** (10 calls, 5.1 cents; `mind/trial/word-answers-*.md`, not in git). Whether to switch the words on: open.

### After trial 2 (owner, 2026-12-27)
- **The new words are on** (`yourWord`): a model now reads the names the owner gave, the lines they say and that they touched.
- **The game reloads on the phone** often after going to another app. That is memory: a bigger world has to load its parts as
  one goes, and the view should survive a reload.
- **An egg's state cannot be told.** Wanted: small while it waits or grows, a movement that says it is growing, and
  unmistakable when it is ready. (The one in the nest today rests because the home is full; only a second egg incubates.)
  Whether a new egg should also have to incubate: open.

### More asked for while playing (owner, 2026-12-27)
Handed to the two "heard and seen" sessions:
- **A new egg incubates**, about a day, before it can be opened.
- **Walking is too slow:** quite a bit faster.
- **See-through only for large things** (trees, the tree house), so that bushes still hide.
- **Crowding:** overlapping a little is fine, but whoever interacts or watches should be side by side and visible; the one
  moving in makes room. Nobody stands before an egg that is opening.
- **Wind does too little:** everything in its path should feel it, creatures too (brace, lift a little, move).

For later: a bigger world, first made to load only the part that is looked at and to keep the view after a reload.

### Name and voice, built (2026-12-27, branch of the session, not merged)
The owner asked to be able to rename a creature and tweak its voice. **Format 30** (well clear of the other branches; renumber at
the merge). No paid call was made, and the running game was not touched. What the builder chose; the owner may overrule it:
- **Where:** "Name & voice" on a creature's card, for the signed-in owner only.
- **Name:** at most 20 letters. Refused: empty, too long, other signs than letters, numbers, spaces, ' and -, a name somebody or
  something at home has, what they call the owner, and a few words the game needs (you, the, egg …). Every record, kept sentence,
  thing named after it and the model's memory get the new one. Who has left, and the names the owner gave to things, stay as written.
- **Voice:** pitch at most 3 halftones up or down and speed at most 15 % quicker or slower, measured from how it was before the
  first change. "As it was" gives exactly that back. The kind of voice stays. A new voice-tuning file counts as "how it was".
- Not judged by eye or ear.

### Jealousy and walking, judged (owner, 2026-12-27)
- **Walking at 1.6 is good.**
- **Jealousy:** first trying for the owner's attention (jumping, stamping), then sulking, then back and forth until they get
  attention, the owner goes away, or a few minutes pass. Faces: teary, with a short side eye at the one being petted;
  gloomy while sulking; the cracked green heart over the head.
- **The same feelings in the ordinary game too,** such as after two have fallen out, or when the owner was away a day.
- Being built: session "pet-bots: jealousy that goes back and forth" (`session_01SC1RTEFiYWi3fnTbfQhqDp`).

### After a look at everything (owner, 2026-12-27)
- The rest of what was built that day looks good.
- **A ready egg off screen:** keep both the notice and the edge marker until the next egg has been seen.
- **Backblaze** for the copies: soon, once the changes are done.

### Sound (owner, 2026-12-27)
- **Sound was missing from the list:** music and sounds of the surroundings, and more sounds for how creatures move (flapping
  arms and so on; the jumping one is good).
- **Music:** a peaceful fantasy land, in soft piano or light breezy pan flute or both; very mellow, not loud, neither very
  high nor very low. Chosen by ear from takes first.
- Being built now: "pet-bots: the sound of the home" (`session_01SC1RTBtRpcbNWqkhTE8vVq`); merged after the jealousy work.
- **Order after that:** the phone loading only what is looked at, then the bigger world.

### Old scenes (owner, 2026-12-27)
- **"See it again, and the album" comes next,** before the phone loading and the bigger world: there is nothing to recap with today.
- A rolling window of **5 days, 3 scenes a day**; the owner can **keep** a scene for good, otherwise it goes after the 5 days.
- For what happened while they were away, and big moments they may have missed. Being built:
  "pet-bots: see it again, and the album" (`session_01SC1RTDCrNjB8gmsgxiXXyK`).

### Jealousy by turns, built (2026-12-27, branch of the session, not merged)
No paid call was made, and the running game was not touched. **Format 23** (`jealous` of a creature became `upset`, with why). What the
builder chose; the owner may overrule it (details in `world/README.md`):
- **Elsewhere:** after a quarrel (knot over the head) and after a day alone (no sign). The older offended greeting after a day is
  replaced by this: one is upset, the others are simply glad.
- **"Goes away"** is no page of the owner's open and visible, for 30 seconds. **Some minutes** is four.
- Not judged by eye.
- **Tabs at the screen's edge** (asked through the design session): also for somebody only just on the screen, and for thoughts and what
  somebody sets off to do (small, 3.5 s, two at most; `home/README.md`). Checked in Firefox at phone size, not on the phone.


### See it again, and the album (owner, 2026-12-27)
- **Asked for:** five days of moments to look back through, three for each day (then five, below), chosen by code; "Keep" makes one stay; owner only.
- **Built (branch of the session, not merged):** see `world/README.md`, "See it again". No model call, no format number raised.
  What the builder chose; the owner may overrule it: a day turns at four in the morning; a kept one can be let go, and an old one is
  then gone at once (asked twice); the picture is the little figures of who is in it on the colour of that hour, not a still;
  quiet days are filled with two doing something together; a first time is a verb done for the first time by one creature,
  counted from two days after the album begins (at once for a newcomer).
- Not judged by eye or ear. Dreaming of a kept moment is not built.
- **Then changed (owner, 2026-12-27):** five a day instead of three, weighed together at the end of the day, kept ones not among
  the five; and back after an hour or more away there is always something new from that time, however small.

### After trying jealousy and the sounds, and the album's numbers (owner, 2026-12-27)
- **Jealousy is working great, but is often not noticed:** reach widened a lot (not the whole screen: they are often off it);
  somebody idle notices after 4 seconds of stroking, somebody busy after 10, and stops what it is doing.
- **Sound:** the whole game louder without clipping; a mixer in a "Settings" panel, with the Sound button moved there, and a
  button that copies the settings, so that the owner's mix can become the default. Music is an undercurrent.
- **Album:** five a day; after an hour or more away there is always at least one new one; at the end of the day the best
  five stay (kept ones stay as well). Merged and saving from 2026-12-27, about 15:00; these changes being built.
- The merge of the album is in `main` on the mini PC. **Auto mode refused its upload** ("sensitive information leakage"), also
  after the owner's yes: the owner pushes, or adds a rule.

### Jealousy tried: it is noticed only close by (owner, 2026-12-27, as relayed by the design session)
- **Owner:** jealousy works well, but creatures often do not notice unless close. Reach much farther; somebody doing nothing
  notices after 4 seconds of stroking, somebody busy after 10 and drops what it does, a scene too; looked at for as long as it goes on.
- **Built** (branch of the session): reach **20** in the same part of the place (the glade is 32 wide, the cave 24); what counts as
  busy and who is left alone is in `world/README.md`. Kept: a heart for you, and once in 10 minutes each, so right after one jealousy
  (4 minutes) the same one does not notice for 6 more.

### The sound of the home, built (2026-12-27, branch of the session, not merged)
No paid call was made, and the running game was not touched. No format change.
- **Music** (`home/tunes.ts`): pan flute over soft piano (the owner's pick, "both"), four tunes by the hour. A tune twice, then 100 to
  160 seconds of rest; it fades for a farewell or two who whirl.
- **The place** (`home/ambience.ts`): birds, crickets, an owl outside summer, the pond, wind, drips in the cave.
- **Moving** (`home/move-sounds.ts`): flapping, dancing, shaking off, stomping, tiptoes, flopping, rolling, huff, sigh and more.

### The sound, first listening (owner, 2026-12-27)
- **The blend matters most.** Music is an undercurrent beneath the other sounds. The pond is small, not a river. Crickets quieter,
  birds louder. **No rustling leaves.** Cave drips sound like drops, answered once and much quieter.
- **Everything in the game was too quiet**, for a phone too.
- **A sound mixer** (overall, music, surroundings, voices, movement and things), kept on each device, with a way to mute all.
- Done on the branch (builder's choices): the "Look" button and panel are now **"Settings"**, which a visitor has too; the "Sound" button
  is the "Mute all" switch in it; everybody's starting volumes are `DEFAULTS` in `home/mixer.ts` (the old `feel.volume` is not used).
  The owner will mix by ear and send the text from "Copy these settings" to the design session, to become the new default. Louder by about 6 dB for voices and 10 for
  small sounds, measured, with nothing clipping.
- **Not heard yet:** the second round, on `home/listen/`, served by the transient unit `pets-listen` on port 8815, Tailscale only, from
  the session's worktree; marks land in `sound-choices/` there.


### The sound, after listening in the game (owner, 2026-12-27, as relayed by the design session)
- Music should play **most of the time**, with pauses of about 15 to 30 seconds, and not repeat one melody. It fades out for big
  events (a hatching, a transformation, a goodbye, watching a kept moment).
- Music and every sound stop when the tab is not in front; a mixer setting "keep playing in the background", off by default.
- The cave drip was too present: quieter, about every half minute or more, varied.
- Repeated sounds vary a little each time. A small sound for hearts; soft body sounds (the owner's idea, maybe too much).
- **Built** (branch of the session): three tunes for each time of day, flute over piano and flute answering piano in turns;
  `home/vary.ts`; "Little body sounds" is a switch in the mixer (on), heard about twice a minute with three creatures, never twice
  from one within half a minute. In the background only the music and the place go on (creatures are not drawn, so not heard).
  **Nobody has heard any of this.**

### A thing out of the shop, asked for (2026-12-27, branch of the session, not merged)
The owner asked that a creature asks for a thing in the shop and is very happy to get it. No paid call was made, and the running game
was not touched. **Format 24.** What the builder chose; the owner may overrule it (details in `world/README.md`):
- Two of five visits to the stall end in asking, never for the egg. One wish at a time for every three at home (two at most), one a day each.
- Said at most three times a day, only while the page is watched. The card shows the thing; the shop keeps it until the day turns at four.
- Given it (handed or dragged), it rejoices and the others come to look; hearts rise about twice as much as for another present.
  Not given, it is forgotten; nothing is lost.
- The sentence that would tell a model of the wish is written and **switched off** (`SHOP_WANT` in `mind/prompts/approved.ts`).
- Watch: `/home/?recording=want`. Not judged by eye.

### Sound after a listen, and wanting something from the shop (owner, 2026-12-27)
- **Music** most of the time, with short pauses and more variety; it fades out for big events.
- **All sound stops when the tab is not in front,** with a setting to keep playing, off by default.
- **Cave drips:** quieter, much rarer, varied. Repeated single sounds vary each time.
- **The shop:** a creature asks for a thing it fancies, remembers for the rest of the day, is very happy to get it, and it
  counts for the hearts.
- Being built: the sound session again, and "pet-bots: wanting something from the shop" (`session_01SC1RTDnXAzVfRWnXcn4mRD`).

### Load only what is looked at, built (2026-12-27, branch of the session, not merged)
No paid call was made, and the running game was not touched. No format change. Numbers and why: `reviews/2026-12-27-phone-memory.md`.
- A phone holds only the area looked at; going through the portal builds the other under the veil. Graphics 624 MB before,
  270 in the glade and 153 in the cave now (counted on the mini PC, not on the phone). A PC is as before.
- A reload begins where one was. What the builder chose; the owner may overrule it: for 12 hours, then where most of them
  are; who is followed and "Sit back" come back too.
- Also changed: the button to the other part (and carrying somebody through) now counts as moving the view. Before, a phone
  held upright could bounce straight back from a part where nobody was.
- Not tried on the phone. Not judged: the wait on the way through.

### Hearts and feelings: a proposal, not decided (2026-12-28)
- Written overnight for the owner to talk over: `reviews/2026-12-28-hearts.md`. Nothing is built, no paid call was made.
- In short: ten hearts with you by a written list of points (about seven weeks), hearts never fall, something new at 3, 6, 9
  and 10, a moment when a heart fills; five hearts for a pair; gift, trade and taking told apart at the end (B8); a new card.
- Six questions wait for the owner at its end.

### A night of fixes: the shelf, the tests, two sound mixes (2026-12-28; on a branch, not merged)
No paid call was made, and the running game was not touched. No format change. What the builder chose; the owner may overrule it:
- **The shelf** (I14): they swap or take down anything, also what you put up. A taken-down thing they keep, play with, give away or
  stand beside it; what you take down and leave lying may go up again or into a basket. Seldom (about once in a few hours
  of watching). Nothing that has stood on the shelf is thrown away (food may be eaten). Your basket stays yours.
- **Tests** (I15): tests that judged by where the dice happened to leave everybody now set that up themselves or judge over
  several homes. A real fault found on the way and fixed: an answer already on its way disturbed two who were whirling.
- **Sound** (I16): `DEFAULTS` in `home/mixer.ts` holds a mix for `iPhone` (iPads too) and one for `desktop` (everything
  else), both as before; the copied line begins with its kind.

### Hearts and feelings: the owner's answers so far (2026-12-28)
- About seven weeks to ten hearts with the owner: right. **Hearts with the owner never fall**; long absence shows as a
  feeling instead, perhaps a whole day's mood until petted and fed.
- The next stage is not told on the card. A heart fills only while the owner is there to see it.
- Between creatures five hearts, and **these go up and down** with what they do to each other (stealing lowers them).
- **The hearts already earned are not doubled:** the creatures have not been around that long.
- **The stages read as dull** (from a summary): they want something livelier. Not yet agreed.
- **Further (same morning):** the heart count stays what it is today, now out of ten: it should feel like a journey.
  **Hearts should change behaviour far more:** before three, a creature is shy of the owner, even hides, and has to be
  won over. They like where livelier stages go but not yet the one for 9; whether to stop at 9, go to 12, or make the
  tenth need something special is open.

- **The proposal is revised** (second version, same file) with these answers: shy under three hearts and a table of how
  each stage behaves; several ideas for each stage; three options for the top (recommended: nine earned hearts and a
  golden tenth that needs a heart's wish from the shop); pairs up and down. Six questions are open at its end.

### Hearts and feelings: decided, and still open (owner, 2026-12-28)
This goes over the proposal `reviews/2026-12-28-hearts.md` wherever the two differ.
- **Nine hearts that are earned, and a golden tenth.** The tenth is a **special thing in the shop, far dearer than
  anything else**, so that the owner has to save sparks (stars) for it. Then it **transforms into a special look**, with
  a **ceremony that all creatures come to celebrate**.
- **The golden look:** not a huge change, but obvious; perhaps a new animation such as **golden footsteps**. Try it
  drawn by code first; Opus may well be better.
- **At 3:** a **keepsake**, more special than an ordinary thing they make.
- **At 6:** it **shows the owner its hiding spot** in a corner somewhere (where is to be worked out), and **asks
  questions it remembers**.
- **At 9: not settled.** A permanent object in the home is a nice idea, or perhaps the tune. Whatever it is **fades if
  the owner says goodbye** to that creature.
- **Today's creatures and shyness:** it does not matter, the world is **reset after this work**, which is the chance to
  try shyness. **Shyness must not be overdone:** that would be boring.
- **Between creatures:** agreed: at most one heart lost in a day.
- **Transformations:** smaller ones are still wanted, besides the big one at the top. When the first one comes is open
  (the design session suggests between stages, about five hearts, so that no stage is crowded).
- Still open: the thing at 9; where the hiding spot is; the name it makes up for the owner (not chosen, not refused);
  the first transformation's place.
- **Heart 9, six new ideas** (part 9 of the proposal, for the owner to choose; nothing decided): each belongs to that
  one creature and the owner. Recommended: it draws its sign on the owner's side of the glass, new each day, and a tap
  on it calls that creature.
- **Owner on the six (2026-12-28):** the glass sign is out (much like tapping its face, and it would fill a phone screen).
  The star or seeing what it thinks appeal. Their idea, not yet decided: its thoughts show only while the owner is
  focused on it, and the owner can talk with it freely, without a limit, in its side panel.

### Heart 9 decided: talking, and its thoughts (owner, 2026-12-28)
- **At 9 the owner can talk with that creature**, typing freely in its side panel, **and sees its thoughts** while focused
  on it (its panel open, or following it). Both come only with 9, for that one creature. No star for now.
- **The thoughts** are made by code from what it really wants and plans: true, and free.
- **Talking:** short, childlike answers in its own imperfect English and babble, so that it stays a creature. It keeps a
  few things it was told, not the whole talk. It is a paid call inside the $30 month, with a daily cap set high enough to
  be met rarely. The prompt is shown to the owner before any paid call.
- The owner accepts the trade-offs: this is a small memory of talks, where `design.md` had ruled out long chat memory;
  and what they type goes to the model company, as the lines they say already do.
- Like all of it, gone once the owner says goodbye to that creature.

### A new ladder of hearts, and homes in the big tree (owner, 2026-12-28)
This goes over the two entries above and over the proposal wherever they differ.
- **1:** shy, but begins playing with the others. **2:** still shy, but starts to like attention.
- **3:** no longer shy. It gets **its first room in the treehouse**, picks a colour, and keeps there what the owner gives
  it: only it can take it out (much of what its pockets are today; it may be able to reach it from anywhere). In the room
  it sleeps, sits and thinks, and plays, and the owner can play with it there. It cannot invite others.
- **4 and 5:** it does more with the owner and makes them things, as today.
- **6:** **the first transformation**, with a small celebration among the creatures and an animation; then the wardrobe as
  today. Before this one has a wardrobe only if it has bonded with another creature and could already transform. It
  changes between its looks when it likes, once a day; the owner can change it freely.
- **7 and 8:** not much changes. **9:** the owner can talk with it and sees its thoughts.
- **10, golden:** the dear item from the shop, perhaps gold but its own, made with more care than other things. It keeps
  it in its home for good and never takes it out. A big ceremony, an entirely new look, and perhaps new movement such as
  glowing footsteps or trails (to be worked on).
- **The tree home:** a way in through the big tree (which stops being a resting spot). Inside, rooms in an almost closed
  circle that grows as creatures gain a place. To play with one, another calls and it comes out; **no visiting at home,
  for now.** The owner can also drag a creature into its home. Later: colouring rooms further, storing things, more.
- **A big new feature, for the list.** No creature is near it yet, so other things may be built first.
- **More (same day):** **5:** it asks questions and the owner answers, but it does not remember well. **7:** it begins to
  recall the answers, and goes on asking. The keepsake is dropped. The ring grows when a creature reaches 3; perhaps an
  empty dark room already when it moves in, if that reads well. On a goodbye the ring closes up, what the owner gave comes
  back, and the golden item leaves with the creature. After the reset everybody earns it all from the start. To try the
  levels: a creature can be set to any heart in a test home, and tests play through them.

### Hearts and the tree home: two design documents, for the owner (2026-12-28)
Design only: nothing is built, no paid call was made. Both wait for the owner's answers.
- `reviews/2026-12-28-hearts.md` is rewritten around the new ladder: every heart from 1 to 10, questions at 5 and 7
  leading to talking at 9 (Haiku, about a hundredth of a cent a line, a first draft of the prompt), thoughts by code, the
  first transformation at 6, the golden tenth, pairs, and an order of building with "Set hearts" in a test home.
- `reviews/2026-12-28-tree-home.md` is new: the door in the old tree, the ring of rooms, a room and what it keeps, and
  what it costs a phone. Recommended: a cut-away over the glade, not a third place. Mock-ups in `img/tree-home/`.

### The tree home, the owner's answers to the two designs (2026-12-28)
This goes over `reviews/2026-12-28-tree-home.md` and `-hearts.md` wherever they differ.
- **The ring is always a tight circle** that gets bigger with each room, not a large circle that slowly fills.
- **Before it is built:** things and a creature are inside the tree's hollow now; move everything out first.
- **The door** opens by holding it a couple of seconds, like the portal, and is seen to swing open. Try the doll's-house
  cut-away, but it must **feel like being inside the tree**: no sounds from outside, though notices and what is said
  elsewhere still show, as in the cave.
- **Sleep:** they choose. A sleepy one may sleep outside; about six nights in ten in its room.
- **The owner can take back** what they gave (for a mistake). **A creature may trade or give away a present**, not often.
  (The design session was asked whether that is a bad idea; see its answer, still to be agreed.)
- **The golden look:** try both (drawn by code, and by Opus: paid, its prompt shown first) and compare.
- **Golden footsteps** fade after a few seconds.
- **The dark room:** yes, with a little hammer and saw, to show it is being built.
- **The first transformation at 6:** yes.
- **More (same day):** in the middle a **fireplace that is always lit**, not a lamp, to be designed the way the other
  elements were. The ring is **not seen from above** but at a slant, much like the glade and a little higher, so that the
  back rooms show over the fire. **Presents may be traded or given away**, to be switched off if it happens often or is
  not liked; the same thing earns hearts only once. **A golden creature keeps its footsteps, glow and whatever else is
  added in every outfit.**

### The two designs, revised with the owner's answers (2026-12-28)
Design only: nothing is built, no paid call was made.
- `reviews/2026-12-28-tree-home.md`: the ring is a tight circle round a fire, seen at a slant; pictures at 1, 2, 4, 7 and
  12 rooms on a phone, 12 on a PC, and a room close up (`img/tree-home/`). At twelve on a phone a room's floor is 70
  points across and nothing is hidden. The door is held; inside is silent but for the fire; six nights in ten at home;
  presents taken back, and given away seldom with a switch, a thing earning hearts once. Four fires to choose from.
- `reviews/2026-12-28-hearts.md`: the golden look by code and by Opus to compare; footsteps fade; a golden creature
  keeps them in every outfit; the first transformation at 6.
- Still open: how seldom a present is given away (proposed: one a week, to a friend, never the thing it asked for);
  whether it has its room's things in its hands anywhere; the golden thing's price; the cap and model for talking.

### The room's look, and the last two tree questions (owner, 2026-12-28)
- The room as drawn is good. **It chooses, and changes once in a while (not often), its wall colour and perhaps a
  pattern, its lamp's colour and its rug's colour.**
- **Presents given away:** at most once a week a creature, only to a friend, never what it asked for: yes.
- **It can use what is in its room wherever it is,** and is seen carrying presents home: yes.
- A room's look changes **at most once a week** (owner, 2026-12-28).

### Building begins (owner, 2026-12-28)
The owner said to start. Two builders: the hearts groundwork (steps 1 and 2 of `reviews/2026-12-28-hearts.md`, with
"Set hearts" in a test home), and the tree mock-up to try on the phone (step 1 of `reviews/2026-12-28-tree-home.md`).
Both stay on their branches until the owner has tried them.

### Hearts groundwork built: format, points, "Set hearts" (builder, 2026-12-28; on a branch, not merged)
Steps 1 and 2 of `reviews/2026-12-28-hearts.md`. No paid call. Formats: FORMAT 25 (`together` hearts to 10, a pair to 5, `set-hearts`) and
`HeartsNow`, each in a commit of its own. The table is in `world/bonds.ts` and `world/README.md`. Taken from the proposal where the
document was open: pair costs 8, 16, 28, 44, 60 are per heart (not cumulative); the golden tenth stays out of points; a tap on a
creature gives no point; a pair's deeds count twice a day each (sitting once), and a taking or shove falls once a day for now (until B8).

### The two first builds, waiting for the owner (2026-12-28, early afternoon)
Neither is merged. **Hearts groundwork** (branch `worktree-bridge-cse_01SC1RTCHTAqD1FpzmrzL8Wm`, format 25): a test home
is `node world/main.ts PORT --test-hearts --data <a folder not called data>`; the nine hearts are unseen on a phone
width. **Tree page** (branch `worktree-bridge-cse_01SC1RTDKgteYHLNpSTUpJwg`, `home/tree/`): served on port 8816 by the
user units `pets-tree` and `pets-tree-away`; stop both once the owner has judged it.

### The tree page: four looks to choose from (2026-12-28, evening)
The owner found the first mock-up a good idea but not polished. On the same page (`home/tree/`, the "Look" button, or `?look=`) there are
now four looks of the inside: **Deep**, built like the glade (the game's 3D scene, light, lens, ink and living creatures); **Storybook**
(ink and watercolour on paper); **Lanterns** (cut paper lit from inside); and the **First try** to compare. All keep the decided ring,
slant, fire, door and building rooms; twelve rooms on an upright phone fill the width and sit low, and names never cover each other.
The glade's side with the door is the game's engine for all of them. Sounds of the fire and the door are fuller. Contact sheets in
`img/tree-home/looks/`. Nothing in the game changed; no paid call. Branch `worktree-bridge-cse_01SC1RTEzBwA1XCRC5LQMHUZ`, not merged.

### The tree page: Deep, second round (2026-12-28, night)
After the owner's notes on Deep (the other looks unchanged): a small flickering fire in a ring of stones, its sound a quiet rumble with a
crackle now and then; the door about a third as long, and going out is the way in backwards; inside, drag, pinch and the wheel move the
view as in the glade; rooms being built are silent and their tools lie still; rooms 1.6 times larger beside the creatures, standing spread
out against the trunk's wall, which grows with them (one room: a small trunk with the room at the back; twelve: a wide trunk, rooms with
gaps between them); a tap anywhere on a room brings it to fill the screen while everything else goes black; no mushrooms or hanging
lanterns, no lamps in the rooms (wall colour, pattern and rug stay); one fire, so no "Fires" sheet in Deep. Stills and frames of motion in
`img/tree-home/looks/deep-*`. Not merged.

### The tree page: Deep, third round (2026-12-29)
After the owner's notes: the fire's rumble barely there and its crackle clear (the thump was a log settling, now gone); the door's sounds
light and quiet; the game's music plays inside too, and creatures are heard (voices with a small wooden room's echo), only the outdoor
sounds stop at the door; creatures come and go through the door; the fire widens with the tree, its tongues stay in place, redder, in four
styles to choose from; taps count only what is drawn; panning as in the glade; a smooth window, round rugs; a pillow of the creature's
colour to sleep on, and a chest in the left corner. Not merged.

### The tree home, the owner on the four looks (2026-12-28, evening)
This goes over the earlier tree entries where they differ.
- **Deep** (built in 3D like the glade) is the best and is what is worked on.
- **Fire:** in the ring of stones; small and flickering, not a tall column, and much less light on the rooms. Its sound:
  a quiet low rumble and only now and then a crackle.
- **The door** opens in a half to a quarter of the time. Leaving is the entering in reverse.
- **Inside zooms and pans** like the glade.
- **Rooms:** 1.5 to 2 times larger, **spread out against the wall of the tree** with space between if need be (no longer
  shoulder to shoulder); the tree may be bigger. The whole room can be tapped. Opened, it takes the whole screen, and
  those in front fade away.
- **No lamp in a room, and no lamp colour.** No mushrooms or lanterns up in the trunk: the tree fills the screen.
- **Rooms being built** have no sound and no movement: the tools just lie there.
- The owner judges it on the PC first, then on the phone.
- **The tree grows with the rooms** (owner, confirmed).

### The tree home, after the second round on a PC (owner, 2026-12-28, evening)
Much better; the room size is good. This goes over the earlier entries where they differ.
- **The tree is a new part of the world:** the music goes on inside and what creatures there do is heard. Only the
  outdoor ambience stops.
- **Creatures come and go freely,** walking through the door at the bottom and fading as at the portal.
- **Fire:** grows a little (mostly wider) with the tree; flames stay in place and change height and width a little; more
  red and dark orange; a few styles to choose from. Rumble much quieter, crackles heard. The door's thump lighter.
- **A tap opens only what is visibly there.** Panning behaves as in the game.
- **In a room:** a large fluffy pillow on the rug instead of a bed in the corner, in a colour the creature picks; another
  object takes the corner (a small chest is suggested).

### The tree home, after the third round (owner, 2026-12-28, late evening)
For a fresh session, after the last one has written up its work (`notes/tree-look.md`, on its branch).
- **Door:** the holding a little shorter still.
- **Panning is still choppy:** on letting go after a drag it jumps to its place instead of gliding there.
- **Fire:** it must look like a fire, after the owner's picture (a full, many-tongued cartoon flame with a dark outline,
  yellow heart through orange to red): that in the middle, two smaller flames on either side and behind, more real logs
  underneath. The side ones do not compete for the front. No pink blobs at the bottom. It fills more of the room between
  the stones, and its height varies more, like real flames.
- **In an opened room** a tap anywhere on the room keeps it open (its top closed it); only a tap outside leaves.
- **Pillow:** not a long tube: a plump round or square cushion **under the creature**, so it sits on top, about its size
  or a little larger, a simple body. A few to choose from if needed.
- **Fire sound:** after the recording the owner sent (to imitate in code, a few seconds of it), with less deep rumble
  so that it covers nothing else.
- **A thump still sounds now and then** inside: find it and remove it.
- The reference picture and recording are the owner's files, not to be committed: copies in
  `/tmp/tree-look/reference/`.

### The tree page: Deep, fourth round (2026-12-29)
After the owner's notes on the third round: the door's hold shorter (0.45 s); letting go of a drag glides on without the
jump (the glide moved the view at once while a mouse drag eases); in an opened room only a tap outside the room leaves; the
fire is a cartoon flame with a dark outline, yellow to orange to red, a big one in front and two smaller behind at the
sides, real logs, no pink blob (it was the logs' glowing ember), its height changing a lot; a plump cushion under each
creature, in three kinds to choose from in an opened room (round, square, cloud); the fire's sound made after the
owner's recording with much less rumble; the thump was the creatures' `tap` movement sound, now a soft step inside the
tree (the glade unchanged). Not merged.

### The tree home, after the fourth round (owner, 2026-12-29)
Fire sound much better (still loud on the phone), fire look closer, the phone a little slow but tolerable. Wanted: the
fire round at the bottom, side flames further behind, smaller inner flames with a softer outline, tongues and not a
wave, a few options; a deeper round cushion with creases; a soft whoosh on opening and closing a room. The jump after a
drag and the thump **in the glade** are left alone until the owner has tested them (B15, B16).

### The tree page: Deep, fifth round (2026-12-29)
After the owner tried the fourth: leaving goes once (the stage was making a creature that had faded walk off again); the
fire quieter on a phone; the round cushion deeper, with creases to its button; a soft whoosh when a room opens and closes;
four fires to choose on the page (picture, round, tall, licking), each round at the foot, the side flames behind the big
one, lighter inner outlines, licks running up the edges; the phone spared redrawing the names every frame. Not merged.

### The tree home look is chosen (owner, 2026-12-29)
Deep, with the fire called "picture"; the sounds are better. Settled once the last polish (speckles, a round foot to the
flames) is in.

### The tree home in the game, first round: the structure (builder, 2026-12-29; on a branch, not merged)
Branch `worktree-bridge-cse_01SC1RTFAqP1YzXkFUgMoraj` (main, the hearts groundwork and the chosen look merged in). No paid
call, no prompt changed. Saved format 27 (`shared/tree.ts`: each creature's room, its colours, built or being built, and
whether it is in it; the word `go-home`), in a commit of its own. The working note is `notes/tree-in-game.md`.
- **Built:** the inside of the tree is a third area of the place, joined to the hollow by a portal; the hollow is emptied once;
  every creature has a room being built from the start, built at three hearts with its moment (it lights up, tries two
  colours and settles on its own; the creature dances if it is free); the door held 0.45 s swings open, also from "Its
  room" on a card and by holding a creature over it; lit windows on the trunk; inside, the chosen look with the real
  creatures, who go home now and then by day, sit on their cushion a few minutes and walk out through the door, fading
  there (B17 does not happen in the game); taps, zoom and pan, names, sound as settled on the look page.
- **Decided by the builder:** the creatures keep their size and the tree is drawn larger (1 / FOLK); the door stays put
  and the trunk grows backwards; going home by day 8 % of new ideas, at most every 25 minutes, staying 2 to 6 minutes; a
  room goes back to being built if "Set hearts" lowers the hearts below three (test homes only); the shelf shows the look
  page's made-up little things until the shelf is built.
- **Left for later rounds:** gifts on the shelf and taking them back, sleeping there, giving presents away, the golden
  thing, the yearly look changes, being called out by another, a goodbye's closing of the ring (the room already goes),
  the hollow's echo for voices inside.

### Hearts groundwork built: format, points, "Set hearts" (builder, 2026-12-28; on a branch, not merged)
Steps 1 and 2 of `reviews/2026-12-28-hearts.md`. No paid call. Formats: FORMAT 25 (`together` hearts to 10, a pair to 5, `set-hearts`) and
`HeartsNow`, each in a commit of its own. The table is in `world/bonds.ts` and `world/README.md`. Taken from the proposal where the
document was open: pair costs 8, 16, 28, 44, 60 are per heart (not cumulative); the golden tenth stays out of points; a tap on a
creature gives no point; a pair's deeds count twice a day each (sitting once), and a taking or shove falls once a day for now (until B8).

### Hearts steps 4 and 5 built (builder, 2026-12-29; branch `worktree-bridge-cse_01SC1RTEsijpdUv1joE3WLa4`, not merged)
The moment a heart fills (small; bigger for 3, 6, 9, 10; sounds by code; "Try a heart" in a test home) and shyness at 0 to 2 hearts. Format 26.
No paid call. Details and what is not done: `notes/hearts-and-tree.md`. To try it: a test home (`world/README.md`, "Set hearts").

### The tree home, two faults fixed (builder, 2026-12-29; branch `hearts-tree-fixes`, not merged)
The old tree's hollow is only a doorway: nobody stops, plays, sleeps or is put down in it (the world sets out whatever is
there on every turn, not once), and a second moss bed on the left of the glade takes its place as a resting spot. The
names on the rooms now go whenever the page is not in the tree, by whatever way one left it. Details in `notes/tree-in-game.md`.

### Signing in (owner, 2026-12-29)
The long link is a nuisance. The owner's own Tailscale devices are signed in by themselves; elsewhere a password, for
which four characters are enough. The link keeps working.

### The tree and shyness in the test copy (owner, 2026-12-29)
Rows B21 and I20 to I26 of `fixes.md`. One change to an earlier decision: **a creature may visit a friend's room while
the friend is in it** (before: no visiting at home for now). Later: toasting a marshmallow by the fire (backlog).
- **The nook stays a resting place** (same day, over the fix that made it a doorway only): the door is its back wall,
  creatures may sit in front of it, and one can still go in.

### Signing in made easier (I19, built, to try)
The owner's own Tailscale devices (same Tailscale user as this machine; not shared-in, not tagged) are given the owner cookie
when they open the page over a Tailscale address; the password may be 4 characters; a visitor's note says "Only looking · tap to
sign in". Details and limits in `world/README.md`. A switch in the admin panel turns the recognition off. No paid call was made.


### The owner's feedback on the tree and shyness built (builder, 2026-12-29; branch `hearts-fixes`, not merged)
B18, B21, I20 to I27 of `fixes.md`; details in `notes/hearts-and-tree.md`. No paid call, no model prompt changed, no saved
format changed. Decided by the builder: shy means fewer than three hearts (`NO_LONGER_SHY` in `shared/together.ts`); I21 is
hearts 0 and 1; a shy one comes 0.5 lengths or 0.6 s, struggles 0.65 s and pops free; a new one enjoys a stroke 2 s; a moved
thing is noticed by the nearest (often) and a second one (sometimes), at once; in the tree, going in is home (most), the fire
(about a quarter) or a friend who is in (now and then); anyone else picks one within 10 s; inside the tree creatures squeeze
past each other; the nook has a resting point again and the door is its back wall; the scenes use an owner-only route.


### What comes next (owner, 2026-12-29)
Hearts before anything new: heart 4 and 5 (questions, forgotten), 7 (remembered), 6 (the first transformation) and the
reworked card. When the tree is done, one pass over everything still marked "to try": much of it may already be fixed.
New things in the world, and less repetition, go with the bigger-world work (`backlog.md`).

### Hearts up to 3 and the tree home are in the game (owner, 2026-12-29)
Moved in before hearts 4 to 8: the owner does not mind the creatures being shy and roomless until they reach 3, as
getting past 3 takes days.

### The middle of the hearts ladder built: 4 to 8 and the card (builder, 2026-12-29; branch `hearts-4`, not merged)
From `hearts-tree`. Format 28 (a question with pictures to tap, `answer`, what it knows about you), in a commit of its own. No paid call.
- **4:** it brings a thing to the front and asks you to throw it, and fetches it back. **5:** it makes you things, and asks a few questions
  a week by pictures to tap; it forgets in a day, mixes up half, is seen trying and is delighted to be put right. **7:** it remembers the last
  eight answers, uses them, tells the others, and what it makes for you leans to what you like; its moment is an old mistake put right.
  **8:** first at the front, and waiting there around your usual hour. **6:** the first transformation tied to the heart, with the others
  gathered round the egg and dancing when it comes out (only with `--paid forms`; tried with the pretend model). **The wardrobe:** it changes
  when it likes, at most once a day; your choice holds a day. **The card** (section 5) and a hearts panel of one row each.
- The builder's choices to confirm are in `notes/hearts-and-tree.md` ("The middle of the ladder").

### Hearts 4 to 8 tried (owner, 2026-12-29)
Liked so far. Agreed: the builder's choices on memory (heart 5 and 7) and a new look worn 2 days. Changed: at most one
question a day for each creature, not necessarily daily. The throwing game fetches 3 times. Open: chance second eggs
only after the heart 6 transformation (the owner asked to hear more).

### Jealousy at 2 hearts (owner, 2026-12-29)
Changes the ladder: jealousy starts at 2 hearts, shyly and from a distance, and in full from 3. Shy ones still run off
from long petting.

### Heart 6 looks are paid by themselves (owner, 2026-12-29)
At $0.12 to $0.30 a look, no asking before each one. Hearts 4 to 8 are to go into the game.

### Copies to Backblaze, built (2026-12-27, branch of the session, not merged)
No paid call was made, Backblaze was not contacted, and nothing left the machine. **Off until the owner does the steps** in
`deploy/README.md`, "Copies off this machine". The builder's choices; the owner may overrule them:
- **Encrypted before anything leaves** (`b2` and `gpg`, below). The password is a file on this machine
  and in the owner's password manager: without it the copies are lost.
- **Each night at 04:40:** the newest nightly world, what was spent, the kept moments, the studio and the inbox. Never keys, the
  owner's link, the password's hash, logs or `.env`.
- **Kept:** the last 60 days, by a lifecycle rule on the bucket (see the 2026-12-29 change below).
- Nothing tells the owner when it stops working: they look with `backup.ts list`.

(Merged 2026-12-29; the owner began setting it up.)

### The copy to Backblaze goes by `b2` and `gpg` (owner, 2026-12-29)
The first version used another tool. The owner's other two backups use Backblaze's own command-line tool and `gpg`, and one way of restoring is
worth more than what that tool gives for a few megabytes. The bucket and key stay; no endpoint is needed. Built: one
`pets-home-DATE.tar.gz.gpg` a night (AES256, read back before upload), the same things go and never go, `list`, `check`
(downloads the newest and opens it), `fetch`; `init` is gone. The bucket is `PETS_BACKUP_BUCKET`, or taken from the old
`PETS_BACKUP_REPOSITORY` line. Old files: a bucket lifecycle rule (hide after 60 days, delete a day later), set by the owner;
the code never deletes. The nightly timer is still off until the owner has done the README steps.

### The tree home, round two: gifts in a room, and sleeping there (builder, 2026-12-30; branch `hearts-8`, not merged)
From `hearts-tree`. No paid call, no model prompt changed. Format 31 (`room` of a thing) in a commit of its own. Details:
`notes/hearts-and-tree.md`, the READMEs of `world/` and `home/`. To see it: the test home's Scenes list.
- **Gifts:** what you give a creature with a room is kept there, on a shelf of two boards (the real things, as in the glade),
  the ninth on in the chest with "+N"; only it takes them out, anywhere; often it carries a present home at once; you take
  one back from its card or by tapping it on the shelf ("Take it back"), and it says a small "oh" only if it is at home.
- **Sleep:** each night it rolls once, 0.65 at home (with those that nod off outside, a little over six in ten); at bedtime
  it walks home and lies down on its cushion; woken in the night it stays in; in the morning it walks out. Asleep at home:
  the room dimmer and Zs rising over it, readable from the whole tree on a phone; a tap wakes it as outside.
- **Decided by the builder, to confirm:** gifts from before the room go in at once when it is built (not carried in by
  hand); in its room it plays with its shelf's things too; a present is carried home about half the time, never at night;
  a goodbye sends room things to your basket (the owner's earlier decision), its own things are left lying; the quilt over
  a sleeper was tried and dropped (it covered their faces); an opened room now hides the creatures of the other rooms (they
  floated in the black before, a fault already in the game).

### Heart 9, the free half: its thoughts (builder, 2026-12-30; branch `hearts-9`, not merged)
From `hearts-tree`. Format 32 (31 is left to the tree rooms on `hearts-8`), in a commit of its own. No paid call, no model prompt changed.
- **Thoughts:** while you look at a creature with nine hearts (its card open, or following it, and not from afar) a small picture
  bubble over its head shows what it is really about, read by code from the game (its plan, wish, quarrel, feeling); the card says it
  in words ("On its mind: the plum, its wish. Cross with Beware."). Nobody else's, never over another bubble, owner pages only. Its
  ninth heart's moment ends with its first thought: you, drawn as your hand with a heart. Four "Nine hearts" scenes in a test home.
- **Talking:** prepared only, `reviews/2026-12-30-talking.md`: the prompt, what is sent, the cost (about half a hundredth of a cent
  a line, about 2 cents a day at a cap of 300 lines) and a trial of forty calls capped at five cents, for the owner's yes.
- The builder's choices to confirm are in `notes/hearts-and-tree.md` ("Heart 9, the free half") and the report.

### Heart 8, and the talking trial (owner, 2026-12-30)
Heart 8: it tries to reach the owner first and brings them something, a little needy; no announcement. The talking trial
(forty Haiku calls, capped at five cents, the prompt as shown) has the owner's yes. More for heart 8 is being talked over.

### Talking, to be built (owner, 2026-12-30, after the trial)
Built with these changes to the prompt: it may make things up (childlike), saying "i think" or "i tink" so one knows, and
does not remember having said them; twelve words is the aim and a cute longer one (up to about 18) stays; only listed
movements, no written actions such as *hums*. Thinking off. The revised prompt is shown before any paid use in the game.

### Heart 8 (owner, 2026-12-30)
A drawing of the owner on its room wall and a rhythm game it teaches (it hops, the owner taps it back), besides reaching
the owner first and bringing something.

### The try-it pass (owner, 2026-12-30)
Everything on the list seen working. Left for later: the two sound mixes (I16) and automatic sign-in (I19).

### Talking at nine hearts, built (builder, 2026-12-30; branch `hearts-11`, not merged)
From `hearts-tree` with `main` merged. Format 34 (33 is left to `hearts-10`) in a commit of its own. **No paid call was made**, and the
game asks nobody until it is started with `--paid talk` (the service file is unchanged). The revised prompt, for the owner to read
first: `reviews/2026-12-30-talking.md`, "The revised prompt". Details and the builder's choices: `notes/hearts-and-tree.md`.
- At nine hearts its card has a line to type on; it tilts its head and hums while it waits, then answers in bubbles and babble.
- The owner's changes: made-up lines say "i tink", are marked and never remembered; about 12 words, cut only past 18; only the listed
  movements, written actions stripped; thinking off, Haiku only, no backup.
- Up to twelve kept facts under "Knows about you"; 300 lines a day; "Tired of words today" at the cap, when paused or out of money.
- A test home answers with a pretend model; it may take `--paid talk` (and no other paid word) with $0.10 a day and $0.50 in all.

Real talking in the test home (owner, 2026-12-30): switch `--paid talk` on for `pets-hearts-test` once built, within its
limits; show the revised prompt when doing so. Not yet for the real game.

### Money limits raised (owner, 2026-12-30)
It is cheap, so: all models $6 a day (was $3), $2 for one new creature or look (was $1), the month stays $30; talking
1000 lines a day (was 300); a test home's talking $2 a day and $20 in all (was 10 and 50 cents). Spend what testing
this round needs.

### Moving the next version in (owner, 2026-12-30)
Once I47 is fixed: merge it, turn talking on in the real game (`--paid talk`), back up the world and move it over. Then
start the test home afresh: its scenes stay, its creatures and items are reset (a new copy of the real world).

### Marshmallow samples (builder, 2026-12-30; branch `marsh-1`, not merged)
No paid call was made, the running game and `data/` were not touched, and nothing in the game behaves differently. A page,
`home/marsh/` (`home/README.md`), plays the three endings with and without a friend, by afternoon light and by night, with the
game's own tree, fire, creatures, acts, voices and sounds. Alone, the owner may tap the flame to put it out. **To choose**, two or
three versions each: how the stick is held, how it browns and burns, the flame, how the friend helps, the sounds; a free line for
each. Served by `node home/tools/choose-server.ts PORT ADDRESS`; what is sent lands in `choose-results/` of the checkout it runs from.
Not tried on a real phone or heard by anybody.

### Toasting a marshmallow, in the game (builder, 2026-12-30; branch `marsh-1`, not merged)
No paid call was made; the running game, `data/` and the pets units were not touched. **Format 36** (messages: `toasting` news and
welcome, the word `help-toast`); no saved-format change: what is being toasted is kept only while the world runs.
- **The stick** (the owner's note on the samples): through the far hand, with only a short end beyond it, so nothing lies on the
  feet. **Without hands in front:** four-legged creatures (plan `quad`) carry things on their back, so they hold the stick's end
  in the mouth, as a dog holds a stick, and lay it down to blow on it and eat it, bending down. Both on the sample page ("Hands", "Mouth").
- **When:** from 14:00 into the night (until 2), a sitting by the fire becomes a toasting one time in two; never two in a row
  (a plain sitting or going out between); one outside with a built room now and then goes in to toast (alone, or bringing a
  friend that may go in). No daily limit, nobody needs to watch. Simulated, three creatures with rooms, 13:00 to midnight:
  about 22 an afternoon and evening, two thirds golden, a third with a friend (`world/toasting.test.ts` prints them).
- **Where:** alone at the fire seat it chose; with a friend the two sit side by side in front of the fire, by the door's gap,
  the friend the next place round (`pairSeats` in shared/toasting.ts), so they are seen together.
- **Builder's choices:** golden 60 %, saved 25 %, lost 15 %; a friend in the tree comes over 7 times in 10, one is brought from
  outside half the time; one interrupted (picked up, a scene, answering something) ends it at once.
- Test home: six scenes, "A marshmallow, golden / catches fire, saved / catches fire, lost, with a friend / alone".
- Not tried on a real phone or heard; the side marker was seen for words only.

### Marshmallow fixes (builder, 2026-12-30; branch `marsh-1`, not merged)
- **B32:** with a friend the toaster sat well in front of the fire, and the marshmallow, drawn at its own depth, came out beside its
  face. Now it is put where the camera sees the edge of the flames (at the fire's depth), on the creature's plane, at any seat.
- **I49:** with a friend the two sit across the fire from each other, a little in front (138 and 42 degrees; the door's gap
  stays free); the friend is never behind. Whoever else sits at, or is heading for, either seat moves to a seat at the back,
  and the two seats are kept for them while it is planned and going on. Upright phone, the staged scenes' view (now a little
  less close): both whole, small; the friend's wing tip at the edge.
- **I50:** the bit on its face is a toasted dab (cream with a golden crust and a drip) on the cheek beside the mouth, drawn in
  front of the hand that holds the stick; three seconds after the last bite it looks at it, a pink tongue licks it off, a heart.
- Simulated again (three creatures, 13:00 to midnight): about 31 an afternoon and evening, two thirds golden.
- **I51:** the stick was drawn from the start of a toasting, before the marshmallow, stretched to the distance from the hand to
  where the marshmallow would be, so it looked long and stretched while the hand moved into place. Now each hold has one stick
  drawn at its own length (never stretched), shown only from the moment the marshmallow appears, sliding out along itself from
  behind the creature, and put away at the end or the moment a toast is broken off. The bit on the face stays as built (I50).

### A matching look borrows from the friend (owner, 2026-12-30; branch of the session, not merged)
I52. Each of the two gets something that is plainly the other's, in the other's colours; code refuses a new part in any
other colour. The `swirl` top reads as poop: the creature guide says to use it only where it truly fits. The first pair
was drawn again (one paid draw, $0.22) into `/home/devin/pets-test/redraw-i52/`; it is not in the game until the owner
likes it. A new look now gets up to three changes, not two. A second draw (one paid, $0.23) is in `redraw-i52b/`.
A matching look got a fifth part of its own for what it borrows (format 37). A third draw (one paid, $0.21), in `redraw-i52c/`, gave Rustlewhirl the spout; the owner is fine with the nubs of `redraw-i52b/` as a fallback.

### I52 in the game (owner, 2026-12-30)
For this once the nubs (the spout looked like a hand); the extra slot stays, as it worked better. Merged (format 37) and
restarted; the two looks were replaced in the saved world by a one-off script. The world from before is
`data/copies/replaced-before-match-2026-12-31T00-46-22.sqlite`.

### The pace of the hearts (owner, 2026-12-30)
With you: a day holds 10 points, only for what you do (stroking, brushing, gifts, things bought, marshmallows and so on); a tap,
an open page and being there give nothing. Between creatures: 4 points a day instead of 6, still moving while you are away.
Later: feelings below zero between creatures (`backlog.md`). Built; the table is in `world/README.md`, the why in
`notes/hearts-pace.md`.

### First round on the new panels (builder, 2027-01-01; branch `ui-fix-5`, not merged)
B49 to B54 and I70 to I73, no paid call. Every panel now wears the place you are in, also while it is open, and stands on carved wood in the
old tree: a board for the small ones, a wall of boards for the album. The second looks (`?bubbles=b`, `?top=b`) are gone. Builder's choices: the
bar under a memory stays pale mist, and is wood only for a memory in the tree; the settings are the same wood everywhere. The why: `notes/ui-fix-5.md`.

### The room-opening ceremony, whole (builder, 2027-01-01; branch `ceremony-2`, not merged)
The notice, the waiting, the colour and why, the rooms that exist already, the album; the jingle is C. Format 40. **No paid call was made**, and
nothing is asked without the new word `--paid rooms`, which is not in the service file. The prompt is for the owner to read first:
`mind/PROMPTS.md`, "Why it takes that colour for its room". Builder's choices to confirm: `notes/room-ceremony.md`, "The second slice".
