# home: the page

What the owner opens on PC and phone. Built by the **home page and sound** session (`docs/briefs/home.md`).

**Owns**
- The page, the camera, touch, bubbles, and the blur and glow over the whole picture.
- The place: its scenery, and `home/places/*.json`, which say where one can walk (`shared/place.ts`). `world/` reads
  those files.
- Sound: babble voices and small noises.
- The admin panel and the status page.

**Uses:** a `Stage` from `draw/` (`shared/drawing.ts`), and the news from the server or from a recording
(`shared/messages.ts`).

**Must not touch**
- `draw/`, `world/`, `mind/`, `studio/`.
- It never decides what happens. It may react to a touch at once, but what it means comes from the server.
- It shows only creatures that the server or a recording sends, and never makes one up.
