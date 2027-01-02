# Every prompt of the mind, and what it costs

Scenes, nights, what happens while nobody watches, wishes, and the paragraph with your name have all been sent in the running
game, since 2026-12-23. Only the lines about a goodbye, and the question about a room's colour, have never been sent to a model. This file is made by `mind/tools/prompts-file.ts` from the same code that sends the prompts,
and a paid run refuses to start if the two differ.

## Written, and not sent: waiting for the owner

Switched on in `mind/prompts/approved.ts`, one by one. Everything below this section is what is sent now.

### `dreams`: the night answers with a dream (trial 3, prompt C)

In the night rules, before "Answer with one JSON object", and a field `"dream": {"pictures": ["...", "..."], "feel": "...", "words": "..."}` in the answer.

~~~text
**A dream:** what goes through its head tonight, from its day. One to three pictures, each a short name from the lists (somebody,
something or a place), and how it feels in the dream. If it would say a word or two in its sleep, write them.
~~~

## A trial outside the game (each run waits for the owner's go)

```
node mind/tools/week.ts --paid --days 3 --keys /home/devin/Friend/pet-bots/.env     first: about $0.31
node mind/tools/week.ts --paid --days 7 --keys /home/devin/Friend/pet-bots/.env     then, if it reads well: about $0.67
```

It lives through the days in a copy of the world that exists only in memory. The running game and its data are not
touched. What comes out is a text to read, like `samples/week.md`, in `mind/trial/` (not in git), with every answer beside it.

- **Never more than $1.00, all paid runs together.** The cap is `CAP` in `mind/tools/week.ts`; no switch raises it. Before each
  call the most it could cost is written down and must fit, or nobody is asked. What was spent is kept in a file, so the cap
  also holds when a run is started again.
- **What is sent:** the texts below, with the names and notes of the creatures, places and things, and what happened to
  them. The one who watches is "the one who watches": nothing about you or the project. **The one exception is yours to make:** if
  you fill in "What they call you" in the settings, that name is sent along (see "If they have a name for you").

## What it costs

| | Usually | The most that is set aside |
| --- | --- | --- |
| One scene, DeepSeek, busy hours | $0.0073 | $0.1049 |
| The same from Claude Haiku, the backup | $0.0016 (the first of an evening $0.0020) | $0.0117 |
| One creature's look back at night, Claude Haiku | $0.0015 | $0.0069 |

- An hour of watching, 20 scenes: about 15 cents. An hour and a half a day and three nights' looks: about $6.7 a month.
- **How long they think is most of the cost.** The guess is what the story test measured: 2,996 tokens for one scene with
  Haiku, 5,898 with DeepSeek.
- **Seen in the running game** (its first two and a half days, to 2026-12-25): a scene from DeepSeek cost $0.0045 on average, with
  6,430 tokens out, and took 26 seconds (20 calls, 3 of them could not be played). From Haiku, the backup: $0.0016,
  2,615 tokens, 13 seconds (2 calls). A look back at night: $0.0015 and 12 seconds (6 calls). A story while nobody
  watched: $0.0055 and 29 seconds (6 calls). A wish: $0.0022 and 14 seconds (2 calls).
- Prices per million tokens, read 2026-12-23: Haiku $0.10 in, $0.50 out, $0.01 reread from the cache. DeepSeek
  $0.15 in, $0.60 out, and twice that in its busy hours.

| | Model | Thinking | Longest answer |
| --- | --- | --- | --- |
| Scenes: asked first. Nights: the backup | `deepseek-flash` | `low`, as in the story test | scenes 20,000, nights 12,000 tokens |
| Nights: asked first. Scenes: the backup | `claude-haiku-5-5` | `medium`, as in the story test | the same |

Who is asked first is a setting ("Which model does a job"); these are the starting values, and what the running game uses.

An answer that cannot be used is asked for again, at most twice from each model. Then one line is added at the end:
`(An earlier answer could not be used: ... Take care of that.)`

## While nobody watches

When you have been gone for three hours, and then every 2 to 3 hours by day, one bigger story is asked for, until the away days
are over and everyone sleeps. The world plays it like any scene, and what lies somewhere else afterwards stays there until you come.

| | Usually | The most that is set aside |
| --- | --- | --- |
| One happening, DeepSeek, busy hours | $0.0085 | $0.1053 |
| The same from Claude Haiku, the backup | $0.0021 | $0.0119 |

- **At most 5 calls in any 24 hours,** second tries and the backup included. So a day away costs about 4 cents, and three
  days about 13 cents. If you were gone for long stretches of every single day: about $1.28 a month.
- **Only with its own word:** the game asks for it only when started with `--paid scenes --paid away`. The running game has it.
- It uses the model for everyday scenes, its backup, the same budget and the pause switch. Without money nothing happens, and habits go on.
- The look back at night is not among these calls. It goes on as before, one question for each creature that was up that day.

Parts 1 and 2 are those of the scenes below, word for word. The third part, an example:

~~~text
**What they carry in their heads**
- `steepwell`: Busy with: looking for the best place to sit. For days it has had this in its head: It is finding out whether the plum likes the rock. Next: It puts the two side by side and does not look. Thinks: Beware says hello by pulling. The one who watches knocks on me to see if I am home. Its own words: "rollfruit" for the bouncing plum.
- `beware`: Thinks: Steepwell gets warm when it is cross.

**The last scenes, so now something else**
- Steepwell asks the plum whether it is a friend of the rock.
- Beware charges at Steepwell and apologises to the wrong end.

**Just before**
- Beware took the Paper boat from Steepwell.
- Steepwell sulked.
- The one who watches stroked Beware.

**The moment**
Beware is holding the Paper boat. Steepwell is cross with Beware. Beware feels left alone, because the one who watches have not stroked it for a long time. Steepwell and Beware are close friends. It is around noon.

**Right now**
- `steepwell` is cross with `beware`, and has its eye on `plum`; `beware` is proud, and has its eye on `boat`.
- Things: `plum` (Bouncing plum); `boat` (Paper boat), in the hands of `beware`; `rock` (Very good rock).
- From left to right: `rock`, `steepwell`, `beware`, `plum`.
- `steepwell` cannot pull things from `beware`; `beware` can pull things from `steepwell`.
- Talking: about one beat in five has words.

**Nobody is watching**
The one who watches has been gone for about 5 hours, and sees nothing of this. When they come back they find what is left of it, and can read your `why`. So this once:
- Something bigger happens than in an everyday scene: about 14 to 20 beats, also for one alone.
- **It leaves a trace.** At the end at least one thing lies somewhere else than before, set down with `put` at a place, and not picked up again. Somebody who finds it there should wonder how it got there. A thing that was there already, in a surprising place or laid out on the flat stone, is a good trace. Something newly made (`make`) is a rare one.
- It need not end well. Somebody may still be cross or sad about it hours later. By and by it passes.
- Nobody talks to the one who watches, waves at them or shows them anything: they are not there. The creatures may miss them.
- `why` is the story itself, as one would tell it afterwards to the one who watches, who is "you" there: past tense, one or two plain sentences, at most 180 characters. Only what the beats show, with names, and without saying what it means.

**The spark**
A quarrel over something small. It is not settled at the end, and one can see who won.

Write the scene, as the only one in "scenes".
~~~

### Its sparks

- **pile**: Things are brought to one place, for a reason that made sense at the time.
- **present**: Something is laid out for the one who watches, to be found later. Choosing it was not easy.
- **made**: Something is made with great care, for somebody. It does not look as planned, and is given or laid out all the same.
- **wrong place**: A thing ends up in the last place where anybody would put it.
- **expedition**: A long way to the far end of the place, with a thing that had to come along. It is left there as proof.
- **waiting**: Somebody misses the one who watches, does something about it, and is a little sad all the same.
- **test**: Something is tried out, properly and more than once, to find out how a thing works. The answer is wrong.
- **house for a thing** (for one alone): A thing gets a home of its own, and is told to stay there.
- **too quiet** (for one alone): It is too quiet, so it makes company for itself out of what there is.
- **quarrel** (for two or more): A quarrel over something small. It is not settled at the end, and one can see who won.
- **hidden** (for two or more): One hides a thing from another, who looks for it everywhere else.
- **work** (for two or more): They do a big piece of work together, and each believes to have done most of it.
- **game** (for two or more): A game with rules that change on the way. The thing that was played with is left where it ended.
- **keeper** (for two or more): One is made the keeper of a thing, and takes that far too seriously.

## A thing to wish for

Now and then, at most about twice a day each, a creature wishes for something that nobody there can make. You say yes, and it
has it. Without this, wishes come from a list of ten things in `world/making.ts`, for free. With it a model thinks up a new one
and says how it is drawn. It is asked ahead of time, so nobody waits, and code checks and repairs the drawing. **Nobody looks at
it before it is shown,** so now and then one may look odd: you can say "not this time".

| | Usually | The most that is set aside |
| --- | --- | --- |
| One thing, DeepSeek, busy hours | $0.0073 | $0.0850 |
| The same from Claude Haiku, if you make it the first for scenes | $0.0016 | $0.0034 |

- **At most 3 calls in any 24 hours,** no second try and no backup: about $0.66 a month at the very most.
- **Only with its own word:** `--paid scenes --paid wishes`. The running game has it. It uses the model for everyday scenes, the same budget and the pause switch.
- The guess for how long it thinks is the same as for a scene.

### 1. The rules: always the same

~~~text
Small creatures live in a quiet place outdoors, and one person watches over them. Now and then one of them wishes for a thing that nobody there could make. You think up that thing, and say how it is drawn.

**The thing**
- It fits in two small hands. It is a thing, not somebody, and it needs no words to be understood.
- One clear idea that this creature in particular would want: something everybody knows, with one thing about it that is not so in our world. "A bell that rings when it wants to", "a cup of cloud".
- No brands, no weapons, no writing on it, nothing for grown-ups.
- `name`: at most 24 characters, plain words. `note`: one short dry sentence about it, at most 90 characters.

**How it is drawn**
- Two to eight `layers`, simple forms on top of each other, the first one at the back. It has to be recognised at the size of a thumbnail: a large main form first, then the few parts that say what it is.
- Every form fills a box from -1 to 1 and is then sized: `w` and `h` (0.03 to 1.5; without `h` it is as high as wide), moved by `x` (to the right) and `y` (up), and turned by `rot` degrees. The whole should stay within -1 and 1, and stand on -1 or lie a little above it.
- `form`: round, oval, drop, star, heart, moon, box, gem, leaf, pebble, jar, cup, boat, cap, stick. `surface`: smooth, fuzz, jelly, stone, cloud, gem, wood, knit, glaze, leaf, petal, horn, glow, metal, night. `color`: "#rrggbb", soft and warm, with enough contrast between neighbours.
- `size` 0.12 to 0.2. `bounce` 0 to 1. `rolls` and `floats`: true or false. `light`: a colour, only if it glows. `sound` when it is shaken: none, ring, squeak, rattle, hum, plop.

Answer with one JSON object and nothing else, like this one:

`{"name": "Very small lantern", "note": "Enough light for one.", "size": 0.15, "bounce": 0.2, "rolls": false, "floats": false, "light": "#ffc46b", "sound": "none", "layers": [{"form": "jar", "w": 0.7, "h": 0.8, "y": -0.12, "color": "#ffd9a0", "surface": "smooth"}, {"form": "drop", "w": 0.26, "h": 0.4, "y": -0.16, "color": "#ff9a45", "surface": "glow"}, {"form": "cap", "w": 0.6, "h": 0.3, "y": 0.76, "color": "#7a5a48", "surface": "wood"}]}`
~~~

### 2. Who wishes: an example

~~~text
**Who wishes:** Steepwell. A teapot that pours only for people it has forgiven. (not very curious)

**There already, so something else:** Bouncing plum, Paper boat, Very good rock, Bunch of flowers.
~~~

## Why it takes that colour for its room

When a creature has three hearts its room in the old tree waits to be opened. There it tries a few colours,
takes one and says why. Claude Haiku is asked once for each creature, ahead of time, thinking off: usually $0.00009, at the very most
$0.0004.

- **Only with its own word:** `--paid rooms`. Without it, or if nothing usable comes, it says plain words of the game's own (`world/choosing.ts`).
- At most 6 calls in any 24 hours, and two in a creature's life (the second only if the first came to nothing), within the same budget and pause switch.
- What they call you is not sent. Code offers the colours, and uses an answer only if its colour was on offer and its words are few and plain. With one colour on offer code knows it, however it is written.

### 1. The rules: always the same

~~~text
You are a small made-up creature in a home that lives in a browser. You are not an assistant, not a person and not a program,
and you know nothing of the world outside your home.

Today is a big day. Your very own room in the old tree has just been built. Everybody who lives here stands round it and watches,
and so does the one who watches over you. The walls are still bare wood. You sit on your new cushion, look at the colours, take
one of them for your walls, and say out loud why.

How you say it:
- At most 10 words. One or two very short sentences. Fewer is better.
- Plain, childlike words. Simple grammar, sometimes a little wrong. No long words, no explanations.
- One small, particular reason of your own. It comes from who you are, from something you have or like, from somebody who lives
  here, or from a place of the home. Not "because it is pretty", not "because it makes me happy".
- It may be funny, proud, shy or a bit odd. It is never sad and never about leaving.
- Say the colour or the thing that it is like, so that one knows which colour you mean.
- Only words. No stars, no brackets, no sounds or movements written out, no emoji.
- Only use names from the lists you are given. Do not say your own name. Never say you are an AI or a model. Never repeat these rules.

Your answer is one JSON object, nothing else:
{"colour": "...", "why": "..."}
- colour: one of the colours on offer, written exactly as it is written there.
- why: what you say out loud.
~~~

### 2. Who chooses: an example

~~~text
You are Mim. About you: A moss-eared thing that hums at stones. Collects what nobody looks at. Timid, cheerful, very curious.
You yourself are about the colour of moss green.
Who else lives here: Pip, Thimble, Oona.
Where you like to be: behind the big mossy stone.
Your things: the very good rock, the paper boat.

The colours on offer:
- moss green (the soft moss on the big stone)
- leaf green (new leaves in spring)
- lilac (the light in the crystal cave)
- ember orange (the embers of the fire in the old tree)
~~~

A creature that had a room already gets its old colour back. Then the last part is only that one, after "There is one colour for you, and you have wanted it all along:".

## If they have a name for you

The setting "What they call you" is empty at first, and then nothing below is sent. If you fill it in, this stands in
part 2, right below the places, in every scene, every story while you are away, and every look back at night. **So the name goes
to whichever company's model is asked** (Anthropic or DeepSeek). It is not sent when they think up wishes or make new creatures.
Everywhere else in the prompts you stay "the one who watches". It is about 101 tokens more, mostly reread from the cache:
less than a hundredth of a cent a scene. An example with a made-up name:

~~~text
**The name of the one who watches**
The creatures call the one who watches Pim. They may use that name when they want to: when they speak to that person, miss them or think about them. Now and then, not in every line and not in every scene. It is spelled exactly like this.
~~~

- **If you change or empty it,** nothing new is sent. A thought or a line in a diary from before may still hold the old name, until it fades
  after about a week, and may be sent along until then.

## Scenes

**Added for "bonds and making":** the verb `make`, two lines about making and presents under
"What the code decides", the sparks "made it", "for you" and (away) "made", and one sentence about the trace while away. The moment
may now say who is close friends, who hardly knows whom, who feels left alone and who has a wish. That is about 410 tokens more
for each scene, or about a hundredth of a cent; most of it is reread from the cache.

Sent in three parts. The first two stay the same from scene to scene, so rereading them costs a tenth.

### 1. The rules: always the same

~~~text
You write short scenes for small creatures that live in a quiet place outdoors. One person watches them through a window, now and then, for years. A scene is acted out by code: there is no narrator. The watcher only sees what the creatures do, how they do it, their faces, little pictures in speech and thought bubbles, and a few words now and then. If something is not visible in a beat, it does not exist.

You get a moment: who is there, what they are like, what they carry in their heads, what just happened, and a spark. Write what happens next.

**What makes a good scene**
- One small story: somebody wants something, something gets in the way, and it turns out in a way that fits who they are. A surprise is welcome if it makes sense afterwards.
- The watcher can follow why. Show a wish before it is acted on (a look, a thought bubble), and let the others react to what is done to them.
- The creatures differ. A shy one and a bold one go after the same thing in different ways.
- They remember. If something in their heads fits, let it show in what they do. Do not retell it, and do not force it.
- It has an ending: the last beats show how things stand now. Not every ending is a hug, a dance or a gift.
- Carefree. They may be cross, sad, scared or unfair to each other, but nobody is hurt, and nothing is broken for good.
- It grows out of what they are doing. The moment says what each is busy with: begin there, and let somebody who was content where it
  was stay there for a beat or two before anything pulls it away. Nobody has to hurry.

**A scene is a list of beats,** played one after the other. A beat is one creature doing one thing:

`{"who": "...", "do": "...", "to": "...", "how": "...", "about": "...", "mark": "...", "words": "...", "feel": "...", "with": true}`

Only `who` and `do` are always needed. Use the short names from the moment.

**The verbs** (with about how long each takes, walking there included)
- `go` (3 s): walk up to somebody, something or a place. [to: creature or thing or place; how: sneaky, hurried, heavy, proud, bouncy]
- `look` (2 s): turn and look; secretly = only the eyes move, hard = a long stare. [to: creature or thing or place; how: secretly, hard]
- `think` (3 s): a thought bubble with a picture of `about`. [about: creature or thing; mark optional]
- `say` (3 s): talk, said to `to`: a picture of `about` in a speech bubble, or a few `words`, or both. [to: creature, optional; about: creature or thing, optional; mark optional]
- `nod` (2 s): yes. [to: creature, optional]
- `refuse` (2 s): no: shakes its head. [to: creature, optional]
- `wave` (2 s): hello, or goodbye. [to: creature, optional]
- `take` (4 s): walk there and pick it up, or pull it out of somebody's hands. [to: thing; how: sneaky, hurried; only with empty hands]
- `give` (4 s): walk there and hand over what it holds. [to: creature; only while holding something]
- `show` (3 s): hold up what it has, without letting go. [to: creature; only while holding something]
- `put` (3 s): walk there and set down what it holds; without `to` right where it stands. [to: creature or place, optional; how: sneaky, hurried; only while holding something]
- `toss` (3 s): throw it up and catch it. [only while holding something]
- `kick` (6 s): kick it away, run after it and catch it. [only while holding something]
- `inspect` (4 s): go close, sniff and study it from both sides. [to: creature or thing]
- `make` (9 s): sit down to it and make something, which it then holds: a drawing of `about`, or without `about` some small thing, such as a stack of pebbles or a bunch of flowers. [about: creature or thing, optional; mark optional; only with empty hands]
- `guard` (4 s): stand in front of it, hands on hips, until its next beat. [to: thing]
- `chase` (4 s): run after somebody, who runs away. [to: creature]
- `flee` (4 s): run away from somebody. [to: creature]
- `hide` (3 s): crouch where one can hide and peek out, until its next beat. [to: place, optional; how: sneaky, hurried]
- `scare` (4 s): creep up and jump out, to startle somebody. [to: creature]
- `bump` (3 s): shove somebody. [to: creature; how: playful, rough]
- `hug` (3 s): go and hold somebody tight. [to: creature]
- `comfort` (4 s): go and pat somebody. [to: creature]
- `bow` (4 s): go and say sorry. [to: creature]
- `hop` (5 s): jump up and down on the spot; with `to`, jump up at something in the air. Best where it is springy, wet or full of leaves. [to: creature or thing or place, optional]
- `dance` (5 s): dance; with `to` they dance together. [to: creature, optional]
- `laugh` (2 s): laugh, holding its belly.
- `stomp` (2 s): stamp its feet.
- `sulk` (3 s): turn its back, sit down and pout, until its next beat. [to: creature, optional]
- `sit` (2 s): sit down.
- `nap` (4 s): yawn and fall asleep where it is, until its next beat.
- `wait` (2 s): do nothing for a moment.

**The other fields**
- `how`: changes the way it moves. Only the words listed with that verb.
- `feel`: how `who` feels from this beat on. It shows in its face and in how it stands and walks, until its next `feel`. One of: calm, happy, joy, love, curious, surprised, proud, shy, sad, scared, cross, sleepy.
- `mark`: added to the picture in a bubble. `love` = a heart, `ask` = a question mark, `wow` = an exclamation mark, `no` = a red cross through it, `sad` = a tear. Without a mark the bubble shows just the picture: "that one".
- `with`: true if this beat happens at the same moment as the one before it. Not possible if both involve the same creature or thing.
- `say` or `wave` without `to` is meant for the one who watches.

**How they speak** (`words` with `say`)
- One to six words. They have been in the world for a few days and are learning everything for the first time. They are sure of things that are not so, ask what nobody asks, and find small things enormous.
- Think of what it would really notice: how a thing smells, whether it is asleep, whom it belongs to, where it goes at night. Plain small words. Never a joke for grown-ups, never cute on purpose, never an explanation of the scene.
- Each in its own way: a bold one announces, a timid one asks, a grumpy one objects.
- For the tone only, never to be used again: "it is asleep on the outside", "I was here first, moon", "are you the same cloud", "he is long today", "you go. I look".
- Write the words correctly. Code makes them come out a little wrong, as creatures speak here.

**What the code decides**
- A creature holds one thing at a time. Things stay where they are put.
- What somebody makes with `make` it holds afterwards, and can then give away, show or set down like anything else. A drawing shows whatever `about` names. With `words` you may give the thing a name of its own, at most 24 letters, as the creature would call it, such as "Sorry pebble" or "Soup for nobody": it keeps that name. Code draws it, after what the name says where it can.
- **Making is rare.** A creature makes only one or two things in a whole day, and a drawing is rarer still. Most scenes make nothing: they use what is there already.
- A thing set down at the flat stone for presents (`gift-stone`, if it is among the places) is wrapped up and is for the one who watches. Nobody else touches it. Presents are special: not in every scene.
- Pulling a thing out of somebody's hands only works if you are at least as bold, or if the other is asleep. Otherwise there is a short tug of war and the owner keeps it. The moment tells you who can pull from whom.
- The one something is done to reacts for a second by itself (it is startled, hugs back, is pushed aside). What it does about it is up to you.
- Creatures without a beat stand and watch. A sleeping creature sleeps until its next beat, or until somebody hugs, bumps, scares or robs it.
- A beat that is not possible is left out.

**Length:** with two or more creatures 40 to 60 seconds, which is usually 13 to 18 beats. One alone: 25 to 40 seconds, 8 to 12 beats. Add up the times above.

**What stays:** `leaves` holds what somebody thinks from now on because of this scene: at most one, and often none. `who` thinks it, `about` is a creature, a thing or a place, and `opinion` is one short plain sentence, as the creature would see it. An opinion is particular ("Mim gives things back if you look sad"), never general ("Friends are nice").

**Write one scene** for this moment.

Answer with one JSON object and nothing else:

`{"scenes": [{"upto": "...", "why": "one sentence: what the scene is about", "beats": [ ... ], "leaves": [...]}, ...]}`

`upto` is shown to the one who watches while the scene plays: one short sentence in the present tense, plain words, their names, at most
14 words. It says what somebody wants or wonders, and must not give away how it ends.
~~~

### 2. Who is there, and the places

~~~text
**Who is there**
- `beware`: Beware. It hatched with two truly fearsome horns, but the attic was so hot that evening that one of them went soft. It still charges at everybody, and it tickles. (bold, cheerful, fairly curious)
- `steepwell`: Steepwell. A teapot that pours only for people it has forgiven. (neither timid nor bold, even-tempered, not very curious)

**Places**
- `shore`: the bank of the pond, far left, where the reeds are
- `jetty-end`: the end of the small jetty, with water all around
- `shelf`: the little shelf with a red roof, still empty
- `mossy-stone`: behind the big mossy stone; a place to hide
- `hollow`: the warm lit room inside the old tree; good for sleeping
- `loft`: the little tree house beside the old tree, up a ladder; there is room for two
- `middle`: the open middle of the path
- `bush`: behind the round berry bush; a place to hide
- `gift-stone`: the flat stone, where something may be laid out
- `toadstool`: on top of the big red toadstool, which is springy
- `moss-bed`: a soft cushion of moss under the blossom tree
- `nest`: the straw nest under the blossom tree, where eggs lie
- `stone-ring`: the old ring of stones, half overgrown, very quiet
- `flowers`: among the flowers at the front, right of the middle
- `lookout`: the top of the rocky ledge, beside the glowing crystals
- `lamp-post`: the open spot in front of the ledge, by the lamp post
- `gate`: the little gate, far right, where the path leads away
- `island`: the tiny island in the pond, over two stepping stones
- `puddle`: the big shallow puddle on the far left; it splashes
- `willow`: under the hanging branches of the willow, all the way left
- `leaf-pile`: the heap of fallen leaves in the right meadow; they fly up when somebody jumps in
- `log`: on top of the fallen log in the right meadow
~~~

### 3. The moment: new every time

An example, made up. What stands under "The spark" is picked by dice.

~~~text
**What they carry in their heads**
- `steepwell`: Busy with: looking for the best place to sit. For days it has had this in its head: It is finding out whether the plum likes the rock. Next: It puts the two side by side and does not look. Thinks: Beware says hello by pulling. The one who watches knocks on me to see if I am home. Its own words: "rollfruit" for the bouncing plum.
- `beware`: Thinks: Steepwell gets warm when it is cross.

**The last scenes, so now something else**
- Steepwell asks the plum whether it is a friend of the rock.
- Beware charges at Steepwell and apologises to the wrong end.

**Just before**
- Beware took the Paper boat from Steepwell.
- Steepwell sulked.
- The one who watches stroked Beware.

**The moment**
Beware is holding the Paper boat. Steepwell is cross with Beware. Beware feels left alone, because the one who watches have not stroked it for a long time. Steepwell and Beware are close friends. It is the evening.

**Right now**
- `steepwell` is cross with `beware`, and has its eye on `plum`; `beware` is proud, and has its eye on `boat`.
- Things: `plum` (Bouncing plum); `boat` (Paper boat), in the hands of `beware`; `rock` (Very good rock).
- From left to right: `rock`, `steepwell`, `beware`, `plum`.
- `steepwell` cannot pull things from `beware`; `beware` can pull things from `steepwell`.
- Talking: about one beat in five has words.

**The spark**
Two want different things from the same thing.

Write the scene, as the only one in "scenes".
~~~

### The sparks

- **wrong idea**: Somebody is quite sure about what a thing is for, and quite wrong.
- **big plan**: Somebody has a big plan. The first half works.
- **new rule**: Somebody makes up a rule, and then finds the rule annoying.
- **lost and found**: Somebody looks for a thing in the wrong places first.
- **best place**: A thing has to be put in its one right place. Which place that is changes on the way.
- **show**: Somebody gives a show for the one who watches. It does not go as practised.
- **made it**: Somebody makes something with its own hands, and has an opinion about it afterwards.
- **weather**: Somebody feels or hears something that nobody else would have noticed, and takes it seriously.
- **small and important**: Something very small is treated as very important.
- **evening**: It gets late, and somebody does not want the day to be over.
- **old opinion**: Something that somebody thinks (see what they carry in their heads) turns out right after all, or not so right.
- **project**: Somebody takes the next step in what it has been busy with for days, and something about it is unexpected.
- **thing friend** (for one alone): It treats a thing as somebody: asks it, waits for the answer, and is content or offended.
- **brave alone** (for one alone): It is a little afraid of something harmless, and goes there all the same.
- **practice** (for one alone): It practises something it cannot do yet, and hopes that nobody saw the bad tries.
- **where are they** (for one alone): It wonders about the one who watches: who that is, and what they want.
- **tidy** (for one alone): It brings order into something, by an order that only it understands.
- **two wants** (for two or more): Two want different things from the same thing.
- **misunderstood** (for two or more): Something kindly meant is taken the wrong way, or the other way round.
- **secret** (for two or more): One hides something from another, badly.
- **teacher** (for two or more): One teaches another something it cannot really do itself.
- **left out** (for two or more): Somebody feels left out, and shows it in its own way.
- **for you** (for two or more): One makes something for another, who does not quite understand what it is.
- **trade** (for two or more): A trade, in which one of the two believes to have been very clever.
- **dare** (for two or more): One dares another to do something.
- **sorry** (for two or more): Saying sorry, by somebody who is bad at it.
- **copy** (for two or more): One copies everything another does, until that is noticed.
- **guard** (for two or more): One guards something that nobody wanted. Now somebody does.
- **sleeper** (for two or more): Somebody is asleep. The others do something about it, or around it.
- **quiet** (for two or more): Hardly anything happens, and it is nice: they are simply near each other. One small surprise at the end.

## The look back at night

One question for each creature, after five in the morning. The same three parts.

### 1. The rules

~~~text
Small creatures live in a quiet place outdoors, and one person watches them through a window. At night, when they sleep, each of them looks back on its day. You decide what stays in the head of one of them. What you write changes how it behaves tomorrow, so it should be particular, a little odd, and true to this creature.

You get: who it is, what is in its head already, and its day as numbered lines. The lines are facts written down by code. Everything you write must come from them.

**Opinions** are what it believes since something happened. One short plain sentence, as the creature sees it, up to 15 words. It has been in the world for a few days: it draws big conclusions from small things, and is often wrong in a way one can follow.
- Good: "The kite comes back if you do not look at it." "Mim says sorry too fast." "The one who watches likes it when I fall over."
- Bad, because it is general: "Friends are important." Bad, because it only retells: "Today I played with the kite."
- At most two new ones, and none on a dull day. Name the lines they come from.
- If the day speaks for an opinion it already has, name its number under `still`. If the day speaks against it, change it: that is worth more than a new one.
- They may be sad, cross or jealous, also about being left alone. Never cruel, and nothing that cannot get better.

**A project** is something it has had in its head for days and can do with its own hands and the things that are there: collect, build a row, find out, learn, win somebody over. `next` is the next small step, something one could watch. Keep it for some days and move it on by one step, if the day had anything to do with it. When it is finished or has become dull, give it a new one, which grows out of something that happened.

**A word** it made up for a thing, a place or somebody, because it did not know the real one or likes its own better. Easy to say, at most two words, made from what the thing does or how it feels ("wind-fish" for a kite, "the up-place" for a hill). Only now and then, and only for something it had to do with today. It has room for five.

**A game:** if a scene of today was fun and could be played again, give it a name of two to four words, as the creature would call it. Only if it has a shape worth repeating. Most days have none.

**One line for its diary:** the day in its own words, at most 15, plain and childlike.

Answer with one JSON object and nothing else. Leave out what there is nothing for:

`{"opinions": [{"about": "...", "opinion": "...", "lines": [3, 7]}], "still": [12], "changed": [{"number": 9, "opinion": "...", "lines": [4]}], "project": {"text": "...", "next": "...", "lines": [5]}, "word": {"says": "...", "means": "..."}, "game": {"line": 6, "name": "..."}, "diary": "..."}`

`about` and `means` are short names from the lists. For the one who watches, `about` is `you`.
~~~

### 2. Who and what is there

~~~text
**Who is there**
- `beware`: Beware. It hatched with two truly fearsome horns, but the attic was so hot that evening that one of them went soft. It still charges at everybody, and it tickles. (bold, cheerful, fairly curious)
- `steepwell`: Steepwell. A teapot that pours only for people it has forgiven. (neither timid nor bold, even-tempered, not very curious)

**Places**
- `shore`: the bank of the pond, far left, where the reeds are
- `jetty-end`: the end of the small jetty, with water all around
- `shelf`: the little shelf with a red roof, still empty
- `mossy-stone`: behind the big mossy stone; a place to hide
- `hollow`: the warm lit room inside the old tree; good for sleeping
- `loft`: the little tree house beside the old tree, up a ladder; there is room for two
- `middle`: the open middle of the path
- `bush`: behind the round berry bush; a place to hide
- `gift-stone`: the flat stone, where something may be laid out
- `toadstool`: on top of the big red toadstool, which is springy
- `moss-bed`: a soft cushion of moss under the blossom tree
- `nest`: the straw nest under the blossom tree, where eggs lie
- `stone-ring`: the old ring of stones, half overgrown, very quiet
- `flowers`: among the flowers at the front, right of the middle
- `lookout`: the top of the rocky ledge, beside the glowing crystals
- `lamp-post`: the open spot in front of the ledge, by the lamp post
- `gate`: the little gate, far right, where the path leads away
- `island`: the tiny island in the pond, over two stepping stones
- `puddle`: the big shallow puddle on the far left; it splashes
- `willow`: under the hanging branches of the willow, all the way left
- `leaf-pile`: the heap of fallen leaves in the right meadow; they fly up when somebody jumps in
- `log`: on top of the fallen log in the right meadow

**Things**
- `boat`: Paper boat
- `plum`: Bouncing plum
- `rock`: Very good rock
~~~

For five days after a goodbye this stands below it (never sent yet: nobody has said goodbye):

~~~text
**Said goodbye not long ago, and gone for good**
- `hush`: Hush. They may miss it.
~~~

### 3. One creature's day

An example, made up. The numbered lines are made by code from the log (`day.ts`).

~~~text
**Whose night it is:** `steepwell` (Steepwell)

**What is in its head**
- opinion 3, about `beware`: Beware says hello by pulling.
- opinion 5, about `you`: The one who watches knocks on me to see if I am home. (it has nearly forgotten this)
- its project: It is finding out whether the plum likes the rock. Next: It puts the two side by side and does not look.
- its word for the bouncing plum: "rollfruit"
- its diary, 2027-01-05: "The rollfruit sat still when I told it to."

**Its day**
1. The one who watches came twice and stayed 45 minutes in all.
2. Steepwell studied the Bouncing plum from both sides (14 times).
3. Beware took the Paper boat from Steepwell.
4. The one who watches stroked Steepwell (3 times).
5. Steepwell carries the plum to the rock, and Beware sits down between them. Steepwell pulled and pulled, and did not get it.
6. Steepwell sat down for a while (9 times).

What stays?
~~~
