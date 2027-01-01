// What kind of screen this is. Two questions that are not the same: is there room for panels beside the home (`wide`), and does the
// page wear the grown interface (`grown`). Both do on a PC. A phone, or a small window, wears it in measures of its own (`phone`);
// `?phone=old` in the address shows a phone as it was before, for comparing.
//
// index.html sets the classes `grown` and `phone` on the page before anything is drawn; here they follow a window that is resized.

/** So wide and high a page has room for panels beside the home. The same numbers stand in index.html. */
export const WIDE = '(min-width: 1000px) and (min-height: 600px)';
const inBrowser = typeof document !== 'undefined' && typeof matchMedia === 'function';
const query = inBrowser ? matchMedia(WIDE) : null, old = inBrowser && new URLSearchParams(location.search).get('phone') === 'old';

export const screenIs = {
  get wide(): boolean { return !!query?.matches; },
  get grown(): boolean { return this.wide || !old; },
  get phone(): boolean { return !this.wide && !old; },
  /** A phone held sideways: panels stand at the left, and the bar is one row. */
  get low(): boolean { return this.phone && innerWidth > innerHeight; },
};
const follow = (): void => {
  document.documentElement.classList.toggle('grown', screenIs.grown);
  document.documentElement.classList.toggle('phone', screenIs.phone);
};
/** Calls `then` when the window has become wide, or narrow. */
export function onKind(then: () => void): void {
  query?.addEventListener('change', () => (follow(), then()));
}

// ---- where a sheet may stand on a phone ----
let keyboard = 0;
/** The keyboard has come up so far over the page, or has gone. Whatever stands on it is told by the event `foot`. */
export function keyboardIs(high: number): void {
  if (high === keyboard) return;
  keyboard = high;
  measure();
}
/** Tells every panel that its foot has moved. It stays as large as it is, so nothing else would tell it. */
export const footMoved = (): void => void (inBrowser && dispatchEvent(new Event('foot')));
/** What the notch and the line at the bottom of an iPhone take, in px. */
export const safe = { top: 0, right: 0, bottom: 0, left: 0 };
let probe: HTMLElement | null = null;
/** Writes on the page how much room a sheet has (`--room`) and where its foot is (`--foot`), for phone.css. */
export function measure(): void {
  if (!inBrowser || !document.body) return;
  if (!probe) {
    probe = document.body.appendChild(document.createElement('div'));
    probe.style.cssText = 'position:fixed;inset:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);visibility:hidden;pointer-events:none';
  }
  const r = probe.getBoundingClientRect();
  Object.assign(safe, { top: r.top, left: r.left, right: innerWidth - r.right, bottom: innerHeight - r.bottom });
  const foot = keyboard > 80 ? keyboard + 6 : Math.max(8, safe.bottom), { style } = document.body;
  style.setProperty('--foot', `${foot.toFixed(0)}px`);
  style.setProperty('--room', `${(innerHeight - foot - safe.top).toFixed(0)}px`);
  footMoved();
}
if (inBrowser) addEventListener('resize', measure);
