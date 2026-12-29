// "Set hearts" in the admin panel of a TEST home: any creature, 0 to 10 hearts with you, to try each step of the ladder.
// The running game does not have it: the box stays hidden unless the home was started with `--test-hearts`, and the server
// refuses the word in any case.
import { check } from '../../shared/check.ts';
import { HeartsNow } from '../../shared/together.ts';
import type { Link } from '../link.ts';
import { element } from '../settings-form.ts';

export function heartsBox(tell: Link['tell']): { box: HTMLElement; refresh: () => Promise<void> } {
  const box = element('section', 'group'), body = element('div');
  box.id = 'set-hearts';
  box.append(element('h2', '', 'Set hearts (test home)'), body);
  box.hidden = true; // until the home says that it is a test home
  async function refresh(why = ''): Promise<void> {
    let now: HeartsNow | null = null;
    try {
      const found = check(HeartsNow, await (await fetch('/hearts')).json());
      if (found.ok) now = found.value;
    } catch {}
    box.hidden = !now?.on;
    if (!now?.on) return;
    const who = element('select'), count = element('select'), says = element('p', 'why', why);
    who.append(...now.who.map((c) => Object.assign(element('option', '', `${c.name}: ${c.hearts}`), { value: c.id })));
    count.append(...Array.from({ length: 11 }, (_, n) => Object.assign(element('option', '', n === 10 ? '10 (golden)' : String(n)), { value: String(n) })));
    const go = Object.assign(element('button', '', 'Set'), { type: 'button' });
    go.addEventListener('click', async () => {
      const { ok, why: problem } = await tell({ kind: 'set-hearts', who: who.value, hearts: Number(count.value) });
      void refresh(ok ? '' : (problem ?? 'That did not work.'));
    });
    const row = element('label', 'try');
    row.append(element('span', '', 'Hearts with you'), who, count, go);
    body.replaceChildren(element('p', '', 'Only in a test home. Whatever it had earned is replaced; a part of a heart is dropped.'), row, says);
  }
  return { box, refresh };
}
