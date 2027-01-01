# Arms before the face, and stones on the floor (B55, B56)

## Why
The owner saw the back arm of a round creature come in front of its body, flip, or seem to grow out of its mouth when it
clapped or was shocked while facing left or right. They also saw the first stone of a heap float a little.

## Learned
- B55 is every creature whose head and body are one (blob, float). Turned to the side, the far shoulder lies right beside the
  mouth, so an arm between the two folds up into a lump. Clapping also moved that arm from front to back in one frame, with the
  hand still over the face, several times a second.
- Creatures with a head of their own are fine: their arms come up from below the face.
- The hand positions that cross the body: `mouth`, `heart`, `eyes`, `belly`, `cross` (`draw/motion/hands.ts`).
- B56 is only floaters. Stones were placed from the creature's own zero, which hangs in the air: the middle of the first one
  was 0.21 to 0.24 above the floor, and 0.05 for everybody else.
- A page that throws away its only stage between pictures compiles every shader again (2 minutes instead of 8 seconds for a
  sheet). Keep one stage to the end.

## Decisions
- An arm without room is `tucked`: it stays behind the body, and its hand shows just past the edge. That is how the pose would
  look from the side. It holds for the near arm too, when somebody looks back over its shoulder.
- An arm changes sides only while its hand is beside the body. Until then it goes back to hanging.
- Once a hand is up it changes its mind late (the limits in `crowded`), or a wandering gaze would make it swing.
- Nothing changes sides in the middle of a turn.
- `mover.onGround` is for whatever is built or worked at on the ground.

## Rejected
- The far arm in front but shorter: it still covers the mouth, which is what the owner saw.
- The same rule for creatures with a head: there is room, and both hands look better.
- Changing how a laugh looks from the front (a leaf arm folds up a little there): what faces forward was to stay as it was.

## Where it stands
Built on the branch `draw-fix-1`, not merged and not pushed. Both rows are `to try`; the owner judges the look. Pictures:
`/home/devin/pets-test/draw-fix/pictures/side-by-side/`. To look at it again: `/draw/look/arms.html`.
Next: the owner's answer. Then this note goes to `docs/archive/`.
