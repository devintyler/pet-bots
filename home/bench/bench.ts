// How long this device takes for the work of building the place. One tap; the numbers go to the test server
// (home/tools/speed-server.ts).
import { must } from '../../shared/check.ts';
import { Place } from '../../shared/place.ts';
import { measure } from './measure.ts';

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

button.addEventListener('click', async () => {
  button.hidden = true;
  text.textContent = 'Watching the screen…';
  const gaps = await screenRate();
  const place = must(Place, await (await fetch('../places/glade-deep.json')).json(), 'the deep glade');
  const run = measure(place);
  let step = run.next(), done = 0;
  while (!step.done) {
    text.textContent = `${step.value}. Please keep this page open.`;
    bar.value = ++done / 46;
    await paint();
    step = run.next();
  }
  const result = [{ id: `bench-${new Date().toISOString().replace(/[:.]/g, '-')}`, agent: navigator.userAgent, ...step.value, gaps }];
  const sent = await fetch('/speed-result', { method: 'POST', body: JSON.stringify(result) }).then((a) => a.ok, () => false);
  bar.value = 1;
  text.textContent = sent ? 'Done, the numbers have arrived. Thank you!' : `Sending failed. Please take a screenshot: ${JSON.stringify(step.value)}`;
});
