// What creatures mutter when no model writes for them. Short plain lines, which are then made imperfect: a creature that
// has not learned much says less, and says it wrong. {it} is the thing it is busy with.
import { chance, one, roll } from './luck.ts';
import type { Luck } from './luck.ts';
import { SIGN } from './called.ts';

export const LINES = {
  look: ['what is that', 'hm. {it}', 'oh. {it}', 'it is still there'],
  study: ['who made you', 'why is it like that', 'it smells round', 'are you a friend', 'very interesting'],
  verdict: ['good {it}', 'yes. a {it}', 'I understand now', 'I do not understand it'],
  suspicious: ['I am watching you', 'no tricks, {it}', 'did it move'],
  take: ['mine now', 'come here {it}', 'got you'],
  place: ['here. stay', 'you live here now', 'perfect', 'a bit more left'],
  gather: ['one more', 'they all go here', 'this one too', 'very tidy'],
  gathered: ['look at them all', 'all of them. all mine', 'I did that'],
  dropped: ['oops', 'nobody saw that', 'the {it} did it', 'again'],
  managed: ['did you see', 'ha! I can do it', 'I am so good at this'],
  friend: ['come, {it}', 'look, {it}', 'this is the best place, {it}', 'you are quiet today', 'are you cold, {it}'],
  seat: ['no', 'too hard', 'too windy', 'not this one'],
  seatFound: ['ahh. this one', 'here I stay', 'yes. yes'],
  secret: ['nobody look', 'shh, {it}', 'it was not me'],
  forgot: ['what did I want', 'where was I going', 'hm. gone'],
  noise: ['who is there', 'hello?', 'what was that'],
  nothing: ['nothing', 'it was only wind', 'I was not scared'],
  watcher: ['hello you', 'you are big', 'are you still there', 'I see you'],
  glad: ['you are back!', 'you! you!', 'I waited so long'],
  sulk: ['hmpf', 'oh. now you come', 'I did not miss you'],
  missing: ['where are you', 'nobody there', 'maybe tomorrow'],
  // ---- the sky, and what comes down ----
  raining: ['the sky is leaking', 'one fell on my eye', 'wet from up', 'who is crying up there', 'drip. drip on me'],
  snowing: ['white crumbs!', 'I caught one. it left', 'the sky falls soft', 'it is cold on my tongue'],
  storm: ['the sky is angry', 'hold on to me', 'whoosh! no!', 'my face is all wind'],
  shelter: ['dry in here', 'it can not get me', 'we wait it out', 'loud outside'],
  wet: ['soggy', 'I am a puddle now', 'shake shake', 'my feet squelch'],
  blown: ['the air pushed me!', 'stop it, wind', 'I did not want to go there', 'again! whee'],
  cleared: ['the sky is done', 'where did it go', 'look, it shines', 'I win. it stopped'],
  snowman: ['pat pat', 'a bit rounder', 'you will be a friend', 'more snow here'],
  snowmanDone: ['he is very handsome', 'hello cold friend', 'we made a somebody', 'do not melt today'],
  snowmanBlown: ['he lost his face!', 'oh no. my snow friend', 'the wind took his warm', 'we fix him'],
  leafOnHead: ['is it my hat now', 'something on my top', 'a leaf chose me', 'do not look up'],
  snowOnHead: ['plop', 'cold hat! cold hat', 'who threw that', 'my head is winter'],
  bubbleOnNose: ['pop!', 'it was a round water', 'where did it go', 'my nose is wet'],
  leaf: ['wait, falling one', 'it flies without wings', 'the tree dropped it'],
  bubble: ['a round nothing', 'it has colours inside', 'do not break'],
  room: ['my room', 'my own cushion', 'nobody sits here but me', 'it is warm in here', 'I like my wall', 'everything is where I put it'],
  roomYou: ['you see my room?', 'this is mine. you can look', 'come in. no, too big', 'I keep it nice for you', 'look, my cushion'],
  visit: ['nice room, {it}', 'your cushion is soft, {it}', 'I like your wall', 'can I stay a bit, {it}', 'it smells like you here'],
  shelf: ['do not touch. only look', 'very fine {it}', 'it sits so tall', 'I want to be on a shelf'],
  onShelf: ['everybody can see', 'mine is up there', 'it is a museum now', 'I made the best one'],
  landed: ['the ground is back', 'again!', 'where am I', 'I was flying'],
  thanks: ['for me?', 'oh! {it}!', 'I will keep it'],
  moved: ['who moved that', 'it was not there', '{it}! you walked!'],
  evening: ['it gets dark', 'the light is going home', 'good night, {it}'],
  song: ['la la laa', 'dum di dum', 'hmm hm hmm'],
  hello: ['oh, hello', 'you again', 'hey hey'],
  // ---- small visitors, and places to play ----
  butterfly: ['a flying flower', 'hello flappy', 'it has a very thin body', 'wait for me', 'is it a leaf', 'where do you live'],
  dragonfly: ['so fast', 'it is a flying stick', 'zzip', 'stand still please'],
  firefly: ['a tiny lamp', 'little star, come', 'who turned you on', 'one. two. lots', 'it is on. it is off', 'do you know the moon'],
  ladybird: ['so many dots', 'tiny tiny legs', 'are you a berry', 'where is your mother'],
  bat: ['it hangs wrong way up', 'are you a leaf', 'it flies with hands', 'shhh it sleeps', 'small night thing', 'do you see me upside down'],
  chime: ['ding', 'it sings when I jump', 'I made a song', 'that one is the high one', 'again, the blue one'],
  crystals: ['are you awake in there', 'which one is ding', 'they hum at me'],
  frog: ['say it again', 'why are you wet', 'croak? croak', 'you have a big mouth', 'good jump'],
  missed: ['too fast', 'come back', 'nearly', 'I can fly too', 'my arms are too short'],
  hush: ['shh', 'I am a flower', 'nobody move', 'very still now'],
  onMe: ['it sits on me', 'do not move', 'I am a flower now', 'it is so light', 'it chose me'],
  spring: ['boing', 'higher', 'I can see everything', 'I am a bird'],
  splash: ['splish', 'wet feet', 'the water jumped', 'again again'],
  snow: ['flump', 'cold bum', 'where are my feet', 'I made a me-shape', 'the ground is sky now'],
  petals: ['pink party', 'it tickles', 'they all fly', 'smells of up'],
  leaves: ['leaf party', 'where are my feet', 'crunchy', 'they all fly'],
  peek: ['did you see me', 'I was not there', 'here I am', 'I was a bush'],
  // ---- away and goodbye ----
  happened: ['look what we did', 'look. this', 'it was not me. it was', 'this is from today', 'you missed it'],
  party: ['party!', 'everybody dance', 'big party for you'],
  goodbye: ['keep my place warm', 'I go look what is behind', 'bye bye. do not be sad', 'I take the smell with me', 'it was a good place', 'I will wave from there'],
  absent: ['where is {it}', '{it} would like this', 'it is so quiet', '{it} is far now', 'come back {it}'],
  // ---- an egg, and who comes out of it ----
  egg: ['who is in there', 'knock knock', 'it moved!', 'hello egg', 'come out, come out', 'I can hear it'],
  welcome: ['welcome!', 'you are new', 'hello small one', 'this is home', 'be my friend', 'we waited for you'],
  // ---- a second egg, and matching ----
  changing: ['I itch everywhere', 'something grows in me', 'I am so full', 'it tickles inside', 'I feel round', 'soon. I think soon'],
  wrapping: ['I go in now', 'do not peek', 'wake me when I am new', 'back soon. different', 'good night, everybody'],
  waitFor: ['are you done', 'knock knock. still me', 'I keep it warm', 'I can hear you snore', 'what are you now', 'I wait here'],
  changed: ['is it you', 'it is you!', 'so many new bits', 'turn round. again', 'you smell the same', 'can I touch that'],
  newMe: ['me, but more', 'I have a new bit', 'still me', 'I like it in here'],
  oldMe: ['this fits', 'old me is good', 'my own skin', 'I keep the other one'],
  dressed: ['this one today', 'I felt like this', 'look at me', 'it still fits'],
  soonAlike: ['do you feel it', 'my feet tickle', 'now? now', 'hold my hand', 'something comes', 'you too?'],
  alike: ['we match!', 'same same', 'you and me', 'two of us', 'who is who'],
  unlike: ['just me again', 'that was nice', 'I keep it. for later'],
  // ---- the pond ----
  dive: ['is it cold', 'one. two. three', 'watch me', 'I am a fish now', 'here I go'],
  swim: ['I float!', 'my feet are gone', 'so wet', 'blub', 'the water holds me', 'come in, come in'],
  // ---- friends, presents and wishes ----
  stranger: ['who are you', 'do you live here', 'hello.. you', 'you smell new', 'I am only looking'],
  closeFriend: ['you! you!', 'there you are', 'I looked for you', 'my favourite', 'sit here. it is warm'],
  soothe: ['I am here', 'it is over now', 'you can have half of my spot', 'shh. shh', 'do you want my stone'],
  shyComfort: ['um. hello', 'are you all right', 'I sit here. all right?'],
  // one that was sad, when a friend has come to it (console.ts)
  comforted: ['better now', 'thank you', 'you came', 'ok. ok. better'],
  // Shy of you (fewer than three hearts): picked up, it wriggles free and says why (owner.ts). Childlike and a little wrong.
  wriggled: ['I not know you yet!', 'eep! too high', 'down please. down!', 'you are big. I am little', 'who are you?', 'not yet! not yet!', 'my feet want ground'],
  // Stroked for a moment, and then it is too much for it (owner.ts).
  tooMuch: ['eep!', 'that was nice. bye!', 'too much!', 'hee. no more'],
  make: ['first the big one', 'hold still', 'nobody look yet', 'a bit more', 'where is the rest'],
  made: ['I made this', 'look! done', 'it is finished', 'nobody has one like it', 'this came out of my hands'],
  forYou: ['this is for you', 'do not peek', 'you open it later', 'I made it. for you'],
  opened: ['do you like it', 'I made that!', 'it is good, yes?', 'you found it'],
  takenAway: ['hey. mine', 'I had that', 'oh. you need it?', 'I was not finished', 'bring it back. one day', 'my hands are empty'],
  basket: ['still there', 'all mine', 'hello again, {it}', 'one. two. more'],
  full: ['too many things', 'no more room', 'you have to go, {it}'],
  wish: ['I want one', 'can I have {it}', 'I dream of {it}', 'one {it}. please'],
  want: ['the snail has {it}', 'look. {it}. I love it', 'I keep thinking of {it}', 'can we get {it}', 'that {it}. oh. that one'],
  wantLater: ['{it} is still nice. another day', 'I will dream of {it}', 'maybe the snail keeps {it}'],
  gotWant: ['you saw me wanting!', '{it}!! the one!!', 'you remembered', 'it is mine!! it is mine'],
  wishCame: ['{it}!! for me!', 'you knew it', 'I will never let go', 'it is real'],
  noWish: ['oh', 'maybe later', 'I did not want it. much', 'all right'],
  lonely: ['my head is cold', 'nobody strokes me', 'do you see me', 'I was good today', 'one stroke? small one', 'are your hands busy'],
  cheered: ['that is better', 'warm again', 'more? no. yes', 'I knew you would come'],
  // ---- food, a bath, and the shop ----
  smell: ['what smells so good', 'is that food', 'my nose found it', 'food! there'],
  food: ['is it for eating', 'for my mouth?', 'all of it?', 'it smells like yes'],
  yum: ['MORE of that', 'my belly sings', 'best thing ever', 'I love you, {it}', 'it was too small'],
  tasty: ['good. very good', 'mhm mhm', 'it is all gone', 'that was a good one'],
  strangeFood: ['it bites back', 'my tongue is confused', 'why', 'it tastes like loud', 'I ate it. it won'],
  tooRound: ['I am round now', 'no room in me', 'later. I keep it', 'my belly says stop'],
  foam: ['bubbles!', 'I am a cloud', 'it tickles', 'where is my belly', 'warm warm warm'],
  bathPlease: ['do my back?', 'I did half', 'the back is hard', 'it does not go off'],
  clean: ['I shine!', 'who is that. me!', 'I smell like flowers', 'touch me. so soft', 'I am new'],
  shop: ['what is that one', 'I only look', 'hello snail', 'one of those..', 'is it open'],
  ring: ['it hums', 'where does it go', 'hole with light in', 'in I go'],
  otherSide: ['oh. other place', 'same me, other air', 'I went through', 'hello new here'],
  comeAlong: ['come with!', 'through the ring!', 'we go look', 'you and me and the ring'],
  invite: ['come sit', 'look what I have', 'play?'],
  // ---- your finger and your word ----
  shaken: ['on my head!', 'the tree sneezed', 'who shook the up', 'it is raining bits'],
  snowShaken: ['cold neck!', 'the tree threw it', 'my head is winter', 'who shook the up'],
  ripple: ['the water moved', 'who poked the water', 'a round wave', 'I saw that'],
  whoKnocks: ['who is there', 'nobody is home', 'come in?', 'knock yourself'],
  knockBack: ['knock knock', 'I knock too', 'is it you in there'],
  ringIt: ['ding! my turn', 'that was my note', 'I know the next one'],
  wentDark: ['hey. the light', 'who ate the lamp', 'it is dark on me', 'bring it back'],
  litAgain: ['there it is', 'you gave it back'],
  rustled: ['something is in there', 'it shivers', 'the bush talks', 'did you see'],
  windy: ['it took my air', 'whoosh', 'wait, come back', 'the wind has hands'],
  heard: ['yes yes', 'I know', 'oh! that', 'what? oh', 'I am good at this', 'say the middle again'],
  askName: ['what is its name', 'you name it', 'what do we call it'],
  jealous: ['and me?', 'my head too', 'I am here also', 'look at me'],
  brought: ['for you. only you', 'look what I have'],
  // ---- questions to you (questions.ts) and games it starts with you ----
  noAnswer: ['hm. later then', 'you think about it', 'I ask again. another day', 'it is a hard one'],
  throwIt: ['throw it!', 'you throw. I run', 'go on. throw', 'far! throw far'],
  again: ['again!', 'again again', 'one more!', 'I got it! again?'],
  waiting: ['throw! throw!', 'here! here!', 'it is ready', 'I am ready', 'go on!', 'pleease', 'you throw?'],
  giveUp: ['ok. later', 'you are busy. ok', 'I throw it myself then', 'later then', 'hm. not now'],
  // the rhythm game at heart 8 (rhythm.ts)
  copyMe: ['copy me!', 'listen! hop hop', 'you do it too!', 'like this!'],
  tapTap: ['now you! tap tap', 'your turn! tap it', 'tap like I hop!'],
  yourTurn: ['your turn!', 'tap tap?', 'now you', 'like me!', 'pleease tap'],
  rhythmYes: ['yes! like that!', 'you did it!', 'same same!', 'we hop the same!'],
  rhythmMore: ['now a harder one', 'one more!', 'listen. new one'],
  rhythmBand: ['we are a band now', 'you are so good', 'again tomorrow!'],
  rhythmAlmost: ['almost!', 'listen again', 'nearly! once more', 'like this. look'],
  rhythmLater: ['ok. we hop later', 'you are busy. ok', 'I hop alone then', 'later then'],
  // heart 8: first to you when you come, with something it brought (you.ts)
  waitedFor: ['I waited for you. I brought you this', 'I waited and waited. this is for you', 'you came! I made you this', 'for you! I waited so long', 'here. I kept it for you'],
} as const;
export type Topic = keyof typeof LINES;

/** Lines for whoever has told them a name. {you} is that name. They come up now and then, instead of one of the lines above. */
const NAMED: Partial<Record<Topic, readonly string[]>> = {
  watcher: ['{you}!', 'hello {you}', '{you} is big', 'I see you, {you}', 'is {you} still there', 'look, {you}'],
  glad: ['{you}! {you}!', '{you} is back!', 'I waited, {you}'],
  sulk: ['hmpf, {you}', 'oh. now {you} comes'],
  missing: ['where is {you}', '{you}?', 'maybe {you} comes tomorrow'],
  lonely: ['{you}, my head is cold', 'does {you} see me', 'one stroke, {you}? small one'],
  cheered: ['that is better, {you}', '{you} has warm hands', 'I knew it, {you}'],
  thanks: ['for me, {you}?', 'oh! {you}!'],
  gotWant: ['{you} remembered!', '{you}!! the one!!'],
  wishCame: ['{you} knew it', '{you}! it is real'],
  forYou: ['this is for {you}', 'do not peek, {you}'],
  opened: ['does {you} like it', 'I made that, {you}!'],
  noWish: ['oh. all right, {you}'],
  clean: ['look {you}, I shine', '{you} did that'],
  song: ['la la {you} la', '{you} dum di dum'],
  goodbye: ['bye bye, {you}', '{you}, keep my place warm'],
};
const NOW_AND_THEN = 0.35;

/** `skill` 0 has only just learned to speak; 1 speaks almost properly. `named`: they have a name for the owner. */
export function mutter(luck: Luck, topic: Topic, it: string | undefined, skill: number, named = false): string {
  const own = named && NAMED[topic];
  // Only a sign stands for the name (called.ts), and no rule of `blur` touches it: a name is said right.
  if (own && chance(luck, NOW_AND_THEN)) return blur(luck, one(luck, own).replaceAll('{you}', SIGN), skill);
  const lines = LINES[topic].filter((l) => it || !l.includes('{it}'));
  const line = one(luck, lines.length ? lines : LINES.look).replaceAll('{it}', shortName(it ?? 'it'));
  return blur(luck, line, skill);
}
/** "Very good rock" is a rock, "Jar of evening" a jar, and "Hat for a stone" a hat. */
const shortName = (name: string) => name.toLowerCase().split(/ (?:of|for|to|with|without) /)[0].split(' ').at(-1)!;

const SMALL = /^(is|a|an|the|am|are|that|this|of|to|all)$/;
export function blur(luck: Luck, line: string, skill: number): string {
  const miss = 1 - skill;
  const words = line.split(' ').flatMap((word, i, all) => {
    if (all.length > 2 && i && SMALL.test(word) && chance(luck, 0.55 * miss)) return []; // leaves out the small ones
    let w = word;
    if (chance(luck, 0.6 * miss)) w = w.replace(/^th/, 'd').replace(/th/g, 'f');
    if (chance(luck, 0.35 * miss)) w = w.replace(/^s(?=[tpmn])/, '');
    if (chance(luck, 0.3 * miss)) w = w.replace(/r(?=[aeiou])/g, 'w');
    if (chance(luck, 0.25 * miss)) w = w.replace(/ing$/, 'in');
    if (w.length > 2 && chance(luck, 0.12 * miss)) w = w.replace(/([aeiou])(?!.*[aeiou])/, '$1$1'); // draws out the last vowel
    if (w.length > 2 && chance(luck, 0.06 * miss)) w = `${w.slice(0, 1)}-${w}`;
    return [w];
  });
  const end = roll(luck);
  const text = words.join(' ');
  return /[.!?]$/.test(text) || end > 0.4 ? text : `${text}${end < 0.2 ? '..' : '.'}`;
}
