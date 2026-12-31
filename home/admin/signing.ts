// "Signing in" in the admin panel: set, change or remove the short password, and sign every other browser out.
import { element } from '../settings-form.ts';

export function signingBox(): { box: HTMLElement; refresh: () => Promise<void> } {
  const box = element('section', 'group'), now = element('p'), says = element('p', 'why');
  box.id = 'signing';
  box.hidden = true; // until the home has answered: a looker sees nothing of it
  says.setAttribute('role', 'status');

  const send = async (address: string, body: object): Promise<string | null> => {
    try {
      const reply = await fetch(address, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
      const answer = await reply.json();
      return answer.ok ? null : (answer.why ?? 'That did not work.');
    } catch {
      return 'The home cannot be reached at the moment, so nothing was changed.';
    }
  };

  const field = (label: string) => {
    const input = Object.assign(element('input'), { type: 'password', autocomplete: 'new-password', maxLength: 200 });
    const row = element('label', 'word');
    row.append(element('span', '', label), input);
    return { row, input };
  };
  const first = field('New password (at least 4 characters)'), again = field('Once more');
  const form = element('form');
  const save = Object.assign(element('button'), { type: 'submit' });
  const remove = Object.assign(element('button', 'bad'), { type: 'button' });
  const buttons = element('div', 'choices');
  buttons.append(save, remove);
  form.append(first.row, again.row, buttons);
  const others = Object.assign(element('button', 'bad'), { type: 'button' });
  const own = Object.assign(element('input'), { type: 'checkbox' }), ownLabel = element('label', 'word');
  ownLabel.append(own, element('span', '', ' My own Tailscale devices sign in by themselves'));
  own.addEventListener('change', async () => {
    const problem = await send('/own-devices', { on: own.checked });
    await refresh();
    says.textContent = problem ?? (own.checked ? 'On: your own Tailscale devices are signed in when they open the page.' : 'Off: every browser signs in with the link or the password.');
  });

  /** A button that asks once more before it does anything. */
  const twice = (button: HTMLButtonElement, label: string, work: () => Promise<void>) => {
    let sure = false;
    const calm = () => ((sure = false), (button.textContent = label));
    calm();
    button.addEventListener('click', () => {
      if (sure) return void (calm(), work());
      sure = true;
      button.textContent = 'Really? Tap once more';
    });
    button.addEventListener('blur', calm);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (first.input.value !== again.input.value) return void (says.textContent = 'The two are not the same.');
    says.textContent = 'One moment…';
    const problem = await send('/password', { password: first.input.value });
    if (problem) return void (says.textContent = problem);
    first.input.value = again.input.value = '';
    await refresh();
    says.textContent = 'Saved. In the home, a tap on “Only looking” now asks for it.';
  });
  twice(remove, 'Remove the password', async () => {
    const problem = await send('/password', { password: null });
    await refresh();
    says.textContent = problem ?? 'Removed. Whoever is signed in stays signed in.';
  });
  twice(others, 'Sign out every other browser', async () => {
    const problem = await send('/sign-out-others', {});
    says.textContent = problem ?? 'Done. Every other browser is signed out and the old owner’s link no longer works. Your own Tailscale devices (if that is on above) are signed in again the next time they open the page. A password that is set still works: change it if somebody else knows it.';
  });

  box.append(
    element('h2', '', 'Signing in'),
    now,
    form,
    ownLabel,
    element('p', '', 'A device of your own Tailscale user (not a shared one, not a tagged one) is signed in when it opens the page over Tailscale. Switch this off if you would rather it typed the password. A lost phone should be removed from Tailscale itself.'),
    element('p', '', 'A browser that has signed in stays signed in, also when the password is changed or removed. If a device is lost, or somebody has learned the password, change the password and then sign the others out.'),
    others,
    says,
  );

  async function refresh(): Promise<void> {
    let set: unknown, on: unknown;
    try {
      const found = await (await fetch('/sign-in')).json();
      set = found.set;
      on = found.own;
    } catch {}
    own.checked = on === true;
    box.hidden = typeof set !== 'boolean';
    now.textContent = set ? 'A password is set. A browser that only looks can sign in with it.' : 'No password is set. With one, a tap on “Only looking” makes a browser yours, without the long link.';
    save.textContent = set ? 'Change the password' : 'Set the password';
    remove.hidden = !set;
  }
  return { box, refresh };
}
