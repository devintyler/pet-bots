# Tuning today's voices (a test page, not in the game)

The owner prefers today's voice to every newly designed one. So nothing here designs a voice: it takes out noise and
clicks, and gives sliders that start at today's values.

    node home/voices/tune/server.ts 8815 100.78.201.111     the page; settings go to voice-tune/settings.json
    node home/voices/tune/check.ts                          the measurements (opens Firefox without a window)

- `knobs.ts` is a copy of `../../babble.ts` with the sliders in it. `voice.ts` is a copy of `../../voices.ts` with
  switches for what is removed. At rest both are the game's: a test compares the sounds, `check.ts` the samples.
- A creature's sliders are changes on top of its own voice (halftones, times), so copying one creature's feel to all
  keeps the differences between them.
- `voice-tune/` is ignored: the saved settings, one file for each visit, and `creatures.json` (the owner's creatures,
  `[{id, name, size, voice}]`, read from a copy of the saved world).

**Putting the settings into the game** means moving the lines marked by `knobs.` in `knobs.ts` and `gone.` in `voice.ts`
into the game's two files, and keeping the numbers somewhere the game reads them.

## What was measured (2026-12-26, Firefox; nothing was listened to)
- With nothing removed, the copy and the game give the same samples (72 renders, difference 0).
- With the game's noise turned to silence, the game and the copy without noise differ by 0.00000003 at most: taking the
  noise out changes nothing else.
- The tick: today every syllable's volume drops by 15 % at once, halfway through. It now does so over the 12 ms before.
  Loudness moves by 0.1 dB or less.
- Nothing clips: the highest peak was 0.57 of 1. So what sounds like peaking is not the signal going over the top, at
  least in Firefox; an iPhone was not measured.
- "Brightness" (the middle of the spectrum) falls when cleaned, by a few per cent for tones alone and much more for
  lines with many hissing consonants: the noise itself is high. The notes are untouched.
