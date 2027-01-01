# what lies over the home (branch `ui-build-5`)

## Why
Bubbles, notices and the short lines are seen all the time, and looked early-stage beside the grown cards (`card-settings.md`
holds what the owner wants). Built while the owner could not look: the decisions below are the builder's, theirs to change.

## Learned
- While it thinks, the world already sends a thought with only dots ("…", `world/answers.ts`) or "hmm…" (`world/talk.ts`). No bubble
  of the page's own is needed.
- The pictures and signs in bubbles have dark ink: on a dark body they need something pale under them.
- A line that breaks leaves its bubble as wide as it may be; `snug` in `home/bubbles.ts` draws it in to the words.

## Decisions
- One body for all of it: leaf-white by day, deep glass at night, water in the cave, wood in the old tree. A sprig grows once on
  the corner of what is said and of a notice (crystals in the cave), and is then still: some fantasy, nothing that busies the reading.
- Said and thought differ at a glance: said has a curled tail; thought is always a pale drop of dew with two small ones.
- Gold is yours or urgent: your own words, a great moment about to begin, somebody who wants a name, Done on the brush.
- The line that says what goes on has no box: words on a breath of mist, above the row of faces.
- Dots while it thinks are three small lights, on wide screens.
- Second look, `?bubbles=b`: no bubble at all, words on mist, two small lights rising to them from whoever speaks.
- Bubbles make no sound. The buttons among them (an answer, a tab at the edge, a notice, the way through, the name tag, Done) have
  the hover and press of the other buttons.
- No blurred glass: bubbles move with the creatures in every frame. A bubble is measured once, not in every frame (also on the phone,
  where it looks the same).

## Rejected
- The page's own thinking bubble while a talk waits: the world has one already.
- Deleting the old rules in `page.css`: the phone still uses every one of them.

## Where it stands
All of the form is in `home/ui/over.css`; `home/ui/over.ts` has the look, the sprig and the sounds. Both hold only while `data-over` is on
the page, which is on wide screens. Left: the phone. The drum, the echo of the stone and the names in the tree keep their look.
