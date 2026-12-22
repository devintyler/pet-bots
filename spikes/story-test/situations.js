// The moments the scenes start from. Both sides of a pair get the same one.
//
// They come in six kinds with two of each: one goes to DeepSeek and one to Haiku (by lot), so that neither model gets
// the easier half. `wants`, `likes` and `sore` say the same as the text, in a form the dice can use.
export const SITUATIONS = [
  // somebody holds what another one wants
  {
    id: 'star', kind: 'wanted', hour: 2.4,
    text: 'Selvedge found the borrowed star this morning and has been carrying it about ever since. Beware has been watching that star all day.',
    cast: [
      { who: 'selvedge', x: 0.9, z: 0.3, feel: 'happy', wants: 'star' },
      { who: 'beware', x: -1.2, z: 0.6, feel: 'curious', wants: 'star' },
    ],
    things: [{ id: 'star', heldBy: 'selvedge' }],
  },
  {
    id: 'biscuit', kind: 'wanted', hour: 1.6,
    text: 'There was one moon biscuit left, and Stirling has it. Thunderpuff was sure that it was going to be Thunderpuff\'s.',
    cast: [
      { who: 'stirling', x: -0.9, z: 0.35, feel: 'happy', wants: 'biscuit' },
      { who: 'thunderpuff', x: 1.1, z: 0.5, feel: 'cross', wants: 'biscuit', sore: 'stirling' },
    ],
    things: [{ id: 'biscuit', heldBy: 'stirling' }],
  },
  // something nobody has yet
  {
    id: 'plum', kind: 'found', hour: 1.4,
    text: 'A bouncing plum rolled out of the bushes just now and stopped in the middle of the path. Marzipan and Sergeant Prickle saw it at the same moment.',
    cast: [
      { who: 'marzipan', x: -1.3, z: 0.55, feel: 'curious', wants: 'plum' },
      { who: 'prickle', x: 1.4, z: 0.4, feel: 'surprised', wants: 'plum' },
    ],
    things: [{ id: 'plum', x: 0.15, z: 0.6 }],
  },
  {
    id: 'boat', kind: 'found', hour: 2,
    text: 'Somebody left a paper boat beside the path overnight. Yoohoo has never seen a boat. Steepwell has, and has opinions about them.',
    cast: [
      { who: 'yoohoo', x: -1.2, z: 0.4, feel: 'curious', wants: 'boat' },
      { who: 'steepwell', x: 1.0, z: 0.3, feel: 'calm', wants: 'boat' },
    ],
    things: [{ id: 'boat', x: 0.35, z: 0.7 }],
  },
  // somebody is sad
  {
    id: 'jar', kind: 'sad', hour: 2.8,
    text: 'Plink has lost its jar of evening and has looked everywhere, except behind the bush. Gustav was playing with the jar yesterday and left it there.',
    cast: [
      { who: 'plink', x: 1.0, z: 0.4, feel: 'sad', wants: 'jar' },
      { who: 'gustav', x: -1.5, z: 0.6, feel: 'shy', likes: 'plink' },
    ],
    things: [{ id: 'jar', x: -0.5, z: -0.24 }],
  },
  {
    id: 'rock', kind: 'sad', hour: 2.6,
    text: 'Dapple has been sad since breakfast and has not said why. Upsadaisy is no good at sad, but owns a very good rock.',
    cast: [
      { who: 'dapple', x: 1.2, z: 0.35, feel: 'sad' },
      { who: 'upsadaisy', x: -1.0, z: 0.5, feel: 'curious', likes: 'dapple' },
    ],
    things: [{ id: 'rock', heldBy: 'upsadaisy' }],
  },
  // a quarrel from yesterday
  {
    id: 'forgiven', kind: 'quarrel', hour: 1.8,
    text: 'Yesterday Marzipan knocked Steepwell over and laughed. Steepwell has not forgotten it. Marzipan would like things to be nice again. Steepwell\'s favourite plum lies by the tree.',
    cast: [
      { who: 'steepwell', x: 1.1, z: 0.35, feel: 'cross', wants: 'plum', sore: 'marzipan' },
      { who: 'marzipan', x: -0.8, z: 0.6, feel: 'shy', likes: 'steepwell' },
    ],
    things: [{ id: 'plum', x: -1.7, z: 0.2 }],
  },
  {
    id: 'draught', kind: 'quarrel', hour: 1.5,
    text: 'Pocket Gale blew Sergeant Prickle off its post this morning, twice. Prickle is still cross. Gale thinks it was the best game ever. The very good rock used to be Prickle\'s post.',
    cast: [
      { who: 'prickle', x: -0.9, z: 0.4, feel: 'cross', wants: 'rock', sore: 'gale' },
      { who: 'gale', x: 1.2, z: 0.6, feel: 'happy', likes: 'prickle' },
    ],
    things: [{ id: 'rock', x: 0.5, z: 0.75 }],
  },
  // the egg
  {
    id: 'egg', kind: 'egg', hour: 2.5,
    text: 'The egg in the nest moved a moment ago. Only Fathom saw it. Pocket Gale and Stirling have no idea.',
    cast: [
      { who: 'fathom', x: 1.2, z: 0.1, feel: 'surprised', wants: 'egg' },
      { who: 'gale', x: -1.5, z: 0.6, feel: 'happy' },
      { who: 'stirling', x: -0.3, z: 0.75, feel: 'calm' },
    ],
    things: [],
  },
  {
    id: 'watch', kind: 'egg', hour: 2.2,
    text: 'Dapple has promised to look after the egg today. Beware wants to know what is in it, and Yoohoo wants to say hello to it.',
    cast: [
      { who: 'dapple', x: 1.4, z: 0.1, feel: 'proud', wants: 'egg' },
      { who: 'beware', x: -1.5, z: 0.4, feel: 'curious', wants: 'egg' },
      { who: 'yoohoo', x: -0.2, z: 0.8, feel: 'curious', wants: 'egg' },
    ],
    things: [],
  },
  // somebody is asleep
  {
    id: 'asleep', kind: 'asleep', hour: 3,
    text: 'Low Tide is fast asleep in the middle of the path with the biscuit beside it. Upsadaisy is wide awake and has nobody to play with.',
    cast: [
      { who: 'tide', x: 0.3, z: 0.4, asleep: true },
      { who: 'upsadaisy', x: -1.4, z: 0.55, feel: 'happy', likes: 'tide' },
    ],
    things: [{ id: 'biscuit', x: 1.0, z: 0.65 }],
  },
  {
    id: 'storm', kind: 'asleep', hour: 2.9,
    text: 'Grandmother Loom nodded off by the tree with the borrowed star in its lap. Thunderpuff has been practising its lightning, without any luck, and wants somebody to see it.',
    cast: [
      { who: 'loom', x: -1.1, z: 0.35, asleep: true },
      { who: 'thunderpuff', x: 1.1, z: 0.55, feel: 'proud', likes: 'loom' },
    ],
    things: [{ id: 'star', heldBy: 'loom' }],
  },
];

// Only for trying the page out: dice against dice, not part of the test.
export const TRY_OUT = [
  {
    id: 'try-boat', kind: 'try', hour: 2,
    text: 'Low Tide has the paper boat. Fathom would like a turn.',
    cast: [
      { who: 'tide', x: 1.0, z: 0.4, feel: 'happy', wants: 'boat' },
      { who: 'fathom', x: -1.1, z: 0.6, feel: 'curious', wants: 'boat' },
    ],
    things: [{ id: 'boat', heldBy: 'tide' }],
  },
  {
    id: 'try-rock', kind: 'try', hour: 2.6,
    text: 'Gustav is cross with Loom about a rock.',
    cast: [
      { who: 'gustav', x: -1.0, z: 0.4, feel: 'cross', wants: 'rock', sore: 'loom' },
      { who: 'loom', x: 1.2, z: 0.6, feel: 'calm', likes: 'gustav' },
    ],
    things: [{ id: 'rock', x: 0.2, z: 0.7 }],
  },
];
