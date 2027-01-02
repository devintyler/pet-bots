// Waiting until the view has arrived somewhere, for what should not begin before it is looked at (a gift that was wished for: page.ts).

/** So long it may take at most while nothing holds it up; a part of the home that has to be built first takes its time. In ms. */
export const MOST = { glide: 2500, all: 25_000 };
const LOOKS = 40; // ms between two looks

/**
 * Comes back when `there` says yes, and after MOST at the latest, whatever happens: what waits for it is never lost. `busy`: the page
 * is on its way to another part of the home, which does not count as gliding. `there` is asked again and again, and may move the view.
 */
export async function arrived(there: () => boolean, busy: () => boolean, { now = () => performance.now(), wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms)) } = {}): Promise<void> {
  const began = now();
  let glides = began;
  while (now() - began < MOST.all) {
    if (busy()) glides = now();
    else if (there() || now() - glides > MOST.glide) return;
    await wait(LOOKS);
  }
}
