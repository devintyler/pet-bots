# talking to them

## Why
A line said to a creature got no real reply, only a line at the bottom about what it was or was not sure you meant.
The owner also wants to ask them to do things (`backlog.md`: come here, sit by the fire, play with that toy, go to
bed; not "follow me"). Chosen as the next feature (2027-01-02).

## Learned (from the code)
- The one-line say (to one or all, a few a day): code reacts at once (turns, comes a step nearer), then the next scene
  hears the line (`world/saying.ts`). Where no model answers, `world/dice/said.ts` makes a guess and writes "... is sure
  what you meant" below. No spoken answer to the words themselves is asked for at once.
- At nine hearts: a chat on the card, Haiku, answers in a bubble (`world/talk.ts`).
- Any new words to a model are shown to the owner before they are sent.

## Where it stands
Asking the owner: which of the two failed them; from which heart they do what is asked; whether every said line gets a
spoken answer at once.
