# spikes/home (throwaway): greybox of the creatures' home

The two rigged creatures from `spikes/rig` living together in a flat-shaded meadow or crystal cave, to find out whether
wandering a layout is fun to watch before any background art exists. Open `index.html` through a web server.

- `scenes/*.js`: a setting as data: lanes (depth tiers; a lane with `from`/`to` is a short raised area), connectors
  (ramp, stairs, hop), spurs, zones, props as coloured polygons, lighting, water, glows, motes.
- `terrain.js`: lanes and connectors into walk paths and ground. `walkmap.js`: the graph and pathfinding.
  `brain.js`: behaviour and the one meeting interaction (springs, hop and card flip are the rig's code).
  `home.js`: drawing, depth effects, camera, controls. `greybox.js`: shape helpers.
- `creature_*.js`, `textures/`, `settings*.json`, `vendor/`: copied unchanged from `spikes/rig`.
- `lie_cutout.py`: cuts the "lying asleep" drawings (`art/concepts/round2/c03-jelly-sleep.png`,
  `c04-leaf-cat-sleep.png`) into `textures/lie/`. A missing one shows a grey placeholder. The jelly's painted orb
  is removed and the live orb drawn in its place, at the standing size.
- Camera tilt slider: 0 to 12 extra degrees of looking down, default 6 (`#tilt=N`, remembered). See the note in `home.js`.
- Open patches (`patches` in a scene: ellipses on one tier, joined to the walk map by the lane points inside them):
  creatures roam them in any direction, rest, sit, lie down, and come to stand beside each other. Facing only changes on a
  clearly sideways move. Outlines show with the walk map; `#go=jelly:<patch id>` sends one there.
- Draw order: no depth buffer; every prop has a `sort` (default its z), a creature sorts by its z.
- Depth: perspective camera over tilted tiers, haze by distance, depth of field that grows with zoom (each prop has a
  sharp and a blurred copy that crossfade), blurred foreground pieces, contact shadows.
- Controls: wheel zooms around the pointer; wheel tilt, Shift + wheel or swipe pan sideways; drag and arrow keys pan any
  way (kept on the world); Ctrl/Cmd + wheel and pinch
  zoom. Click a creature to follow it or wake it. While following, the creature stays centred at the same size on
  screen (the wheel changes that size), and foreground pieces thin out when they would cover it. Settings: one or two creatures, pace, togetherness, how long it is
  ignored before it goes to bed, day/night, walk speed, time speed.
- Painted meadow (`paint` in the scene, drawn by `paint.js`): sky and two far strips, textured ground with dirt paths
  from the walk map, the pond, and every loose piece as an item in `scenes/meadow.js` (where it stands, size, ground row,
  sway). All pieces share one atlas and one vertex buffer that is split at the creatures' and tree's depths, so it is a
  handful of draw calls. Textures come from `meadow_art.py` (cut from `art/home/meadow/`; rerun it after changing art).
  Drawn without antialiasing. The cave is still flat polygons.
- Scenery rule: a standing object is an upright, unstretched card at one depth; only ground things (textures, trails,
  pond, tree roots, rugs) lie flat. Only the main routes show as trails; the other walk-map routes cross the grass.
  The tree house is one painting; its railing is a second piece drawn over it at the same place, so a creature on the
  deck stands between.
- **The cover-up** (how a card stands on the ground; reuse it in the cave with rocks, crystals and mushrooms). A painted
  base is curved, slanted or ragged, so a card meets the ground at only a point or two and the rest seems to float. No
  drawn shadow (a soft ellipse below a base reads as a gap). Instead something stands just in front of the base:
  1. `meadow_art.py` writes `textures/meadow/feet.js`: for 48 strips across each piece, its lowest painted row.
  2. `skirt(item, lift, ground, thick)` in `scenes/meadow.js` turns that into how far each strip is off the ground (or
     reaches below it) and plants tufts across the base, tall enough to hide the line, now and then with a flower.
     Strips higher than `lift` are overhangs (signpost arms, a tree house's deck) and are left alone; `thick` above 1
     gives taller, closer tufts for thin posts.
  3. The tufts share the item's depth, so they never slide off it as the camera moves, and are drawn just after it, so
     a creature still walks in front.
  Posts in water get a ripple ring instead (`pond.rings`). The offering stone needs nothing: its wide flat bottom has
  a tight contact shadow mostly hidden behind it.
- The moss bed (`bed.png`) is a card a little behind the back lane. A creature steps up onto its cushion (the `bed` spur
  ends above the ground), and `bedfront`, the front roll cut from the same painting, is drawn over its feet.
- Art pieces (`art` in a scene): the meadow's cozy hollow tree, painted on plain grey and cut by
  `piece_cutout.py pieces/tree.json` into `back` (the whole tree) and `front` (what covers a creature inside the
  hollow), sharp and blurred. Leaves and vines sway, lanterns flicker, painted specks twinkle. A creature climbs the
  steps to sleep inside. `#lean=mirror` or `#lean=4` tries it turned.
- **Root angle** slider (`#rootangle=0..90`, default 42): what touches the road lies on the ground, so it stays put against
  it. 0 folds flat at the tree's ground line; 60 lets the big root leave the trunk higher and come down in a long curve;
  above 60 the ends lift too, and 90 is one upright card, as first built.
- **Lens** and **card turn** sliders (experiment, remembered; `#lens=1..4`, `#turn=0..20`; 1 and 0 are the approved look).
  Lens moves the camera that many times farther back along the same line of sight with a narrower view, so flat ground
  skews less toward the edges. The sky and far strips, the blurred foreground, the near edge of the ground (with extra
  meadow, `apron` items) and the laid-down paint are re-derived from it. Card turn swings standing cards about the middle
  of their base toward the camera; pieces marked `fixed` (tree house, bed, jetty) and the hollow tree never turn.
  **Compare** (C) flips to today's look; **Reset camera** restores lens 1, turn 0, tilt +6. The cave's greybox
  stalactites and waterfall are not adjusted for a long lens.
- Follow zoom: starting to follow zooms in (never out) until a creature is that percent of the screen height
  (slider, default 22, remembered; `#followzoom=N`).
- Sitting (no new art): `sit` is a spring from standing to sitting (`brain.js`). The jelly swaps in a body with the
  painted legs trimmed off and puts two feet (from the sheet's separate leg) out in front, both pointing the way it
  faces, toes up; the cat does the same with its own feet. They sit by themselves in patches and at look/watch spots, can doze off or lie down from there, and stand
  before walking or turning. **Sit** button; sliders for squash, leg reach and each creature's foot angle (`#sitAngleCat=`, `#sitAngleJelly=`) (remembered; `#sit=jelly,cat`,
  `#sitSquash=`, `#sitReach=`, `#left=cat`, `#right=cat`).
- Publish with `publish.py <served dir>`, not a plain copy: it versions every URL so a reload gets the new code.
- Stills and checks (hash): `#scene=cave`, `who=jelly|cat|both`, `t=SEC`, `seed=N`, `at=jelly:<zone>`,
  `go=cat:<zone>`, `still`, `follow=cat`, `both`, `cx=X`, `cy=Y`, `zoom=Z`, `overview`, `ignore=SEC`, `labels`, `map`,
  `tod=0..1`, `meet=1`, `nohaze`, `nodof`, `noshade`, `film=T0,SPAN,N&track=jelly&cols=4`, `bench`, `live`, `aa=0|1`.
