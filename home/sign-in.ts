// The note "Only looking" in the corner. Tapped, it asks for the owner's password, or says how to set one.
// The server decides everything (world/password.ts); here are only the field and what it answers.

/** `signedIn` is called when this browser has just become the owner's. */
export function signInNote(note: HTMLDetailsElement, signedIn: () => void): void {
  const find = <T extends HTMLElement>(id: string) => note.querySelector('#' + id) as T;
  const form = find<HTMLFormElement>('sign-in'), field = find<HTMLInputElement>('sign-in-word'), says = find('sign-in-says'), how = find('sign-in-how');
  const button = form.querySelector('button')!;

  note.addEventListener('toggle', async () => {
    says.textContent = field.value = '';
    form.hidden = how.hidden = true;
    if (!note.open) return;
    let set: unknown;
    try {
      set = (await (await fetch('/sign-in')).json()).set;
    } catch {}
    if (set === true) {
      form.hidden = false;
      field.focus();
      return;
    }
    how.hidden = false;
    how.textContent =
      set === false
        ? 'No password is set yet. On a device where you are the owner, open Settings → Signing in (on a phone: Settings → All settings), and set one (4 characters are enough). Or open your owner’s link once on this device. Your own Tailscale devices are signed in by themselves.'
        : 'The home cannot be reached at the moment.';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    says.textContent = 'One moment…';
    try {
      const answer = await (await fetch('/sign-in', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: field.value }), signal: AbortSignal.timeout(10_000) })).json();
      if (answer.ok) {
        note.open = false;
        signedIn();
      } else {
        says.textContent = answer.why ?? 'That did not work.';
        field.select();
      }
    } catch {
      says.textContent = 'The home cannot be reached at the moment.';
    }
    button.disabled = false;
  });
}
