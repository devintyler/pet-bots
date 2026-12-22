# Creature test: can Opus write creatures as good as the visual test's?

The first blind test of the architecture plan (section 6). Opus, called through the API, writes 12 creature records
blind and 12 more with looking (draw, look, change, at most three times). They are mixed, unlabeled, with the visual
test's 12 "untouched" creatures. You give hearts; only after Finish does the page say who made which.

**Nothing has been spent.** The paid part waits for the owner's go. Read [PROMPTS.md](PROMPTS.md) first: every prompt,
and what it costs.

## Using it

```
cd spikes/creature-test
npm ci                     # once: the official Anthropic package, into this folder
npm test                   # free
node run.js --practice     # free: everything, with dice instead of a model
node serve.js --practice   # the page with the practice creatures

node run.js --paid         # the real thing, at most $8
node serve.js              # the page with the real ones (for the phone: --host 192.168.50.92)
```

It needs Node 22 and Firefox. A stopped run goes on where it was. Results are in `out/`, which is not in git: it says
who made what.

## What keeps it honest

- The drawing code is an exact copy of the visual test's (a test checks this), and records are shown as they come out.
- Opus hears nothing about the owner's taste, the visual test's creatures, or being tested. The old guide used Steepwell,
  one of the twelve it competes with, as its example; here there is only an empty form. Two smaller hints at those
  creatures (a spout, a trunk) are gone too.
- Each of the three shelves has four of each group. The page is not told the groups before Finish.
- Good enough, says the plan: you like Opus's about as often as the visual test's. With twelve per group, a difference
  of up to four can easily be luck.

## What it cannot fix

- **You have seen the visual test's twelve before.** If you recognise one, try to judge it as if it were new.
- The visual test's records were written in one go by a session that knew the drawing code. Opus gets only the guide.
- Opus is shown what it wrote so far ("be unlike these"), as the real app would do, so its 24 are not independent.

## What keeps it cheap

- **$8 is fixed in the code** (`settings.js`). `money.js` writes down the worst case before each call and refuses if it
  does not fit. A call that broke off stays counted at its worst case. The package's own retries are off.
- Only `PETS_CLAUDE_KEY` is read, from the main checkout's `.env`, and only by `--paid`. Every `ANTHROPIC_*` setting is
  ignored.
- `--paid` refuses to start if `PROMPTS.md` differs from what would be sent.

## Files

| File | What it does |
| --- | --- |
| `guide.md`, `prompts.js`, `settings.js` | Every word that is sent; model, effort, prices, cap |
| `write.js` | The test: 24 eggs, looks, saving, asking again |
| `money.js`, `model.js` | The money lock; the real model and the practice one |
| `studio.js`, `page/studio-page.js` | Firefox without a window draws the picture Opus looks at |
| `mix.js`, `serve.js`, `page/` | Mixing, hearts, and the page |
| `src/`, `vendor/` | Copied from `spikes/visual-test`, not changed |
