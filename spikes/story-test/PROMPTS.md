# Every prompt of the story test, and what it costs

Nothing here has been sent. This file is made by `prompts-file.js` from the same code that sends the prompts, and the
paid run refuses to start if the two differ.

## What happens

12 moments, one scene for each: 6 by `deepseek-flash` and 6 by `claude-haiku-5-5`. There are two moments of each kind, and a
lot decides which model gets which. Every scene is one question and one answer: the text in part 1, then one of the
moments in part 2. Both models get exactly the same words. The first answer that can be played is used as it is.

- An answer that cannot be played is asked for again, at most 3 times in all. That means: broken or cut off, more than
  a quarter of the beats impossible, or too short.
- The dice side is made here, for free.
- Nothing about you, the project or the test is sent. The creatures' names and notes are (your favourites from the
  creature test, which are invented).

## What it costs

| | DeepSeek | Haiku | Together |
| --- | --- | --- | --- |
| Little thinking | $0.023 | $0.006 | $0.03 |
| **My guess** | $0.055 | $0.012 | $0.07 |
| Every answer as long as allowed, and every one asked twice | $0.240 | $0.099 | $0.34 |

- **How long they think is a guess** (7,000 tokens for DeepSeek and 3,500 for Haiku, answer included). It is nearly all of the cost.
- **Never more than $1.00, both together.** Before each call the program adds the most that call could cost
  ($0.098 for DeepSeek, $0.009 for Claude Haiku) to what is already spent, and refuses if it does not fit. The total is kept in a file, so it
  also holds when the run is started again.
- DeepSeek is counted at its busy-hour price here, which is double. Its documentation does not say whether the limit on
  an answer includes thinking, so the program sets aside enough for both.
- Prices per million tokens: DeepSeek $0.30 in and $1.20 out at busy hours; Haiku $0.10 in and $0.50 out
  (both price pages, 2026-12-22).

## Settings

| | Model | Thinking | Longest answer |
| --- | --- | --- | --- |
| DeepSeek | `deepseek-flash` | `high`, its maker's standard | 16,000 tokens |
| Claude Haiku | `claude-haiku-5-5` | `medium`, its maker's standard | 16,000 tokens |

## 1. The text sent with every question

~~~text
You write short scenes for small creatures that live in a corner of a wood. Somebody watches them through a window. A scene lasts about one minute and is acted out by code, without any words: there is no narrator and no text on the screen. The watcher only sees what the creatures do, how they do it, their faces, and little pictures in speech and thought bubbles. If something is not visible in a beat, it does not exist.

You get a moment: who is there, what they are like, what just happened. Write what happens next.

**What makes a good scene**
- One small story: somebody wants something, something gets in the way, and it turns out in a way that fits who they are. A surprise is welcome if it makes sense afterwards.
- The watcher can follow why. Show a wish before it is acted on (a look, a thought bubble), and let the others react to what is done to them.
- The creatures differ. A shy one and a bold one go after the same thing in different ways.
- It has an ending: the last beats show how things now stand between them.
- Carefree. They may be cross, sad, scared or unfair to each other, but nobody is hurt.

**A scene is a list of beats,** played one after the other. A beat is one creature doing one thing:

`{"who": "...", "do": "...", "to": "...", "how": "...", "about": "...", "mark": "...", "feel": "...", "with": true}`

Only `who` and `do` are always needed. Use the short names from the moment.

**The verbs** (with about how long each takes, walking there included)
- `go` (3 s): walk up to somebody, something or a place. [to: creature or thing or place; how: sneaky, hurried, heavy, proud, bouncy]
- `look` (2 s): turn and look; secretly = only the eyes move, hard = a long stare. [to: creature or thing or place; how: secretly, hard]
- `think` (3 s): a thought bubble with a picture of `about`. [about: creature or thing; mark optional]
- `say` (3 s): a speech bubble with a picture of `about`, said to `to`. [to: creature, optional; about: creature or thing; mark optional]
- `nod` (2 s): yes. [to: creature, optional]
- `refuse` (2 s): no: shakes its head. [to: creature, optional]
- `wave` (2 s): hello, or goodbye. [to: creature, optional]
- `take` (4 s): walk there and pick it up, or pull it out of somebody's hands. [to: thing; how: sneaky, hurried; only with empty hands]
- `give` (4 s): walk there and hand over what it holds. [to: creature; only while holding something]
- `show` (3 s): hold up what it has, without letting go. [to: creature; only while holding something]
- `put` (3 s): walk there and set down what it holds. [to: creature or place; how: sneaky, hurried; only while holding something]
- `toss` (3 s): throw it up and catch it. [only while holding something]
- `kick` (6 s): kick it away, run after it and catch it. [only while holding something]
- `inspect` (4 s): go close, sniff and study it from both sides. [to: creature or thing]
- `guard` (4 s): stand in front of it, hands on hips, until its next beat. [to: thing]
- `chase` (4 s): run after somebody, who runs away. [to: creature]
- `flee` (4 s): run away from somebody. [to: creature]
- `hide` (3 s): crouch behind the bush and peek out, until its next beat. [how: sneaky, hurried]
- `scare` (4 s): creep up and jump out, to startle somebody. [to: creature]
- `bump` (3 s): shove somebody. [to: creature; how: playful, rough]
- `hug` (3 s): go and hold somebody tight. [to: creature]
- `comfort` (4 s): go and pat somebody. [to: creature]
- `bow` (4 s): go and say sorry. [to: creature]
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

**Places:** `tree` (the round door in the old tree, far left), `bush` (a leafy bush left of the middle; the only place to hide), `middle` (the open middle of the path), `nest` (the nest on the right, where the egg lies), `edge` (the far right, by the flowers). The `egg` always lies in the nest; it counts as a thing, but nobody can take it.

**What the code decides**
- A creature holds one thing at a time. Things stay where they are put.
- Pulling a thing out of somebody's hands only works if you are at least as bold, or if the other is asleep. Otherwise there is a short tug of war and the owner keeps it. The moment tells you who can pull from whom.
- The one something is done to reacts for a second by itself (it is startled, hugs back, is pushed aside). What it does about it is up to you.
- Creatures without a beat stand and watch. A sleeping creature sleeps until its next beat, or until somebody hugs, bumps, scares or robs it.
- A beat that is not possible is left out.

**Length:** 50 to 65 seconds. Add up the times above; that is usually 16 to 20 beats.

Answer with one JSON object and nothing else:

`{"why": "one sentence: what the scene is about", "beats": [ ... ]}`
~~~

## 2. The 12 moments

### 1. star

~~~text
**The moment**
Selvedge found the borrowed star this morning and has been carrying it about ever since. Beware has been watching that star all day.

**Who is there**
- `selvedge`: Selvedge. It nibbled one small hole in the coat lining, and the moon came in. It has carried that bit of light about ever since, in case anybody else's pocket is dark. (timid, even-tempered, very curious, slow)
- `beware`: Beware. It hatched with two truly fearsome horns, but the attic was so hot that evening that one of them went soft. It still charges at everybody, and it tickles. (bold, cheerful, fairly curious, quick)

**Right now**
- `selvedge` is on the right, happy; `beware` is on the left, curious.
- Things: `star` (the borrowed star, which glows), in the hands of `selvedge`. And the `egg` in the nest.
- `selvedge` cannot pull things from `beware`; `beware` can pull things from `selvedge`.

Write the scene.
~~~

### 2. biscuit

~~~text
**The moment**
There was one moon biscuit left, and Stirling has it. Thunderpuff was sure that it was going to be Thunderpuff's.

**Who is there**
- `stirling`: Stirling. Nobody would own up to laying it, so it laid the table instead. It keeps seven spoons fanned out behind it, and counts them whenever it feels shy. (neither timid nor bold, cheerful, fairly curious, quick)
- `thunderpuff`: Thunderpuff. All bark, no lightning. It is working on the lightning. (bold, grumpy, fairly curious, quick)

**Right now**
- `stirling` is on the left, happy; `thunderpuff` is on the right, cross.
- Things: `biscuit` (a moon biscuit), in the hands of `stirling`. And the `egg` in the nest.
- `stirling` cannot pull things from `thunderpuff`; `thunderpuff` can pull things from `stirling`.

Write the scene.
~~~

### 3. plum

~~~text
**The moment**
A bouncing plum rolled out of the bushes just now and stopped in the middle of the path. Marzipan and Sergeant Prickle saw it at the same moment.

**Who is there**
- `marzipan`: Marzipan. Definitely a cat. The cats have doubts. (bold, cheerful, very curious, unhurried)
- `prickle`: Sergeant Prickle. Guards the windowsill. Nobody asked. (bold, grumpy, not very curious, quick)

**Right now**
- `marzipan` is on the left, curious; `prickle` is on the right, surprised.
- Things: `plum` (a bouncing plum), on the ground in the middle. And the `egg` in the nest.
- `marzipan` cannot pull things from `prickle`; `prickle` can pull things from `marzipan`.

Write the scene.
~~~

### 4. boat

~~~text
**The moment**
Somebody left a paper boat beside the path overnight. Yoohoo has never seen a boat. Steepwell has, and has opinions about them.

**Who is there**
- `yoohoo`: Yoohoo. It called hello from its ledge, and something far away called hello back. It has kept both ears wide open ever since, so as not to miss the rest. (neither timid nor bold, cheerful, very curious, unhurried)
- `steepwell`: Steepwell. A teapot that pours only for people it has forgiven. (neither timid nor bold, even-tempered, not very curious, unhurried)

**Right now**
- `yoohoo` is on the left, curious; `steepwell` is on the right, calm.
- Things: `boat` (a paper boat), on the ground in the middle. And the `egg` in the nest.
- `yoohoo` cannot pull things from `steepwell`; `steepwell` can pull things from `yoohoo`.

Write the scene.
~~~

### 5. jar

~~~text
**The moment**
Plink has lost its jar of evening and has looked everywhere, except behind the bush. Gustav was playing with the jar yesterday and left it there.

**Who is there**
- `plink`: Plink. It saved the very last drop of the rain, in case anybody came back for it. It has walked on careful tiptoe ever since. (timid, cheerful, very curious, slow)
- `gustav`: Gustav. A dandelion clock that held on all through the strong wind, and came out of it a very small lion. It still holds its breath whenever anybody sighs. (neither timid nor bold, cheerful, fairly curious, unhurried)

**Right now**
- `plink` is on the right, sad; `gustav` is on the left, shy.
- Things: `jar` (a jar of evening), on the ground behind the bush. And the `egg` in the nest.
- `plink` cannot pull things from `gustav`; `gustav` can pull things from `plink`.

Write the scene.
~~~

### 6. rock

~~~text
**The moment**
Dapple has been sad since breakfast and has not said why. Upsadaisy is no good at sad, but owns a very good rock.

**Who is there**
- `dapple`: Dapple. It hatched in full sun and grew some shade at once, rather more than it needed. There is always room for one more underneath. (neither timid nor bold, cheerful, fairly curious, unhurried)
- `upsadaisy`: Upsadaisy. The mist was lifting, so it thought it had better lift too, and grew three balloons to help. So far it has managed a very good hop. (neither timid nor bold, cheerful, fairly curious, unhurried)

**Right now**
- `dapple` is on the right, sad; `upsadaisy` is on the left, curious.
- Things: `rock` (a very good rock), in the hands of `upsadaisy`. And the `egg` in the nest.
- `dapple` cannot pull things from `upsadaisy`; `upsadaisy` can pull things from `dapple`.

Write the scene.
~~~

### 7. forgiven

~~~text
**The moment**
Yesterday Marzipan knocked Steepwell over and laughed. Steepwell has not forgotten it. Marzipan would like things to be nice again. Steepwell's favourite plum lies by the tree.

**Who is there**
- `steepwell`: Steepwell. A teapot that pours only for people it has forgiven. (neither timid nor bold, even-tempered, not very curious, unhurried)
- `marzipan`: Marzipan. Definitely a cat. The cats have doubts. (bold, cheerful, very curious, unhurried)

**Right now**
- `steepwell` is on the right, cross; `marzipan` is on the left, shy.
- Things: `plum` (a bouncing plum), on the ground on the left. And the `egg` in the nest.
- `steepwell` cannot pull things from `marzipan`; `marzipan` can pull things from `steepwell`.

Write the scene.
~~~

### 8. draught

~~~text
**The moment**
Pocket Gale blew Sergeant Prickle off its post this morning, twice. Prickle is still cross. Gale thinks it was the best game ever. The very good rock used to be Prickle's post.

**Who is there**
- `prickle`: Sergeant Prickle. Guards the windowsill. Nobody asked. (bold, grumpy, not very curious, quick)
- `gale`: Pocket Gale. A small wind that got caught in a coat and stayed. (bold, cheerful, very curious, quick)

**Right now**
- `prickle` is on the left, cross; `gale` is on the right, happy.
- Things: `rock` (a very good rock), on the ground on the right. And the `egg` in the nest.
- `prickle` can pull things from `gale`; `gale` cannot pull things from `prickle`.

Write the scene.
~~~

### 9. egg

~~~text
**The moment**
The egg in the nest moved a moment ago. Only Fathom saw it. Pocket Gale and Stirling have no idea.

**Who is there**
- `fathom`: Fathom. From the bottom. Finds the top very loud. (timid, even-tempered, very curious, slow)
- `gale`: Pocket Gale. A small wind that got caught in a coat and stayed. (bold, cheerful, very curious, quick)
- `stirling`: Stirling. Nobody would own up to laying it, so it laid the table instead. It keeps seven spoons fanned out behind it, and counts them whenever it feels shy. (neither timid nor bold, cheerful, fairly curious, quick)

**Right now**
- `fathom` is on the right, surprised; `gale` is on the left, happy; `stirling` is in the middle, calm.
- Things: only the `egg` in the nest.
- `fathom` cannot pull things from `gale`; `fathom` cannot pull things from `stirling`; `gale` can pull things from `fathom`; `gale` can pull things from `stirling`; `stirling` can pull things from `fathom`; `stirling` cannot pull things from `gale`.

Write the scene.
~~~

### 10. watch

~~~text
**The moment**
Dapple has promised to look after the egg today. Beware wants to know what is in it, and Yoohoo wants to say hello to it.

**Who is there**
- `dapple`: Dapple. It hatched in full sun and grew some shade at once, rather more than it needed. There is always room for one more underneath. (neither timid nor bold, cheerful, fairly curious, unhurried)
- `beware`: Beware. It hatched with two truly fearsome horns, but the attic was so hot that evening that one of them went soft. It still charges at everybody, and it tickles. (bold, cheerful, fairly curious, quick)
- `yoohoo`: Yoohoo. It called hello from its ledge, and something far away called hello back. It has kept both ears wide open ever since, so as not to miss the rest. (neither timid nor bold, cheerful, very curious, unhurried)

**Right now**
- `dapple` is on the right, proud; `beware` is on the left, curious; `yoohoo` is in the middle, curious.
- Things: only the `egg` in the nest.
- `dapple` cannot pull things from `beware`; `dapple` can pull things from `yoohoo`; `beware` can pull things from `dapple`; `beware` can pull things from `yoohoo`; `yoohoo` cannot pull things from `dapple`; `yoohoo` cannot pull things from `beware`.

Write the scene.
~~~

### 11. asleep

~~~text
**The moment**
Low Tide is fast asleep in the middle of the path with the biscuit beside it. Upsadaisy is wide awake and has nobody to play with.

**Who is there**
- `tide`: Low Tide. It arrives twice a day and never says goodbye. (timid, even-tempered, fairly curious, slow)
- `upsadaisy`: Upsadaisy. The mist was lifting, so it thought it had better lift too, and grew three balloons to help. So far it has managed a very good hop. (neither timid nor bold, cheerful, fairly curious, unhurried)

**Right now**
- `tide` is in the middle, asleep; `upsadaisy` is on the left, happy.
- Things: `biscuit` (a moon biscuit), on the ground on the right. And the `egg` in the nest.
- `tide` cannot pull things from `upsadaisy`; `upsadaisy` can pull things from `tide`.

Write the scene.
~~~

### 12. storm

~~~text
**The moment**
Grandmother Loom nodded off by the tree with the borrowed star in its lap. Thunderpuff has been practising its lightning, without any luck, and wants somebody to see it.

**Who is there**
- `loom`: Grandmother Loom. Knits with whatever is nearest. Keep hold of your hat. (neither timid nor bold, cheerful, fairly curious, unhurried)
- `thunderpuff`: Thunderpuff. All bark, no lightning. It is working on the lightning. (bold, grumpy, fairly curious, quick)

**Right now**
- `loom` is on the left, asleep; `thunderpuff` is on the right, proud.
- Things: `star` (the borrowed star, which glows), in the hands of `loom`. And the `egg` in the nest.
- `loom` cannot pull things from `thunderpuff`; `thunderpuff` can pull things from `loom`.

Write the scene.
~~~
