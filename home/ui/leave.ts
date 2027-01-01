// How a panel goes away. The panel itself is hidden at once, for much of the page reads `hidden` to know what is open; what fades is a
// copy of it. The copy keeps its id, or the rules that make it look as it did would no longer hold for it (a shop without them was
// the pale box of a phone, B35). It comes after the real one, which is therefore still found first by that id, and it is `inert`:
// whoever looks for something open by a selector leaves out what is `[inert]`.
/** The foot of the buttons in the corner at the top (page.css): no panel comes higher than this, with its moss and leaves either (B43). */
export const TOPS = 76;
export const FADES = 240; // ms: words, wood, glass and leaves all go together (B40)

/** Leaves a fading copy of `host` in its place, and removes it afterwards. Call this before `host` is hidden. */
export function leave(host: HTMLElement, { ms = FADES, to = {} }: { ms?: number; to?: Keyframe } = {}): HTMLElement {
  const copy = host.cloneNode(true) as HTMLElement, drawn = host.querySelectorAll('canvas');
  copy.inert = true;
  copy.style.pointerEvents = 'none';
  copy.querySelectorAll('canvas').forEach((c, i) => drawn[i].width && drawn[i].height && c.getContext('2d')!.drawImage(drawn[i], 0, 0)); // the copy of a canvas is empty
  host.after(copy);
  copy.animate([{ opacity: 1 }, { opacity: 0, ...to }], { duration: ms, fill: 'forwards' });
  setTimeout(() => copy.remove(), ms); // by the clock, not when the fading has ended: a page out of sight draws nothing, and nothing ends there (B36)
  return copy;
}
