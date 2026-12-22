// The verbs a scene is made of. One table, used by four readers: the prompt, the checks, the dice and the stage.
//
// to:    what the verb points at. 'creature', 'thing', 'place', or several; a trailing ? means it may be left out
// needs: 'hold' = must be holding something, 'free' = must have empty hands
// how:   words that change the motion. A word that would change nothing on screen is not offered.
// sec:   about how long it takes on screen, walking there included (measured)
const WALK = ['sneaky', 'hurried', 'heavy', 'proud', 'bouncy'];

export const VERBS = {
  go: { to: 'creature|thing|place', how: WALK, sec: 3, text: 'walk up to somebody, something or a place' },
  look: { to: 'creature|thing|place', how: ['secretly', 'hard'], sec: 2, text: 'turn and look; secretly = only the eyes move, hard = a long stare' },
  think: { about: true, sec: 3, text: 'a thought bubble with a picture of `about`' },
  say: { to: 'creature?', about: true, sec: 3, text: 'a speech bubble with a picture of `about`, said to `to`' },
  nod: { to: 'creature?', sec: 2, text: 'yes' },
  refuse: { to: 'creature?', sec: 2, text: 'no: shakes its head' },
  wave: { to: 'creature?', sec: 2, text: 'hello, or goodbye' },
  take: { to: 'thing', needs: 'free', how: ['sneaky', 'hurried'], sec: 4, text: 'walk there and pick it up, or pull it out of somebody\'s hands' },
  give: { to: 'creature', needs: 'hold', sec: 4, text: 'walk there and hand over what it holds' },
  show: { to: 'creature', needs: 'hold', sec: 3, text: 'hold up what it has, without letting go' },
  put: { to: 'creature|place', needs: 'hold', how: ['sneaky', 'hurried'], sec: 3, text: 'walk there and set down what it holds' },
  toss: { needs: 'hold', sec: 3, text: 'throw it up and catch it' },
  kick: { needs: 'hold', sec: 6, text: 'kick it away, run after it and catch it' },
  inspect: { to: 'creature|thing', sec: 4, text: 'go close, sniff and study it from both sides' },
  guard: { to: 'thing', sec: 4, text: 'stand in front of it, hands on hips, until its next beat' },
  chase: { to: 'creature', sec: 4, text: 'run after somebody, who runs away' },
  flee: { to: 'creature', sec: 4, text: 'run away from somebody' },
  hide: { how: ['sneaky', 'hurried'], sec: 3, text: 'crouch behind the bush and peek out, until its next beat' },
  scare: { to: 'creature', sec: 4, text: 'creep up and jump out, to startle somebody' },
  bump: { to: 'creature', how: ['playful', 'rough'], sec: 3, text: 'shove somebody' },
  hug: { to: 'creature', sec: 3, text: 'go and hold somebody tight' },
  comfort: { to: 'creature', sec: 4, text: 'go and pat somebody' },
  bow: { to: 'creature', sec: 4, text: 'go and say sorry' },
  dance: { to: 'creature?', sec: 5, text: 'dance; with `to` they dance together' },
  laugh: { sec: 2, text: 'laugh, holding its belly' },
  stomp: { sec: 2, text: 'stamp its feet' },
  sulk: { to: 'creature?', sec: 3, text: 'turn its back, sit down and pout, until its next beat' },
  sit: { sec: 2, text: 'sit down' },
  nap: { sec: 4, text: 'yawn and fall asleep where it is, until its next beat' },
  wait: { sec: 2, text: 'do nothing for a moment' },
};

export const FEELS = ['calm', 'happy', 'joy', 'love', 'curious', 'surprised', 'proud', 'shy', 'sad', 'scared', 'cross', 'sleepy'];

// Added to the picture in a bubble. Without one the bubble shows just the picture: "that one", "I want that".
export const MARKS = { love: 'a heart', ask: 'a question mark', wow: 'an exclamation mark', no: 'a red cross through it', sad: 'a tear' };

export const PLACES = {
  tree: { x: -1.5, z: -0.3, text: 'the round door in the old tree, far left' },
  bush: { x: -0.55, z: -0.3, text: 'a leafy bush left of the middle; the only place to hide' },
  middle: { x: 0.1, z: 0.35, text: 'the open middle of the path' },
  nest: { x: 1.35, z: -0.25, text: 'the nest on the right, where the egg lies' },
  edge: { x: 2.0, z: 0.55, text: 'the far right, by the flowers' },
};
export const EDGE = { x: 2.1, back: -0.35, front: 1.0 }; // where they may walk
// Always in the nest. It can be looked at, guarded and studied, but not taken.
export const EGG = { x: 1.95, z: -0.72 };

// Pulling something out of somebody's hands works for the bolder of the two, or if the other is asleep.
export const canPull = (boldA, boldB, asleep) => asleep || boldA >= boldB;
