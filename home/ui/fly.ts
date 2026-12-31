// A thing on its way across the screen, over every panel: from where it was to a button that it goes to. Only to be seen.
import { boxOf, calm } from './panel.ts';
import { lerp, smooth } from './paint.ts';

export function fly(picture: string | null, from: { x: number; y: number; wide: number }, to: Element): void {
  if (!picture || calm.matches) return;
  const e = Object.assign(new Image(), { src: picture, alt: '' }), b = boxOf(to), size = Math.max(40, from.wide * 1.15), y0 = from.y - from.wide * 0.45;
  Object.assign(e.style, { position: 'fixed', left: `${-size / 2}px`, top: `${-size / 2}px`, width: `${size}px`, height: `${size}px`, zIndex: '8', pointerEvents: 'none' });
  document.body.append(e);
  const turn = b.x < from.x ? -1 : 1;
  const steps = Array.from({ length: 22 }, (_, k) => {
    const u = k / 21, v = smooth(0, 1, u);
    return { transform: `translate(${lerp(from.x, b.x + b.w / 2, v).toFixed(1)}px, ${(lerp(y0, b.y + Math.min(b.h / 2, 60), v) - Math.sin(u * Math.PI) * 90).toFixed(1)}px) scale(${lerp(0.95, 0.4, v).toFixed(3)}) rotate(${(u * 300 * turn).toFixed(0)}deg)`, opacity: u > 0.9 ? 0.4 : 1 };
  });
  e.animate(steps, 620).onfinish = () => e.remove();
}
