// A page for listening: every voice with every feeling. For judging and tuning babble.ts and voices.ts.
import { must } from '../../shared/check.ts';
import { CreatureFile, VOICES } from '../../shared/creature.ts';
import { FEELS } from '../../shared/verbs.ts';
import { mannerOf } from '../babble.ts';
import type { Voice } from '../babble.ts';
import { element } from '../settings-form.ts';
import { Sounds } from '../sounds.ts';

const sounds = new Sounds();
sounds.level('overall', 0.9);
const words = document.getElementById('words') as HTMLInputElement;

function describe(voice: Voice, who: string): string {
  const m = mannerOf(who);
  return `${voice.kind}, pitch ${voice.pitch}, speed ${voice.speed}. Its melody ${m.tune}, its rhythm: ${m.rhythm}, its endings: ${m.tail}${m.twice > 0.1 ? ', and it st-stumbles' : ''}.`;
}
function add(name: string, voice: Voice, who: string): void {
  const box = element('section', 'group');
  const row = element('div', 'choices');
  for (const feel of FEELS) {
    const button = row.appendChild(element('button', '', feel));
    button.addEventListener('click', () => {
      sounds.wake();
      setTimeout(() => sounds.say(words.value, voice, feel, { side: 0, near: 1 }, who), 30); // the first time, sound needs a moment
    });
  }
  box.append(element('h2', '', name), element('p', '', describe(voice, who)), row);
  document.getElementById('voices')!.append(box);
}
for (const id of ['steepwell', 'selvedge', 'beware', 'thunderpuff']) {
  const { record } = must(CreatureFile, await (await fetch(`/shared/examples/creatures/${id}.json`)).json(), id);
  add(record.name, record.voice, id);
}
// The same kind of voice, three times: what is different here is only the manner of each creature.
for (const kind of VOICES) for (const who of ['Pim', 'Oda', 'Rufus']) add(`${kind}: ${who}`, { kind, pitch: 0.5, speed: 0.5, wobble: 0.3 }, who.toLowerCase());
