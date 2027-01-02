# How a builder tests

Everything is still checked; this is only the quick way through it.

**1. While working:** `npm run check -- <the test files of what you change>`. Before a commit `npm run check`.

**2. Looking at it.** Your own server, on your own port, with your own folder (never `data/`, never `--paid`):

```
node world/main.ts 8859 127.0.0.1 --place home/places/glade-deep.json --test-hearts --practice-forms --data FOLDER
   (the first time also --with steepwell --with selvedge --with beware)
export NODE_PATH=/tmp/owl7/pw/node_modules                                    where Playwright is on this machine; install nothing
node tools/look.ts 8859 --data FOLDER --out PICTURES                          a picture as soon as the page is ready (--phone, --with '?hour=21')
node tools/look.ts 8859 --data FOLDER --out PICTURES --room-at 8,18.5,26      a room's opening at these seconds of STEPS, about 4 s each
node tools/look.ts 8859 --data FOLDER --out PICTURES --run my-script.mjs      your script gets `page` (Playwright), `shot`, `log`
```

- It signs in, waits for the page, counts its errors (then it ends with 1) and closes its browser whatever happens. Do not wait a fixed time:
  ready took from 9 to 36 s, by how busy the machine is. It keeps the graphics' shaders in `FOLDER/look-browser`, so the first time is slower.
- After a change to `world/` or `shared/` restart your server. A phone that has just opened is sitting back: tap once and its bar comes.
- In a script, `scenes.play('title')`, `scenes.ask(…)`, `roomOpening.time` and `pets` are there. `pets.clock.speed(0)` holds everything that goes by the
  home's clock while a picture is taken, which itself takes two seconds.
- **`--room-at` shows** the building, the light, the view, who stands where and what they are doing, as in a playthrough. **It does not show**
  the gathering, what led up to the moment more than 2 s earlier, sound, or whether the motion is smooth. Colours, and who stands on which side, are
  another throw of the dice each time, as in the game. So: pictures while you work, one playthrough of the whole scene at the end.
- Another scene can have the same if its drawing follows from the time alone: let the world begin it in the middle (`inTheMiddle` in
  `world/ceremony.ts`), and hold both ways against each other in a test.

**3. At the end, once:** commit, **merge `main` into your branch**, commit, then `npm test`. Then the design session's `npm run test:merge` finds
that this very tree has passed and runs nothing. If `main` moves on after that, it runs everything: no harm, only 3 minutes.
Not while another session runs everything: two at once take twice as long each. `npm test -- --slowest` also names the slowest tests.

**4. Close** your server, your browsers and your scripts, by the number you started them with.
