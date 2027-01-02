# talking to them

## Why
A line said to a creature got no real reply: usually "oh" or the like, nothing to do with what was said. The owner also
wants to ask them to do things. Chosen as the next feature (2027-01-02), after the interface and the room ceremony.

## Learned (from the code; not checked by running it)
- The one-line say (to one or all, 5 a day, the setting `world.saying` allows 0 to 20): code reacts at once (turns,
  comes a step nearer), then the next scene hears the line (`world/saying.ts`, `mind/`, `APPROVED.yourWord` is on). Where
  no model answers, `world/dice/said.ts` makes a guess ("... is sure what you meant"). No spoken answer to the words
  themselves is asked for at once.
- At nine hearts: a chat on the card, Haiku (`world/talk.ts`, `mind/talk.ts`). The owner has not tried it.
- Any new words to a model are shown to the owner before they are sent.

## Decisions (2027-01-02)
- **Every said line gets a spoken reply at once**, in a bubble; then the creature does what was asked, if anything was.
  A paid call (Haiku, about $0.0001): show the prompt and make one real call of each form before it is on.
- The reply should know what is in front of the creature: what it does and holds, who is near, weather and time.
- **Any creature hears a request; hearts decide how willing it is.** A shy one says it is too shy, or giggles and runs
  off: made by code, no call for that.
- The daily limit stays (the owner doubts it is needed); **it starts at 20** (the real world may have 5 saved).
- Code decides what happens: the model picks from requests code offers (as everywhere).

## What can be asked (all agreed)
Come here · go and sit by the fire · play with that toy · go to bed · toast a marshmallow · go play with <a friend> ·
show me your favourite thing · show me your room · go to the cave, or the glade · sing at the crystals · give that to
<a friend> · dance · **play the drum game** (heart 8 has it, `world/rhythm.ts`; decide what a creature below eight
says). Not "follow me"; nothing about a bath until there is one.
Most of these they already do by themselves; singing at the crystals and showing a favourite thing are not checked.

## Also agreed
- To "all", friends react to each other (one copies or teases another).
- Names the owner gave to things and places are understood ("go to the echo stone").

## Where it stands
A builder (Opus agent, branch `talking-1`) was started the night of 2027-01-02 and is building. The note left some things
open; it was told these, **for the owner to confirm**:
- The new call has its own approval flag, off: `--paid talk` is already on in the game and test home. Until then replies
  and requests work by code alone.
- One call per said line, even to all (one or two answer aloud).
- A line carried out as a request asks for no scene; other lines reach the next scene as now.
- The limit setting may go up to 50; a saved 5 becomes 20.

Next: read its report, show the owner the prompt word for word, their go, one real call of each form, test home, try-it
rows, their yes to ship.
