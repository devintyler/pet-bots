// Scenes to watch in a TEST HOME ONLY (`--test-hearts`): each one stages a short moment on the real page, so that shyness, the
// heart moments and life in the old tree can be judged without setting hearts by hand and waiting. The page asks for a part
// of a scene (POST /scene, owner only, refused by the running game), the world sets it up (world/staged.ts), and the page
// moves the view there and, where a scene needs it, plays your hand with a fingertip you can see (home/scenes.ts).
// A plain list, not a saved format: nothing of it is kept.

/** The parts the world can set up. A scene on the page is one or more of them, with time between. */
export const STAGED = ['shy-0', 'shy-1', 'shy-2', 'grab', 'pet-run', 'room-before', 'room-3', 'heart', 'scorch', 'visit', 'fire', 'carry-in', 'carry-out',
  // the middle of the ladder: a game at 4, questions at 5, remembering at 7, first at the front at 8
  'throw-ask', 'throw', 'ask', 'forgets', 'right-at-last', 'remembers', 'tells', 'first-before', 'first',
  // heart 6: its first transformation (needs a home started with --practice-forms: the look is drawn by the pretend model first)
  'sixth',
  // with the others: jealous shyly at two hearts (the page strokes the other one), and a friend that comes to console a sad one
  'jealous-shy', 'console',
  // what you gave it, kept in its room: handed over and carried home; its shelf (and chest) with it at home; one of them
  // taken out to play with in the glade
  'gift-home', 'gift-give', 'gifts-shelf', 'gift-out',
  // it would love something that is in the shop, and is far from the stall, in the old tree, or in the cave: the giving is yours
  'wants', 'wants-tree', 'wants-cave',
  // sleeping in its room: bedtime, walking home to its cushion; everybody with a room asleep on its cushion
  'bed-home', 'asleep-home',
  // heart 9: its thoughts while you look at it (world/mind.ts): going about, going somewhere far, a wish and a quarrel, jealous
  'thoughts', 'thought-going', 'thought-wish', 'thought-jealous',
  // heart 9: talking (world/talk.ts): a first talk; one that has talked a while and kept a few things; tired of words for today
  'talk', 'talk-told', 'talk-tired',
  // heart 8: the rhythm game it starts (world/rhythm.ts); the page's fingertip may tap it back on the drum
  'rhythm',
  // toasting a marshmallow by the fire (world/toasting.ts): with a friend beside it, and alone (`ending` says which)
  'toast', 'toast-alone',
  // the opening of a room (shared/ceremony.ts): `-before` has it built again from the start, as often as one likes; then everybody
  // comes in and watches (the page is told by news, as in the game). `room-ready`: it only waits, with its notice, for your tap
  'ceremony-before', 'ceremony', 'room-ready'] as const;
export type Staged = (typeof STAGED)[number];
export const isStaged = (name: unknown): name is Staged => (STAGED as readonly unknown[]).includes(name);

/**
 * What the page asks: a part, for whom (the first creature if not said), for `heart` which one, for `toast` which ending, and for
 * `ceremony` at which second of it to begin (as its STEPS count them; for scripts that look at one moment).
 */
export type StageAsk = { name: Staged; who?: string; hearts?: number; ending?: 'golden' | 'saved' | 'lost'; from?: number };
/** What the world answers: who plays it, the other one if there is one and the thing it is about if there is one. */
export type StageAnswer = { ok: true; who: string; other?: string; thing?: string } | { ok: false; why: string };
