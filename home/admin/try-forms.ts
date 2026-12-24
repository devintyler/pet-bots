// "Try a transformation" in the admin panel: one now, instead of waiting for weeks. It costs money, so it says so, asks once more,
// and can only be pressed if the home was started with `--paid forms`.
import { check } from '../../shared/check.ts';
import { FormsNow } from '../../shared/forms.ts';
import type { Link } from '../link.ts';
import { element } from '../settings-form.ts';

export function tryBox(tell: Link['tell']): { box: HTMLElement; refresh: () => Promise<void> } {
  const box = element('section', 'group'), body = element('div');
  box.id = 'try-forms';
  box.append(element('h2', '', 'Try a transformation'), body);
  box.hidden = true; // until the home has answered: a looker sees nothing of it
  let again: ReturnType<typeof setTimeout> | undefined, sure = '';

  const choice = (label: string, names: FormsNow['who'], first: number) => {
    const row = element('label', 'try'), select = element('select');
    select.append(...names.map((c, i) => Object.assign(element('option', '', c.name), { value: c.id, selected: i === first })));
    row.append(element('span', '', label), select);
    return { row, select };
  };
  async function refresh(why = ''): Promise<void> {
    clearTimeout(again);
    let now: FormsNow | null = null;
    try {
      const found = check(FormsNow, await (await fetch('/forms')).json());
      if (found.ok) now = found.value;
    } catch {}
    box.hidden = !now;
    if (!now) return;
    body.replaceChildren(...(now.on ? able(now, why) : [element('p', '', 'Off. Nobody transforms unless the home is started with “--paid forms”, because Opus draws every new form.')]));
    if (now.on && now.busy) again = setTimeout(() => void refresh(), 10_000); // a drawing takes some minutes
  }
  function able({ busy, last, who }: FormsNow, why: string): HTMLElement[] {
    const says = element('p', 'why', why);
    if (busy) return [element('p', '', busy), says];
    const words = element('p', '', 'It happens by itself after weeks. Here you can see one now: Opus draws it first (some minutes), and then it begins while you watch the home. The egg can be tapped after about ten minutes. THIS COSTS MONEY: about 30 to 40 cents, and never more than “Dollars for one new creature or transformation”.');
    const one = choice('Who', who, 0), two = choice('and', who, 1);
    const button = (name: string, label: string, say: () => Parameters<Link['tell']>[0]) => {
      const b = Object.assign(element('button', '', sure === name ? 'Really? This costs money' : label), { type: 'button' });
      b.addEventListener('click', async () => {
        if (sure !== name) {
          sure = name;
          for (const other of [egg, pair]) other.textContent = other === b ? 'Really? This costs money' : other.dataset.label!;
          return;
        }
        sure = '';
        const { ok, why: problem } = await tell(say());
        void refresh(ok ? '' : (problem ?? 'That did not work.'));
      });
      b.dataset.label = label;
      return b;
    };
    const egg = button('egg', 'A second egg for the first', () => ({ kind: 'try-form', who: one.select.value }));
    const pair = button('pair', 'Matching looks for both', () => ({ kind: 'try-form', who: one.select.value, with: two.select.value }));
    pair.hidden = who.length < 2;
    two.row.hidden = who.length < 2;
    const buttons = element('div', 'choices');
    buttons.append(egg, pair);
    return [words, ...(last ? [element('p', '', last)] : []), one.row, two.row, buttons, says];
  }
  return { box, refresh };
}
