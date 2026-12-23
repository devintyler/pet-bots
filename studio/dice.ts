// The dice for an egg: a starting point that nobody chose. Asked the same question every time, a model drifts to its
// favourite ideas; these keep eggs truly random. Nothing here comes from what the owner likes.
import { randomFrom } from '../draw/ink/maths.ts';

export type Start = { place: string; thing: string; material: string; word: string };

/** Where it was found. */
export const PLACES = [
  'behind the woodpile, on the first cold morning', 'under a bridge, after three days of rain', 'on a windowsill, at noon, in full sun',
  'at the bottom of a drawer nobody opens', 'in tall grass, at dusk, with the crickets going', 'on the beach, just above the line of seaweed',
  'on the roof, the night of the strong wind', 'beside the path to the well, before anyone was up', 'in the pocket of a coat bought second-hand',
  'on a high ledge, where the snow had not melted', 'among the onions, late in the summer', 'at a railway stop where no train comes any more',
  'under the stairs, during a power cut', 'in a hollow stump, in thick fog', 'on the kitchen table, though nobody had put it there',
  'at the edge of a frozen pond, in the afternoon', 'in an old quarry, under a full moon', 'inside a rolled-up carpet, in spring',
  'by the back door, next to the empty bottles', 'in the orchard, the day after the harvest', 'on a hilltop, minutes before a thunderstorm',
  'in the reeds, while the mist was lifting', 'in the attic, on a very hot evening', 'on a doorstep, on the last day of the year',
] as const;

/** Something everybody knows, to be turned into something that does not exist. No thin machines: they cannot be drawn. */
export const THINGS = [
  // objects
  'a lantern', 'an umbrella', 'a pillow', 'a loaf of bread', 'a bell', 'a candle', 'a mitten', 'a jam jar', 'a drum', 'a suitcase', 'a padlock', 'a wax seal',
  'a pincushion', 'a button', 'a letterbox', 'a snow globe', 'a paper lantern', 'a wheel of cheese', 'a music box', 'a compass', 'a ball of wool', 'a chess piece',
  // weather and sky
  'fog', 'hail', 'a rainbow', 'the first frost', 'a sunset', 'an eclipse', 'a whirlwind', 'a shooting star', 'drizzle', 'the northern lights', 'a heatwave', 'a half moon',
  // places
  'a lighthouse', 'a cave', 'an island', 'a volcano', 'a haystack', 'a chimney', 'a well', 'a swamp', 'a campfire', 'a mountain pass', 'a rock pool', 'a windy hill',
  // plants
  'a thistle', 'a pine cone', 'a pumpkin', 'moss', 'a water lily', 'a chestnut in its shell', 'a cactus', 'a fern', 'a tulip bulb', 'a dandelion clock', 'an artichoke', 'a truffle',
  // animals
  'a snail', 'a hedgehog', 'an owl', 'a toad', 'a moth', 'a crab', 'a mole', 'a whale', 'a ram', 'a beetle', 'a bat', 'a tortoise', 'a jellyfish', 'a badger',
] as const;

export const MATERIALS = [
  'candle wax', 'frosted glass', 'old brass', 'bread crust', 'river clay', 'felt', 'wet slate', 'honey', 'driftwood', 'eggshell', 'velvet', 'sea foam',
  'charcoal', 'milk glass', 'tree bark', 'soap', 'amber', 'knitted wool', 'chalk', 'polished horn', 'jelly', 'packed snow', 'rust', 'mother-of-pearl',
  'dry leaves', 'thundercloud', 'copper gone green', 'marzipan', 'lichen', 'glazed pottery', 'ink', 'moonlight',
] as const;

/** An odd word: it bends the idea, and often the temperament too. */
export const WORDS = [
  'overdue', 'borrowed', 'upside down', 'echo', 'almost', 'ceremonial', 'homesick', 'half-asleep', 'smuggled', 'spare', 'forgetful', 'magnetic',
  'overgrown', 'apologetic', 'nocturnal', 'leftover', 'royal', 'unfinished', 'ticklish', 'migrating', 'secondhand', 'suspicious', 'bottomless', 'patched',
  'whispering', 'stubborn', 'floating', 'seasick', 'haunted', 'punctual', 'inherited', 'molten', 'tidal', 'undercover', 'windfall', 'hibernating',
  'crooked', 'proud', 'lost property', 'double',
] as const;

/** Rolls until each of the four is one that the latest eggs did not have. The same seed gives the same egg. */
export function rollStart(seed: number, before: readonly Start[] = []): Start {
  const luck = randomFrom(seed);
  const one = <T extends string>(list: readonly T[], used: string[]): T => {
    const lately = used.slice(-Math.floor(list.length / 2)); // so there is always something left to roll
    const left = list.filter((x) => !lately.includes(x));
    return left[Math.floor(luck() * left.length)];
  };
  return {
    place: one(PLACES, before.map((b) => b.place)),
    thing: one(THINGS, before.map((b) => b.thing)),
    material: one(MATERIALS, before.map((b) => b.material)),
    word: one(WORDS, before.map((b) => b.word)),
  };
}
