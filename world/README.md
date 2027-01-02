# world: the server

Decides what happens, where and when, and remembers it. Built by the **world** session (`docs/briefs/world.md`).

**Owns**
- The state of the home: creatures, things, eggs, feelings, the time of day, time away.
- Habits, playing scenes, who is in whose way.
- The saved data in `data/` (not in git): `world.sqlite`, with events that are only ever added; `spending.sqlite`, what the models
  cost; and their copies.
- The web server: `/news`, `/tell`, `/settings`, `/health`, and the files of the page through `tools/serve.ts`.
- `world/dice/`: the pretend model that writes scenes with dice.

**Uses:** the places in `home/places/`, scenes from `mind/`, and finished eggs from `studio/`.

**Must not touch**
- `draw/`, `home/`, `mind/`, `studio/`. It knows nothing about pixels, springs or three.js.
- Only `models.ts` knows of models. Everything else is handed a `Mind`, a `Shelf` of eggs, or nothing, and works all the same.
- **Paid calls only with `--paid`.** Without it no key is read and the code that calls a model is not even loaded.
- Who has said goodbye is never taken out of `world.left`.
- Who is in the egg (`world.nest`) never goes into any news, log or message: the page gets two colours.
- It lets no creature in that does not pass `CreatureFile`: one that nobody has looked at has no place here.
- It listens on the one address it is given, never on all of them.

## How it works

```
  clock, page  ->  server.ts  ->  run.ts: advance(life, until)  ->  news for the page, events for the log
```

Everything under `run.ts` is rules only: no clock, no network, no files. Its dice are part of the saved world, so the same
start and the same touches always give the same week.

| File | What it does |
| --- | --- |
| `state.ts` | Everything the world knows, as plain data, and how a new world begins |
| `life.ts` | The world at work: tells news, notes events, and answers "where is it now?" |
| `run.ts` | Lets time pass: whatever is due next happens next |
| `habits.ts` | A creature's turn: go on with the plan, answer, greet, sleep, or think of something new |
| `pace.ts` | **Staying in the moment:** an idea has a middle (again, settle, move on), some things get only a glance, one lively thing at a time |
| `after.ts` | The afterwards of a big moment: a hatching, a present, a new form, your return |
| `dreams.ts` | What sleepers dream while you look: from the night's look back, or what they had most to do with today |
| `ideas.ts`, `ideas/` | **What they may take into their heads.** The place to read first, and to add to: `ideas/view.ts` (the moment as one creature sees it), then `alone.ts`, `stories.ts`, `together.ts`, `replies.ts`; `steps.ts` holds what several of them share |
| `visitors.ts` | Butterflies, fireflies, a frog, a falling leaf, soap bubbles: who comes by, where it flies, when it lands on somebody |
| `sky.ts` | Rain, snow and gusts of wind now and then, and the snowman that they build in winter. What they make of it unasked is in `ideas.ts` |
| `bonds.ts` | How close everybody is, you included, as points and hearts (the one table); feeling left alone; what is new for you |
| `forms.ts` | **Transformations:** when it is time for a second egg or a matching pair, and how each goes on. Nothing begins without `--paid forms` |
| `aims.ts` | What somebody has in mind when it sets off on a long way: the small thought on the page |
| `wardrobe.ts` | Every form a creature has earned, and what it wears: its own choice, or yours for a day |
| `lives.ts` | A life in a few lines, counted by code, for whoever draws a new form |
| `growth.ts` | Growing up: small steps every night, from your bond and a close friend, and the sign that somebody has grown |
| `baskets.ts` | Things that belong to somebody: made, wrapped, opened, kept, thrown away, wished for. And what is shown off on the shelf |
| `making.ts` | What they can make and what they can wish for, drawn from the forms of `shared/item.ts`. A thing that a scene has named (`words` with `make`) is drawn after its name, or as an odd thing of its own |
| `wants.ts` | A thing out of the shop that somebody asks you for, and its joy when it gets it |
| `shop.ts` | The stall of the snail: what lies on it and when that changes, buying, an egg now and then, and the sparks |
| `goods.ts` | **What the shop can have.** Look at all of it with `node world/tools/goods-page.ts goods.png` |
| `care.ts` | Dirt, washing, and what they think of food. Never a chore: dirt is only to be seen, and nobody gets hungry |
| `enjoy.ts` | Being stroked or brushed: it holds still until your hand is gone, and then goes on where it was |
| `touched.ts` | **Your finger on the scenery:** every page is told, a lamp stays dark, a frog jumps, the nearest one answers |
| `toasting.ts` | **A marshmallow by the fire in the old tree:** from the afternoon into the night a sitting by the fire often becomes one (once a sitting); now and then one goes in to toast, alone or with a friend; the friend sits beside it; the ending; the owner's tap on the flame. Kept only while the world runs |
| `ceremony.ts` | **A room in the old tree is opened**: whose turn it is (`next`), your tap (`openRoom`), everybody comes in and keeps to its place, the room counts as being built until it pops up, its creature goes in and says why. Called off if nobody looks. In the saved world, so it outlives a restart |
| `choosing.ts` | The colour of a room and why, settled ahead: what is offered, what a model (`--paid rooms`) may say, the plain words without one |
| `moment.ts` | **The moment a heart with you fills** (told to the page as `heart`, and what the creature does: looks out at you, hops or dances). `AFTER_THE_MOMENT` is where what a heart brings beyond the moment hooks in (heart 3: the room) |
| `shy.ts` | **Shy of you at 0 to 2 hearts:** how shy (`shyOf`), and what that changes: it keeps back from the front, peeks instead of waving, wriggles free of a grab, scurries off a stroke |
| `looked.ts` | Somebody you have come close to notices, and looks back |
| `echo.ts` | The stone in the cave that says it again: what a scene and a passer-by make of it |
| `upset.ts` | Somebody is jealous, has just fallen out or was left alone: by turns it tries for your eye and sulks |
| `console.ts` | One turns sad: it sits with it a while, and now and then one friend comes over, is gentle with it, and it brightens |
| `names.ts` | The names you give; how each creature says a new one; now and then one asks you for a name |
| `own.ts` | The owner renames a creature or tunes its voice: every record of it, and every kept sentence, gets the change |
| `saying.ts` | The line you say to them, to one or to all: who reacts and how, how many a day, and the scene that hears it (`dice/said.ts`) |
| `words.ts` | What they mutter without a model, and how it is made imperfect |
| `acts.ts` | One step becomes an act: the way there, the times, what changes hands, what the other one does |
| `walk.ts` | Finding the way, around blocks and people |
| `owner.ts` | What your touches mean |
| `scenes.ts` | A situation goes out, a scene comes in and is played, beat by beat. Also when one is asked for, and what "Just before" holds |
| `answers.ts` | Around a question to a model: the thought while it is out, and the answer that is kept until it can be played |
| `eggs.ts` | An egg turns up, rests, and is tapped: everybody comes, it hatches, and they welcome the newcomer |
| `away.ts` | What happens while you are away: when to ask for it, the trace it leaves, and how it is told |
| `farewell.ts` | Saying goodbye: the party at the gate, the way out, and that the others miss it |
| `models.ts` | Pretend or real models, one budget for all of them, the shelf with finished eggs |
| `dice/roll.ts` | Writes scenes with dice |
| `tell.ts` | Events as sentences, for "What happened?" |
| `store.ts`, `door.ts`, `password.ts`, `tailscale.ts`, `server.ts`, `main.ts` | Saving; who may come in; signing in; the owner's own Tailscale devices; the server; starting it |
| `restore.ts` | Putting a copy back |

**Where to begin reading.** Many of these files use each other in a circle, so there is no natural first one. This order works:
1. `state.ts`: what a creature, a thing and the world are. Only data.
2. `life.ts`, then `run.ts`: how news and events are noted, and how time passes (`advance`: whatever is due next happens next).
3. `habits.ts`: what a creature does when its turn comes. It picks an idea.
4. `ideas.ts` and `ideas/view.ts`, then a few ideas in `ideas/alone.ts`: an idea is a list of steps.
5. `acts.ts`, `perform`: one step becomes an act with a way and times. Its comment says in which order it decides.
6. `scenes.ts`: the same steps, written by a model or by dice, played beat by beat.
7. `owner.ts`: what your touches do. After that, whatever you are curious about: `bonds.ts`, `baskets.ts`, `eggs.ts`, `shop.ts`.
`server.ts` and `main.ts` come last: they only add the clock, the network and the saving.

**The pace** (`pace.ts`, the setting `pace.calm`, "How long they stay with what they are doing"). At 0 there is none of this, and everything
is as before.
- When the steps of an idea are done, `staysWith` decides: **again** (the heart of it once more; the list `AGAIN`), **settle** (beside what
  it was busy with, until `plan.till`; `STAYS` says how long), or **move on**. Nothing is hurried: `unhurried` leaves a moment after each step.
- **A glance or a break:** while somebody is busy, a word, a wave or a leaf on the head gets a look, and the plan goes on (`GLANCED`). Your
  hand, being robbed, scared, hugged or given something, an egg, a goodbye and a scene end it.
- **Something to see:** plain standing and looking round lasts only a few seconds. The rest of any stay goes into the verb `busy` (`occupy`):
  playing with a thing, tending it, going over it, watching somebody or something, building a heap, practising. It is broken off like
  anything else and nobody waits for it to end (`actOver`). Playing, tending and going over need something there: with nothing
  at hand it practises instead, also when the thing is taken away in the middle of it (`HANDLES`). `tools/pace.ts` measures plain waiting, and `pace.test.ts` caps it.
- **One centre:** while somebody in that part of the place is at something lively, the others lean to calm ideas, to watching, or to joining in.
- **Afterwards** (`after.ts`, `world.after`): after a hatching everybody stays for some minutes. No scene is asked for, no visitor comes.
- **After a scene** its cast keeps the end of it (`keepsTheEnd` in `scenes.ts`), and the next one is counted from there.
- **Fewer ideas are rolled,** about a third. What should come as often as before weighs more: `OFTENER`. A new idea that is rare and matters
  probably belongs there.
- **What a new idea must be** (every later round): a *glance* (three seconds, in place, ends nothing), an *idea with a middle* (a heart to do
  again and a way to settle) or a *moment* (rare, with an afterwards). `pace.test.ts` must still pass: more choices, never more speed.

**Your finger and your word** (format 20).
- A touch answers at most once, and the same spot only every 20 seconds; the effect is told every time. Busy creatures only glance.
  Lamps light themselves after 2 minutes.
- **Upset, and wanting you** (`upset.ts`; `upset` of `CreatureNow` says why). `jealous`: somebody else is
  stroked. Whoever is doing nothing in particular notices after 4 s, whoever is busy or in a scene after 10 s (it drops it; the scene goes on
  without it); looked at for as long as the stroking goes on; from up to 20 away in the same part of the place; not the sleeping, the carried,
  one in the bath, one taking part in a transformation, nor while an egg opens or somebody says goodbye. From 2 hearts, at most once in 10 minutes each;
  **at 2 it is jealous shyly** (`shyly`, way `peeks`): it stays where it is, peeks over at the one under your hand and sulks by turns, and never
  pushes in, shows off or brings anything (the page keeps its secret looks, no hops). `fell out`: 8 s after a rough shove or a thing got away from it, while you watch that part
  of the place, not at night, at most once an hour each and one at a time. `left alone`: you are back after 20 hours or more, the fondest one
  only; the others greet you gladly. Whoever is comes to the front and goes back and forth: waits (the page has it try for your eye) and
  sulks. Ends with joy at any attention (stroke, brush, tap, present, something to play with, a word, being set down); wears off after 4
  minutes, or when no page of yours has been open and visible for 30 s. A scene leaves such a one out. No bond changes.
- **A line to one:** it turns to you, comes a step nearer, and answers. **To all** (no `to`): everybody awake on your screen
  (`seen` of the word `say`) does something else, the first at once and the others a moment apart. Who is too busy only looks up,
  if that breaks nothing off; `heard` news lets the page show it for all of them. A scene that comes back at once (the made-up
  one) waits `REACTS` (4 s), so that the answer is seen.
- Names (`world.given`) and your line (`world.said`) are private. `newsFor` in `called.ts` keeps `named`, `saying` and `name-wanted`,
  and any words that hold a name (old ones too, `world.everGiven`), from a page that only looks. The log holds that you said
  something and to whom, never the words.
- While `APPROVED.yourWord` is off (`mind/prompts/approved.ts`), no model hears of names, lines or touches, and a line is answered by
  a made-up scene, also with `--paid scenes`.

**Wind** (`wind.ts`): your swipe, and now and then a storm's gust at half strength. Everything in the stretch moves a little:
things shift downwind (light ones farther), who is free is pushed or (small ones) lifted, a heavy bold one only braces, sleepers
stir. `hits` of `gusted` says who, what and when; the move itself is an `act` `pushed` at that moment.

**A thing out of the shop** (`wants.ts`, format 24). Two visits in five to the stall end in asking for one of the things, never the
egg: one wish at a time for every three at home (two at most), and one a day each. The card shows the thing; it says so at most
three times a day, and only while you look; the shop keeps the thing. It holds until the day turns at four, or until the thing is
somebody else's, and then it is forgotten: nothing is lost. Handing it over in either way is a present: it rejoices (`itsWanted`),
the others come and look, and your hearts rise about twice as much as for another present. Asleep, it rejoices on waking. The
sentence for a model is written and switched off (`SHOP_WANT` in `mind/prompts/approved.ts`).

**Out of sight** (`inSight` in `walk.ts`: the same part of the place, at most 6 away). What you do is answered only by those who can see
it: a moved thing is noticed, a present you open is seen by its giver, and a scene is told only what you did in its own part. Whoever
you do it to (its hands, its basket, a word to it) answers wherever it is.

**Room to be seen** (`room.ts`). Whoever moves in goes to one side of those who are there, far enough across that depth alone
never hides anybody; where no such place exists it is as before. While an egg opens nobody comes to stand before it or the
newcomer, and things that lie there are moved aside. Not every way of getting somewhere can ask first (a chase, the wind, two
who each cover a part), so a moment after anybody has moved, `makeRoom` looks again and has the hidden one, or one in
front, take a step aside; whoever is in a scene, answering or being come to stays put. `node world/tools/pace.ts` prints
how often one hides another.

**The shelf** (`ideas/alone.ts`) is theirs to arrange, what you put up included. `swap on the shelf`: one puts something of
its own in the place of what stands there and takes that. `take off the shelf`, seldom and rather when all six places are
taken: it takes a thing down and keeps it, plays with it, gives it to a friend or stands it beside the shelf. `what came
down`: what lies about after standing there (you took it down too) may go up again or into its basket. None of them ever
throws away a thing that has stood there (`theirs` of a thing), though something to eat may still be eaten. What is in
your basket is yours alone.

**The echo stone** (`echo.ts`): whoever in a scene says something close to it gets a fright, those near run off and the
scene goes on where they are; somebody in no scene comes to try it. Once in a scene.

**Consoling** (`console.ts`). A moment after one newly turns sad (`Life.feels` asks for a `low`), and when it is free (not under your hand, in a
scene, upset with you or saying goodbye) and has not done so for `LOW_REST` (6 minutes), it sits with it, sad, for 20 to 30 s (`SITS`), after any
short sad steps of what it was at. In 6 of 10 such times (`COMES`) one friend within 9 m who is free and idle (not giving, taking or playing; not at
0 hearts, not the one it fell out with) stops, looks over and comes (`comfortSteps` of ideas/together.ts: a shy word and sitting near for one it
hardly knows, a pat or hug, a hug and soothing words and maybe a present for a close friend). Once that one is with it and gentle, it brightens
('cheered up': a loving look, a line, a hug, nod or hop, and a glad sit). Never a crowd: whoever already has somebody coming is left out of the
`comfort` idea of the others. Nothing lasting: a comfort counts between the two as before (bonds.ts), and otherwise the sadness passes by itself.

**What is a loss** (`consoled` in `upset.ts`): whoever is given something, or picks something up, is over having lost
something. After a scene only somebody left empty-handed sits sad, and nobody plays with a sad face.

**A new egg grows** for `world.eggHours` (24) before it can be opened; the first three of a home do not. `since` and `about`
of the egg are for the page. An egg that was already in a saved world is left as it is.

**What a page that only looks gets of your line:** nothing. Once a line has been said, it gets no words of any scene or dream,
and a plain name for whatever a scene named (`hush` in `called.ts`).

**Being told the story.** A scene goes to the page as `scene` and `scene-over`, with its line `upto` (the model's; dice and the pretend model
write their own). The line and words said in a sleep are free text: the owner's name in them is held as a sign and filled in only
for their own pages (`called.ts`). "What happened?" tells what the scenes of the last day were about.

**An idea** is a small intention with an end: `study` looks at a thing, sniffs at it, says something and nods. How much a
creature feels like it depends on its mood, its `mind`, its own taste (rolled once and kept), and how long ago it last did
it. After something lively, calm ideas win. One idea at a time is a **running story** that lasts a day or so: collecting
things in one spot, taking a rock for walks, learning to juggle, looking for the best seat, or hiding something.

## The homes in the old tree (`tree.ts`)
- The inside of the old tree is an area of the place (`tree`, far to the right like the cave), joined to the hollow at its
  foot by a portal. `shared/tree.ts` says where the rooms, cushions, fire and door stand; the door stays put and the trunk
  grows backwards from it.
- Every creature has a room from the day it comes, being built; at three hearts with you it is `earned`, and waits for you to
  open it. A goodbye takes the room away. "Set hearts" below three in a test home takes it back to being built.
- **Its opening** (`ceremony.ts`, `docs/notes/room-ceremony.md`): one room at a time is announced (`next` of the tree, `ready` of the
  room; the newly earned first), 12 seconds after its heart at the earliest and 5 minutes after the last opening. Until you tap it is
  still being built, for everybody (`mayGoIn`). `open-room` begins it, if no goodbye, egg or transformation goes on, and those
  wait while it does. It is built at the pop and `opened` as the party begins. If none of your pages shows the tree for 12
  seconds before that, or the server is away for longer, it is called off and waits again.
- **The colour and why** (`choosing.ts`) are settled as soon as it is earned, and kept in `choice`: code offers four wall colours and
  picks the rest; Haiku takes one and says why (`--paid rooms`, mind/room.ts), or code does, in plain words.
- **Rooms from before there were openings** (`waitForOpenings`, as a world is loaded): a built room without `opened` keeps its look
  in `was`, its things keep `room`, and it waits for its own opening; then it has the same look again. Meanwhile presents go on
  into it (`belongsInRoom`), out of sight.
- Once, the hollow is emptied: things there are set down at the foot of the tree, and whoever is in it walks out.
- Who has a built room goes home now and then by day (`treeIdea`), round the fire to its cushion, sits a few minutes and
  comes out. Nobody else gets a way in (`wayTo` refuses it), nothing flies in, and no scene is played inside.
- `go-home`: the owner held it over the door. In it goes, or it is set down outside and looks at the door.
- **What you gave it** (`baskets.ts`): once its room is opened, a present from you (not food) is kept in its room, not its
  basket of four: `in` the creature with `room` (format 31). The first eight stand on its shelf in the order of the things,
  the rest are in its chest. `tendTree` sweeps such things in (`carriesIn`: from before the room, given while it slept, old
  saves). Only it takes one out, from wherever it is ('look into its basket', and in its room); others never take anything
  out of a basket. A present handed over is often carried home at once and put on the shelf (`carriesHome`, reply `gift`).
  You take one back with `keep-thing` (a small "oh" if it is in the tree to see it, nothing otherwise); a goodbye sends
  them all to your basket. A thing earns its present points once in its life (`fond.given` in bonds.ts).
- **Sleeping there** (owner: they choose; about six nights in ten; a sleepy one may sleep outside): each night it rolls once
  (`sleepsAtHome`, HOME_NIGHTS 0.65, so with those that nod off outside a little over six in ten). At bedtime `toBed`
  (habits.ts) takes `bedAtHome`: in through the door, a present in its hands carried home, onto its cushion, asleep. Woken
  in the night at home it sits by the fire or looks out of its window and goes back (`nightInside`); in the morning it
  walks out of the door (`morningOut`). It can be woken by a tap as anywhere.
- Later: giving presents away, the golden stand, the room's look changing.

## Trying it

```
node world/main.ts 8802 192.168.50.92           the server; it prints the owner's link
node world/main.ts 8802 192.168.50.92 --with selvedge --place home/places/corner.json
node world/main.ts 8802 192.168.50.92 --paid scenes    REAL MODELS for scenes and nights; needs the owner's go
node world/main.ts 8802 192.168.50.92 --paid scenes --paid away    also what happens while you are away: at most five calls a day
node world/main.ts 8802 192.168.50.92 --paid scenes --paid eggs    also buys a new egg from Opus when none is in reserve and there is room
node world/main.ts 8802 192.168.50.92 --paid forms     Opus draws new forms for those who live here: as often as the settings say, about 30 to 40 cents each
node world/main.ts 8802 192.168.50.92 --paid rooms     Haiku says why a creature takes the colour of its room: once for each, at most six calls a day
node world/main.ts 8814 --data /tmp/try --practice-forms    the same with a pretend model, for free, in a home of its own
node world/main.ts 8802 192.168.50.92 --paid scenes --paid wishes    also things to wish for, thought up by a model: at most three calls a day
node world/main.ts 8802 192.168.50.92 --also 100.78.201.111      also on a second address of this machine (Tailscale), same port
node world/tools/day.ts                         ten minutes as text
node world/tools/pace.ts [--creatures 10]       how calm it is: how long they stay with things, and what follows a hatching
node world/tools/day.ts --with selvedge --minutes 5 --dice
node world/tools/day.ts --days 1 --alone        a day without you
node world/tools/record.ts FILE --about "..."   saves a piece of life for the page (--moment touch|jealous|fell-out|left-alone|names|said|all|wind|growing|want)
node world/tools/restore.ts                     shows the copies of the world; with a name, puts that one back
```

A saved world always loads: `begin.ts` fills in what it does not know yet, moves it into the newest version of its place
(home/places/), and lets settings that the owner never touched follow the starting values. Not the money: what may be spent changes
only by the owner's hand.

## Starting, copies, and putting one back
- **One server for each `data/`.** The file itself is locked (`openAlone` in `store.ts`), so a second start is refused, and the lock is gone
  with the program, also after a crash. **While the home runs nobody else can read `world.sqlite`:** look into a copy instead.
- **A clock that cannot be right** is refused at the start: the saved world more than an hour in the future, or over 60 days old. The message
  says what to do.
- **The port comes first,** then the missed time, in small pieces. A page that opens meanwhile loads and waits for its welcome.
- **If saving fails,** life goes on, it is tried again, and the status page says so.
- **Copies** (`data/copies/`): `world-DAY` every night, the last 14; `before-…` whenever other code starts on the world, the last 5;
  `replaced-…` whenever a copy was put back, never removed by itself.
- **Off the machine** (`backup.ts`, `tools/backup.ts`): the newest `world-DAY` and what goes with it, encrypted, to the owner's bucket,
  each night. Off until they set it up (`deploy/README.md`). What `fetch` brings back is `copies/fetched-…`, for `restore.ts`.
- **To put one back:** stop the home, `node world/tools/restore.ts` for the list, the same with a name, start the home. Never replace the file by
  hand: its companions (`-wal`, `-shm`) belong to the old one. Money spent, money limits and the owner's link stay as they are.

Whoever is in `data/` stays there: `--with` adds somebody once. To begin anew, start with another `--data` folder.

## Good to know
- **A page nobody sits at** (no touch, no mouse, for an hour) gets a scene every 15 minutes instead of every few, until somebody stirs.
- **A visit gets its own question** (`arrived` in `scenes.ts`): 5 seconds after the owner looks, and the round then counts from there. Because a reload or a
  flick between apps looks like a visit, it asks only if no question went out for 5 minutes (`ARRIVAL_GAP`), and at most 30 times in 24 hours
  (`ARRIVALS_A_DAY`, counted in the saved world). Each is one question to the mind, which has its own tries, backup and money locks.
- **A paid answer is kept** (`answers.ts`) if you have left, or something else is being played. It is played 5 seconds into your next visit, and after 15
  minutes without you, as something that happened while you were away. No new question goes out meanwhile: `mind/` remembers only the last one it
  offered. A restart loses a kept answer.
- **While a question is out** one creature, the one you last did something with or else any, stops with a thought bubble of dots, again every 12 seconds.
- **A new key for the owner:** "Sign out every other browser" in the admin panel (the new key is in `data/owner-key`; the next start prints the
  link), or stop the home, delete `data/owner-key`, start it, and open the new link on each device. Old cookies stop working.
- **The password** (`password.ts`) is a second way in: the owner sets it in the admin panel, and a browser that only looks gets the same cookie with it
  (`/sign-in`, from our own page only). `data/owner-password` holds a salted `scrypt` hash, readable by its user only; deleting the file removes the
  password. Wrong tries are counted per address and all together and make one wait; a restart forgets the counts. Over plain http the password crosses the
  home network readably, as the cookie does; over Tailscale it is encrypted.
  The password may have 4 characters; what protects it is the wait: 10 wrong tries from anywhere are free, then 5 s, 10 s, 20 s ... up to 10 minutes
  between tries, for everybody together (about 160 guesses a day from the home network, as many from one address as from many).
- **Own Tailscale devices** (`tailscale.ts`) are signed in without typing. Only on a plain `GET /home/` (or `/home/index.html`) that arrived on a Tailscale
  address of this machine from a Tailscale peer, with a Host of ours (`door.knows`, also against DNS rebinding), not marked cross-site by the browser, and not
  from an owner already: the daemon is asked (`tailscale status --json` and `whois --json`, 2 s timeout, answers kept 30 s, at most two questions at once) and
  only a peer of the same Tailscale user as this machine, not tagged and not shared in, is given the ordinary owner cookie (`SameSite=Strict`; a word such as
  `/tell` still needs it). Loopback (so `tailscale serve` and Funnel), the home network, headers such as `X-Forwarded-For`, every error: not recognised.
  Switch: `/own-devices` from the admin panel, kept as the file `data/no-own-devices`. "Sign out every other browser" signs recognised devices out only until their
  next visit of the page; to keep one out, switch recognition off or remove it from Tailscale. A device behind a subnet router of the owner's own may be taken for the router.
- **The saved world notes which code saved it,** and code older than that refuses it: then put back a `before-` copy.
- **The link** with the key makes a browser the owner's. Without it one may look, which counts as no attention.
- **When nobody has the page open,** pauses are twelve times longer. That keeps the log short. A day away with three creatures in
  the deep glade is worked out in about two seconds.
- **The world runs a quarter of a second ahead** of the clock, so an act arrives before it begins.
- **`id:` in `/news`** is the number of the news and the name of the page, such as `1234.page-7-ab12cd`. The browser sends
  it back by itself, so a page that lost its connection for a moment stays the same page.
- **Money and pause:** the settings hold for everything together, at once. With no money, a pause or a model that is down,
  habits simply go on. The status page shows only real money.
- **Stopping** waits up to a minute for an answer that is on its way, because it is paid for.
- **While you are away** (three hours or more, by day, until the away days are over) `server.ts` asks `mind.happening` for a bigger
  story. It is played like any scene. Things that lie somewhere else afterwards are its *trace*: habits do not pick them up
  until you have been back for a quarter of an hour. Whoever began the latest story leads you there. "What happened?" tells
  the stories first, for a day.
- **Hearts are points** (`bonds.ts`: the one table is `POINTS_FROM_YOU`, `BETWEEN_THEM`, `YOUR_COSTS`, `PAIR_COSTS`). Everything goes through
  `grow`. With you, in `creature.fond`: nine earned hearts, costing **6, 10, 16, 24, 32, 40, 50, 60, 70** points (308 in all), and a
  golden tenth that points never give (for now only "Set hearts" in a test home does). They **never fall**, and they **fill only while
  you are there** (nothing counts while you are away), and only for something you do. A day holds **10** points and turns at four
  in the morning (`dayOf`).

  | What you do | Points | Counts a day |
  | --- | --- | --- |
  | Stroke it (`pet`) | 2 | 3 |
  | Drag it about (`lift`) | 1 | 2 |
  | Brush it, or a bath | 2 | 1 together |
  | A game it asked for: you throw, or tap its rhythm back | 2 | 2 |
  | Lend it a thing to hold | 1 | 2 |
  | Put out its burning marshmallow | 2 | 1 |
  | Give it a thing (the same thing counts once in its life) | 2 | 1 |
  | Give it a thing bought in the shop | 3 | 1 |
  | Give it food: to its taste 3, otherwise 2 | 3 / 2 | 1 together |
  | What it asked for in the shop, or its wish granted | 4 | 1 together |
  | Turn to it when it was lonely (upset and missed-you are not hooked up yet) | 2 | 1 |
  | Open a present it made, or take what it brought | 2 | 1 |
  | Answer its question | 2 | 1 |
  | Name a thing it made | 1 | 1 |
  | Say something to it | 1 | 1 |
  | Zoom in on it, or follow it (also by "Sit back", once you press it) | 1 | 2 |

  A tap, a thing dragged near it, pestering, an open page and being at its hatching or transformation give nothing. An ordinary
  day is about 6 points; full days bring the ninth heart on day 31 at the earliest (`hearts.test.ts`).
  Between two creatures: **one number** in `world.pairs` (key: the two ids, sorted), five hearts costing 8, 16, 28, 44, 60. It gains at
  most 4 a day (rolled once for how well the two get on: 3 to 5), each deed counting twice a day (sitting and meeting once), and
  falls by a taking (-3) or a shove (-2), once a day each, never by more than one whole heart in a day. Raises: play, chase, dance +2,
  a present +3, a hug or comfort +2, making up (`sorry`) +4, side by side +1. Everything else reads closeness as a **share of the
  top** (`bondOf`: hearts / 9 with you, hearts / 5 between two). An old saved world is read once (`carryHearts`): everybody keeps the
  hearts shown before (a half is a part-filled heart), the two numbers of a pair become the middle of both.
  Being away never lowers anything: it raises `longing`, which a few strokes, a present or a game take away again.
- **"Set hearts"** (any creature, 0 to 10) is in the admin panel of a test home only: `node world/main.ts 8899 --test-hearts --data /tmp/hearts-test`
  (own port, own data folder that is not called `data`, nothing `--paid`; main.ts refuses otherwise). The running game never has it.
- **The moment a heart fills** (`moment.ts`): `newHeart` (bonds.ts) queues a `heart` later; only while you are there, otherwise it waits (not counted
  as reached) for your next touch. The page gets news `heart`; the creature gets a plan `MOMENT` if it is free (not carried, asleep, stroked, upset,
  in a scene). Small for every heart, bigger for 3, 6, 9 and 10 (`BIG_HEARTS`). **Hook for heart 3's room:** `AFTER_THE_MOMENT[3]` (server) and
  `AFTER_BURST[3]` (page, `home/heart-moment.ts`). "Try a heart" in a test home (`try-heart`) plays any of them with no point earned.
- **Shy** (`shy.ts`; the numbers are `SHYNESS`): 0 hearts shyness 1, 1 heart 0.65, 2 hearts 0.35, from 3 none. It never stops a deed or its points. At **0** it
  watches from behind a bush ('watches from behind') and takes up the others' ideas a quarter as often; at **1** it plays with them, keeps back from the
  front (`front` takes a `shy` share), peeks instead of waving, and scurries off a stroke or a grab (the stroke counts); at **2** it holds still for a
  stroke and leans in, scurries off pleased when your hand goes, stays close for the moment of its heart; picked up it still wriggles free (answer `no`).
  At 2 it can be jealous only shyly (see upset.ts). **From 3:** it can be carried, can be jealous the bold way, comes to the front and waves when you arrive (also after a short absence), and greets you when it has missed you.
  Not yet: food taken from your hand at 2, drifting nearer while you stroke somebody else, hiding for a minute after a grab; the brush does not make it shy.
- **Hearts 4 to 8** (`you.ts`, `questions.ts`; the idea tables in `ideas/you.ts`, which only `ideas.ts` may import). **4:** it brings a thing
  to the front, drops it, "throw it!"; throw it (drag it away, or fling it: wherever it is let go of, even by somebody, it is a throw) and it fetches it back, three times, and then stops asking ('throw it for me', `thrown`); it shows
  you what it holds more often. **5:** it makes you things more often, and asks you questions (29 written by hand: things, food, places and
  deeds as signs, who is silly, who you like most), at most one a day and on about 6 days in 10 (`ASKS_ON`), never while your hand is on another or another
  asks; the act carries `asks` and the page shows the pictures; your tap is the word `answer` (2 points, shares a day's count with opening a
  present). It keeps an answer a day and mixes it up half the time ('tries to remember': it is seen trying, says its guess, and asks "right?";
  being put right delights it). **7:** the last 8 answers for good, right ('remembers you', 'tells about you'); what it makes for you leans
  to a thing you like (a drawing of it); `together.each.knows` lists them for the card. **8:** first at the front when you come back (the
  others 3.4 to 4.4 s later); back after an hour or more (`BRINGS_AFTER`) it springs up, even from its long sleep, and runs to the middle of
  the front with something it holds or makes on the spot (`madeFor`), says it waited, sets it down before you and looks up; nobody else takes
  it for two hours, and taking it into your basket makes it glad (`tookIt`). Around your usual hour (3 of your last 14 visits within the
  hour, `owner.hours`) it waits there ('waits for you'). **The rhythm game** (`rhythm.ts`, format 35): it hops a rhythm, one act with
  `beats`, and waits for your taps (`rhythm` of the creature; the word `rhythm`); `matches` forgives any pace and about a third of the
  shortest gap; three rhythms a game, four misses or 55 s untapped and it says "later", no harm. Its moment at 8 introduces it; then
  now and then while you watch (rest 150 minutes, one game in the home at a time, 45 minutes apart). Moment hooks 4, 5, 7, 8.
- **Heart 9, its thoughts** (`mind.ts`; format 32, `shared/mind.ts`): for each one at nine hearts one thought, read from its real
  state, most pressing first (the end of its ninth moment: you; held or stroked: you; jealous; cross; missed you; the thing to throw;
  low; what it does or sets out for, through `aimFrom` in `aims.ts`; its wish; a shop want; longing; sleepy; otherwise you), and
  whom it is cross with besides. `Minds` (in the server, four times a second) tells `mind` news when one changes, holding a calm
  one at least `HOLD` (4 s). Owner pages only (`called.ts`); not kept, not in the album. Asleep it has none. Talking: not built
  (`docs/reviews/2026-12-30-talking.md`).
- **Heart 9, talking** (`talk.ts`; format 34, `shared/talk.ts`): the word `talk` from its card; it thinks ("hmm…") while
  `mind/talk.ts` asks Haiku (`--paid talk`; a test home's pretend model otherwise), then answers in bubbles. Code cuts past 18 words,
  strips written actions, marks made-up lines ("i tink"), keeps checked facts (twelve), 1000 lines a day, "tired" when out of money.
  Owner's pages only (`called.ts`); a looker sees it talk without words (`yours` of a step).
- **Heart 6, the first transformation** (`forms.ts`): ordered when the sixth heart is half full (`SIXTH_SOON`), drawn and looked at, then it
  waits (`sixth`, `waiting`) until the heart fills; the moment goes on into the wrapping up, the others gather round the egg, it can be tapped
  after 20 s, they dance round it. Only with a tailor (`--paid forms`, or `--practice-forms` in a test home); a look that came to nothing is
  ordered again 3 days later, 3 times at most. Chance second eggs only after this one. **The wardrobe** (`wardrobe.ts`): it changes when it
  likes, at most once a day (on half the days, at a moment by day), a new look worn 2 days first; your choice holds a day.
- **Brought together by hand:** `held-over` makes the one below stop and look up; `drop` with `onto` starts what stands under
  'brought together' in the replies of `ideas.ts`, by how close they are.
- **Growing up** (`growth.ts`) is on unless the owner switches `world.growing` off. Once a night, each creature that something was done with
  changes a little. `growth.born` is the record it hatched with and never changes; what it is now is always worked out from that and a few
  numbers, so switching it off shows everybody as they hatched, and on again as far as they were. It reads `creature.past`, which counts for good
  what was done to it and by whom (`owner pet`, `beware hug`), and the hours you watched (`watched`).
- **A grown record was not looked at** by anybody before it is shown. That is why growing may only touch what cannot hide a face. Looked at in
  stills (2026-12-26): where head and body are one (`blob`, `float`), anything at the neck lies across the face and a large cap comes down over
  the brows, so such a creature gets only a sprout, a flower or a tuft. A new thing to wear is added to those lists only after stills.
- **The sign:** once something can be seen or said (`shared/grown.ts`), and at most every five nights unless there is something new on, an entry
  `grew` goes into what is new, with the record the owner last saw and the one of now. It stays until it is looked at.
- **A form is finished before anything of it can be seen.** `tendForms` hands an order to the tailor (`studio/tailor.ts`); only when that comes back
  with a drawing that was looked at does the creature begin to wrap itself up. So nobody in the home ever waits for a model.
- **Nothing of it begins unless the owner is really there** (`canBegin` in `forms.ts`): `owner.active` comes from the page, which knows when something was last
  touched. When they are in their places, `announce` tells of it (`world.ceremony`), `AHEAD` before it begins; `callOff` takes that back.
- **Two that whirl** (`c.whirls`) are left alone like somebody in its egg: `hatching` in `life.ts` answers for both. The server only gives the three times; the
  drawing (`draw/things/whirl.ts`) and the music (`home/music.ts`) keep to them.
- **A long trial** has to throw the news away now and then (`life.news = []`), as the server does. A week of them fills hundreds of megabytes.
- **While somebody is in its second egg** it is in `world.forms.wrapped` and not in `world.creatures`, so nothing can happen to it. Count those at
  home with `atHome` (`eggs.ts`). It goes on without `--paid forms` too: an egg that is there always hatches.
- **What it looks like** is always worked out by `wornRecord` (`wardrobe.ts`): the original with growing up on it, or another form exactly as it was
  looked at, with only the numbers of growing. Ask `originalOf` for how it hatched, never `record`.
- **A thing** lies somewhere (`at`), is held (`heldBy`) or is in a basket (`in`: a creature, `OWNER`, or `DREAM` if it is only wished for).
  What a creature puts down at the point of the kind `gifts` is wrapped and is yours. What is in it never goes into any news:
  `thingNow` sends the paper instead.
- **What they call the owner** (`settings.world.callsYou`) is private. Lines with it are `NAMED` in `words.ts`, for topics meant for the owner.
  In what is said only a sign stands for it; `called.ts` fills it in when news are written, for the owner's own pages alone, and
  "you" for everybody else. Any new text that could hold it has to go through there. Never log it.
- **Not too much:** a creature makes one or two things a day (`mayMakeToday` in `baskets.ts`), whether a habit, a scene or a wish of its own asks; a
  refused `make` is left out like any beat that cannot happen. A drawing only after `BETWEEN_DRAWINGS` other things, else it becomes a small thing.
  `node world/tools/made.ts` counts it over two weeks.
- **What is made** is chosen by `notLately` in `making.ts`: rather something that is not in `world.madeLately`. The place to add to is
  `SMALL`, `VIEWS` and `WISHES` there. Look at every new thing before it goes in.
- **A granted wish** is a wrapped thing that is `for` the wisher (`arrive` in `baskets.ts`, `itsPresent` in `ideas.ts`). `isYours` tells the
  presents for the owner from those. No scene begins until it is open.
- **Whoever plays in a scene is left alone** by the habits of the others. Before, a "hello" could make it drop what the story was about.
- **A goodbye** goes on by itself (`farewell.ts`) and finds its end whatever you do meanwhile. The party is a scene written by
  code, with `from: owner`, so that `mind/` does not take it for one of its own. `/left` is the list for `home/left/`.
- **Eggs are bought** only if there will be room: the egg in the nest has the next free place.
- **Eggs:** finished ones are found in `data/studio/`, read at most once a minute. The nightly copy takes that folder along.
- **The shop** is there if the place has a `counter`. What is for sale are things `in` SHOP, with a `slot`. It has dice of its own (`shop.luck`), so it
  changes nothing in what the creatures do. The egg comes from the finished ones on the shelf; who is in it stays in `shop.egg`, and the nest comes
  first, and it leaves that one alone while it has another. With a shop one finished egg is kept spare for it, also while the home is full (`--paid eggs`).
  What a model has thought up lies in `shop.dream` until the next morning: one of the three calls a day of `--paid wishes`, when nobody needs it.
- **Sparks:** `glow` grows while somebody is content (more if fond of you, clean and watched), and from 1 on one is left behind when an idea is
  over. At most eight lie about. With `world.sparks` off nothing grows, everything is free, and what there was is kept.
- **Dirt** (`creature.dirt`) goes to the page in steps, as `dirt` of `CreatureNow`. Nothing else may read it, except for the sparks and the bath. Made clean
  by you, nothing sticks for six hours (`cleanUntil`, `STAYS_CLEAN`).
- **Lent or given** (`hand` of a thing): what you drag onto somebody is played with and set down again, and never put into a basket or
  given away. What you "give to" somebody ends up in its basket wherever it would set it down; a full basket sets another thing down for it.
- **A bath** is a plan (`bathTime` in `ideas.ts`) that is seen through like an opened present. `eat` is a verb that no model is told of (`own` in `shared/verbs.ts`).
- **Water** (a patch with `water`): `findPath` leads through it only for whoever wants to go in or out, and `dry` in `walk.ts` keeps
  things off it. Whoever has nothing more to do there climbs out.
- **Areas** (glade and cave): `around(place, x)` in `walk.ts` is the part of the place somebody is in, as a place of its own. A creature sees only
  what is there; ideas that lead further are `through the ring`, `come along`, and carrying something somewhere. `findPath` goes through the
  portal. A scene is written for one area: the one you look at (`world.owner.area`), or else where most of them are; while a model writes it,
  nobody walks out (`life.asking`). If nobody is where you look, no scene is asked for.
- **While an egg opens** (`world.opening`) no scene is asked for or begun, and one that is being played is broken off. A scene that
  was already on its way from a model is then lost.
- **Scenes from a model** come in through `life.onScene` and `startScene`. The answer may take its time: it is read again
  against the moment in which it arrives.
- Two creatures keep out of each other's way at all times. With three, a chase may in rare cases brush past somebody.

## See it again (`album.ts`)

While the world runs, the album listens to the news (`life.watch`). When something worth seeing again happens it keeps how
things stood and the news that followed, which the page plays like a recording. Kept: every scene, an egg that opens, two
who whirl, a goodbye, a quarrel made up, a first time (a verb, for each creature), and now and then two doing something
together, so that a quiet day has something too. It only reads the world, and no fault in it can stop the game.

- **Five of a day** (`album-choose.ts`, no model): the big moments first, then a first time, a quarrel made up, and the
  best scenes with different creatures in them. A day turns at four in the morning. While a day runs, all of it is held,
  and at its end all of it is weighed together: the best five stay, and go after five days. "Keep" makes one stay for good
  (at most 200); a kept one is not one of the five.
- **Away** is when no page of yours is open and visible, on any device; a page left open on a screen counts as there.
  Back after an hour or more, there is something new from that time, shown beside the day's five if it is not one of them,
  until you are away that long again. If nothing big happened, it is the best little thing seen (`small`): two doing
  something together, else somebody doing something lively or with a thing, else anything anybody did; one is held for
  each day of a long absence. If nothing stirred at all, it is a quiet picture of how things were.
- **Where:** `data/moments.sqlite`, a file of its own, copied beside the nightly copy of the world. `restore.ts` does not
  touch it. About 10 KB for a moment: some 400 KB while a busy day runs, about half a MB for the whole window.
- **Old ones after a format change:** each is read with `mend`, which drops what the game no longer knows. If its
  beginning cannot be read, the page says so. When a field is renamed, an old moment loses it; convert it in `play` if
  that would matter.
- **Not built:** creatures dreaming of a kept moment.

## The "To do" page

`/todo` (`todo.ts`, the page is `home/todo/`), for the owner alone. `GET` reads `docs/fixes.md` and `docs/backlog.md` of the
checkout the server runs from, each time, so an edit shows without a restart; a file or part that cannot be read is named
on the page. `POST` adds a bug, an idea, "works" or "still broken" to `data/inbox.jsonl`, one JSON object a line (at most
10 a minute, 500 characters each, 1 MB in all). The server never writes the docs. What the owner typed is in that file
only: not in git, a log, an event or a prompt. Whoever takes it into the lists appends `{"kind":"taken","upto":"…"}` (the
`fixes` skill).

The lists are read by their `## ` headings and column names (`Id`, `P`, `State`, `What…`): rename one, and the page says so.
