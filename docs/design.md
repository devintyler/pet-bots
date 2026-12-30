# Pet bots (working name): design

What this game is, what it is for, and how far it is. Rewritten 2026-12-24 to match the game as it is now; the version before
it is in `docs/archive/design-v2-2026-12-21.md`. How it is built stands in `docs/architecture.md`, what was decided and what
is happening right now in `docs/decisions.md`. Where they differ, the newest decision wins.

**How to read the marks**

| Mark | Meaning |
| --- | --- |
| ✅ **Built** | In the game (`main`) |
| 🟡 **Off** | In the game, but switched off until the owner turns it on |
| 🔨 **Being built** | A session is working on it, or it waits on a branch. Not in `main` |
| ⬜ **Not built** | Wanted, and nobody has started. Nothing here has been dropped |

"Built" does not mean that the owner has judged how it moves or sounds. Speed was measured on the owner's phone on 2026-12-25 (`docs/decisions.md`).

## Intent
Creatures that feel real, unique and full of personality, that live in a place, get up to things with each other, make
things, and grow, and that surprise the owner. The owner opens it and is wowed: by the unpredictability (a language model
choosing what to do, say and make, with some chaos), and by the polish: exciting, intuitive, **squishy** animation that
is nothing like a "phone game ad" (still pictures puppeted by simple tweens).

Touchstones (the owner: do not weight any one heavily): **Animal Crossing** (a world that develops without you, benefits
from you, is sad when you are gone, never punishes absence) and **Sonic Adventure 2's Chao Garden** (individual creatures
shaped by how they are treated, wandering, interacting, evolving). Art references: Rabi-Ribi, Fields of Mistria, BloodRayne
Betrayal: Fresh Bites, Ruffy and the Riverside, Chicken Journey, Goodboy Galaxy.

## Goals
- A world that runs itself, benefits from the owner's attention, and is never harmed by absence.
- Spontaneity: model-chosen actions, words and made things, with some chaos, inside a reliable animation system.
- Polish: squishy motion, a place that has depth and light, intuitive controls.
- Creature-to-creature life (play, fights, gifts, hugs, arguments), personal development, rare transformations.
- A pocket device that carries one creature, works offline for days, and syncs back.
- Built and tested without hardware first.

## Anti-goals (a failure even if it technically works)
- It feels like every other Tamagotchi: few buttons, canned interactions, demanding care.
- A responsibility: guilt, death or punishment for being away.
- "Phone game ad" animation: poorly animated stills.
- A massive process burning money when nobody is looking.
- Spending money (image or video generation, models beyond the budget) without the owner's go.

"No guilt" is not "no sadness". Creatures have negative emotions, also when the owner is gone, because it feels more real.
The limit is on lasting harm: no death and no permanent side effects.

## Non-goals
- No spoken or recorded voices: invented sounds only. No long chat memory (at heart 9 one keeps a few things from talks: `decisions.md`, 2026-12-28).
- Not a general assistant. No cloud service for others.
- One owner. Somebody else may look on their phone, and no more. (A second owner was considered and set aside.)
- No breeding or combination-solving.
- Camera and microphone conversation are explored later.

## Constraints
- TypeScript for the server, the page and the formats they share. C++ only on the handheld.
- The page is private: home network and Tailscale. Only the handheld will get its own narrow way in.
- What models may cost is capped by a budget. Paid work while building needs the owner's go each time.
- Nothing from the owner's other bot's conversations is used.
- The owner reviews code to learn: readable code, short comments where a choice is not obvious.

## The experience (the owner's scenarios)
1. **Home, in a browser, later perhaps on a screen of its own.** Open a home with all your pets. Interact with them, visit
   the store, get new ones, dismiss old ones. Watch them in real time play, fight, talk, make things for you or each other.
   Spontaneity over fixed interactions: what they decide should almost shock you. Close the browser, and life goes on
   more coarsely; next time there are things to see.
   ✅ Built.
2. **Pocket.** Pick one pet; it is "teleported" to the handheld for a one-at-a-time interaction that is still unpredictable.
   Swap which pet you carry over the internet without booting a PC. The handheld is a core part of the experience: efficient
   and just as nice, not a cut-down toy. ⬜ Not built.
3. **Later:** talking with a pet (at heart 9: its thoughts ✅ built on `hearts-9`, talking ⬜ prompt waiting for the owner, `reviews/2026-12-30-talking.md`), it seeing you, it calling you (when allowed), a physical pet button. ⬜ Not built.

**Starting alone.** The game starts with **one** creature. A single creature must be fun to watch on its own (using the
world: splashing, looking at things, napping, making things); life between creatures builds as more arrive. ✅ Built, and the owner
enjoyed watching one creature with no model at all. At the very end the world is reset to a first egg, so that the owner begins this way (⬜,
`docs/backlog.md`).

## Core mechanics and what each is for (owner, 2026-12-22)
All of these are core; none is optional scope. **The text of each is the owner's intent and stays as it was written;** below it
stands how far it is. A good week:

### Eggs: something completely new arrives
The first creature hatches from an egg in the first week. A few more eggs may follow: found by a creature, from events not
yet thought of, or bought. An egg gets a whole hatching moment, maybe after about a day of incubation, and becomes something entirely new
that the model decides, **with no input from the owner**. Creatures can always be dismissed, so nothing is permanent.

- ✅ **Eggs and hatching.** An egg turns up in the nest: on the first days one a day, after that about every seven days (a setting).
  A tap calls everybody; they run to the nest, it hatches with light, bells and a tune, and they welcome the newcomer one by one.
- ✅ **Who comes out.** Dice give a starting point (a place, a thing, a material, an odd word). Opus writes the creature, sees it
  drawn, changes it, and only then may it hatch. Nothing the owner likes or does is passed on.
- ✅ **A full home.** The egg rests in the nest until there is room, and never spoils. "Creatures at home" is a setting: 3 at the start.
- ✅ **New eggs by themselves** (`--paid eggs`): on since 2026-12-24. When none is in reserve and there will be room, Opus makes one.
- ✅ **Bought eggs:** now and then one of the finished ones lies in the store. With `--paid eggs` one is kept spare for it.
- ⬜ **Found by a creature, or from an event.** Today an egg simply lies in the nest one morning.
- ⬜ **A day of incubation.** Today an egg can be tapped as soon as it is there, if there is room.

### Store: a little randomness from outside
A small, limited stock: food, odd items, and sometimes (not always) one egg. A minor part of the experience; it gives the
model a way to put surprises in front of the owner. Currency plays a small part and only stops the owner buying
everything: it could be sparks that creatures generate (more when well cared for or clean) or be left out in favour of
limited stock alone.

- ✅ **Built:** the snail's shop, right of the lamp post. Four places, new things every morning.
- ✅ **Built (branch, not merged):** a creature now and then asks for a thing on the counter, and is very happy to get it.
- Sparks were to be earned by play and by the creatures' own creations; the egg is a mystery egg, so the owner gets a little say over chance and no more.
- **Decided since:** try sparks, with a quick switch that turns them off. Off keeps the count as it is and makes everything in
  the store free.
- ⬜ Still open: contents, prices, and how often the stock changes.

### Items: a gifting game with limits
The owner and each creature have a basket (the owner's may be unlimited at first, to see how the system works). Creatures
make things and give them to the owner or each other; a creature with a full basket chooses one to gift or toss. Items need
no function, but creatures should be able to take them out and play with them (hold them, or they bounce by themselves).
Creatures may ask for things they want; if the owner agrees, the model makes it.

An item is anything physical that the model invents: food, an object, a useless rock. The model names and describes it, code owns what it can do.
It can be passed on, fed or displayed.

- ✅ **Drawn by code,** like the creatures, from a short record of a few simple forms. The earlier idea of a generated picture for a rare item has given
  way to this.
- ✅ **Baskets:** four places for a creature, in practice no limit for the owner. A full one gives something away or throws it away,
  but never anything the owner gave.
- ✅ **Making and giving:** one or two things a day each, mostly the 26 kinds of small things, now and then a drawing of each other, of the owner
  or of what they see. What is for the owner lies wrapped by the flat stone, and a tap opens it.
- ✅ **Playing with things:** carried, tossed, kicked, shown, given, guarded, pulled out of somebody's hands. Each thing bounces, rolls, floats,
  glows or makes a noise in its own way.
- ✅ **Wishes** (`--paid wishes`): a model thinks up something that nobody there can make. Yes or no is on the creature's card; no costs
  nothing. A granted wish falls from above as a present.
- ✅ **Display:** a basket stands in the glade with the newest of yours peeking out, and the shelf shows six things, yours and theirs, and is theirs to arrange.
- ✅ **Things that a model makes up in a scene** keep the name it gives them; code draws them.

## Care (carefree)
Play and changing emotions lead; basic care is optional and shapes mood and appearance, never health.

| What | What it is for | How far |
| --- | --- | --- |
| **Absence** | A creature is sad or lonely when you are gone and glad when you return. After a few days it falls asleep and is never harmed | ✅ They greet you, may sulk first, and always come round. Everyone sleeps after 3 days (a setting) |
| **Attention** | Watching counts. A creature may still choose to nap | ✅ After about a day and a half without a touch, or some hours of being only watched, one says so. A few strokes, a present or a game help |
| **Play and company** | Playing with the owner and with each other feeds its state of mind | ✅ Moods: joy, energy, curiosity, affection, and passing feelings that have a cause |
| **Cleaning** | It gets dirty if you do not groom it. That changes how it looks, not how it is | ✅ Brush, bathtub, pond |
| **Feeding** | Optional comfort and a way to give gifts, not a clock | ✅ Each has a taste; nobody gets hungry |

**What you can do now** (✅): come close and be noticed, poke, stroke, pick up and carry (also into the depth, onto a branch, into the pond or through the portal), drop
one onto another to bring them together, give and throw things, follow somebody, tell them what to call you.

## Bonds
Asked for by the owner on 2026-12-23. ✅ Built.
- Every pair has a bond, the owner included. One panel shows them as five hearts and a few words.
- It grows by stroking, play, presents, hugs and time together. **Five hearts take three to four weeks.** Rough things cost a little;
  being away never does.
- Closeness changes how they act: strangers keep their distance, close friends come running.
- The owner's bond shapes temperament and expressions; friendships shape habits and looks (see Development).

## Life of their own
Three layers, so that there is always something going on:

| Layer | What | Model |
| --- | --- | --- |
| **Reflexes** | Breathing, glances, flinching, springs | none |
| **Habits** | Small intentions with an end: study a stone, find the best seat, play tag. And one running story for a day or so | none |
| **Scenes** | Short stories with a reason, every few minutes while somebody watches | ✅ `--paid scenes` |

- **The model proposes, code decides what happens.** Plans can fail, and the next scene has to live with it.
- **Something stays behind:** a moved thing, an opinion, a project that lasts days, a word of its own, a private game, a diary line. ✅
- **Away** (✅ `--paid away`): up to five bigger stories a day, for up to three days. What the owner most wants to find on coming back is
  **creations and new friendships, as tangible things in the world, not a wall of text**.
- **Things in the world that act on a creature and that it answers to.** ✅ Butterflies, fireflies, frogs, bats, puddles, heaps of leaves or
  snow, singing crystals, an echo, rain, snowstorms, gusts, falling leaves and snow, soap bubbles.

### What they do with each other
The model chooses what, with whom, the manner (playful, grumpy, shy) and what is said; that is where the surprise comes from. At first
these were six fixed templates. Now scenes are built from 32 verbs, so most of them are combinations.

| From the first list | How far |
| --- | --- |
| Tag and chase | ✅ |
| Giving an item | ✅ |
| A hug | ✅ |
| An argument, with speech bubbles | ✅ in parts: refusing, pulling at the same thing, shoving, stomping, sulking, saying sorry. ⬜ No moment made for it |
| A tussle: a comic dust ball with limbs and stars, which hides the contact | ⬜ It was in the visual test and has not been rebuilt |
| A leap over somebody | ⬜ |

Built since: dancing together, scaring, comforting, showing, hiding, going for a swim, going to the cave together. ✅

## Voice and text
Invented, adorable, unrealistic sounds, not animal recordings. ✅ Built.
- **Babble** is made from the text, one chirp or growl for each syllable, with a melody from punctuation and feeling. Each creature has
  its own kind of voice and its own manner.
- **The text** is English, short, and deliberately imperfect, a blend of baby and adult language. Code makes it a little wrong, whichever model wrote it.
- ⬜ **Speech that improves as a creature develops.** Part of the idea from the beginning; the owner has put it off as a future idea.
- ⬜ Babble on the handheld, so that it talks offline.

## Development and transformation
Creatures change on their own, shaped by what they do and with whom. **Subtle change** is continuous: size, proportions, ear shape, markings, tint,
accessories, voice. **Transformation** is rare: a few in a lifetime, with a build-up, in the manner of Digimon. Code counts how a creature lives (for example
as a fighter, a lover or a maker); the model names the new form and says how it feels.

- 🟡 **Growing up:** small changes every night, on since 2026-12-25 ("Growing up" in the admin panel switches it off). The bond with the owner shapes
  temperament, a first close friend leaves a pastime, a colour and something to wear, and time makes a creature a little bigger. A sign among what
  is new says who has grown, and its card shows before, now and what changed. Switched off, everybody looks as they hatched.
  ⬜ Later: ear shape and markings.
- ✅ **Transformation** (`--paid forms`): built, and on since 2026-12-24. The first can come after a week at home and with three hearts, so nobody has changed yet.
  - **A second egg:** the creature wraps itself up and hatches in a new form. The original stays recognizable: colours change, something is
    added, little is taken away. The owner can decline the form and go back.
  - **Two change together** now and then, for some days.
  - **Wardrobe:** every earned form is kept. The creature chooses what to wear, and the owner can override it for a while.
  - Shaped by its life: code counts what was done and with whom, Opus draws.

## Coming and going
- **How many** live at home is a setting (1 to 12, 3 at the start). It may grow into an island. ⬜ To talk about: more room, if there are more of them.
- **Release:** a goodbye party at the gate, then the others are sad for a couple of days, and a record is kept. ✅ Built: "Who has left" shows
  picture, name, days and last words, and nothing about the creature is deleted.

## How it looks
- **Living drawings:** code draws every creature, thing and egg from a short record. No painted parts and no generated creature art. ✅
- **House style:** fantasy, not a real animal; a clear, readable theme turned into something that does not exist; a clean dark outline, soft
  colours, stubby limbs. The whole of it is in `draw/creature-guide.md`.
- **Turning around** is a card flip, thin, with depth visible only during the flip. It spins the way the creature faces.
- **Eyes** follow with the whole face; a record may choose the pupils only. **Speed** 0.7. Both can be adjusted.
- **Squishy:** soft bodies on springs, with real weight, and never a blank idle.
- **HD-2D feel:** flat, soft, outlined characters with life in layers, inside a lit world with real depth and a little blur.

## The home
Backdrops should feel **cozy and full of life**, rich in detail, not pared down to make the creatures stand out: it is fine if they
are a little harder to find. Liveliness also comes from motion in code (leaves, lanterns, ripples, petals, small passing critters).
- ✅ **The deep glade:** a pond with a waterfall and a jetty to jump from, a tall old tree with branches and a hollow to sleep in, a tree house, the nest, a gate, and a bank
  behind the trees. Day and night.
- ✅ **The crystal cave,** through the old stone ring.
- ✅ **Seasons** by the calendar, weather now and then, and a snowman that they build themselves.
- ⬜ A cottage yard: a later idea.

## The handheld
⬜ Not built. It takes one creature along, works offline for days, and syncs back; the creature is then away from the home. It has internet
access of its own, but its event log holds numbers and enumerations only. While a creature is out, the home shows it as away and does not play its life; the
server has the last word whenever the two are connected.
- **How it draws is open:** films made ahead, drawing on the chip, or live frames from the server. To be tried on the owner's phone
  before any board is bought (`docs/architecture.md`).
- **Screen:** 2 inches or smaller, square for now.
- A first purchase list, not verified: `docs/parts.md`.
- ⬜ **Notifications** to the owner: the channel is open.

## Models and budget
Which model does which job is a setting. Now: DeepSeek writes everyday scenes with Claude Haiku as the backup, Haiku looks back at night, Opus
makes creatures. $30 a month at the start, with limits for a day and for one creature, and a switch that pauses everything. Without a
model or money, habits simply go on. ⬜ Wanted from the beginning: when money runs low, big moments go before everyday ones.

## Open questions for the owner
- Store: whether prices and stock feel right, now that it is built.
- Eggs: should a creature find them, and should an egg need about a day before it can be opened? Both are in the text above and not built.
- Does the world need to be larger, or is the cave enough?
- The handheld: how it draws, and how it reaches the owner with news.
