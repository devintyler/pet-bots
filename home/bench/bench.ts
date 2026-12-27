// How long this device takes for the work of building the place. One tap; the numbers go to the test server
// (home/tools/speed-server.ts).
import { takeMade } from '../../draw/ink/index.ts';
import { must } from '../../shared/check.ts';
import { Place } from '../../shared/place.ts';
import { measure } from './measure.ts';
import { parts } from './parts.ts';

const button = document.querySelector('button')!, text = document.querySelector('p')!, bar = document.querySelector('progress')!;
const paint = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));

/** Two seconds with nothing to do: how evenly the screen asks for pictures. */
function screenRate(): Promise<number[]> {
  const gaps: number[] = [];
  let last = 0;
  return new Promise((ok) => requestAnimationFrame(function each(time) {
    if (last) gaps.push(+(time - last).toFixed(1));
    last = time;
    if (gaps.length < 120) requestAnimationFrame(each);
    else ok(gaps);
  }));
}

// `?parts=3`: instead of the timing of the builders, whether the phone can hold more parts of a world (parts.ts).
const more = Number(new URLSearchParams(location.search).get('parts'));
if (more >= 2 && more <= 4) parts(more, button, text, bar);
else button.addEventListener('click', async () => {
  button.hidden = true;
  text.textContent = 'Watching the screen…';
  const gaps = await screenRate();
  const place = must(Place, await (await fetch('../places/glade-deep.json')).json(), 'the deep glade');
  // The shapes made ahead, as the home page fetches them on a phone; &without in the address leaves them out, to compare.
  const file = { bytes: 0, ms: 0 };
  if (!location.search.includes('without')) {
    text.textContent = 'Fetching the shapes…';
    const began = performance.now(), answer = await fetch(`/made/surfaces-winter`);
    if (answer.ok) {
      const bytes = await answer.arrayBuffer();
      takeMade(bytes);
      Object.assign(file, { bytes: bytes.byteLength, ms: Math.round(performance.now() - began) });
    }
  }
  const run = measure(place);
  let step = run.next(), done = 0;
  while (!step.done) {
    text.textContent = `${step.value}. Please keep this page open.`;
    bar.value = ++done / 46;
    await paint();
    step = run.next();
  }
  const result = [{ id: `bench-${new Date().toISOString().replace(/[:.]/g, '-')}`, agent: navigator.userAgent, ...step.value, file, gaps }];
  const sent = await fetch('/speed-result', { method: 'POST', body: JSON.stringify(result) }).then((a) => a.ok, () => false);
  bar.value = 1;
  const areas = Object.values((step.value as { areas: Record<string, { all: number }> }).areas);
  const summary = `Building took ${(areas.reduce((all, a) => all + a.all, 0) / 1000).toFixed(1)} s, after ${(file.ms / 1000).toFixed(1)} s for fetching the shapes.`;
  text.textContent = sent ? `Done, the numbers have arrived. Thank you! ${summary}` : `Sending failed. Please take a screenshot: ${JSON.stringify(step.value)}`;
});
