// What the server and the page say to each other. The server decides what happens, where and when; the page decides how
// it looks. Every open page shows the same world.
//
// How they are connected (all of it on the home network and Tailscale only):
//   GET  /news      a stream of News, one after the other. The browser reconnects by itself and names the last number it
//                   got (Last-Event-ID). The server then sends what was missed, or a new `welcome` if that is too long ago.
//   POST /tell      one Word from the page. The reply is an Answer.
//   GET  /settings  all Settings, for the admin panel.
//   GET  /health    Health, for the status page.
//   GET  /left      LeftHome: everybody who was said goodbye to.
//   GET  /forms     FormsNow: whether a transformation can be tried, for the admin panel.
//
// Times are the server's clock. The page works out the difference from `welcome` and keeps to it.
import { WIND_LINE } from './wind.ts';
import { SNOWMAN } from './sky.ts';
import { also, colour, id, kinds, list, maybe, moment, nameOrNothing, number, object, oneOf, plain, text, whole, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { CreatureRecord, Tuned } from './creature.ts';
import { OWN_VOICE } from './own-voice.ts';
import { Ceremony, Wardrobe } from './forms.ts';
import { ItemRecord } from './item.ts';
import { Place, Spot, TOUCHES, canStand } from './place.ts';
import { FeelSettings, MODELS } from './settings.ts';
import { SHELF, SHELF_SLOTS } from './furniture.ts';
import { SkyNow } from './sky.ts';
import { SHOP, SLOTS, ShopNow, SparkNow } from './shop.ts';
import { DREAM, OWNER, Together, YOUR_HEARTS } from './together.ts';
import { TREE, TREE_FIRE, TreeNow } from './tree.ts';
import { AIMS, ANSWERS, FEELS, HOWS, MARK_NAMES, VERB_NAMES } from './verbs.ts';
import { Asks } from './questions.ts';
import { MindNow, OnMind } from './mind.ts';
import { TALK_TYPED, TalkNow } from './talk.ts';
import { ToastNow } from './toasting.ts';
import { CeremonyNow } from './ceremony.ts';
import { VISITOR_KINDS, VisitorNow } from './visitor.ts';

/** Goes up when an old page can no longer understand a new server. A page that sees another number loads itself again. */
// 2: visitors, and the verb `hop`. 3: an egg that has been tapped waits for everybody. 4: water in a place. 5: somebody sets off
// for good. 6: baskets, presents, the verb `make`, and how everybody stands with each other. 7: a place can have areas with a
// portal between them, and seasons. 8: bats, and crystals that ring. 9: second eggs, and wardrobes.
// 11: two whirl round each other, and what somebody is setting out for. 12: the shop, sparks,
// dirt, a bath, and the verb `eat`. 13: a ceremony says when it begins. 14: a shelf and a basket in the home,
// weather and a snowman, falling leaves and soap bubbles. 15: more than twelve new things at once. 16: somebody has grown
// 17: a scene is told of with a line of what is going on, and sleepers dream. 18: the verb `busy`
// 19: a voice may be tuned (`voice.tuned`). 20: scenery answers a touch, things have names, and you may say a line
// 21: a line to all says who is on the screen, `heard`, and jealousy is told
// 22: the owner may rename a creature and tune its voice a little
// 23: `jealous` of a creature became `upset`, which also says why
// 24: somebody may want a thing out of the shop (`wants` of `together`)
// 25: hearts with the owner are nine earned and a golden tenth, a pair has one number of five (`together`); `set-hearts`
// 26: the moment a heart fills (`heart` news), and `try-heart` for a test home
// 27: the homes in the old tree (`tree`, tree.ts), and `go-home`
// 28: a creature may ask you a question with pictures to tap (`asks` of an act, the word `answer`), and what it knows about you (`together`)
// 29: a creature may be waiting for you to throw a thing (`invites` of a creature, heart 4)
// 30: one that is jealous may be so shyly (`shy` of `upset`, two hearts): it peeks and sulks, and does not try to be seen
// 31: what you gave a creature is kept in its room in the old tree (`room` of a thing), not in its basket
// 32: what a creature at nine hearts has on its mind (`mind` news, `minds` of the welcome; mind.ts). The owner's pages only
// 33: a thought may be of what you told it (`told`: your answer to one of its questions)
// 34: talking at nine hearts (the word `talk`, `talk` news, `talks` of the welcome; talk.ts). The owner's pages only
// 35: a rhythm to tap back (heart 8): `beats` of a hop, `rhythm` of a creature that waits for your taps, and the word `rhythm`
// 36: toasting a marshmallow by the fire in the old tree (`toasting` news, `toasting` of the welcome; toasting.ts), and the word `help-toast`
// 37: a creature record may hold a fifth part of its own: what a matching look borrows from the friend
// 38: `quiet` of `look-at`: you follow this one from further off; it counts, and it does not break off to look back
// 39: the shop has eight places (`offers`, `slot`), not four
// 40: a room in the old tree waits for you to open it (`ready` of a room, the word `open-room`), and its opening is told (`room-opens` news, `opens` of the welcome; ceremony.ts)
export const FORMAT = 40;

// ---- what there is ---------------------------------------------------------------------------------------------------

/**
 * Why somebody is upset and wants you: it is `jealous` because you stroke another one, it has just `fell out` with a friend,
 * or you have `left alone` the home for a whole day.
 */
export const UPSETS = ['jealous', 'fell out', 'left alone'] as const;
export type Upset = (typeof UPSETS)[number];

/** Two to eight moments in milliseconds, one after the other, within ten seconds. */
const beatList = (first: 'zero' | 'any') =>
  also(list(whole(0, 10_000), { least: 2, most: 8 }), (beats, problem) => {
    if (first === 'zero' && beats[0] !== 0) problem('a rhythm begins with its first beat, at 0');
    if (beats.some((b, i) => i && b <= beats[i - 1])) problem('the beats of a rhythm come one after the other');
  });
/** A rhythm (heart 8): the moments it lands, in milliseconds from the first landing, which is 0. */
export const BEATS = beatList('zero');

export const GUST_HITS = ['braces', 'pushed', 'lifted', 'stirs'] as const;
export type GustHit = (typeof GUST_HITS)[number];

export const CreatureNow = object({
  id: id(),
  record: CreatureRecord,
  at: Spot,
  facing: oneOf(['left', 'right'], 'right'),
  feel: oneOf(FEELS, 'calm'),
  stance: oneOf(['stand', 'sit', 'nap', 'sleep'], 'stand'), // nap: its own choice, wakes easily. sleep: night or absence
  carried: yesNo(false), // the owner is holding it up
  dirt: maybe(number(0, 1)), // how dirty it is: only to be seen, it changes nothing else. Left out: clean
  // Upset, and it wants your attention since `since`. `of`: the one your hand was on, or whom it fell out with. `shy`:
  // still shy of you (two hearts), it is jealous from where it is: the page has it peek and sulk, never hop to be seen.
  // Left out: it is not (told again with `creature` news when it is over)
  upset: maybe(object({ why: oneOf(UPSETS), of: maybe(id()), since: moment(), shy: maybe(yesNo()) })),
  voiceWas: maybe(Tuned), // how its voice was before the owner changed it (own-voice.ts). Left out: not changed
  // It has asked you to throw this thing for it (heart 4), until then: the page lets go of it only as a throw, never as a
  // hand-over to whoever stands near. Left out: it is not waiting for a throw
  invites: maybe(object({ thing: id(), until: moment() })),
  // It has hopped you a rhythm (heart 8) and waits until then for you to tap it back: the page shows a drum to tap. `beats` as
  // of the hop that showed it. Left out: it is not waiting for your taps
  rhythm: maybe(object({ beats: BEATS, until: moment() })),
});
export type CreatureNow = Typed<typeof CreatureNow>;

/**
 * A thing lies somewhere (`at`), is held (`heldBy`), or is put away in somebody's basket (`in`): a creature's, OWNER's, or
 * DREAM if it is only wished for, or SHOP if it lies on the counter there (shop.ts). What is put away is not seen in the home, but the page may show its picture.
 * A present that is still `wrapped` comes with the record of its paper: nobody is told what is inside.
 */
export const ThingNow = also(
  object({
    id: id(), record: ItemRecord, at: maybe(Spot), heldBy: maybe(id()), in: maybe(id()),
    by: maybe(id()), // who made it
    from: maybe(id()), // who gave it away last; OWNER is possible
    for: maybe(id()), // whom it is meant for; OWNER is possible
    wrapped: maybe(yesNo()),
    slot: maybe(whole(0, Math.max(SLOTS, SHELF_SLOTS) - 1)), // `in` the SHOP: its place on the counter. `in` the SHELF: on the shelf
    // `in` a creature: in its room in the old tree, not in its basket. What you gave it is kept there, on its shelf (the
    // first ROOM_SHELF (tree.ts) in the order of the things) and then in its chest; only that creature takes it out. Left out: its basket
    room: maybe(yesNo()),
  }),
  (t, problem) => {
    if ([t.at, t.heldBy, t.in].filter(Boolean).length !== 1) problem('a thing lies somewhere, is held by somebody or is in a basket: exactly one of the three');
    if (t.room && (!t.in || [OWNER, SHOP, SHELF, DREAM].includes(t.in))) problem('only a creature has a room to keep a thing in');
    if (t.room && t.slot !== undefined) problem('a thing in a room has no slot: its place on the shelf is its order among the things');
  },
);
export type ThingNow = Typed<typeof ThingNow>;

/**
 * An egg gives away its colours, and nothing else. `ready`: it can be tapped. `called`: it has been tapped, and waits until
 * everybody has come running to watch.
 * `of`: a second egg. Somebody who lives here has wrapped itself up in it and comes out changed.
 * `since` and `about`: it is growing, or has grown: when it began, and when it is expected to be ready. For showing it grow,
 * the share of the way is (now - since) / (about - since), held between 0 and 1. Both eggs have them (the second egg also
 * inside `of`, with the same values). Left out: an egg that did not have to grow. `ready` may still be false after `about`,
 * while the home is full.
 */
export const EggNow = object({
  id: id(), at: Spot, main: colour(), accent: colour(), ready: yesNo(false), called: maybe(yesNo()),
  since: maybe(moment()), about: maybe(moment()),
  of: maybe(object({ who: id(), name: text(24), since: moment(), about: moment() })),
});
export type EggNow = Typed<typeof EggNow>;

/** Pictures for where somebody is going, or for what it will do there (in verbs.ts, so that questions.ts can use them too). */
export { AIMS };
const Aim = object({ to: maybe(id()), sign: maybe(oneOf(AIMS)) });
export type Aim = Typed<typeof Aim>;

/**
 * Somebody starts doing something. It first follows `path`, from `starts` to `arrives`, and then does the verb there, from
 * `arrives` to `ends`. The page fills in the steps, springs, ears and glances, but it is always at the right spot in time.
 *
 * Whoever something is done to gets an act of its own, with a word from ANSWERS, and `because` pointing at the first act.
 * A new act for a creature ends the one it was busy with. With guard, hide, sulk, sit and nap it stays that way after
 * `ends`. Somebody who sits stays seated through the verbs in SEATED (verbs.ts), and stands up for any other.
 *
 * Along the path it moves at one even pace, so that everybody can work out where it is at any moment.
 * Without `to`, three verbs still mean something: `go` is a stroll to an open spot, and `look` and `wave` are meant for
 * the watcher: it looks out of the picture, at you. `put` without `to` sets the thing down right there. Where a thing
 * ends up always comes as `thing` news, at the moment it should be seen: also after a `toss` that fails (`works` false).
 */
export const Act = also(
  object({
    act: whole(1, Number.MAX_SAFE_INTEGER),
    who: id(),
    do: oneOf([...VERB_NAMES, ...ANSWERS]),
    to: maybe(id()),
    about: maybe(id()),
    mark: maybe(oneOf(MARK_NAMES)),
    words: maybe(text(60)), // already made imperfect by the server: say it as it is
    how: maybe(oneOf(HOWS)),
    feel: maybe(oneOf(FEELS)),
    aim: maybe(Aim), // on a long way: what it has in mind, as a small thought when it sets off. `to`: a picture of that one
    path: list(Spot, { most: 40 }), // corner points, the first one where it stands now; empty = stays where it is
    faces: maybe(oneOf(['left', 'right'])), // which way it ends up looking
    starts: moment(),
    arrives: moment(),
    ends: moment(),
    works: yesNo(true), // false: it tries and fails, such as a tug of war that is lost
    because: maybe(whole(1, Number.MAX_SAFE_INTEGER)),
    asks: maybe(Asks), // a question to you, with two or three pictures to tap (questions.ts). The answer is the word `answer`
    // `hop` to a rhythm (heart 8, you.ts): it lands once on each beat, so many milliseconds after `arrives` (the first a moment
    // after, so that there is time to jump), and each landing is heard. Left out: it hops as it likes
    beats: maybe(beatList('any')),
  }),
  (a, problem) => {
    if (a.beats && a.do !== 'hop') problem('only a hop has beats');
    if (a.beats && a.arrives + a.beats[a.beats.length - 1] > a.ends) problem('the last beat comes after the act has ended');
    if (a.starts > a.arrives || a.arrives > a.ends) problem('starts, arrives and ends are not in that order');
    if (a.path.length === 1) problem('a path needs at least two spots, or none');
    if (!a.path.length && a.arrives !== a.starts) problem('without a path it arrives at once');
  },
);
export type Act = Typed<typeof Act>;

// ---- being told the story --------------------------------------------------------------------------------------------

/** The big moments: what the view may go to by itself. `day` is for days when the rules are different (not built). */
export const BIG_MOMENTS = ['hatching', 'matching', 'farewell', 'day'] as const;
const SCENE_FIELDS = {
  scene: whole(1, Number.MAX_SAFE_INTEGER),
  cast: list(id(), { most: 12 }),
  area: maybe(id()), // which part of the place. Left out: the place is all in one
  at: object({ x: number(-1000, 1000) }), // the middle of the cast as it begins
  upto: maybe(text(90)), // what is going on, in a line; left out: there is nothing to say
  ends: moment(), // about: a scene can take longer, and `scene-over` says when it really is over
  big: maybe(oneOf(BIG_MOMENTS)),
};
/** A scene that is being played. */
export const SceneNow = object(SCENE_FIELDS);
export type SceneNow = Typed<typeof SceneNow>;

const DREAM_FIELDS = {
  who: id(),
  pictures: list(id(), { least: 1, most: 3 }), // creatures, things or points, one after the other
  feel: oneOf(FEELS, 'calm'),
  mark: maybe(oneOf(MARK_NAMES)),
  words: maybe(text(40)), // said in its sleep, already made imperfect by the server
  until: moment(),
};
/** What somebody who sleeps is dreaming. It is over at `until`, or when the sleeper wakes. */
export const DreamNow = object(DREAM_FIELDS);
export type DreamNow = Typed<typeof DreamNow>;

// ---- your finger and your word ---------------------------------------------------------------------------------------

/**
 * A name that you gave, or that a creature gave when you did not (`by`). `what`: a thing, a point, or a kind of visitor
 * such as `frog`. Names are private, like what they call you: only the owner's own pages get them.
 */
const NAME_FIELDS = { what: id(), name: text(20), by: maybe(id()) };
export const Name = object(NAME_FIELDS);
export type Name = Typed<typeof Name>;
/** How many lines you may still say today, and how many there are in a day (the setting `world.saying`; 0: none). */
const SAYING_FIELDS = { left: whole(0, 20), perDay: whole(0, 20) };
export const SayingNow = object(SAYING_FIELDS);
export type SayingNow = Typed<typeof SayingNow>;

// ---- from the server to the page -------------------------------------------------------------------------------------

const head = { number: whole(1, Number.MAX_SAFE_INTEGER), when: moment() };

export const News = kinds({
  /** Everything as it is now. Always the first news on a new connection. */
  welcome: {
    ...head,
    format: whole(1, 1_000_000),
    page: id(), // the name of this open page; it goes along with every Word
    may: oneOf(['act', 'look'], 'look'), // only the owner may do things; others may look
    hour: number(0, 24), // the time of day in the home; it runs on with the clock
    place: Place,
    creatures: list(CreatureNow, { most: 12 }),
    things: list(ThingNow, { most: 200 }),
    eggs: list(EggNow, { most: 12 }),
    visitors: list(VisitorNow, { most: 12 }),
    acts: list(Act, { most: 24 }), // what is going on at this moment
    feel: FeelSettings,
    together: maybe(Together),
    shop: maybe(ShopNow), // left out: there is no shop here
    sky: maybe(SkyNow), // left out: clear, and no snowman
    sparks: maybe(list(SparkNow, { most: 24 })),
    ceremony: maybe(Ceremony), // if one is going on
    wardrobes: maybe(list(Wardrobe, { most: 12 })), // of those who have more than their original form
    scene: maybe(SceneNow), // one that is being played, so that a page that opens in the middle knows
    dreams: maybe(list(DreamNow, { most: 12 })), // being dreamt at this moment
    dark: maybe(list(object({ point: id(), until: moment() }), { most: 20 })), // lamps that you have put out
    // The owner's pages only:
    names: maybe(list(Name, { most: 200 })),
    saying: maybe(SayingNow),
    nameWanted: maybe(object({ who: id(), what: id() })), // somebody has brought this to the front and wants a name for it
    tree: maybe(TreeNow), // the rooms in the old tree. Left out: the place has no tree home
    minds: maybe(list(MindNow, { most: 12 })), // what those with nine hearts have on their minds (mind.ts)
    talks: maybe(list(TalkNow, { most: 12 })), // talking at nine hearts (talk.ts). Left out: this home cannot talk (no `--paid talk`, and not a test home)
    toasting: maybe(list(ToastNow, { most: 12 })), // marshmallows being toasted now (toasting.ts). Left out: none
    opens: maybe(CeremonyNow), // a room in the old tree is being opened now (ceremony.ts), so that a page that opens in the middle sees it
  },
  act: { ...head, act: Act },
  /** Somebody is new here, or changed in another way than by an act: grown, picked up, put down. */
  creature: { ...head, creature: CreatureNow },
  /** A thing is new, was set down or changed hands. `when` is the moment it should be seen, in the middle of an act. */
  thing: { ...head, thing: ThingNow },
  egg: { ...head, egg: EggNow },
  /** A visitor has come, or flies on to somewhere else. It leaves with `gone`. */
  visitor: { ...head, visitor: VisitorNow },
  /** The egg opens now, and this creature comes out. */
  hatch: { ...head, egg: id(), creature: CreatureNow },
  /** This creature wraps itself up: it is gone, and the second egg is there. It comes back with `hatch`. */
  wrap: { ...head, who: id(), egg: EggNow },
  /** A second egg or a matching is about to begin, or goes on. Told again when more is known. */
  ceremony: { ...head, ceremony: Ceremony },
  /** What hangs in somebody's wardrobe has changed, or what it wears. Always the whole of it. */
  wardrobe: { ...head, wardrobe: Wardrobe },
  /** The party is over: this creature sets off through the gate for good. `gone` comes when it is through. */
  farewell: { ...head, who: id() },
  /** What is for sale, and how many sparks you have. Always the whole of it. The things themselves come as `thing` before it. */
  shop: { ...head, shop: ShopNow },
  /** A spark lies there now. It leaves with `gone`. */
  spark: { ...head, spark: SparkNow },
  gone: { ...head, what: oneOf(['creature', 'thing', 'egg', 'visitor', 'spark']), id: id() },
  feel: { ...head, feel: FeelSettings }, // the owner changed the settings
  /** A scene begins. Its beats come as `act` news, as ever. */
  scene: { ...head, ...SCENE_FIELDS },
  /** That scene was played to its end, or broken off. */
  'scene-over': { ...head, scene: SCENE_FIELDS.scene },
  /** Somebody who sleeps is dreaming. */
  dream: { ...head, ...DREAM_FIELDS },
  /** The weather has turned, or the snowman has grown. */
  sky: { ...head, sky: SkyNow },
  /**
   * Scenery was touched, and every open page shows the same: see `TOUCHES` in place.ts. For a lamp, `until` is until when
   * it stays dark; without it, it is lit again.
   */
  touched: { ...head, point: id(), how: oneOf(TOUCHES), by: oneOf(['owner']), until: maybe(moment()) },
  /**
   * A gust of wind from one x to another, made by your finger over open ground or by a storm (`by`); it blows towards `to`. `hits`: who is in its
   * way, what the wind does to each, and at what moment it gets there (it is not the same for all). `braces`: stands
   * against it, without moving. `pushed`: is driven a short way. `lifted`: a small one, leaves the ground and lands a
   * little farther. `stirs`: asleep, moves and sleeps on. Where somebody is moved comes as its own `act` (`pushed`) at that
   * moment. Things that shifted come as `thing` news.
   */
  gusted: {
    ...head, from: number(-1000, 1000), to: number(-1000, 1000), by: oneOf(['owner', 'weather']),
    up: maybe(WIND_LINE.up), slope: maybe(WIND_LINE.slope), // how high it blows (wind.ts). Left out: at every height
    hits: maybe(list(object({ who: id(), how: oneOf(GUST_HITS), when: moment() }), { most: 12 })),
  },
  /** Something has a name now, or (with an empty `name`) has lost it. The owner's pages only. */
  named: { ...head, what: id(), name: nameOrNothing(20), by: maybe(id()) },
  /** `who` asks you to name `what`: its card opens the naming line. Without `who` it is not asked any more. Owner only. */
  'name-wanted': { ...head, what: id(), who: maybe(id()) },
  /**
   * Your line has been heard by these, at this moment: the page shows that each of them looks up, also one that is too busy to
   * do anything else about it. `to`: it was said to that one alone. The owner's pages only.
   */
  heard: { ...head, who: list(id(), { most: 12 }), to: maybe(id()) },
  /** How many lines you may still say today. The owner's pages only. */
  saying: { ...head, ...SAYING_FIELDS },
  /**
   * `who` now has this many hearts with you, and it has just filled: the page shows the moment (a small one; a bigger one for 3, 6, 9
   * and 10). Told only while you are there, so a late one is not shown. The points themselves come with `together`.
   */
  heart: { ...head, who: id(), hearts: whole(1, YOUR_HEARTS) },
  /** Hearts, wishes and what is new. Always the whole of it, whenever something in it has changed. */
  together: { ...head, together: Together },
  /** The rooms in the old tree. Always the whole of it, whenever something in it has changed. */
  tree: { ...head, tree: TreeNow },
  /**
   * What `who` (nine hearts) has on its mind now, whenever that changes. Left out: nothing to show (it sleeps, or is gone). The page
   * shows it only while you look at that one (mind.ts). The owner's pages only.
   */
  mind: { ...head, who: id(), mind: maybe(OnMind) },
  /** Talking with one at nine hearts (talk.ts), whenever it changes: your line, its answer, what it keeps, thinking, tired. The owner's pages only. */
  talk: { ...head, talk: TalkNow },
  /** Marshmallows being toasted by the fire in the old tree (toasting.ts): always all of them, whenever one begins, is rescued or is over. */
  toasting: { ...head, toasting: list(ToastNow, { most: 12 }) },
  /** A room in the old tree is being opened (ceremony.ts). Without `opens`: that is over, or was called off and waits again. */
  'room-opens': { ...head, opens: maybe(CeremonyNow) },
});
export type News = Typed<typeof News>;

// ---- from the page to the server -------------------------------------------------------------------------------------

const from = { page: id() };

/** The page reacts at once and then tells. The server decides what it means, and may say no. */
export const Word = kinds({
  watching: { ...from, visible: yesNo(), area: maybe(id()), active: maybe(yesNo()) }, // `active`: somebody has moved the mouse, touched or typed lately, so they are really there. // an open, visible page counts as attention; the only word a looker may send. `area`: which part of the place it shows
  'pick-up': { ...from, who: id() },
  'held-over': { ...from, who: id(), over: id() }, // held still over somebody, who notices. Said again as long as it goes on
  drop: { ...from, who: id(), at: Spot, onto: maybe(id()) }, // `onto`: let go of right over this one, so that the two do something. // the server answers with the act `land`, on free ground nearby
  pet: { ...from, who: id() },
  poke: { ...from, who: id() },
  'look-at': { ...from, who: id(), quiet: maybe(yesNo()) }, // the view has rested close on this one for a moment: it may notice, and look back. `quiet`: you follow it from further off, and it goes on with what it does
  'move-thing': { ...from, thing: id(), at: Spot },
  'give-thing': { ...from, thing: id(), to: id(), lend: maybe(yesNo()) }, // `lend`: it uses it and puts it down again (dragged onto it). Without: it is its own now
  'open-egg': { ...from, egg: id() }, // tapped a ready egg
  'open-present': { ...from, thing: id() }, // tapped a wrapped one
  'keep-thing': { ...from, thing: id() }, // into the owner's basket. `move-thing` and `give-thing` take it out again
  'shelve-thing': { ...from, thing: id() }, // onto the shelf, to be shown off. The same words take it down again
  'toss-thing': { ...from, thing: id() }, // away for good, wherever it is; not a wish, a wrapped present or something in the shop (world/baskets.ts)
  'answer-wish': { ...from, who: id(), yes: yesNo() }, // yes: it gets what it wished for
  answer: { ...from, who: id(), asked: whole(1, Number.MAX_SAFE_INTEGER), pick: whole(0, 2) }, // its question (the act that asked it, `asks`): the picture you tapped
  buy: { ...from, thing: id(), for: maybe(id()) }, // from the counter into your basket; an egg goes into the nest. `for`: and then straight to this creature (never an egg)
  'take-spark': { ...from, spark: id() },
  brush: { ...from, who: id() }, // a few strokes with the brush. Said again as long as it goes on, like `pet`
  'let-be': { ...from, who: id() }, // the hand or the brush is gone: until then it holds still
  seen: { ...from, number: whole(1, Number.MAX_SAFE_INTEGER) }, // one of `found` has been looked at
  'say-goodbye': { ...from, who: id() },
  'answer-form': { ...from, who: id(), keep: yesNo() }, // out of its second egg: keep the new form, or go back to the one before
  wear: { ...from, who: id(), form: maybe(id()) }, // from its wardrobe, for a while. Without `form` it chooses for itself again
  'go-home': { ...from, who: id() }, // held over the door of the old tree: into its room, if it has one built
  'open-room': { ...from, who: id() }, // tapped "…'s room is ready" (`ready` of a room): its opening begins. Said once the page shows the tree
  'help-toast': { ...from, who: id() }, // tapped the flame of the marshmallow this one is toasting alone: it is put out (toasting.ts)
  'set-hearts': { ...from, who: id(), hearts: whole(0, 10) }, // ONLY IN A TEST HOME (`--test-hearts`): hearts with the owner, 0 to 10; the running game refuses it
  'try-heart': { ...from, who: id(), hearts: whole(1, YOUR_HEARTS) }, // ONLY IN A TEST HOME (`--test-hearts`): plays the moment of that heart for that one, and changes nothing else
  'try-form': { ...from, who: id(), with: maybe(id()) }, // COSTS MONEY: begin a second egg now, or a matching look for two. Only with `--paid forms`
  touch: { ...from, point: id() }, // your finger on scenery that answers: the point of the place that has `touch`
  // a swipe over open ground, from x to x, at the height of the line that was swiped (wind.ts)
  gust: { ...from, from: number(-1000, 1000), to: number(-1000, 1000), up: maybe(WIND_LINE.up), slope: maybe(WIND_LINE.slope) },
  name: { ...from, what: id(), name: nameOrNothing(20) }, // a thing, a point or a kind of visitor. Empty takes the name away
  // One line. With `to`, to that one. Without, to all: `seen` are the creatures that are on your screen as you send it, and
  // every one of them that is awake hears it. Left out: everybody in the part of the place that you look at.
  say: { ...from, to: maybe(id()), words: text(80), seen: maybe(list(id(), { most: 12 })) },
  talk: { ...from, who: id(), words: text(TALK_TYPED) }, // a line typed on the card of one at nine hearts (talk.ts): it answers. Only where talking is on
  // Its rhythm (`rhythm` of the creature), tapped back: the moment of each tap in milliseconds after your first one, which is 0
  rhythm: { ...from, who: id(), taps: list(whole(0, 20_000), { least: 1, most: 12 }) },
  'rename-creature': { ...from, who: id(), name: text(40) }, // longer than a name may be, so that the answer can say why not
  // so far from how its voice was before the first change; 0 and 1 give it back
  'tune-voice': { ...from, who: id(), pitch: number(-OWN_VOICE.pitch.most, OWN_VOICE.pitch.most), speed: number(OWN_VOICE.speed.least, OWN_VOICE.speed.most) },
  'what-happened': { ...from, who: maybe(id()) }, // the answer comes in `lines`
  'change-setting': { ...from, path: text(60), to: plain() },
});
export type Word = Typed<typeof Word>;

export const Answer = object({ ok: yesNo(), why: maybe(text(200)), lines: list(text(300), { most: 20 }) });
export type Answer = Typed<typeof Answer>;

/** For the small status page. */
export const Health = object({
  now: moment(),
  lastBackup: maybe(moment()),
  notSaved: maybe(object({ since: moment(), why: text(200) })), // the world could not be written down since then. Left out: all is saved
  spentThisMonth: number(0, 10_000),
  spentToday: number(0, 10_000),
  modelErrorsToday: whole(0, 1_000_000),
  resting: list(oneOf(MODELS), { most: MODELS.length }), // models in a bad spell (see settings.ts)
  eggsInReserve: whole(0, 100),
});
export type Health = Typed<typeof Health>;

/** Who does not live here any more, the first one first. Nobody is ever taken out of this list. */
export const LeftHome = object({
  who: list(object({ id: id(), record: CreatureRecord, came: maybe(moment()), left: moment(), words: maybe(text(60)) }), { most: 500 }), // words: the last thing it said
});
export type LeftHome = Typed<typeof LeftHome>;

// ---- a recorded piece of life ----------------------------------------------------------------------------------------

/** News kept in a file. The page can be built and tested with it before there is a server. */
export const Recording = also(object({ about: text(200), news: list(News, { least: 1, most: 100_000 }) }), ({ news }, problem) => {
  const first = news[0];
  if (first.kind !== 'welcome') return problem('the first news must be a welcome');
  const here = new Set([...first.creatures, ...first.things, ...first.eggs, ...first.visitors, ...(first.sparks ?? [])].map((x) => x.id));
  const know = (i: number, name: string | undefined) => name === undefined || here.has(name) || first.place.points.some((p) => p.id === name) || (name === SNOWMAN && !!first.place.snowman) || (name === TREE_FIRE && !!first.place.areas?.some((a) => a.id === TREE.area)) || problem(`news.${i} speaks of ${name}, who is not here`);
  news.forEach((n, i) => {
    if (i && (n.number <= news[i - 1].number || n.when < news[i - 1].when)) problem(`news.${i} is out of order`);
    if (n.kind === 'creature') here.add(n.creature.id);
    if (n.kind === 'thing') here.add(n.thing.id);
    if (n.kind === 'egg') here.add(n.egg.id);
    if (n.kind === 'spark') here.add(n.spark.id);
    if (n.kind === 'visitor') {
      here.add(n.visitor.id);
      know(i, n.visitor.on);
    }
    if (n.kind === 'hatch') {
      know(i, n.egg);
      here.delete(n.egg);
      here.add(n.creature.id);
    }
    if (n.kind === 'wrap') {
      know(i, n.who);
      here.delete(n.who);
      here.add(n.egg.id);
    }
    if (n.kind === 'wardrobe') know(i, n.wardrobe.who);
    if (n.kind === 'ceremony') n.ceremony.who.forEach((who) => know(i, who));
    if (n.kind === 'farewell') know(i, n.who);
    if (n.kind === 'heard') [...n.who, n.to].forEach((who) => know(i, who));
    if (n.kind === 'gusted') n.hits?.forEach((h) => know(i, h.who));
    if (n.kind === 'creature') know(i, n.creature.upset?.of);
    if (n.kind === 'scene') n.cast.forEach((who) => know(i, who));
    if (n.kind === 'dream') [n.who, ...n.pictures].forEach((what) => know(i, what));
    if (n.kind === 'touched') know(i, n.point);
    if (n.kind === 'mind') [n.who, n.mind?.of, n.mind?.cross].forEach((what) => know(i, what));
    if (n.kind === 'talk') know(i, n.talk.who);
    if (n.kind === 'room-opens') n.opens?.cast.forEach((s) => know(i, s.who));
    const nameable = (what: string) => (VISITOR_KINDS as readonly string[]).includes(what) || know(i, what);
    if (n.kind === 'named') nameable(n.what);
    if (n.kind === 'name-wanted') [nameable(n.what), know(i, n.who)];
    if (n.kind === 'gone') here.delete(n.id);
    if (n.kind === 'act') {
      know(i, n.act.who);
      know(i, n.act.to);
      know(i, n.act.about);
      know(i, n.act.aim?.to);
      if (n.act.starts < n.when) problem(`news.${i} tells of an act that has already started`);
      for (const spot of n.act.path) if (!canStand(first.place, spot)) problem(`news.${i} walks where nobody can stand`);
    }
  });
});
export type Recording = Typed<typeof Recording>;
