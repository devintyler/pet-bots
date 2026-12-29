// The looks of the inside that the owner can switch between on the same page, and what they share: the name tags.
import type { Rgb } from './look.ts';

export const LOOKS = [
  { id: 'deep', name: 'Deep', about: 'Built like the glade: the game’s own 3D scene, light, lens and living creatures.' },
  { id: 'book', name: 'Storybook', about: 'A carved hollow drawn like a picture book: ink lines, washes of colour, paper.' },
  { id: 'paper', name: 'Lanterns', about: 'A cut-paper diorama lit from inside: layers of paper with light behind them.' },
  { id: 'first', name: 'First try', about: 'The first mock-up, kept to compare.' },
] as const;
export type LookId = (typeof LOOKS)[number]['id'];
export const lookNamed = (id: string): LookId => (LOOKS.find((l) => l.id === id)?.id ?? 'deep');

const labelOf = (text: string, state: string) => (state === 'building' ? `${text} · soon` : state === 'asleep' ? `${text} · zz` : state === 'out' ? `${text} · out` : text);
/** How wide a name tag is. */
export function pillWidth(g: CanvasRenderingContext2D, text: string, state: string, size = 12.5): number {
  g.save();
  g.font = `700 ${size}px "Zen Maru Gothic", system-ui, sans-serif`;
  const w = g.measureText(labelOf(text, state)).width + size * 1.9;
  g.restore();
  return w;
}
/**
 * A room's name as a small tag: light letters on a dark, round label, big enough to read on a phone (at least 12 points),
 * with a dot in the colour of its lamp; "soon" for a room being built, "zz" asleep, "out" (and dimmer) for one who is out,
 * a gold edge for a golden one.
 */
export function namePill(g: CanvasRenderingContext2D, x: number, y: number, text: string, { lamp, state, gold, size = 12.5 }: { lamp: Rgb; state: string; gold: boolean; size?: number }): { w: number; h: number } {
  const label = labelOf(text, state);
  g.save();
  g.font = `700 ${size}px "Zen Maru Gothic", system-ui, sans-serif`;
  const w = g.measureText(label).width + size * 1.9, h = size * 1.75;
  g.globalAlpha = state === 'out' ? 0.78 : 1;
  g.fillStyle = gold ? 'rgba(70,46,8,.86)' : 'rgba(28,15,8,.78)';
  g.beginPath();
  g.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  g.fill();
  g.strokeStyle = gold ? 'rgba(255,214,110,.9)' : 'rgba(255,225,180,.22)';
  g.lineWidth = 1;
  g.stroke();
  const [r, gg, b] = lamp;
  g.fillStyle = state === 'building' ? 'rgba(160,140,120,.8)' : `rgb(${r},${gg},${b})`;
  g.beginPath();
  g.arc(x - w / 2 + size * 0.85, y, size * 0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = gold ? '#ffe28a' : '#fff1d6';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(label, x - w / 2 + size * 1.4, y + size * 0.04);
  g.restore();
  return { w, h };
}
