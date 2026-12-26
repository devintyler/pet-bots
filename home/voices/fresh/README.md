# Fresh voices (2026-12-26, a branch, not merged, not in the game)

A new start on how the creatures sound, for the owner to judge by ear. **I cannot hear: everything here is measured, and
nothing was listened to.** No paid call was made, nothing recorded is used, and the game is unchanged.

    node home/voices/fresh/listen-server.ts 8815 100.78.201.111     the listening page; marks go to voice-marks/
    node home/voices/fresh/measure.ts [first] [folder]              the tables below (second version, or the first)
    node home/voices/fresh/measure-today.ts [folder]                today's voice, measured the same way (opens Firefox)

## How a voice is made
- `speak.ts` turns a written line into made-up syllables, gives them lengths and a tune, and writes "tracks": pitch,
  loudness and the position of the mouth every 2.5 ms. `engine.ts` turns the tracks into samples.
- The voice is a sum of sine waves, one for each overtone, each as loud as throat and mouth make it at that moment.
  Nothing can alias or overload, so there is no grit to remove afterwards. A line is brought to its loudness by one
  multiplication; nothing is squeezed. In the browser the samples are played through WebAudio as they are.
- **No letter is sounded out.** A word becomes one to four invented syllables, from luck that depends on the creature
  and the whole word. The same word from the same creature is always the same invented word.
- **Size decides the voice:** `body.size` sets the pitch (380 Hz for the smallest body, 250 Hz for the largest, in the
  second version) and the size of the mouth. The record's kind and pitch move that by about a semitone.
- Punctuation and the feeling shape the tune and the pace. A line is cut to 10 to 16 syllables, keeping its last word.

## The order of work
1. **First version** (`takes.ts`), written and measured before reading the game's voice or any note about voices:
   Patter, Chatter, Coo, Singsong. It is still on the page, folded, and a test keeps it as it was.
2. Then I read `home/babble.ts`, `home/voices.ts`, the earlier voice branch and the owner's marks there, and measured
   today's voice the same way.
3. **Second version** (`takes2.ts`): Chatter, Bounce, Patter, Coo.

## How close the first version came to Steepwell, honestly
Steepwell saying "Good morning! I found a shiny thing." (happy):

| | Today (game) | First: Chatter | First: Patter |
| --- | --- | --- | --- |
| Syllables a second | 4.0 | 6.4 | 10.0 |
| Longest silence | 370 ms | 30 ms | 50 ms |
| Share of the time that is quiet (12 dB under the loudest) | 62 % | 28 % | 16 % |
| Pitch in the middle | 386 Hz | 309 Hz | 305 Hz |
| Clean tone (1 = pure) | 1.00 | 0.98 | 0.98 |
| Strength between 300 and 1000 Hz | 95 % | 88 % | 89 % |

**Not close in character.** The balance of low and high came out alike, and both are clean. But:
- **Steepwell is a row of round little notes; mine was a small person talking.** Each of Steepwell's syllables is its own
  note with a soft start, a pitch that stands and glides a little, and a tone with few overtones (a triangle wave, like
  an ocarina). Mine had the full buzz of a speaking throat and ran on without a break.
- **Steepwell is slower and higher.** Four syllables a second against my six to ten, and about four semitones higher.
  The owner had already called five to seven a second "way too fast" in an earlier round; I did not know that.
- **Steepwell's notes come from a small set of pleasant notes** that belongs to the creature. Mine followed a speaking tune.
- **I had air in the voice** (a little breath, more when shy or sleepy, and "h" and "sh"). The earlier notes show that
  noise beside a voice is exactly what the owner hears as grit.
- **What mine did that Steepwell does not:** consonants made by a moving mouth, no silences (Steepwell's reach 0.4 to 1
  second), a pitch and mouth that follow the size of the body, the same loudness for everybody, and nobody whistling at
  600 to 800 Hz as today's small voices do.

## What the second version changed
| Learned | Changed |
| --- | --- |
| Steepwell talks higher | 380 Hz (smallest) to 250 Hz (largest); Steepwell at 302 Hz calm, 325 to 385 happy |
| Too fast | 3.7 to 6 syllables a second by take (first: 4.5 to 10). Three paces on the page |
| Round notes are what is liked in Steepwell | a new take, **Bounce**: a hollow tone with few overtones, every syllable struck and easing off, notes from the creature's own handful, but joined up with consonants and no silences |
| Noise is grit | no air anywhere: no breath, no "h", no "sh"; p, t, k keep a small soft tick |
| "Too much m", "repeating g", "like English" | no "g", no "uh"; fewer m and n; no consonant or vowel twice running inside a word; creatures lean less hard on their favourite sounds |
| "It cuts the sound" | the mouth stays shut a quarter shorter for p, t, k, b, d |
| "The pitch moves too much" | a line stays within 4.5 semitones of the creature's pitch, plus the feeling |
| Singsong (stepping along a scale) | dropped: Bounce does that better, in Steepwell's way |

**Measured, second version** (all eight lines; pitch is the middle of each creature's lines):

| | Chatter | Bounce | Patter | Coo |
| --- | --- | --- | --- | --- |
| Syllables a second | 4.6 to 5.0 | 4.5 to 5.0 | 5.7 to 6.4 | 3.6 to 4.0 |
| Longest silence in any line | 60 ms | 85 ms | 80 ms | 35 ms |
| Quiet share | 16 to 18 % | 23 to 26 % | 19 to 23 % | 10 to 12 % |
| Pitch: Pip (smallest) / Steepwell / Boulder (largest) | 436 / 325 / 260 Hz | 422 / 319 / 265 | 433 / 322 / 258 | 432 / 319 / 256 |
| Highest pitch anywhere (Pip, joy) | 607 Hz | 599 Hz | 565 Hz | 610 Hz |
| Clean tone | 0.99 | 1.00 | 0.99 | 1.00 |
| Loudest moment (1 = the top) | 0.51 | 0.53 | 0.51 | 0.44 |

Nothing is cut off at the top in any line. 65 to 88 % of the strength lies between 300 and 1000 Hz and 3 to 28 %
between 1000 and 3000 Hz, which a phone speaker plays; nearly nothing lies above 3000 Hz, so it is not bright. A line
of sound takes about 30 ms to work out for each second of it on this machine.

## Untested by ear (all of it), and what I would doubt first
- Whether a voice made of sine waves reads as a **creature or as a synthesiser**. Chatter and Patter have the fullest
  buzz and run the greatest risk; Bounce and Coo are rounder.
- Whether the consonants are heard as consonants, and whether Bounce's notes are **peppy or merely plodding**.
- Whether "not bright" has become **dull on an iPhone**: the measure says the strength is where the speaker plays, not
  how it feels.
- Whether Pip at 420 to 600 Hz is cute or shrill, and Boulder at 255 Hz large enough.
- Single syllables will now and then be an English word by accident ("no", "me", "to"). Not measured as a problem.
- The pitch measure used here was checked against the pitch the code asked for; the measure of "quiet share" and
  "clean" are my own and only good for comparing these voices with each other.

## Not done
- Nothing is wired into the game (`home/babble.ts`, `home/voices.ts`, `home/sounds.ts` are untouched). The echo in the
  cave and the short sounds for laughing or nodding use today's voice and would need their own look.
- The record's six kinds of voice are only small leanings here. Whether they should stay in the record is open.
