# What the page holds on a phone, and why another app loses it (2026-12-27)

Measured before anything was changed, on the mini PC in a Firefox that takes itself for a phone (390 × 750 points, three
pixels to a point, so the picture is 682 × 1312). `&memory` in the address counts every buffer and picture the page asks the
graphics for (`home/memory.ts`). **It counts what is asked for, not what the iPhone's graphics really takes,** and Safari was
not measured: no browser there says. MB is a million bytes.

## Before
| What | MB | Note |
| --- | --- | --- |
| Pictures of the far scenery (cards), both areas | 291 | Each card kept four colours and four depths for every point, for smoothing its edges, long after it was drawn |
| Shapes in the graphics | 248 | 129 the two areas, 118 what the cards are drawn from, 1 creatures and visitors |
| The meadow's ground | 45 | Also held while in the cave, where none of it is seen |
| Shadow map | 16 | |
| Passes of the lens, and the canvas | 24 | |
| **Graphics in all** | **624** | |
| The page's own copy of the shapes | 250 | the same shapes once more, never read again |
| A third copy nobody knew of | about 210 | what was collected to make each mesh stayed alive as long as the area did (measured in Node) |
| Sounds | under 5 | noise and reverb buffers; nothing before the first touch |
| Portraits, the album, light maps | about 1 | portraits are small pictures in text; the album's moments live on the server; lamp light is in the shapes |

So about **1.1 GB**, of which creatures are next to nothing. The place is nearly all of it.

## Why the page is lost
iOS ends a web page's process, or takes its graphics, when memory is wanted elsewhere, and takes a large one that is out of
sight first. A camera wants a lot. That fits the benches on the owner's phone (three areas at once ran at full speed and
did not survive the trip; four did not build). **It is an inference:** the phone gives no reason, and what it really holds
could not be measured.

## What was done
| Remedy | Saves | Costs |
| --- | --- | --- |
| Build only the area looked at | half of the areas' share now; the same for each further area | the way through waits for building (0.6 to 1.1 s here, probably 2 to 3 s on the phone) |
| Cards let go of their smoothing once drawn | about 240 MB (both areas) | nothing seen: the cards come out the same to the pixel |
| Drop the page's copies of the shapes | about 460 MB | if the graphics is taken away, the area is built anew |
| Ground not held in the cave | 45 MB | painted again on the way out |
| Out of sight: give pictures and canvas back | 62 MB in the cave, 112 MB in the glade | about 0.1 s more on coming back (88 ms here) |

## After
| | Graphics, seen | Graphics, out of sight | Page's own shapes |
| --- | --- | --- | --- |
| Before (either area) | 624 | 624 | 250, and about 210 hidden |
| Glade | 270 | about 160 | almost none |
| Cave | 153 | 91 | almost none |

The whole of Firefox, which is about 1090 MB with an empty page, held about 1700 MB with the old page and 1350 to 1750 with
the new, with peaks of 1970 right after building: what a build leaves behind is collected later.

## What is still large, if it is not enough
| Next | Would save | Costs |
| --- | --- | --- |
| Do not keep what the glade's far cards are drawn from | about 95 MB | it would be built anew each time the light moves on (every couple of minutes): a hitch |
| Keep colours and a few other numbers of the shapes in half the bytes | about a quarter of the shapes, 25 to 40 MB | slower building; the picture could differ by a shade |
| A smaller ground picture | 33 MB | a softer path and grass |
| Give everything back out of sight | all but the canvas | every return builds the area anew, behind the loading screen |

## For more areas
`Scenery` with `lean` holds one area whatever their number, so a meadow and an orchard cost a phone nothing while they are
not looked at, only the wait on the way there. A PC still builds and keeps all. An area with far more in it than the glade
is what would need a new look.
