# Three sessions side by side

Read this first, then your own brief: [drawing](drawing.md), [world](world.md), [home page and sound](home.md).

**The goal of this round:** the owner opens the page and watches **one creature, without any model**, for ten minutes, and
wants to keep watching. They can pick it up, drop it, follow it and hear it. Two creatures can already keep each other
company.

## Before you start
1. Start from the latest `origin/main`, on your branch: `build/drawing`, `build/world` or `build/home`.
2. Read `CLAUDE.md`, `docs/architecture.md`, `docs/decisions.md` to the end (the newest facts win), `shared/README.md`
   and the README of your folder.
3. `npm ci`, then `npm test`. That checks the types and runs all tests. Your own tests are `*.test.ts` files in your
   folder; they are found by themselves.

## Working side by side
- **Edit only your own folder.** If another one needs a change, write it in your summary.
- **`shared/`, `tools/` and `package.json`** belong to everybody: change them only in a small commit of its own, merged
  into `main` at once (see `shared/README.md`). Merge `origin/main` into your branch every time you start working.
- **Nobody waits.** Each brief says what to use until the others are ready.
- Commit as you go and push your branch. Merge into `main` when your part passes its checks and `npm test` is green.
  Your lines in `docs/decisions.md` go in with that merge.
- TypeScript runs as it is, in Node and in the browser: write `.ts` in imports, and nothing that has to be built (no
  `enum`; the type check says so).

## Showing something
- `node tools/serve.ts PORT 192.168.50.92` makes your pages reachable from the owner's phone. Ports: drawing 8801, world
  8802, home 8803. Stop your server when you are done.
- **Port 8799 and `build-web/` in the main checkout are the owner's test pages.** Leave both alone.
- There is no Playwright on this machine. Check pages with Firefox without a window, as `spikes/creature-test/studio.js`
  does. You cannot see motion: say so, and ask the owner to judge it.

## For all three
- **No paid calls,** and no key is needed. Nothing in this round talks to a model.
- **No creature is shown that was not looked at first.** On anything the owner may open, use only creatures that pass
  `CreatureFile`: the four in `shared/examples/creatures/`, or others from `spikes/creature-test/favourites.json`, which
  the owner chose. Records rolled with dice are for hidden tests.
- The owner's settings are the defaults: card flip, the whole face follows (a record may choose the pupils), speed 0.7.
- The owner reads the code to learn: small files, plain names, a short note where a choice is not obvious.
- End with something to watch, and a short plain summary: what works, what does not, what only the owner can judge.
