# spikes/home (throwaway): greybox of the creatures' home

The two rigged creatures from `spikes/rig` living together in a flat-shaded meadow or crystal cave, to find out whether
wandering a layout is fun to watch before any background art exists. Open `index.html` through a web server.

- `scenes/*.js`: a setting as data (walk paths and links, zones, props as coloured polygons, lighting, glows, motes).
- `greybox.js`: shape helpers. `walkmap.js`: the graph and pathfinding. `brain.js`: behaviour and the one meeting
  interaction (springs, hop and card flip are the rig's code). `home.js`: drawing, camera, controls.
- `creature_*.js`, `textures/`, `settings*.json`, `vendor/`: copied unchanged from `spikes/rig`.
- Draw order: no depth buffer; every prop has a `sort` (default its z), a creature sorts by its z.
- Controls: drag to pan, click a creature to follow, Frame both, Zones, Walk map, day/night, walk speed, time speed.
- Stills and checks (hash): `#scene=cave`, `t=SEC`, `seed=N`, `at=jelly:main@3`, `go=cat:pond`, `follow=cat`, `cx=X`,
  `overview=1`, `labels=1`, `map=1`, `tod=0..1`, `meet=1`, `film=T0,SPAN,N&track=jelly`, `bench=1`, `aa=0|1`.
