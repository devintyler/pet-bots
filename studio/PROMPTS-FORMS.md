# Every prompt for a new form, and what it costs

This page is made by `studio/tools/form-prompts-page.ts` from the code that sends the prompts, and a test compares them. **These words have not
been sent yet.** Words much like them were tried in `spikes/transform-ideas/`: six forms, $0.16 to $0.28 each.

Opus is only asked if the home is started with `--paid forms`. That is off unless you write it down.

## When it happens

- **How often is up to you:** admin panel, "Transformations". It starts at: a first second egg after a week at the earliest and with three hearts, three days between two for the
  whole home, ten days for the same one, and a matching pair four days after the last one, for two who are each other's best friend.
- What can be seen of it begins only by day, and while you are really there: the page is open, and you have touched something in the last minutes.
- Or when you press the button in the admin panel, under "Try a transformation".

## What happens for one form

1. The studio draws the creature as it is now (both, for a pair).
2. Opus gets the picture, the record and what it has lived through, and writes down what changes.
3. The code puts that on top of the old record. What has to stay is not taken from Opus at all.
4. The studio draws it and puts it through every movement. Opus gets the picture, and changes it or says that it is happy. At most 3 changes.
5. After the last change Opus looks once more and only chooses, or says that none is good enough. Then everybody stays as they are.

Only then does the creature begin to wrap itself up. So nobody ever waits for a model, and nobody wears what was not looked at.

## What it costs

| | Calls | A second egg | A pair |
| --- | --- | --- | --- |
| Happy with the first | 2 | $0.12 | $0.16 |
| **My guess: one change** | 3 | $0.22 | $0.30 |
| Three changes and a last look | 5 | $0.46 | $0.63 |

- **Never more than "Dollars for one new creature or transformation"** in the settings (it starts at $1). Before each call the most it could cost is written
  down and has to fit under that, the day and the month, together with eggs and scenes. The pause switch stops it too.
- At the pace it starts with, a home of three has at most about eight second eggs and six pairs in a month: about $4 to $5. More creatures bring it closer to
  one second egg every three days, about $6 a month together.
- Dollars for a million tokens: 4 in, 5 to store, 0.2 to read back, 20 out (Anthropic's price page, read 2026-12-22).

## What Opus can change

- **A second egg:** note, colors, pattern, ears, top, back, tail, neck, heart, own. At most one old part may go, and at least one has to be added; the code checks both.
- **A pair:** only additions in free places, and the colour of hands and feet.
- **Never:** name, eyes, mouth, nose, cheeks, muzzle, body, head, skin, arms, armLength, legs, legLength, moves, mind, voice.

## 1. The guide (sent with every call)

The same as for an egg: `draw/creature-guide.md`, below its line. It is printed in [PROMPTS.md](PROMPTS.md).

## 2. The first question, for a second egg

With the picture. What it has lived through is put together by code from what really happened (`world/lives.ts`); this life is made up.

~~~text
This time you do not invent a new creature. One that lives here already has wrapped itself up, as if in a second egg, and will come out changed. That happens now and then in its life. The picture shows it as it is now, and this is its record:

{"name":"Thunderpuff","note":"All bark, no lightning. It is working on the lightning.","body":{"plan":"float","shape":"wide","tall":0.8,"size":1.05},"head":{"shape":"wide","size":1},"skin":"cloud","colors":{"main":"#8d93ad","second":"#c9cfe2","accent":"#ffd84a"},"pattern":[],"eyes":{"kind":"glossy","count":2,"size":1.05,"spread":1.15,"height":0,"tall":1.05,"pupil":"round","color":"#c08a1e","sleepy":0,"follow":"face"},"mouth":"fang","nose":"none","muzzle":false,"cheeks":"none","top":{"kind":"cloudlet","size":1,"color":"#c9cfe2"},"arms":"nub","armLength":1,"legs":"stub","legLength":1,"own":[{"on":"body","at":180,"len":0.6,"widths":[0.05,0.08,0.04,0],"curl":20,"count":3,"spread":60,"both":false,"behind":true,"color":"#ffd84a","mat":"glow","tip":"point","tipMat":"smooth","wobble":0.3}],"moves":{"weight":0.25,"bounce":0.7,"tempo":0.85,"gait":"step"},"mind":{"bold":0.95,"cheer":0.3,"curious":0.4},"voice":{"kind":"chirp","pitch":0.59,"speed":0.85,"wobble":0.36}}

What it has lived through:
- It has lived here for 31 days.
- Of all things it was most often played with by the one who looks after the home, and after that stroked.
- Its best friend is Selvedge (It nibbled one small hole in the coat lining, and the moon came in. It has carried that bit of light about ever since, in case anybody else's pocket is dark.) They run after each other and comfort each other.
- It loves jumping out at others and watching butterflies and other small visitors.
- It has made: Tiny drum, Stack of pebbles.
- Its favourite place: the open middle of the path.

Show what this life has made of it: the same creature, turned up. Somebody who loves it must know it at first sight, and be delighted.

- **Its colours change,** clearly, and in a direction that its life and its idea explain.
- **Something is added** that changes the outline: one large thing that belongs to its idea and could only have grown on this one. One small thing may go with it.
- **Little is taken away.** What it had it still has, perhaps larger, brighter or of another material. At most 1 of its parts may go.
- Nothing may cover the face.

The code copies these fields from the old record, so leave them out: name, eyes, mouth, nose, cheeks, muzzle, body, head, skin, arms, armLength, legs, legLength, moves, mind, voice.
You can change: note, colors, pattern, ears, top, back, tail, neck, heart, own. Free places: ears, back, tail, neck, heart, and room for 3 more parts of its own. `own` is taken as a whole list: repeat the parts that stay. `null` takes a part away.
Write a new note: one or two short sentences about what it is now.

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "changes": {only the fields that change}}.
~~~

## 3. The first question, for a pair

~~~text
This time you do not invent a new creature. Two that live here already are best friends, and for some days they will match: each gets a few small additions, so that anybody sees at once that they belong together. The pictures show them as they are now, first Steepwell, then Selvedge.

The record of Steepwell:
{"name":"Steepwell","note":"A teapot that pours only for people it has forgiven.","body":{"plan":"blob","shape":"round","tall":0.88,"size":1.02},"head":{"shape":"wide","size":1},"skin":"glaze","colors":{"main":"#8fb8d6","second":"#f4ead6","accent":"#d98a4e"},"pattern":[{"kind":"belly","color":"#f4ead6","scale":1,"where":"all"}],"eyes":{"kind":"glossy","count":2,"size":0.95,"spread":1.05,"height":0,"tall":1.05,"pupil":"round","color":"#54402f","sleepy":0.2,"follow":"face"},"mouth":"tiny","nose":"none","muzzle":false,"cheeks":"blush","arms":"nub","armLength":1,"legs":"stub","legLength":0.7,"own":[{"on":"body","at":78,"len":0.75,"widths":[0.26,0.18,0.13,0.17],"curl":-58,"count":1,"both":false,"behind":true,"color":"#8fb8d6","mat":"glaze","tip":"round","tipMat":"smooth","wobble":0.1},{"on":"body","at":-82,"len":1.35,"widths":[0.09,0.1,0.1,0.09],"curl":235,"count":1,"both":false,"behind":true,"color":"#d98a4e","mat":"glaze","tip":"round","tipMat":"smooth","wobble":0.1},{"on":"head","at":0,"len":0.16,"widths":[0.34,0.3],"curl":0,"count":1,"both":false,"behind":true,"color":"#d98a4e","mat":"petal","tip":"ball","tipSize":0.11,"tipColor":"#f4ead6","tipMat":"smooth","wobble":0}],"moves":{"weight":0.7,"bounce":0.25,"tempo":0.35,"gait":"step"},"mind":{"bold":0.5,"cheer":0.5,"curious":0.3},"voice":{"kind":"coo","pitch":0.39,"speed":0.35,"wobble":0.22}}

What it has lived through:
- It has lived here for 40 days.
- Its best friend is Selvedge (It nibbled one small hole in the coat lining, and the moon came in. It has carried that bit of light about ever since, in case anybody else's pocket is dark.) They sit side by side and give each other things.

The record of Selvedge:
{"name":"Selvedge","note":"It nibbled one small hole in the coat lining, and the moon came in. It has carried that bit of light about ever since, in case anybody else's pocket is dark.","body":{"plan":"float","shape":"drop","tall":0.95,"size":0.92},"head":{"shape":"round","size":1.08},"skin":"fuzz","colors":{"main":"#EFE4D2","second":"#B08A7C","accent":"#FFD877","fade":"#D9C0AC","paws":"#B08A7C","hands":"#B08A7C"},"pattern":[],"eyes":{"kind":"glossy","count":2,"size":1.3,"spread":1.15,"height":-0.1,"tall":1.05,"pupil":"round","color":"#4A3540","sleepy":0.2,"follow":"face"},"mouth":"tiny","nose":"none","muzzle":false,"cheeks":"blush","ears":{"kind":"feather","size":1.1,"color":"#B08A7C"},"arms":"nub","armLength":0.9,"legs":"stub","legLength":0.7,"heart":{"kind":"moon","size":1.15,"color":"#FFD877"},"own":[{"on":"body","at":64,"len":1.9,"widths":[0.18,0.42,0.66,0.78,0.7,0.4],"curl":28,"count":1,"both":true,"behind":true,"color":"#B08A7C","mat":"petal","tip":"round","tipMat":"smooth","wobble":0.35},{"on":"body","at":114,"len":1.25,"widths":[0.16,0.36,0.52,0.5,0.28],"curl":20,"count":1,"both":true,"behind":true,"color":"#E3BFA6","mat":"petal","tip":"round","tipMat":"smooth","wobble":0.5}],"moves":{"weight":0.1,"bounce":0.45,"tempo":0.3,"gait":"step"},"mind":{"bold":0.25,"cheer":0.6,"curious":0.9},"voice":{"kind":"chirp","pitch":0.78,"speed":0.3,"wobble":0.29}}

What it has lived through:
- It has lived here for 38 days.
- Its best friend is Steepwell (A teapot that pours only for people it has forgiven.) They sit side by side and talk.

Give each of the two something that is plainly the other's, so that anybody who knows them sees at once whom it is matching: a small copy of one of the friend's own parts, in the friend's colour and material. Hands and paws may take the friend's colour too. Invent no new colour and no new thing. Use the friend's colour values exactly as its record gives them. Each keeps everything it has, and it has to be seen from across a meadow, on both of them.

- **Only add.** Nothing they have is changed or taken away, and their skin stays as it is.
- One or two additions for each are plenty. Nothing may cover a face, or a light in a chest.
- Steepwell: Free places: ears, top, back, tail, neck, heart, and room for 2 more parts of its own.
- Selvedge: Free places: top, back, tail, neck, and room for 3 more parts of its own.
- A matching look may have one part of its own more than the guide says, for what it borrows.
- In `own` write only the new parts. In `colors` you can set hands and paws, and nothing else.
- Write a new note for each: one or two short sentences.

Answer with one JSON object and nothing else: {"looks": "what each takes from the other", "changes": [{only what is added to Steepwell}, {only what is added to Selvedge}]}.
~~~

## 4. Each look, for a second egg

~~~text
Look 1: this is how it would come out, drawn from your changes. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

Compare it with the first picture. Is it plainly the same creature, at first sight? Is the change worth a big moment, or would somebody hardly notice? Can one see from the outline what was added? Is something hidden, broken, muddy, or in the way of the face?

If it needs work, answer with {"looks": "what does not work, and what you change", "changes": {only the fields that change, compared with the old record, all of them again}}. You will see the new one too.
If you would not change anything, answer with {"looks": "why it works", "done": true}.
Answer with one JSON object and nothing else. At most 3 more changes are possible.
~~~

If the code left something out, or something is wrong with it, that is said in the middle, and with a fault it cannot be approved:

~~~text
Look 2: this is how it would come out, drawn from your changes. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

- The code did not use everything as you wrote it. eyes: this stays as it was.
- This will not do. Too much of the old one is gone (tail, own part 2): at most 1 of its parts may go.

Compare it with the first picture. Is it plainly the same creature, at first sight? Is the change worth a big moment, or would somebody hardly notice? Can one see from the outline what was added? Is something hidden, broken, muddy, or in the way of the face?

If it needs work, answer with {"looks": "what does not work, and what you change", "changes": {only the fields that change, compared with the old record, all of them again}}. You will see the new one too.
As it is it cannot stay, so this one needs a change.
Answer with one JSON object and nothing else. At most 1 more change is possible.
~~~

## 5. Each look, for a pair

~~~text
Look 1: this is how the two would look, drawn from your changes, in the same order. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

Compare them with the first pictures. Is each of them plainly the same as before? Would somebody who sees only these two pictures say that they belong together, and see by what? Can you tell from each one alone which friend it borrowed from? Is something hidden, broken, muddy, or in the way of a face?

If it needs work, answer with {"looks": "what does not work, and what you change", "changes": [{everything that is added to the first}, {everything that is added to the second}]}. You will see the new one too.
If you would not change anything, answer with {"looks": "why it works", "done": true}.
Answer with one JSON object and nothing else. At most 3 more changes are possible.
~~~

## 6. The last look

~~~text
Look 3: this is how it would come out, drawn from your changes. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

Compare it with the first picture. Is it plainly the same creature, at first sight? Is the change worth a big moment, or would somebody hardly notice? Can one see from the outline what was added? Is something hidden, broken, muddy, or in the way of the face?

This was the last look, and nothing can be changed any more. Which look should it be? You can choose from: 1, 3.
Answer with {"looks": "why this one", "show": the number of the look}, or with "show": 0 if none of them would delight somebody who loves it. Then it stays as before.
Answer with one JSON object and nothing else.
~~~

For a pair:

~~~text
Look 3: this is how the two would look, drawn from your changes, in the same order. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

Compare them with the first pictures. Is each of them plainly the same as before? Would somebody who sees only these two pictures say that they belong together, and see by what? Can you tell from each one alone which friend it borrowed from? Is something hidden, broken, muddy, or in the way of a face?

This was the last look, and nothing can be changed any more. Which look should it be? You can choose from: 1, 2, 3.
Answer with {"looks": "why this one", "show": the number of the look}, or with "show": 0 if none of them would delight somebody who loves them. Then they stay as before.
Answer with one JSON object and nothing else.
~~~

## 7. Sent with every call

At most 12,000 tokens for an answer, thinking included (6,000 for the last look), adaptive thinking, effort `high`. No tools. About you
it says only how the creature was treated ("most often stroked by the one who looks after the home"), and nothing about this project.
