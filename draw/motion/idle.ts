// Never blank: small things a creature does by itself while nothing else is going on. Which ones depends on its temperament.
import { lerp } from '../ink/maths.ts';
import { aboutOf, content } from './content.ts';
import { bob, hop, shakeOff, stretchUp, yawn } from './moves.ts';
import type { Mover } from './mover.ts';
import type { Layer, Script } from './script.ts';

/** Lives as long as the creature: waits, does something small, waits again. */
export function* idle(m: Mover, layer: Layer): Script {
  yield 0.6 + m.random() * 2;
  for (;;) {
    const free = !m.layers.act.busy && !m.layers.mood.busy && !m.layers.reflex.busy && !m.carried && m.stance !== 'nap' && !m.course && !m.trip && !m.turn.busy;
    if (free) {
      yield* pick(m, layer);
      layer.plain();
    }
    yield free ? lerp(3.2, 1.3, m.record.moves.tempo) + m.random() * 2.2 : 0.4;
  }
}

function* pick(m: Mover, layer: Layer): Script {
  const { bold, cheer, curious } = m.record.mind,
    { bounce, tempo } = m.record.moves;
  const bag: [weight: number, what: (m: Mover, layer: Layer) => Script][] = [
    [1, earFlick],
    [0.6, bigBreath],
  ];
  if (m.feel === 'sleepy') bag.push([1, yawn]);
  // Busy with something: that counts for more than anything else it might do. Seated, it takes its ease also without.
  const about = aboutOf(m);
  if (about || m.stance === 'sit') bag.push([about ? 9 : 4, (m, l) => content(m, l, about)]);
  if (m.feel === 'sad') bag.push([1.2, sniff]);
  if (m.feel !== 'sad' && m.feel !== 'sleepy') {
    bag.push([0.9 + curious, lookAbout]);
    if (cheer > 0.5) bag.push([0.5, hum]);
    if (m.stance === 'stand') {
      bag.push([bounce + cheer * 0.6, bob], [0.5 * bounce, (m, l) => hop(m, l, 1, 0.55)], [0.45, shakeOff], [0.35 * (1 - bold), rubEye], [0.3 + 0.4 * bold, stretchUp], [0.3, sneeze], [0.35 * tempo + 0.1, tapFoot]);
    }
  }
  let r = m.random() * bag.reduce((sum, [w]) => sum + w, 0);
  for (const [w, what] of bag) {
    r -= w;
    if (r <= 0) return yield* what(m, layer);
  }
}

function* earFlick(m: Mover, layer: Layer): Script {
  const ear = m.random() < 0.5 ? 'earL' : 'earR';
  for (let i = 0; i < 2; i++) {
    layer.wants({ [ear]: 0.55 });
    yield 0.07;
    layer.wants({ [ear]: -0.1 });
    yield 0.09;
  }
}
function* lookAbout(m: Mover, layer: Layer): Script {
  const s = m.random() < 0.5 ? 1 : -1,
    W = m.gaze.wander;
  Object.assign(W, { x: 0.4 + 0.75 * s, y: m.random() * 0.35, left: 1.1 });
  layer.wants({ headA: 0.12 * s, lean: 0.04 * s, headX: 0.05 * s });
  yield 0.8;
  Object.assign(W, { x: 0.4 - 0.7 * s, y: m.random() * 0.3 - 0.1, left: 1.1 });
  m.gaze.blinkSoon();
  layer.wants({ headA: -0.1 * s, lean: -0.04 * s, headX: -0.04 * s });
  yield 0.8;
}
function* bigBreath(m: Mover, layer: Layer): Script {
  layer.wants({ stretch: 1.09, headA: -0.08, earUp: 0.1 });
  yield 0.7;
  layer.drop('headA', 'earUp');
  layer.wants({ stretch: 0.9 });
  layer.looks({ open: 0.22, up: 0.35 });
  const p = m.headPoint();
  m.around.signs.add('puff', { ...p, x: p.x + 0.24 * m.facing, y: p.y - 0.08 }, { vx: 0.35 * m.facing, vy: 0.02, size: 0.04, life: 0.7 });
  yield 0.6;
}
function* rubEye(m: Mover, layer: Layer): Script {
  layer.wants({ hands: 'rub', headA: 0.12 });
  layer.looks({ up: 0.15 });
  yield 1.1;
  m.gaze.blinkSoon();
}
function* sneeze(m: Mover, layer: Layer): Script {
  m.around.sound('sneeze', 0.6);
  layer.looks({ up: 0.35, slope: -0.3, open: 0.4 });
  layer.wants({ stretch: 1.06, lean: -0.08, headA: -0.12 });
  yield 0.28;
  layer.wants({ stretch: 1.12, lean: -0.14, headA: -0.2 });
  yield 0.3;
  layer.looks({ squeeze: 1, open: 0.9 });
  layer.wants({ stretch: 0.78, lean: 0.22, headA: 0.3, earUp: 0.5 });
  m.jolt(1.4);
  const p = m.headPoint();
  for (let i = 0; i < 4; i++)
    m.around.signs.add('puff', { ...p, x: p.x + 0.26 * m.facing, y: p.y - 0.08 }, { vx: (0.9 + m.random() * 0.7) * m.facing, vy: m.random() * 0.5 - 0.1, size: 0.045, life: 0.5 });
  yield 0.22;
  layer.plain();
  layer.looks({ pupil: 0.7, browUp: 0.2, brow: 1 }); // who was that?
  yield 0.7;
}
function* tapFoot(_: Mover, layer: Layer): Script {
  for (let i = 0; i < 5; i++) {
    layer.wants({ stomp: 0.035 });
    yield 0.09;
    layer.wants({ stomp: 0 });
    yield 0.14;
  }
}
function* hum(m: Mover, layer: Layer): Script {
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    layer.wants({ lean: 0.06 * s, headA: 0.13 * s, stretch: 0.97 });
    layer.looks({ up: 0, low: 0, arc: 1, open: i % 3 ? 0.25 : 0.05, wide: 0.6 });
    if (s < 0) m.sign('note', 1, { size: 0.09 });
    yield 0.16;
    layer.wants({ stretch: 1.04 });
    yield 0.2;
  }
}
function* sniff(m: Mover, layer: Layer): Script {
  const { eyeSpread, eyeY, eyeSize } = m.bones.face;
  m.around.signs.add('tear', m.facePoint(m.random() < 0.5 ? eyeSpread : -eyeSpread, eyeY - eyeSize * 1.2), { vx: 0.05 * m.facing, vy: 0.05, size: 0.045, fall: 3.2, floor: m.spot.ground, life: 1.6 });
  m.around.sound('sniff', 0.5);
  yield 1.1;
  layer.wants({ stretch: 1.045 });
  yield 0.16;
  layer.wants({ stretch: 0.95 });
  yield 0.18;
}
