// The stories of the pretend model. Written by hand, so a free week reads like something, but there are only these: that
// they come round again is the pretend model's fault and says nothing about a real one.
//
// One beat per line:  who verb [target] [~how] [#picture] [!mark] [(feel)] ["words|or these"] [+]      + = at the same moment
//   A, B: the creatures   T: a thing lying about, or B's thing if the story says so   U: another   H: where one can hide
//   V: a place with a view, or any   P: some place
export type Story = { sparks: string[]; why: string; needs?: 'pull' | 'no pull' | 'theirs' | 'asleep'; beats: string; leaves?: string };

/** The line of what is going on, by the spark that the scene was asked with. A, B, T as in the stories. */
export const UPTO: Record<string, string> = {
  'wrong idea': 'A is quite sure what T is for.', 'big plan': 'A has a big plan with T.', 'new rule': 'A has made a new rule.',
  'lost and found': 'A is looking for T.', 'best place': 'A wants T in the one right place.', 'show': 'A has something to show you.',
  'weather': 'A has noticed something nobody else did.', 'evening': 'A does not want the day to end.', 'thing friend': 'A is waiting for T to answer.',
  'brave alone': 'A is being very brave.', 'practice': 'A is practising, and hopes nobody looks.', 'where are they': 'A wonders who you are.',
  'two wants': 'A would like T, and so would somebody else.', 'secret': 'A is hiding something, badly.', 'teacher': 'A wants to teach B something.',
  'left out': 'A feels a little left out.', 'trade': 'A has a very clever trade in mind.', 'sorry': 'A is trying to say sorry.',
};

export const ALONE: Story[] = [
  { sparks: ['thing friend', 'small and important'], why: 'A asks T a question and waits a long time for the answer.', leaves: 'A T T thinks for a long time before it says anything.',
    beats: `A go T ~sneaky (curious)\nA inspect T\nA say #T "are you awake|is it you|do you have a name"\nA sit\nA look T ~hard\nA wait\nA say "take your time|I can wait|not so loud"\nA nod (happy)\nA say "thank you|that is what I think"` },
  { sparks: ['wrong idea', 'big plan'], why: 'A is sure that T is an egg, and tries to keep it warm.', leaves: 'A T T is an egg, but a slow one.',
    beats: `A look T ~hard (surprised)\nA think #T !wow\nA take T (proud)\nA go P ~sneaky\nA say #T "come out now|it is warm. come out"\nA put P\nA sit\nA look T\nA say "it says not yet|it kicked" (love)` },
  { sparks: ['practice', 'show'], why: 'A practises throwing T for a show, and bows to nobody in particular.',
    beats: `A take T ~hurried (happy)\nA say "now look|everybody look"\nA toss\nA toss (surprised)\nA say "that was not it|again. slower"\nA kick (cross)\nA look T ~hard\nA laugh (joy)\nA wave (proud)` },
  { sparks: ['brave alone', 'weather', 'old opinion'], why: 'A hears something at P and goes to tell it off, in very small steps.', leaves: 'A P Something lives at P, and it is more afraid than I am.',
    beats: `A look P ~hard (scared)\nA hide H ~hurried\nA think #T !ask\nA go P ~sneaky\nA say "I am very big|I know you are there"\nA stomp (proud)\nA wait\nA say "it ran away|only wind. small one" (happy)\nA go V ~proud` },
  { sparks: ['where are they', 'show'], why: 'A tries to find out whether the one who watches can do what it does.', leaves: 'A T The one who watches wants T, but is too shy to ask.',
    beats: `A wave (curious)\nA say "do you have feet|are you inside"\nA stomp\nA say "now you|your turn"\nA wait\nA take T (happy)\nA say #T "you want this|look what it does"\nA toss (proud)\nA put P\nA say "I leave it here. for you" (shy)` },
  { sparks: ['tidy', 'best place', 'project'], why: 'A looks for the one right place for T, and finds out that it was right before.', leaves: 'A P P is the best place, but only for a short time.',
    beats: `A take T (calm)\nA go V ~proud\nA put V\nA inspect T\nA refuse\nA say "it does not like it here|too high for it"\nA take T ~hurried\nA go P ~heavy\nA put P\nA look T ~hard\nA nod (proud)\nA say "you live here now|yes. there"` },
  { sparks: ['lost and found', 'big plan'], why: 'A looks for T everywhere except where it is.',
    beats: `A think #T !ask (curious)\nA go H ~hurried\nA say "not here|here is only dark"\nA go V ~hurried\nA say "it is very gone|who has it" (sad)\nA sit\nA look T ~hard (surprised)\nA say #T "you! were you behind me|it was here all day" (joy)\nA dance` },
  { sparks: ['evening', 'new rule'], why: 'A tells the light that it may not go yet.', leaves: 'A V If you stand at V, the evening takes longer.',
    beats: `A go V (sleepy)\nA say "no. stay|I am not done yet"\nA stomp (cross)\nA look P ~hard\nA say "one more, light|the day is too short"\nA wait\nA sit (sad)\nA say "then bring a new one|come back tomorrow" (calm)\nA wave` },
];

/** What happens while nobody watches. Told afterwards, and at the end a thing lies somewhere else. */
export const AWAY_ALONE: Story[] = [
  { sparks: ['present', 'waiting'], why: 'A picked out T for you, carried it to P, and sat beside it for a long time in case you came.',
    beats: `A look V ~hard (sad)\nA say "still nobody|the window is empty"\nA go T\nA inspect T (curious)\nA nod\nA take T (happy)\nA go V\nA refuse\nA say "not here|nobody sees it here"\nA put P\nA look T ~hard\nA sit\nA wait\nA say "maybe later|tomorrow then" (sad)\nA go V ~heavy` },
  { sparks: ['house for a thing', 'too quiet', 'wrong place'], why: 'A decided that T needed a home of its own. It moved in at P, and was told to stay.',
    beats: `A go T ~sneaky\nA think #T !ask\nA say "where do you live|you have no house"\nA take T (proud)\nA go V ~hurried\nA stomp\nA refuse\nA put P\nA inspect T\nA say "this is your house|now you live here"\nA stomp\nA say "stay|no walking about"\nA go V ~proud\nA look T ~secretly` },
  { sparks: ['expedition', 'test', 'pile'], why: 'A took T all the way to P to see whether it is braver there. It was not sure in the end.',
    beats: `A look P ~hard (curious)\nA take T (proud)\nA say "we go far|hold on"\nA go V ~proud\nA look P\nA go P ~sneaky (scared)\nA put P\nA wait\nA look T ~hard\nA say "well? are you brave|do you feel it"\nA think #T !ask\nA nod (happy)\nA go V ~hurried` },
];
export const AWAY_TOGETHER: Story[] = [
  { sparks: ['quarrel', 'keeper'], needs: 'pull', why: 'A and B both wanted T. A got it and put it at P, and B would not speak to anybody afterwards.',
    beats: `B take T (happy)\nB say A #T "I had it first|we are busy"\nA think #T !love\nA take T ~hurried (cross)\nB stomp (cross)\nB chase A\nA put P\nA say B "now nobody has it|it lives here now"\nA look T ~hard\nB sulk A (cross)\nA go B ~sneaky\nA inspect B\nB refuse A\nA go V ~heavy (sad)` },
  { sparks: ['hidden', 'game'], why: 'A hid T at P. B looked for it everywhere else, until both forgot what they were playing.',
    beats: `A look B ~secretly\nA take T ~sneaky (proud)\nA put P ~sneaky\nA laugh +\nB look A (curious)\nB say A "what is funny|where is it"\nA say B "what|I know nothing"\nB go V ~hurried\nB look P ~hard\nB say "not here|here is only air"\nB stomp\nA dance (joy)\nB dance A (joy)\nA sit` },
  { sparks: ['present', 'waiting', 'work', 'pile'], why: 'A missed you and wanted to lay out T for you at P. B helped by saying where, and it was moved twice.',
    beats: `A look V ~hard (sad)\nB go A\nB comfort A\nA say B "the window is empty|nobody looks"\nB think #T !wow\nA take T (happy)\nB say A "over there|no, there"\nA put V\nB refuse A\nA take T\nB go P ~hurried\nA put P\nB nod A (proud)\nA sit\nB sit` },
  { sparks: ['expedition', 'wrong place', 'test'], why: 'A and B carried T to P together. Each of them says that the other one was scared.',
    beats: `A look P ~hard (curious)\nA say B "we go there|you first"\nB refuse A (scared)\nA take T (proud)\nA go P ~sneaky\nB go A ~hurried\nA put P\nB inspect T\nB scare A\nA stomp (cross)\nB laugh (joy)\nA say B "I was not scared|that was you"\nA go V ~proud\nB go V ~hurried` },
];

export const TOGETHER: Story[] = [
  { sparks: ['two wants', 'trade'], needs: 'theirs', why: 'A wants T from B, asks badly, and gets it only after sitting quietly beside B.', leaves: 'A B B gives you things if you sit still long enough.',
    beats: `A look T ~secretly (curious)\nA think #T !love\nA go B ~sneaky\nA say B #T !ask "is that heavy|are you done with it"\nB refuse A\nA stomp (cross)\nA sit\nA wait\nB look A ~secretly (curious)\nB say A "why are you so quiet|you are breathing on me"\nB give A (happy)\nA say "oh. it is warm|I did nothing" (surprised)\nA toss (joy)` },
  { sparks: ['two wants', 'guard'], needs: 'pull', why: 'A pulls T away from B, and then it is no fun, because B just goes and looks at the ground.', leaves: 'B A A takes things and then does not know what to do with them.',
    beats: `B take T (happy)\nB say #T "mine since yesterday|we are busy"\nA think #T !love\nA take T ~sneaky (proud)\nB sulk A (sad)\nA toss\nA look B ~secretly\nA say B "it was boring with you|look! no?"\nA inspect B (shy)\nA put B\nA go V ~heavy\nB take T (surprised)\nB say "it came back by itself|it knows me" (proud)` },
  { sparks: ['two wants', 'dare'], needs: 'no pull', why: 'A tries to pull T out of the hands of B, loses, and pretends it was a greeting.', leaves: 'B A A says hello by pulling.',
    beats: `B take T (happy)\nB show A\nA take T ~hurried (cross)\nA say B "I only wanted to shake it|that was hello" (shy)\nB say A "hello|strong hello"\nB nod\nA wave B\nA go P ~proud\nA say "I was not trying|it is stuck to you"\nB laugh (joy)` },
  { sparks: ['secret', 'best place', 'lost and found'], why: 'A hides T from B, and then cannot help telling where.', leaves: 'B A A cannot keep a secret for longer than a nap.',
    beats: `A take T ~sneaky (proud)\nB look A ~hard (curious)\nA put H ~sneaky\nA go B ~bouncy\nA say B "there is nothing there|do not look there"\nB say A !ask #T "where is nothing|what is not there"\nA refuse\nB go H\nA say "cold. cold. warm|not the bush!" (surprised)\nB inspect T (happy)\nB say "I found nothing|here is your nothing"\nA laugh (joy)` },
  { sparks: ['teacher', 'copy'], why: 'A teaches B to throw T, and B is better at it at once.', leaves: 'A B I taught B everything, and now B thinks it knew it before.',
    beats: `A take T (proud)\nA say B "first you hold it. like this|I show you. slowly"\nA toss\nA toss (surprised)\nA say "that is how not|it was the wind"\nA give B\nB toss (joy)\nB toss\nA look B ~hard (cross)\nA say B "too high|who told you that"\nB show A\nA nod\nA say "I am a good teacher|because of me" (proud)` },
  { sparks: ['misunderstood', 'left out'], why: 'A brings B a present. B thinks it is meant to look after it, and does so very strictly.', leaves: 'B T Somebody has to look after T, and it is me.',
    beats: `A take T (happy)\nA go B ~bouncy\nA give B\nA say B "for you|I carried it all the way"\nB nod\nB put P\nB guard T (proud)\nA go T (curious)\nB refuse A\nB say A "nobody touches it|stand there"\nA say "but it is from me|I only want to look" (sad)\nA sit\nB look A ~secretly\nB say A "you may look. with one eye|good. look then"\nA look T (happy)` },
  { sparks: ['left out', 'sorry'], why: 'A thinks that B looks at T more than at A, and sulks until B notices. It takes a while.', leaves: 'A B B sees you after you have sulked twice.',
    beats: `B inspect T (curious)\nB say #T "it has a front and a back|there is another me in it"\nA wave B\nA sulk B (sad)\nB look T ~hard\nA stomp (cross)\nA sulk B\nB look A (surprised)\nB think #A !ask\nB comfort A\nA say B "you have only looked at it|I am also round" (shy)\nB say A "you are better to talk to|you move more" (happy)\nA nod (happy)` },
  { sparks: ['copy', 'show'], why: 'B copies everything A does, until A does something on purpose.', leaves: 'A B B is my shadow when the sun is away.',
    beats: `A go P ~proud (calm)\nB go P ~proud (happy)\nA sit\nB sit\nA look B ~hard (curious)\nA say B "stop being me|which one am I"\nB say A "stop being me|which one am I"\nA stomp (cross)\nB stomp\nA dance (proud)\nB laugh (joy)\nA say "that you cannot|ha. only one of me"` },
  { sparks: ['new rule', 'guard'], why: 'A makes a rule that nobody may pass, and then stands on the wrong side of it.', leaves: 'B A The rules of A are over when A gets hungry for company.',
    beats: `A go P ~heavy (proud)\nA say B "here is the end now|you stay there. it is a rule"\nB nod\nB sit\nA look B ~secretly\nA wait\nA say B "what do you do there|is it nice there" (curious)\nB say A "a lot|here is the good side" (happy)\nA say "the rule was asleep|now it is another rule" (shy)\nA go B ~sneaky\nA sit` },
  { sparks: ['dare', 'weather'], why: 'A dares B to go to where it is dark. B does it, and comes back with a report.', leaves: 'A B B has been in the dark and is still the same size.',
    beats: `A look H ~hard (scared)\nA say B "you go. I look|who is in there. you ask it"\nB refuse A\nA say B "it is only a small dark|I hold your place"\nB go H ~sneaky (scared)\nA hide H ~hurried\nB scare A (happy)\nA say "it had your face|I knew it was you" (surprised)\nB laugh (joy)\nB say A "there is more dark behind|it was empty. I filled it" (proud)\nA nod B` },
  { sparks: ['sorry', 'misunderstood'], why: 'A wants to say sorry to B and says it to T first, for practice.', leaves: 'B A A says sorry to things, and then to you.',
    beats: `A look B ~secretly (shy)\nA inspect T\nA say #T "sorry. no. sorry|I practise with you"\nB look A (curious)\nA bow B\nA say B "it was my foot. not me|sorry is a long word"\nB sulk A (cross)\nA sit\nA wait\nB look A ~secretly\nB say A "say it to me. not to that|again. I liked it" (calm)\nA bow B\nB nod (happy)` },
  { sparks: ['quiet', 'evening'], why: 'A and B sit next to each other and look at the same thing, and do not agree on what it is.', leaves: 'A B It is quieter with B than alone.',
    beats: `A go V (calm)\nB go A\nA sit\nB sit\nA say B "that one is the oldest|it breathes" \nB wait\nB say A "that is a stone|it looks back"\nA nod\nB look T ~secretly (curious)\nA say "you are not in my way|stay until it is dark" (happy)\nB comfort A (love)` },
  { sparks: ['small and important', 'big plan'], why: 'A and B carry T to V as if it were a king. It rolls off its throne in their heads only.', leaves: 'B T T was a king for one morning.',
    beats: `A take T ~sneaky (proud)\nA say B "make room|it is coming"\nB bow A\nA go V ~proud\nB go V ~proud\nA put V\nB inspect T (curious)\nB say #T "what does it want|it says more"\nA say B "it wants quiet|it wants a dance"\nB dance A (joy)\nA look T ~hard\nA say "it is happy now. it does not show|now it is asleep" (happy)` },
  { sparks: ['sleeper'], needs: 'asleep', why: 'B is asleep. A guards the sleep of B so loudly that it is over.', leaves: 'A B B wakes up when you help it sleep.',
    beats: `A look B ~hard (curious)\nA say B "are you in there|it is asleep on the outside"\nA go B ~sneaky\nA wave\nA say "shh. everybody shh|nobody move"\nA stomp (proud)\nA hug B\nB look A ~hard (cross)\nA say B "good morning. I watched you|I kept it quiet" (happy)\nB sulk A\nA sit (shy)` },
];

/** What it may think at night, by a word that a line of the day must have. T is the thing or creature in that line. */
export const THOUGHTS: [RegExp, string, string][] = [
  [/one who watches .*stayed/, 'you', 'The one who watches is there when I do not look.'],
  [/one who watches .*stroked/, 'you', 'The hand is warm and comes from above. It is on my side.'],
  [/one who watches .*poked/, 'you', 'The one who watches knocks on me to see if I am home.'],
  [/one who watches .*picked up/, 'you', 'Sometimes the ground goes away. It always comes back.'],
  [/Nobody watched/, 'you', 'The one who watches has forgotten where we are. I will wave more.'],
  [/studied/, 'T', 'T has not told me everything yet.'],
  [/did not catch/, 'T', 'T jumps out of my hands because it wants to see things.'],
  [/did not get it/, 'T', 'If you pull at T, it gets longer. I have seen it.'],
  [/sat down/, 'P', 'P sits better in the morning.'],
  [/took .* from/, 'T', 'T belongs to whoever says so first.'],
  [/waved at|talked to|hugged|danced with/, 'T', 'T says more with its feet than with words.'],
];
export const PROJECTS: [string, string[]][] = [
  ['It is finding out where T goes at night.', ['It puts T somewhere it will know again.', 'It looks whether T has moved.', 'It asks T straight out.']],
  ['It is teaching T to answer.', ['It says good morning to T.', 'It waits longer for the answer.', 'It lets somebody else ask T.']],
  ['It is looking for the exact middle of everything.', ['It tries P.', 'It puts T there to mark the middle.', 'It makes somebody stand in the middle.']],
  ['It is building a row of things, from the bravest to the shyest.', ['It asks T how brave it is.', 'It puts T first in the row.', 'It finds out where it stands in the row itself.']],
  ['It is learning to be seen from far away.', ['It waves from P.', 'It waves with T.', 'It asks whether it was seen.']],
];
export const WORDS: Record<string, string[]> = {
  plum: ['rollfruit', 'hop-ball', 'purple one'], rock: ['old quiet', 'the sitter', 'no-legs'], boat: ['paper hat', 'thin fish'], jar: ['small evening', 'light pot'],
  star: ['cold lamp', 'pointy'], biscuit: ['round lunch'], bush: ['green cave'], loft: ['the up-place'], shore: ['wet edge'], toadstool: ['boing'], hollow: ['tree belly'], lookout: ['top-of-all'],
  steepwell: ['pour-one'], selvedge: ['pocket moon'], beware: ['horn friend', 'tickle-head'], thunderpuff: ['loud cloud'],
};
export const DIARY = ['I was very busy. I do not know with what.', 'Today was long in the middle.', 'I said something and it was right.', 'The best thing was round.', 'Nobody asked me, so I told them.', 'I fell over, but slowly.', 'It was a day with too much wind in it.', 'I have seen a thing twice today.', 'I am bigger than yesterday. Nobody noticed.', 'We looked at each other for a while. I won.'];
