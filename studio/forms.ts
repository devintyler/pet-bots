// What a new form may change. Opus only says what changes; this puts it on top of the old record. So "it stays the same creature"
// is a promise kept by code and not a hope: whatever Opus writes about the face or the body is simply not used.
//
//   second-egg   the colours, and what grows on it. One part may go at most, and something has to be added
//   pair         nothing is changed or taken away: only free places are filled, and the ends of arms and legs may be coloured
import { mendCreature } from '../shared/creature.ts';
import type { CreatureRecord } from '../shared/creature.ts';

export type FormKind = 'second-egg' | 'pair';
/** The places for parts from a list. Each holds one. */
export const PLACES = ['ears', 'top', 'back', 'tail', 'neck', 'heart'] as const;
export const MOST_OWN = 4; // own parts: the record holds no more (shared/creature.ts)
export const MAY_GO = 1; // so many old parts may be gone after a second egg

/** What Opus may write for a second egg. Everything else comes from the old record. */
export const CHANGES = ['note', 'colors', 'pattern', ...PLACES, 'own'] as const;
export const KEPT = ['name', 'eyes', 'mouth', 'nose', 'cheeks', 'muzzle', 'body', 'head', 'skin', 'arms', 'armLength', 'legs', 'legLength', 'moves', 'mind', 'voice'] as const;
/** The colours that a pair may add: the skin stays as it is. */
const ENDS = ['hands', 'paws'] as const;

/** `problems`: with one of these it cannot be approved. `repairs`: what the code has changed or left out. */
export type Changed = { record: CreatureRecord; repairs: string[]; problems: string[] };
type Own = CreatureRecord['own'][number];

/** The old record with these changes; null if that is no record at all. */
export function change(old: CreatureRecord, changes: unknown, kind: FormKind): Changed | null {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return null;
  const wanted = changes as Record<string, unknown>, repairs: string[] = [], next: Record<string, unknown> = { ...old };
  const left = Object.keys(wanted).filter((k) => !(CHANGES as readonly string[]).includes(k) && JSON.stringify(wanted[k]) !== JSON.stringify(old[k as keyof CreatureRecord]));
  if (left.length) repairs.push(`${left.join(', ')}: this stays as it was.`);
  if (typeof wanted.note === 'string') next.note = wanted.note;
  if (kind === 'second-egg') {
    if (wanted.colors && typeof wanted.colors === 'object') next.colors = { ...old.colors, ...wanted.colors };
    for (const key of ['pattern', 'own', ...PLACES] as const) {
      if (!(key in wanted)) continue;
      if (wanted[key] === null || wanted[key] === 'none') delete next[key];
      else next[key] = wanted[key];
    }
  } else {
    const colors = (wanted.colors ?? {}) as Record<string, unknown>;
    next.colors = { ...old.colors, ...Object.fromEntries(ENDS.filter((k) => colors[k]).map((k) => [k, colors[k]])) };
    const more = Object.keys(colors).filter((k) => !(ENDS as readonly string[]).includes(k));
    if (more.length) repairs.push(`colors.${more.join(', colors.')}: only hands and paws can be coloured.`);
    for (const key of PLACES) {
      if (!wanted[key] || wanted[key] === 'none') continue;
      if (old[key]) repairs.push(`${key}: it has something there already, and that stays.`);
      else next[key] = wanted[key];
    }
    if (wanted.pattern) repairs.push('pattern: the skin stays as it is.');
    const own = Array.isArray(wanted.own) ? wanted.own : [], room = MOST_OWN - old.own.length;
    if (own.length > room) repairs.push(`own: there is room for ${room} more, so the rest was left out.`);
    next.own = [...old.own, ...own.slice(0, room)];
  }
  const r = mendCreature(next);
  if (!r.ok) return null;
  return { record: r.value, repairs: [...repairs, ...r.repairs].slice(0, 8), problems: tooFar(old, r.value, kind) };
}

/** An old part is still there if something of its own grows from about the same spot. */
const sameOwn = (a: Own, b: Own) => a.on === b.on && Math.abs(a.at - b.at) <= 35;
/** What is gone, and how much is new. */
export function compare(old: CreatureRecord, now: CreatureRecord): { gone: string[]; added: number } {
  const gone: string[] = [], left = [...now.own];
  let added = 0;
  for (const key of PLACES) {
    if (old[key] && old[key].kind !== now[key]?.kind) gone.push(key);
    if (now[key] && now[key].kind !== old[key]?.kind) added++;
  }
  old.own.forEach((part, i) => {
    const at = left.findIndex((p) => sameOwn(part, p));
    if (at < 0) gone.push(`own part ${i + 1}`);
    else left.splice(at, 1);
  });
  return { gone, added: added + left.length };
}
function tooFar(old: CreatureRecord, now: CreatureRecord, kind: FormKind): string[] {
  const { gone, added } = compare(old, now);
  return [
    ...(gone.length > MAY_GO ? [`Too much of the old one is gone (${gone.join(', ')}): at most ${MAY_GO} of its parts may go.`] : []),
    ...(added ? [] : [kind === 'pair' ? 'Nothing was added, so nobody can see that they match.' : 'Nothing was added: colours alone are not enough.']),
  ];
}
