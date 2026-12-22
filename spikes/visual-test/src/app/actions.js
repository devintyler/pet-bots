// The verbs behind the buttons. Each takes one creature, so any creature can be asked to do anything.
import * as C from '../creature.js';
import * as M from '../moments.js';
import { Item, ITEMS } from '../items.js';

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

// Something to hold. Items cycle, so a row of creatures ends up with different things.
let nextItem = 0;
export function handItem(c, scene, items, which = nextItem++) {
  if (c.item) return c.item;
  const it = new Item(ITEMS[which % ITEMS.length]),
    p = c.holdPoint();
  Object.assign(it, { x: c.x + p.x * c.facing, y: c.y + c.hoverY + p.y, z: c.z });
  scene.add(it.mesh);
  items.push(it);
  it.hold(c);
  it.kick(4);
  return it;
}
export function dropItem(c, items) {
  const it = c.item;
  if (!it) return;
  it.release(it.mesh.parent);
  it.mesh.removeFromParent();
  it.dispose();
  items.splice(items.indexOf(it), 1);
}

const standing = (c) => {
  if (c.stance !== 'stand') c.stance = 'stand';
};
export const TOGETHER = {
  'Hold something': (c, w) => {
    standing(c);
    handItem(c, w.scene, w.items);
    c.run(M.admire(c));
  },
  'Toss and catch': (c, w) => {
    standing(c);
    handItem(c, w.scene, w.items);
    c.run(M.toss(c, w.scene, 3));
  },
  'Kick and chase': (c, w) => {
    standing(c);
    handItem(c, w.scene, w.items);
    c.run(M.chase(c, w.scene, w.bounds?.(c) ?? 1.3));
  },
};
export function giveTo(a, b, w) {
  standing(a);
  handItem(a, w.scene, w.items);
  a.run(giveAndReturn(a, b, w));
}
function* giveAndReturn(a, b, w) {
  yield* M.give(a, b, w.scene);
  if (!w.returnHome) return;
  yield* C.walkTo(a, a.homeX, 0, 1);
  yield* C.turnTo(a, 1);
  if (!b.script || b.auto) b.run(C.turnTo(b, 1));
}
