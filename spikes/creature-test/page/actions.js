// The buttons. Each works on one creature.
import * as C from '../src/creature.js';

export const DO = {
  Hop: (c) => c.run(C.hop(c, 2)),
  Walk: (c) => c.run(C.pace(c, c.paceWidth ?? 0.4)),
  Turn: (c) => c.run(C.turnTo(c, -c.facing)),
  Sit: (c) => c.run(c.stance === 'sit' ? C.stand(c) : C.sit(c)),
  Nap: (c) => c.run(c.stance === 'nap' ? C.stand(c) : C.nap(c)),
  Stretch: (c) => c.run(C.stretchUp(c)),
  Yawn: (c) => c.run(C.yawn(c)),
  Sneeze: (c) => c.run(C.sneeze(c)),
};
export const FEEL = {
  Calm: 'calm',
  Happy: 'happy',
  Overjoyed: 'joy',
  'In love': 'love',
  Curious: 'curious',
  Surprised: 'surprised',
  Proud: 'proud',
  Shy: 'shy',
  Sad: 'sad',
  Scared: 'scared',
  Cross: 'cross',
  Sleepy: 'sleepy',
};
