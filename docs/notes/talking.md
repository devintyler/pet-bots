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
Built (`talking-1` at 68f2b14), tested (969), merged into `hearts-tree`, **on the test home since 2027-01-02**; not in the
real game. Its new call is off (`REPLY.approved` false in `mind/prompts/approved.ts`): replies and requests are by code.
The prompt is `mind/prompts/reply.ts`; print every form free with `node mind/tools/trial-reply.ts` (in `hearts-tree`).
About $0.0002 a line, Haiku.

**2027-01-02: the owner approved the calls; one real Haiku call of each of the seven forms worked** (about $0.0002 each,
every answer usable, the request picked rightly; when told only that it does not feel like it, it made up "too sleepy").
Next: ask the owner to turn it on for the test home (they have not yet). Done then: one real call of each form (`--form NAME --paid --keys
/home/devin/Friend/pet-bots/.env`: request, chat, all, unwilling, cross, drum, nine); then the switch on (also run
`mind/tools/prompts-file.ts`, change the test that holds it off), test home, their yes to ship. Shipping with the switch
off already gives the real game code replies and requests.

**For the owner to confirm** (I recommend keeping each): busy in a scene it does it afterwards; shy at hearts 0 to 2
(always, 65 %, 35 %); willing at hearts 0 to 7 (30 to 95 %), always from 8; answers by code while calls are paused; a
refused request asks for no scene; to all only the answering one does give, toast or drum, and a line starting with a name
is for that one; the nine-heart chat takes requests too.
