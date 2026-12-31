// The two lists as the server reads them, a box for a new bug or idea, and "Works" or "Still broken" on whatever waits to be tried.
// For the "To do" page and for the settings in the game. What is sent goes into the inbox (world/todo.ts); the lists themselves are
// not changed here.
import { check } from '../../shared/check.ts';
import { Answer } from '../../shared/messages.ts';
import { TodoNow } from '../../shared/todo.ts';
import type { Sent, TodoItem, TodoWord } from '../../shared/todo.ts';
import { element } from '../settings-form.ts';

const MARKUP = `
  <section class="group">
    <h2>Tell it</h2>
    <form data-in="add">
      <div class="choices" data-in="kinds" role="group" aria-label="What is it?">
        <button type="button" data-kind="bug" aria-pressed="true">Bug</button>
        <button type="button" data-kind="idea" aria-pressed="false">Idea</button>
      </div>
      <textarea data-in="words" rows="3" maxlength="500" aria-label="Your bug or idea" placeholder="One line or a few"></textarea>
      <button type="submit" class="go">Send</button>
      <p class="why" data-in="add-says" role="status"></p>
    </form>
  </section>
  <section class="group" data-in="sent-box">
    <h2>Sent, not in the lists yet</h2>
    <ul data-in="sent"></ul>
  </section>
  <section class="group"><h2>Waiting for you to try</h2><ul data-in="toTry"></ul></section>
  <section class="group"><h2>Bugs</h2><ul data-in="bugs"></ul></section>
  <section class="group"><h2>Improvements</h2><ul data-in="improvements"></ul></section>
  <section class="group"><h2>Next, in order</h2><ol data-in="next"></ol></section>
  <details class="group"><summary><h2>Later and ideas</h2></summary><ul data-in="later"></ul></details>
  <details class="group"><summary><h2>Upkeep</h2></summary><ul data-in="upkeep"></ul></details>`; // our own
const SAID: Record<Sent['kind'], string> = { bug: 'Bug', idea: 'Idea', works: 'Works', broken: 'Still broken' };
const NOTHING: Record<string, string> = { toTry: 'Nothing is waiting.', bugs: 'No open bugs.', improvements: 'Nothing open.', next: 'Nothing planned.', later: 'Nothing here.', upkeep: 'Nothing here.' };

/** What is sent about an item: its id, or for one without, its words. */
const nameOf = (item: TodoItem) => item.id ?? item.text;

/** Gives '' if it arrived, and otherwise why not. */
async function send(word: TodoWord): Promise<string> {
  try {
    const reply = await fetch('/todo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(word), signal: AbortSignal.timeout(10_000) });
    const answer = check(Answer, await reply.json());
    return answer.ok && answer.value.ok ? '' : ((answer.ok && answer.value.why) || 'That did not work.');
  } catch {
    return 'The home cannot be reached, so nothing was sent.';
  }
}

function row(item: TodoItem): HTMLLIElement {
  const li = element('li', '', item.text);
  const state = item.state === 'open' ? '' : item.state === 'taken' ? 'being worked on' : item.state;
  const about = [item.id, item.p, item.since && `since ${item.since}`, state].filter(Boolean).join(' · ');
  if (about) li.append(element('span', 'about', about));
  return li;
}

/** How many wait to be tried, of which nothing was said yet. */
export const waiting = (now: TodoNow): number => now.toTry.filter((i) => !now.sent.some((s) => s.item === nameOf(i))).length;
export const askTodo = (): Promise<TodoNow | null> =>
  fetch('/todo', { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.json() : null)).then((data) => check(TodoNow, data)).then((r) => (r.ok ? r.value : null)).catch(() => null);

/** Fills `all`, and says in `note` what is wrong. Gives what looks again. `told` hears how many wait to be tried. */
export function todoBox(note: HTMLElement, all: HTMLElement, told?: (waiting: number) => void): () => Promise<number> {
  all.innerHTML = MARKUP;
  const find = <T extends HTMLElement>(name: string) => all.querySelector(`[data-in="${name}"]`) as T;
  const form = find<HTMLFormElement>('add'), words = find<HTMLTextAreaElement>('words'), addSays = find('add-says');
  /** Notes that are being written, by item. Kept here, so that looking again does not throw them away. */
  const notes = new Map<string, string>();

  /** A row that waits to be tried, with its two buttons. */
  function tried(item: TodoItem, sent: Sent[]): HTMLLIElement {
    const li = row(item), name = nameOf(item);
    const last = sent.findLast((s) => s.item === name);
    if (last) {
      const you = element('span', 'about');
      you.append(element('b', '', `You said: ${SAID[last.kind].toLowerCase()}`));
      li.append(you);
    }
    const buttons = element('div', 'choices'), says = element('p', 'why');
    says.setAttribute('role', 'status');
    const button = (label: string, press: () => void) => {
      const b = element('button', '', label);
      b.type = 'button';
      b.addEventListener('click', press);
      return b;
    };
    const answer = async (word: TodoWord) => {
      li.querySelectorAll('button').forEach((b) => (b.disabled = true));
      says.textContent = 'One moment…';
      const problem = await send(word);
      if (!problem) return (notes.delete(name), void look());
      says.textContent = problem;
      li.querySelectorAll('button').forEach((b) => (b.disabled = false));
    };
    /** A place for a note, which may stay empty, and the button that sends it. */
    const ask = () => {
      const field = element('input'), tell = element('form');
      Object.assign(field, { type: 'text', maxLength: 500, placeholder: 'What is wrong? (may stay empty)', ariaLabel: 'A note', value: notes.get(name) });
      field.addEventListener('input', () => notes.set(name, field.value));
      tell.append(field, button('Send “still broken”', () => tell.requestSubmit()));
      tell.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = field.value.trim();
        void answer({ kind: 'broken', item: name, ...(text && { text }) });
      });
      broken.disabled = true;
      buttons.after(tell);
      return field;
    };
    const broken = button('Still broken', () => {
      notes.set(name, '');
      ask().focus();
    });
    buttons.append(button('Works', () => void answer({ kind: 'works', item: name })), broken);
    li.append(buttons, says);
    if (notes.has(name)) ask();
    return li;
  }

  function show(now: TodoNow): void {
    const fill = (id: string, rows: HTMLLIElement[]) => {
      find(id).replaceChildren(...(rows.length ? rows : [element('li', '', NOTHING[id])]));
      find(id).dataset.many = String(rows.length);
    };
    for (const id of ['bugs', 'improvements', 'next', 'later', 'upkeep'] as const) fill(id, now[id].map(row));
    fill('toTry', now.toTry.map((i) => tried(i, now.sent)));
    find('sent-box').hidden = !now.sent.length;
    find('sent').replaceChildren(
      ...now.sent.toReversed().map((s) => {
        const of = s.item && (now.toTry.find((i) => i.id === s.item)?.text ?? '');
        const li = element('li', '', [s.item, of, s.text].filter(Boolean).join('\n'));
        li.prepend(element('span', 'about', `${SAID[s.kind]} · ${new Date(s.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`));
        return li;
      }),
    );
  }

  async function look(): Promise<number> {
    let status = 0, data: unknown;
    try {
      const reply = await fetch('/todo', { signal: AbortSignal.timeout(10_000) });
      status = reply.status;
      data = await reply.json();
    } catch {}
    if (status === 403) {
      all.hidden = true;
      note.textContent = 'This page is only for the owner.';
      note.hidden = false;
      return 0;
    }
    const found = status === 200 ? check(TodoNow, data) : null;
    if (!found?.ok) {
      // What is on the page stays there, so that nothing typed is lost.
      note.textContent = 'The home cannot be reached at the moment. This page asks again when you come back to it.';
      note.hidden = false;
      return 0;
    }
    note.textContent = found.value.problems.join('\n');
    note.style.whiteSpace = 'pre-line';
    note.hidden = !found.value.problems.length;
    all.hidden = false;
    show(found.value);
    told?.(waiting(found.value));
    return waiting(found.value);
  }

  let kind: 'bug' | 'idea' = 'bug';
  const choices = [...all.querySelectorAll<HTMLButtonElement>('[data-in=kinds] button')];
  for (const b of choices) {
    b.addEventListener('click', () => {
      kind = b.dataset.kind as typeof kind;
      for (const other of choices) other.setAttribute('aria-pressed', String(other === b));
    });
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector<HTMLButtonElement>('[type=submit]')!, text = words.value.trim();
    if (button.disabled) return;
    if (!text) return void (addSays.textContent = 'Write something first.');
    button.disabled = true;
    addSays.textContent = 'One moment…';
    const problem = await send({ kind, text });
    button.disabled = false;
    if (problem) return void (addSays.textContent = problem); // the words stay in the box
    words.value = '';
    addSays.textContent = 'Sent.';
    await look();
  });
  return look;
}
