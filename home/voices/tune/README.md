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

## "Smooth the buzz" (added after the owner heard "Cleaned")
Some voices still sounded distorted to the owner: the two hums and the growl, all built on a saw wave. The switch has
three strengths (`SMOOTH` in `voice.ts`): a low-pass on saw and square tones only (below the edge the overtones stay as
they were), a limit on the wobble, and no rattle. Nobody has measured what causes the distortion; this is a try.

Measured in Firefox over six lines, for the two hums and the growl with the owner's slider settings, against off:

| | Gentle | Medium | Strong |
| --- | --- | --- | --- |
| Loudness | within 0.1 dB | within 0.2 dB | within 0.4 dB |
| Brightness (middle of the spectrum) | -3 to -7 % | -6 to -11 % | -9 to -16 % |
| Strength above 1.5 kHz | -1.4 to -1.6 dB | -3.2 to -3.4 dB | -6.8 to -7.2 dB |
| Strength above 3 kHz | -5 to -7 dB | -9 to -11 dB | -15 to -16 dB |
| Wobble at most (the record's part) | 0.5 | 0.35 | 0.2 |
