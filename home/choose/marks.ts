// What both choosing pages share: the marks are kept in the browser at once, and go to the little server with one tap.
import { element } from '../settings-form.ts';

/** `pick` and `text`, and whatever else a page wants to send along with one card (`also`): all of it words. */
export type Mark = { pick?: string; text?: string } & Record<string, string | undefined>;
export function marksOf(page: 'voices' | 'signs', names: Record<string, string>, round = 2) {
  const key = `choose-${page}-${round}`; // marks of an earlier round are not to show up again
  let marks: Record<string, Mark> = {};
  try {
    marks = JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {} // a private window keeps nothing: the page still works
  const state = document.getElementById('send-state')!;
  const keep = () => {
    try {
      localStorage.setItem(key, JSON.stringify(marks));
    } catch {}
    state.textContent = 'Not sent yet.';
  };
  document.getElementById('send')!.addEventListener('click', async () => {
    // With the names, so that the file can be read without the page.
    const full = Object.fromEntries(Object.entries(marks).filter(([, m]) => m.pick || m.text).map(([id, m]) => [id, { name: names[id], ...m }]));
    state.textContent = 'Sending …';
    try {
      const answer = await fetch('/choose-result', { method: 'POST', body: JSON.stringify({ page, marks: full }) });
      if (!answer.ok) throw new Error();
      state.textContent = `Sent: ${Object.keys(full).length} marked. You can change marks and send again.`;
    } catch {
      state.textContent = 'It did not arrive. Your marks are still here; try again.';
    }
  });
  return {
    /** Something that goes along with a card when it is sent, such as where a slider stood. It is not counted as a mark. */
    also(id: string, what: string, value: string): void {
      marks[id] = { ...marks[id], [what]: value };
      try {
        localStorage.setItem(key, JSON.stringify(marks));
      } catch {}
    },
    /** Buttons of which at most one is pressed, and a line of text, for one card. */
    into(card: HTMLElement, id: string, picks: [value: string, label: string][], ask: string): void {
      const row = element('div', 'choices');
      const show = () => {
        const pick = marks[id]?.pick;
        for (const b of row.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.value === pick));
        card.classList.toggle('liked', pick === 'like');
        card.classList.toggle('disliked', pick === 'no');
      };
      for (const [value, label] of picks) {
        const button = row.appendChild(element('button', '', label));
        button.dataset.value = value;
        button.addEventListener('click', () => {
          marks[id] = { ...marks[id], pick: marks[id]?.pick === value ? undefined : value };
          keep();
          show();
        });
      }
      const text = element('input', '');
      Object.assign(text, { type: 'text', maxLength: 200, placeholder: ask, value: marks[id]?.text ?? '' });
      text.setAttribute('aria-label', `${names[id]}: ${ask}`);
      text.addEventListener('input', () => ((marks[id] = { ...marks[id], text: text.value }), keep()));
      card.append(row, text);
      show();
    },
  };
}
