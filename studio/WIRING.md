# Eggs in the world: what must be wired up

`world/`, `home/` and `draw/` were being changed by another session, so nothing there was touched. This is all that is left
to do, for whoever owns `world/`. `studio/tools/first-days.ts` does exactly this with the real rules of the world, and the
tests run it.

**What the world gets from the studio**

| | |
| --- | --- |
| `Nest` (`nest.ts`) | Plain data for the saved world: the egg with its creature, who was given out, two dates |
| `Incubator` (`incubator.ts`) | `shelf(given)`: finished creatures. `tend(home)`: makes missing ones in the background, never throws. `stop()` |

The creature moves into the saved world together with its egg. So hatching needs neither the studio nor a model.

## 1. `world/eggs.ts`
Move `studio/wiring/eggs.ts` there and shorten its imports. Two functions: `tendNest(life, shelf)` and `openEgg(life, id)`.
`HATCH_SECONDS` comes from `draw/`; if `world/` should not import that, write the 9 into the file.

## 2. `world/state.ts`
Add `nest?: Nest` to `World`. It may be missing in a saved world, so `version` stays 1. **Never put `nest` into any news:** the
page gets `world.eggs`, which holds the two colours and `ready`, and nothing else.

## 3. `world/server.ts`
- `Options`: `incubator?: Incubator`.
- `tick()`, right after `advance(...)`, only if there is an incubator:
  ```ts
  tendNest(this.life, () => incubator.shelf(nestOf(world).given));
  if (now - this.tendedAt > MINUTE) {
    this.tendedAt = now;
    const nest = nestOf(world);
    incubator.tend({ given: nest.given, residents: [...world.creatures.map((c) => c.record), ...(nest.egg ? [nest.egg.creature.record] : [])] });
  }
  ```
- `hear()`: `case 'open-egg': return openEgg(life, word.egg);`, and after a success `store.keepRecord(...)` for the new
  creature, as the constructor does for the others.
- `change()`: nothing. A higher number of creatures at home makes a resting egg ready at the next tick.
- `health()`: `eggsInReserve: incubator.shelf(nest.given).length`, `spentThisMonth` and `spentToday` from `purse.spent()`,
  `modelErrorsToday` from today's `incubator.mistakes`.
- `stop()`: `await incubator.stop()` first, for a minute at most. It finishes the step it is busy with. Without this a
  Firefox may stay behind and a paid answer may be lost.

## 4. `world/main.ts`
```ts
const folder = path.join(ask.data!, 'studio');
const purse = new FilePurse(path.join(folder, 'spending.jsonl'), () => world.settings.money);
const incubator = new Incubator({ folder, purse, studio: firefoxStudio, model: new Opus(ask.opus, readKey()), log: console.log });
```
- Only with a switch such as `--opus NAME`. Without it there is no incubator and no money can be spent. **From then on
  the server buys eggs by itself,** within the settings, so switching it on needs the owner's go.
- Use the folder that `first-eggs.ts` filled (`data/studio`): the eggs in it are found by themselves.
- `purse` asks for the settings every time, so the admin panel works at once, "pause" too.
- If `settings.models.creatures.use` is not `opus`, do not make an incubator: only Opus is known here.

## 5. A home that begins empty
`newWorld` already takes no creatures (`makeLife({ creatures: [] })`), and the days work with nobody at home. For the owner's
first three days the server must start that way, in a new `--data` folder. If a world that exists goes on instead, its
creatures count towards "creatures at home": with Steepwell there, the third egg rests until the number is raised.

## 6. Small things to check
- A scene in flight may still speak of an egg that has hatched meanwhile. `scenes.ts` hands the egg to the model as a
  thing: leave out beats whose `to` is gone.
- The others do not yet look up when somebody hatches. An event `hatched` is there to start from.
- `home/` and `draw/` need nothing: `egg`, `hatch` and `open-egg` are in the formats, and `hand.ts` already sends the tap.
  Nobody has watched a hatching in the real page yet, nor the page with nobody at home.
- The nightly copy holds the world and its nest, but not `data/studio/` (the reserve and the spending). Copy that too.
- `tools/serve.ts` hands out all of `studio/` as source text. There is nothing secret in it, but `studio/page/` and
  `studio/size.ts` would be enough.
