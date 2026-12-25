# studio: drawing without a screen, and eggs

Makes new creatures. Opus writes one, sees it drawn, changes it, and only then may it hatch. **Everything works and is
tested with a pretend Opus; the real one has not been asked yet and nothing has been spent.** What it would be sent, and
what that costs: [PROMPTS.md](PROMPTS.md). In the running world it is used by
`world/models.ts` and `world/eggs.ts`.

## How a creature is made

```
dice.ts -> Opus writes a record -> studio.ts draws it and runs the soak test -> Opus looks -> changes it (at most 3 times)
        -> a last look that only chooses -> the egg is ready -> the nest -> hatches
```

| File | What it does |
| --- | --- |
| `dice.ts` | The starting point of an egg: a place, a thing, a material, an odd word |
| `prompts.ts` | Every word that Opus is sent |
| `maker.ts` | **Makes one creature, step by step. The place to read first** |
| `studio.ts`, `page/` | A Firefox without a window: draws twelve tiles, puts the creature through everything, looks at every pixel |
| `page/clip.ts` | The same browser films creatures side by side: a sheet of pictures that ffmpeg cuts apart (used by `spikes/transform-ideas/`) |
| `tailor.ts` | **New forms for somebody who lives here already:** a second egg, or matching looks for two. The same loop as `maker.ts` |
| `forms.ts` | What a new form may change. The code keeps the face and the body, whatever Opus writes |
| `form-prompts.ts` | Every word for that: [PROMPTS-FORMS.md](PROMPTS-FORMS.md) |
| `talk.ts` | Asking and paying, shared by `maker.ts` and `tailor.ts` |
| `alike.ts` | Is it too much like somebody who is here already? Opus is told, and decides |
| `money.ts` | The locks: month, day and creature (settings), "pause", and a hard cap for the first eggs |
| `model.ts`, `pretend.ts` | Opus, and a pretend one that rolls dice and makes mistakes |
| `incubator.ts` | Keeps eggs in store: three before the first day, then one for the nest and a spare for the shop |
| `nest.ts` | **For `world/`:** when an egg turns up, when it can be opened, who is in it. Rules only |
| `shelf.ts` | **For `world/`:** the finished eggs in the folder. Needs no model, so they hatch also without paid calls |
| `limits.ts` | The numbers that are not settings |

## Must keep to

- **No creature is shown that was not looked at.** Only `Maker.#ready` writes `looked`, and only for a record that was drawn,
  sent to Opus as a picture and passed the soak test. After a change there is always another look; if there is no money
  for a change *and* a look, there is no change.
- The guide is `draw/creature-guide.md`. Nothing the owner likes, dislikes or does is passed on.
- What a pretend Opus made carries `real: false` and is never handed out to the real world.
- Every call passes the locks, every new try as well. What may have been paid stays counted.

## Trying it (free)

```
node studio/tools/practice.ts         the first days with real drawings and a pretend Opus; about three minutes
node studio/tools/first-eggs.ts       says what the paid run would do, and stops
node studio/tools/prompts-page.ts     makes PROMPTS.md again after a change to a prompt
node studio/tools/form-prompts-page.ts    the same for PROMPTS-FORMS.md
```

The paid run is `first-eggs.ts --model NAME --paid`. It needs the owner's go.

## Good to know

- **Forms** are files in `data/studio/forms/`, one for each order, and their money is in the same `spending.jsonl` as the eggs'. What the pretend model
  makes (`pretend-forms.ts`) is marked, and the real tailor never hands it out.

- Eggs, pictures and the spending are files in `data/studio/` (not in git). **Looking there spoils the surprise.**
- A stopped run goes on where it was. If something fails, it rests for an hour, then two, four, and at most a day.
- An egg is given up, and other dice are rolled, if its dollar is used up, if five answers were no use, if nothing passed
  the soak test, or if Opus finds nothing fit to be seen. After two such eggs in a row it rests too.
- In the running game the exact model behind "opus" comes from `mind/models.ts`, and what `mind/` spends counts against the same
  limits (`world/models.ts`). There, new eggs are only made with `--paid eggs`, and only if there will be room at home.
- If Opus's safety filter refuses an egg, that counts as an answer that is no use. No other model is asked instead.

**Must not touch:** the other folders. If a drawing needs a change, that is work for `draw/`.
