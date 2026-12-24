# What Opus would be asked for the transformation ideas

Made by `make.ts` from `ideas.ts`. Model: Opus, as named in `mind/models.ts`, effort high, at most 12000 tokens an answer. At most $3 in all, counted in
`spending.jsonl`. The fixed text in front of everything is the creature guide, `draw/creature-guide.md`, below its line.

## second-egg

With a picture of the creature as it is now.

```
This time you do not invent a new creature. One that lives here already is about to transform, which happens a few times in its life at most. The picture shows it as it is now, and this is its record:

{"name":"Rustlewhirl","note":"A small whirlwind that grew too fond of its dry leaves to ever put them down. It drifts about showing them to everyone, and gets dizzy when it is happy.","body":{"plan":"float","shape":[0.22,0.42,0.38,0.68,0.62,0.94,0.88,1.25,1.12],"tall":0.88,"size":1.12},"head":{"shape":"wide","size":1},"skin":"leaf","colors":{"main":"#f1dfae","second":"#fbf0cf","accent":"#c4432b","fade":"#d8a868","hands":"#d8a868"},"pattern":[{"kind":"bands","color":"#c8925a","scale":1,"where":"body"}],"eyes":{"kind":"glossy","count":2,"size":1.2,"spread":1,"height":0.2,"tall":1.05,"pupil":"round","color":"#6b3a24","sleepy":0,"follow":"face"},"mouth":"smile","nose":"none","muzzle":false,"cheeks":"blush","arms":"nub","armLength":0.75,"legs":"stub","legLength":1,"own":[{"on":"body","at":4,"len":0.95,"widths":[0.05,0.08,0.19,0.24,0.15,0.02],"curl":85,"count":3,"spread":84,"both":false,"behind":true,"color":"#c4432b","mat":"leaf","tip":"point","tipMat":"smooth","wobble":0.7},{"on":"body","at":-8,"len":0.72,"widths":[0.05,0.07,0.16,0.2,0.12,0.02],"curl":85,"count":2,"spread":50,"both":false,"behind":true,"color":"#e39a2e","mat":"leaf","tip":"point","tipMat":"smooth","wobble":0.85},{"on":"body","at":-84,"len":0.55,"widths":[0.04,0.06,0.15,0.18,0.11,0.02],"curl":70,"count":1,"both":false,"behind":true,"color":"#b0703f","mat":"leaf","tip":"point","tipMat":"smooth","wobble":0.9},{"on":"body","at":80,"len":0.55,"widths":[0.04,0.06,0.15,0.18,0.11,0.02],"curl":70,"count":1,"both":false,"behind":true,"color":"#b0703f","mat":"leaf","tip":"point","tipMat":"smooth","wobble":0.9}],"moves":{"weight":0.08,"bounce":0.6,"tempo":0.65,"gait":"step"},"mind":{"bold":0.45,"cheer":0.85,"curious":0.8},"voice":{"kind":"hum","pitch":0.6,"speed":0.55,"wobble":0.85}}

What kind of change this is: It wraps itself up for some days, like in a second egg, and comes out as something new.

What it has lived through: It has lived here for three months. It made more things than anybody else: crowns of leaves, small piles, drawings of its friends. It carried everything it liked to one spot under the old tree and slept there. In the last week it wound its leaves round itself, tighter every night, until only a big rustling bundle was left.

What comes out of the bundle? It is grown up now, and what it did most, collecting and making, has shaped its body. This is the largest change there is: a new outline, new parts, new colours if they fit. But its friends must know it at once: the face stays, and one thing about it must still say "whirl of dry leaves".

These fields stay exactly as they are, because the code copies them from the old record: name, eyes, mouth, nose, cheeks, voice. Everything else is yours. Whoever loved the old one should be delighted, and never feel that it was swapped for another. Write a new note: one or two short sentences about what it is now.

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "record": {the whole new record}}.
```

## feeling

With a picture of the creature as it is now.

```
This time you do not invent a new creature. One that lives here already is about to transform, which happens a few times in its life at most. The picture shows it as it is now, and this is its record:

{"name":"Thunderpuff","note":"All bark, no lightning. It is working on the lightning.","body":{"plan":"float","shape":"wide","tall":0.8,"size":1.05},"head":{"shape":"wide","size":1},"skin":"cloud","colors":{"main":"#8d93ad","second":"#c9cfe2","accent":"#ffd84a"},"pattern":[],"eyes":{"kind":"glossy","count":2,"size":1.05,"spread":1.15,"height":0,"tall":1.05,"pupil":"round","color":"#c08a1e","sleepy":0,"follow":"face"},"mouth":"fang","nose":"none","muzzle":false,"cheeks":"none","top":{"kind":"cloudlet","size":1,"color":"#c9cfe2"},"arms":"nub","armLength":1,"legs":"stub","legLength":1,"own":[{"on":"body","at":180,"len":0.6,"widths":[0.05,0.08,0.04,0],"curl":20,"count":3,"spread":60,"both":false,"behind":true,"color":"#ffd84a","mat":"glow","tip":"point","tipMat":"smooth","wobble":0.3}],"moves":{"weight":0.25,"bounce":0.7,"tempo":0.85,"gait":"step"},"mind":{"bold":0.95,"cheer":0.3,"curious":0.4},"voice":{"kind":"chirp","pitch":0.59,"speed":0.85,"wobble":0.36}}

What kind of change this is: One great feeling runs over, and for some hours it has another form. Then it changes back, and can do it again when the feeling returns.

What it has lived through: It has barked at everything for weeks, and there was never any lightning. Today its small, shy friend was frightened by a noise in the dark. It flew in between, barked as loud as it could, and this time the lightning came.

Show the form it has while it is full of courage: the storm it always wanted to be. It lasts only for some hours, so it is clearly the same creature, turned up: the same body and face, but its colours, its light and what grows on it may change a lot. Proud, not dangerous.

These fields stay exactly as they are, because the code copies them from the old record: name, eyes, mouth, nose, cheeks, note, body, head, skin, legs, arms. Everything else is yours. Whoever loved the old one should be delighted, and never feel that it was swapped for another.

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "record": {the whole new record}}.
```

## pair-steepwell

With a picture of the creature as it is now.

```
This time you do not invent a new creature. One that lives here already is about to transform, which happens a few times in its life at most. The picture shows it as it is now, and this is its record:

{"name":"Steepwell","note":"A teapot that pours only for people it has forgiven.","body":{"plan":"blob","shape":"round","tall":0.88,"size":1.02},"head":{"shape":"wide","size":1},"skin":"glaze","colors":{"main":"#8fb8d6","second":"#f4ead6","accent":"#d98a4e"},"pattern":[{"kind":"belly","color":"#f4ead6","scale":1,"where":"all"}],"eyes":{"kind":"glossy","count":2,"size":0.95,"spread":1.05,"height":0,"tall":1.05,"pupil":"round","color":"#54402f","sleepy":0.2,"follow":"face"},"mouth":"tiny","nose":"none","muzzle":false,"cheeks":"blush","arms":"nub","armLength":1,"legs":"stub","legLength":0.7,"own":[{"on":"body","at":78,"len":0.75,"widths":[0.26,0.18,0.13,0.17],"curl":-58,"count":1,"both":false,"behind":true,"color":"#8fb8d6","mat":"glaze","tip":"round","tipMat":"smooth","wobble":0.1},{"on":"body","at":-82,"len":1.35,"widths":[0.09,0.1,0.1,0.09],"curl":235,"count":1,"both":false,"behind":true,"color":"#d98a4e","mat":"glaze","tip":"round","tipMat":"smooth","wobble":0.1},{"on":"head","at":0,"len":0.16,"widths":[0.34,0.3],"curl":0,"count":1,"both":false,"behind":true,"color":"#d98a4e","mat":"petal","tip":"ball","tipSize":0.11,"tipColor":"#f4ead6","tipMat":"smooth","wobble":0}],"moves":{"weight":0.7,"bounce":0.25,"tempo":0.35,"gait":"step"},"mind":{"bold":0.5,"cheer":0.5,"curious":0.3},"voice":{"kind":"coo","pitch":0.39,"speed":0.35,"wobble":0.22}}

What kind of change this is: Two best friends change in the same moment and become a matching pair.

What it has lived through: Its best friend is Selvedge, a shy moth that carries a bit of moonlight in its chest and has soft brown and cream wings. Every evening the two sat on the jetty: Selvedge gave the light, and Steepwell, the teapot, poured. By now they walk alike and nod at the same moment.

It changes together with Selvedge, and the two become a pair, as a cup belongs to its saucer. Steepwell stays a teapot, but something of the moth and its moonlight has become part of it. Give the pair ONE sign that both can wear, so that anybody sees that they belong together, and say in "looks" what it is.

These fields stay exactly as they are, because the code copies them from the old record: name, eyes, mouth, nose, cheeks, voice, mind. Everything else is yours. Whoever loved the old one should be delighted, and never feel that it was swapped for another. Write a new note: one or two short sentences about what it is now.

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "record": {the whole new record}}.
```

## pair-selvedge

With a picture of the creature as it is now.

```
This time you do not invent a new creature. One that lives here already is about to transform, which happens a few times in its life at most. The picture shows it as it is now, and this is its record:

{"name":"Selvedge","note":"It nibbled one small hole in the coat lining, and the moon came in. It has carried that bit of light about ever since, in case anybody else's pocket is dark.","body":{"plan":"float","shape":"drop","tall":0.95,"size":0.92},"head":{"shape":"round","size":1.08},"skin":"fuzz","colors":{"main":"#EFE4D2","second":"#B08A7C","accent":"#FFD877","fade":"#D9C0AC","paws":"#B08A7C","hands":"#B08A7C"},"pattern":[],"eyes":{"kind":"glossy","count":2,"size":1.3,"spread":1.15,"height":-0.1,"tall":1.05,"pupil":"round","color":"#4A3540","sleepy":0.2,"follow":"face"},"mouth":"tiny","nose":"none","muzzle":false,"cheeks":"blush","ears":{"kind":"feather","size":1.1,"color":"#B08A7C"},"arms":"nub","armLength":0.9,"legs":"stub","legLength":0.7,"heart":{"kind":"moon","size":1.15,"color":"#FFD877"},"own":[{"on":"body","at":64,"len":1.9,"widths":[0.18,0.42,0.66,0.78,0.7,0.4],"curl":28,"count":1,"both":true,"behind":true,"color":"#B08A7C","mat":"petal","tip":"round","tipMat":"smooth","wobble":0.35},{"on":"body","at":114,"len":1.25,"widths":[0.16,0.36,0.52,0.5,0.28],"curl":20,"count":1,"both":true,"behind":true,"color":"#E3BFA6","mat":"petal","tip":"round","tipMat":"smooth","wobble":0.5}],"moves":{"weight":0.1,"bounce":0.45,"tempo":0.3,"gait":"step"},"mind":{"bold":0.25,"cheer":0.6,"curious":0.9},"voice":{"kind":"chirp","pitch":0.78,"speed":0.3,"wobble":0.29}}

What kind of change this is: Two best friends change in the same moment and become a matching pair.

What it has lived through: Its best friend is Steepwell, a round teapot of blue glaze. Every evening the two sat on the jetty: Selvedge gave the light of the moon in its chest, and Steepwell poured. By now they walk alike and nod at the same moment.

It changes together with Steepwell, who has changed already: its new record is below. Selvedge stays a moth with moonlight, but something of the teapot has become part of it. It must wear the sign of the pair that Steepwell wears, in its own way.

These fields stay exactly as they are, because the code copies them from the old record: name, eyes, mouth, nose, cheeks, voice, mind. Everything else is yours. Whoever loved the old one should be delighted, and never feel that it was swapped for another. Write a new note: one or two short sentences about what it is now.

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "record": {the whole new record}}.
```

## journey

With a picture of the creature as it is now.

```
This time you do not invent a new creature. One that lives here already is about to transform, which happens a few times in its life at most. The picture shows it as it is now, and this is its record:

{"name":"Beware","note":"It hatched with two truly fearsome horns, but the attic was so hot that evening that one of them went soft. It still charges at everybody, and it tickles.","body":{"plan":"quad","shape":"loaf","tall":0.95,"size":1.12},"head":{"shape":"cheeky","size":1.1},"skin":"smooth","colors":{"main":"#3F86A0","second":"#A8D5D8","accent":"#FFB27A","fade":"#62A6B8","paws":"#A8D5D8"},"pattern":[],"eyes":{"kind":"glossy","count":2,"size":1,"spread":1.1,"height":-0.1,"tall":0.95,"pupil":"round","color":"#23344F","sleepy":0,"follow":"face"},"mouth":"fang","nose":"none","muzzle":true,"cheeks":"blush","tail":{"kind":"long","size":0.9,"color":"#3F86A0"},"arms":"paw","armLength":1,"legs":"stub","legLength":0.85,"own":[{"on":"head","at":-34,"len":1,"widths":[0.23,0.21,0.17,0.12,0.05],"curl":40,"count":1,"both":false,"behind":false,"color":"#FFF0D2","mat":"horn","tip":"point","tipColor":"#FFB27A","tipMat":"smooth","wobble":0},{"on":"head","at":38,"len":1.6,"widths":[0.23,0.22,0.2,0.17,0.13,0.1,0.06],"curl":155,"count":1,"both":false,"behind":false,"color":"#FFF0D2","mat":"horn","tip":"round","tipSize":0.6,"tipColor":"#FFB27A","tipMat":"smooth","wobble":0.6}],"moves":{"weight":0.8,"bounce":0.35,"tempo":0.65,"gait":"step"},"mind":{"bold":0.95,"cheer":0.7,"curious":0.5},"voice":{"kind":"growl","pitch":0.26,"speed":0.65,"wobble":0.26}}

What kind of change this is: It goes away on a journey by itself and comes back changed by the place where it was.

What it has lived through: For days it stood in front of the ring of stones and stared. Then it went through, alone. On the other side is a cave full of crystals: violet and turquoise, dark and quiet, with light that comes out of the stone. It charged at everything there too. After two days it came back through the ring.

Show how it came home. Its body and its face are the same, but the cave has rubbed off on it: what its skin and its horns are made of, its colours, a pattern, perhaps something that has begun to grow on it. One horn is still straight and the other one is still soft and curled. A traveller, a little proud of it.

These fields stay exactly as they are, because the code copies them from the old record: name, eyes, mouth, nose, cheeks, body, head, muzzle, arms, legs, legLength, voice, mind. Everything else is yours. Whoever loved the old one should be delighted, and never feel that it was swapped for another. Write a new note: one or two short sentences about what it is now.

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "record": {the whole new record}}.
```

## treasure

With a picture of the creature as it is now.

```
This time you do not invent a new creature. One that lives here already is about to transform, which happens a few times in its life at most. The picture shows it as it is now, and this is its record:

{"name":"Rustlewhirl","note":"A small whirlwind that grew too fond of its dry leaves to ever put them down. It drifts about showing them to everyone, and gets dizzy when it is happy.","body":{"plan":"float","shape":[0.22,0.42,0.38,0.68,0.62,0.94,0.88,1.25,1.12],"tall":0.88,"size":1.12},"head":{"shape":"wide","size":1},"skin":"leaf","colors":{"main":"#f1dfae","second":"#fbf0cf","accent":"#c4432b","fade":"#d8a868","hands":"#d8a868"},"pattern":[{"kind":"bands","color":"#c8925a","scale":1,"where":"body"}],"eyes":{"kind":"glossy","count":2,"size":1.2,"spread":1,"height":0.2,"tall":1.05,"pupil":"round","color":"#6b3a24","sleepy":0,"follow":"face"},"mouth":"smile","nose":"none","muzzle":false,"cheeks":"blush","arms":"nub","armLength":0.75,"legs":"stub","legLength":1,"own":[{"on":"body","at":4,"len":0.95,"widths":[0.05,0.08,0.19,0.24,0.15,0.02],"curl":85,"count":3,"spread":84,"both":false,"behind":true,"color":"#c4432b","mat":"leaf","tip":"point","tipMat":"smooth","wobble":0.7},{"on":"body","at":-8,"len":0.72,"widths":[0.05,0.07,0.16,0.2,0.12,0.02],"curl":85,"count":2,"spread":50,"both":false,"behind":true,"color":"#e39a2e","mat":"leaf","tip":"point","tipMat":"smooth","wobble":0.85},{"on":"body","at":-84,"len":0.55,"widths":[0.04,0.06,0.15,0.18,0.11,0.02],"curl":70,"count":1,"both":false,"behind":true,"color":"#b0703f","mat":"leaf","tip":"point","tipMat":"smooth","wobble":0.9},{"on":"body","at":80,"len":0.55,"widths":[0.04,0.06,0.15,0.18,0.11,0.02],"curl":70,"count":1,"both":false,"behind":true,"color":"#b0703f","mat":"leaf","tip":"point","tipMat":"smooth","wobble":0.9}],"moves":{"weight":0.08,"bounce":0.6,"tempo":0.65,"gait":"step"},"mind":{"bold":0.45,"cheer":0.85,"curious":0.8},"voice":{"kind":"hum","pitch":0.6,"speed":0.55,"wobble":0.85}}

What kind of change this is: A thing that it never lets go of becomes a part of it.

What it has lived through: Long ago the owner gave it a small star that shines, "Borrowed star". It has carried the star every day since then, slept on it, and never swapped it for anything. This morning the star is nowhere to be found, and Rustlewhirl shines.

The star has become a part of its body. This is a small change with a clear meaning: the star, its light and its warm yellow must be seen at once, in a place that makes sense for a whirlwind of leaves, and the rest has only shifted a little to go with it.

These fields stay exactly as they are, because the code copies them from the old record: name, eyes, mouth, nose, cheeks, body, voice, mind, moves, arms, legs. Everything else is yours. Whoever loved the old one should be delighted, and never feel that it was swapped for another. Write a new note: one or two short sentences about what it is now.

Answer with one JSON object and nothing else: {"looks": "what changes, and why it follows from its life", "record": {the whole new record}}.
```

## After each picture

```
Picture 2: this is how it looks after the change, drawn from your record. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings.

- (what the soak test found, if anything)

Compare it with the first picture. Is it plainly the same creature? Is the change worth a big moment, or would somebody hardly notice? Can one see from the outline what happened to it? Is something hidden, broken, muddy, or in the way of the face?

If it needs work, answer with {"looks": "what does not work, and what you change", "record": {the whole new record}}.
If you would not change anything, answer with {"looks": "why it works", "done": true}.
Answer with one JSON object and nothing else. At most 2 more changes are possible.
```

## The last picture

```
Picture 4: this is how it looks after the change, drawn from your record. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings.

Compare it with the first picture. Is it plainly the same creature? Is the change worth a big moment, or would somebody hardly notice? Can one see from the outline what happened to it? Is something hidden, broken, muddy, or in the way of the face?

Nothing can be changed any more. Which one should it become? You can choose from these pictures: 2, 3, 4.
Answer with one JSON object and nothing else: {"looks": "why this one", "show": the number of the picture}.
```
