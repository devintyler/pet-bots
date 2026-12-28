// The old tree seen from the glade: its trunk, the round door at its foot with a lamp over it, and a small round window up
// the trunk for each room. Holding the door opens it. Drawn with a pen, as the rest.
import { css } from './look.ts';
import type { Hour, Room } from './paint.ts';
import { star } from './paint.ts';

const TAU = Math.PI * 2;
export type Door = { x: number; y: number; w: number; h: number };

/** Where the door is on a screen of this size: its middle bottom, and how big. */
export function doorAt(width: number, height: number): Door {
  const w = Math.min(130, Math.max(88, width * 0.26));
  return { x: width / 2, y: height * 0.8, w, h: w * 1.3 };
}

const SKY: Record<Hour, [string, string]> = { day: ['#7fc4ee', '#d9f1ff'], dusk: ['#4a3f8f', '#ffa675'], night: ['#070d2b', '#1c2c5e'] };
const GROUND: Record<Hour, [string, string]> = { day: ['#7fb860', '#4f8a43'], dusk: ['#6a8a55', '#3e5f3c'], night: ['#1f3a33', '#12241f'] };

/**
 * `open`: how far the door has swung, 0 to 1. `tension`: how long it has been held, 0 to 1 (it shivers a little). `bark` is
 * the picture of bark that the inside uses too.
 */
export function drawOutside(g: CanvasRenderingContext2D, width: number, height: number, hour: Hour, rooms: Room[], open: number, tension: number, time: number, bark: CanvasImageSource, barkSize: [number, number], knock: number): void {
  const door = doorAt(width, height), horizon = height * 0.8 - door.h * 0.05;
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, SKY[hour][0]);
  sky.addColorStop(1, SKY[hour][1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  if (hour === 'night') {
    g.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) g.fillRect(((i * 97) % 100) * width / 100, ((i * 53) % 60) * horizon / 100, i % 5 ? 1 : 2, i % 5 ? 1 : 2);
    g.fillStyle = '#f5efc8';
    g.beginPath();
    g.arc(width * 0.82, height * 0.12, 18, 0, TAU);
    g.fill();
  } else {
    g.fillStyle = hour === 'day' ? 'rgba(255,255,230,.9)' : 'rgba(255,190,120,.9)';
    g.beginPath();
    g.arc(width * 0.84, hour === 'day' ? height * 0.1 : height * 0.3, 22, 0, TAU);
    g.fill();
  }
  // far hills, then the grass
  for (const [lift, colour] of [[0.12, 'rgba(70,120,90,.45)'], [0.05, 'rgba(60,110,70,.6)']] as const) {
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(0, horizon);
    for (let x = 0; x <= width; x += 20) g.lineTo(x, horizon - height * lift * (0.5 + 0.5 * Math.sin(x * 0.012 + lift * 40)));
    g.lineTo(width, horizon);
    g.fill();
  }
  const grass = g.createLinearGradient(0, horizon, 0, height);
  grass.addColorStop(0, GROUND[hour][0]);
  grass.addColorStop(1, GROUND[hour][1]);
  g.fillStyle = grass;
  g.fillRect(0, horizon, width, height - horizon);

  // the trunk: bark, wider at the foot, with roots
  const tw = Math.min(width * 0.94, 560), x0 = width / 2 - tw / 2, foot = door.y + door.h * 0.06;
  g.save();
  g.beginPath();
  g.moveTo(x0 - tw * 0.08, foot + 12);
  g.bezierCurveTo(x0 + tw * 0.02, foot - 10, x0 + tw * 0.06, foot - 60, x0 + tw * 0.08, foot - 160);
  g.lineTo(x0 + tw * 0.07, -10);
  g.lineTo(x0 + tw * 0.93, -10);
  g.lineTo(x0 + tw * 0.92, foot - 160);
  g.bezierCurveTo(x0 + tw * 0.94, foot - 60, x0 + tw * 0.98, foot - 10, x0 + tw * 1.08, foot + 12);
  g.quadraticCurveTo(width / 2, foot + 30, x0 - tw * 0.08, foot + 12);
  g.clip();
  g.drawImage(bark, x0 - tw * 0.1, -10, tw * 1.2, Math.max(height, barkSize[1] * tw * 1.2 / barkSize[0]));
  const round = g.createLinearGradient(x0, 0, x0 + tw, 0);
  round.addColorStop(0, 'rgba(0,0,0,.55)');
  round.addColorStop(0.3, 'rgba(255,220,160,.08)');
  round.addColorStop(0.65, 'rgba(0,0,0,.05)');
  round.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = round;
  g.fillRect(0, 0, width, height);
  if (hour !== 'day') (g.fillStyle = hour === 'dusk' ? 'rgba(60,20,60,.25)' : 'rgba(5,10,40,.4)', g.fillRect(0, 0, width, height));
  g.restore();
  g.fillStyle = 'rgba(20,70,30,.85)'; // leaves, far above
  for (let i = 0; i < 9; i++) (g.beginPath(), g.ellipse((i / 8) * width, -10 + Math.sin(i * 2) * 8, width * 0.1, 30 + (i % 3) * 8, 0, 0, TAU), g.fill());

  // a window for every room: lit in its lamp's colour while somebody is at home, dim while out, gold for a golden one
  rooms.forEach((room, i) => {
    const wx = width / 2 + Math.sin(i * 2.1 + 0.6) * tw * 0.26, wy = door.y - door.h * 1.25 - i * Math.min(34, height * 0.05), r = Math.max(8, Math.min(13, width * 0.03));
    const state = room.gold ? 'gold' : room.state;
    g.fillStyle = state === 'building' ? '#3b2615' : state === 'out' ? css(room.lamp, 0.3) : state === 'asleep' ? css(room.lamp, 0.55) : state === 'gold' ? '#ffd24a' : css(room.lamp);
    g.beginPath();
    g.arc(wx, wy, r, 0, TAU);
    g.fill();
    if (state === 'awake' || state === 'gold' || state === 'asleep') {
      const glow = g.createRadialGradient(wx, wy, r * 0.5, wx, wy, r * 3);
      glow.addColorStop(0, css(state === 'gold' ? [255, 210, 80] : room.lamp, state === 'asleep' ? 0.18 : 0.38));
      glow.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = glow;
      g.fillRect(wx - r * 3, wy - r * 3, r * 6, r * 6);
    }
    g.strokeStyle = state === 'gold' ? '#ffe28a' : '#2a1709';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(wx, wy, r, 0, TAU);
    g.stroke();
    if (state === 'building') (g.strokeStyle = '#a07848', g.beginPath(), g.moveTo(wx - r, wy - r * 0.3), g.lineTo(wx + r, wy - r * 0.3), g.moveTo(wx - r, wy + r * 0.3), g.lineTo(wx + r, wy + r * 0.3), g.stroke());
    if (state === 'gold') star(g, wx, wy - r * 1.7, r * 0.55, '#ffd24a');
  });

  // the door: an arch in a frame of wood, warm light inside, and the leaf swinging on its left hinge
  const shake = tension * Math.sin(time * 38) * 1.6 + knock * Math.sin(time * 60) * 2;
  const { x, y, w, h } = door, dx = x + shake, top = y - h;
  const arch = (inset: number) => {
    g.beginPath();
    g.moveTo(dx - w / 2 + inset, y);
    g.lineTo(dx - w / 2 + inset, top + w / 2);
    g.arc(dx, top + w / 2, w / 2 - inset, Math.PI, 0);
    g.lineTo(dx + w / 2 - inset, y);
    g.closePath();
  };
  arch(-8);
  g.fillStyle = '#2a1709';
  g.fill();
  arch(0);
  const inner = g.createLinearGradient(0, top, 0, y);
  inner.addColorStop(0, hour === 'night' ? '#e9a94f' : '#ffe9a8');
  inner.addColorStop(1, '#ff9b45');
  g.fillStyle = open > 0.02 ? inner : '#1d1209';
  g.fill();
  if (open > 0.02) {
    // light falls out of the door onto the grass
    const spill = g.createLinearGradient(0, y, 0, y + h * 0.6);
    spill.addColorStop(0, `rgba(255,200,110,${0.55 * open})`);
    spill.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = spill;
    g.beginPath();
    g.moveTo(dx - w / 2, y);
    g.lineTo(dx + w / 2, y);
    g.lineTo(dx + w * (0.5 + 0.7 * open), y + h * 0.6);
    g.lineTo(dx - w * (0.5 + 0.7 * open), y + h * 0.6);
    g.closePath();
    g.fill();
  }
  // the leaf: its free edge swings in towards the hinge as it opens
  const swing = Math.cos(open * 1.45), leafW = w * swing, hinge = dx - w / 2;
  g.save();
  arch(0);
  g.clip();
  const edge = hinge + leafW, skew = (1 - swing) * h * 0.08;
  g.beginPath();
  g.moveTo(hinge, top - 10);
  g.lineTo(edge, top + skew);
  g.lineTo(edge, y - skew);
  g.lineTo(hinge, y + 10);
  g.closePath();
  const plank = g.createLinearGradient(hinge, 0, edge, 0);
  plank.addColorStop(0, '#5a3a20');
  plank.addColorStop(1, '#8a5e36');
  g.fillStyle = plank;
  g.fill();
  g.clip();
  g.strokeStyle = 'rgba(25,12,5,.55)';
  g.lineWidth = 2;
  for (let k = 1; k < 5; k++) (g.beginPath(), g.moveTo(hinge + (leafW * k) / 5, top), g.lineTo(hinge + (leafW * k) / 5, y), g.stroke());
  g.strokeStyle = '#1b1b20';
  g.lineWidth = Math.max(3, h * 0.03);
  for (const f of [0.28, 0.72]) (g.beginPath(), g.moveTo(hinge, top + h * f), g.lineTo(edge, top + h * f + skew * (f - 0.5)), g.stroke());
  g.fillStyle = '#e7c46a';
  g.beginPath();
  g.arc(hinge + leafW * 0.82, top + h * 0.55, Math.max(2, 5 * swing), 0, TAU);
  g.fill();
  g.restore();
  // the lamp over the door
  const lx = dx + Math.sin(time * 1.3) * 2, ly = top - w * 0.22;
  const lampGlow = g.createRadialGradient(lx, ly, 0, lx, ly, w * 0.9);
  lampGlow.addColorStop(0, `rgba(255,200,100,${hour === 'day' ? 0.25 : 0.7})`);
  lampGlow.addColorStop(1, 'rgba(255,200,100,0)');
  g.fillStyle = lampGlow;
  g.fillRect(lx - w, ly - w, w * 2, w * 2);
  g.strokeStyle = '#1b1b20';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(lx, ly - 22);
  g.lineTo(lx, ly - 7);
  g.stroke();
  g.fillStyle = '#ffd88a';
  g.beginPath();
  g.rect(lx - 7, ly - 7, 14, 18);
  g.fill();
  g.stroke();
  // a step and a mat
  g.fillStyle = '#7a5a3a';
  g.beginPath();
  g.ellipse(dx, y + 6, w * 0.62, 11, 0, 0, TAU);
  g.fill();
}
