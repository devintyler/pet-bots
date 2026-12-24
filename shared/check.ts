// The small kit that every format in this folder is written with.
//
// A format is written down once, as a value: `object({ name: text(24), size: number(0.5, 1.5, 1) })`. From that one
// value we get the checker (below), the TypeScript type (`Typed<typeof Thing>`), and the admin panel's sliders.
//
// There are two ways to use a format:
//   check(Format, data)  strict: anything wrong is refused. For messages, settings and saved files.
//   mend(Format, data)   forgiving: what can be repaired is repaired, and every repair is written down. For records and
//                        scenes that a model wrote.
// Both fill in what was left out, so whoever gets a checked value never has to ask "is this there?".

export type Result<T> = { ok: true; value: T; repairs: string[] } | { ok: false; problems: string[] };

export function check<T>(format: Format<T>, data: unknown): Result<T> {
  return run(format, data, false);
}
export function mend<T>(format: Format<T>, data: unknown): Result<T> {
  return run(format, data, true);
}
/** For files of our own, which have to be right: gives the value, or stops with a message that says what is wrong. */
export function must<T>(format: Format<T>, data: unknown, what: string): T {
  const r = check(format, data);
  if (!r.ok) throw new Error(`${what} is not right:\n- ${r.problems.join('\n- ')}`);
  return r.value;
}
function run<T>(format: Format<T>, data: unknown, mending: boolean): Result<T> {
  const notes: Notes = { mending, problems: [], repairs: [] };
  const value = format.read(data, '', notes);
  return notes.problems.length ? { ok: false, problems: notes.problems } : { ok: true, value, repairs: notes.repairs };
}

// ---- what a format is ------------------------------------------------------------------------------------------------

/** `read` returns the clean value. If it cannot, it adds a problem to the notes, and what it returns is not used. */
export type Format<T> = {
  read(data: unknown, where: string, notes: Notes): T;
  is: Is; // the same rules as plain data, for whoever wants to show them
  about?: string; // one line for a person; the admin panel shows it
};
export type Is =
  | { kind: 'number'; least: number; most: number; whole: boolean }
  | { kind: 'word'; words: readonly string[] }
  | { kind: 'object'; fields: Record<string, Format<any>> }
  | { kind: 'list'; of: Format<any> }
  | { kind: 'kinds'; kinds: Record<string, Format<any>> }
  | { kind: 'name'; most: number }
  | { kind: 'text' | 'yes or no' | 'id' | 'colour' | 'plain' };
export type Notes = { mending: boolean; problems: string[]; repairs: string[] };

/** The TypeScript type of what a format lets through. */
export type Typed<F> = F extends Format<infer T> ? T : never;

const missing = (data: unknown) => data === undefined || data === null;
const dot = (where: string, key: string | number) => (where ? `${where}.${key}` : `${key}`);
const show = (data: unknown) => (JSON.stringify(data) ?? String(data)).slice(0, 60);

/** One rule for every simple value: missing or unusable gives `or` if there is one, and otherwise a problem. */
function simple<T>(is: Is, or: T | undefined, wrong: string, read: (data: unknown, mending: boolean) => T | undefined): Format<T> {
  return {
    is,
    read(data, where, notes) {
      if (missing(data)) {
        if (or === undefined) notes.problems.push(`${where} is missing`);
        return or as T;
      }
      const value = read(data, notes.mending);
      if (value !== undefined) {
        if (value !== data && notes.mending) notes.repairs.push(`${where}: ${show(data)} became ${show(value)}`);
        return value;
      }
      if (notes.mending && or !== undefined) notes.repairs.push(`${where}: ${show(data)} ${wrong}, used ${show(or)}`);
      else notes.problems.push(`${where}: ${show(data)} ${wrong}`);
      return or as T;
    },
  };
}

// ---- simple values ---------------------------------------------------------------------------------------------------
// The last argument, `or`, is what is used when the value is left out. Without it the value is needed.

export function number(least: number, most: number, or?: number): Format<number> {
  return numeric(least, most, false, or);
}
export function whole(least: number, most: number, or?: number): Format<number> {
  return numeric(least, most, true, or);
}
function numeric(least: number, most: number, round: boolean, or?: number): Format<number> {
  const wrong = `is not a ${round ? 'whole ' : ''}number from ${least} to ${most}`;
  return simple({ kind: 'number', least, most, whole: round }, or, wrong, (data, mending) => {
    if (!mending) return typeof data === 'number' && data >= least && data <= most && (!round || Number.isInteger(data)) ? data : undefined;
    const n = typeof data === 'string' && data.trim() ? Number(data) : data; // models sometimes write "0.5"
    if (typeof n !== 'number' || Number.isNaN(n)) return undefined;
    return Math.min(most, Math.max(least, round ? Math.round(n) : n));
  });
}
/** A moment: milliseconds since 1970, by the server's clock. */
export const moment = () => whole(0, 8.64e15);

export function oneOf<const W extends string>(words: readonly W[], or?: NoInfer<W>): Format<W> {
  return simple<W>({ kind: 'word', words }, or, 'is not a known word', (data, mending) => {
    if (typeof data !== 'string') return undefined;
    const exact = words.find((w) => w === data);
    if (exact || !mending) return exact;
    const said = data.toLowerCase().trim(); // "Bunny ears" is close enough to "bunny"
    return words.find((w) => w === said) ?? (said ? words.find((w) => said.includes(w) || w.includes(said)) : undefined);
  });
}
export function text(most: number, or?: string): Format<string> {
  return simple({ kind: 'text' }, or, `is not a text of 1 to ${most} characters`, (data, mending) => {
    if (typeof data !== 'string' || !data.trim()) return undefined;
    if (!mending) return data.length <= most ? data : undefined;
    return data.replace(/\s+/g, ' ').trim().slice(0, most).trim();
  });
}
/** What somebody is called, or nothing. Only letters, digits, spaces, ' and -, because it is put into sentences. */
export function nameOrNothing(most: number): Format<string> {
  return simple({ kind: 'name', most }, '', `is not a name of at most ${most} letters (spaces, ' and - are fine)`, (data) => {
    if (typeof data !== 'string') return undefined;
    const name = data.normalize('NFC').replace(/\s+/g, ' ').trim();
    return name.length <= most && /^(?:[\p{L}\p{N}][\p{L}\p{M}\p{N}' -]*)?$/u.test(name) ? name : undefined;
  });
}
export function yesNo(or?: boolean): Format<boolean> {
  return simple({ kind: 'yes or no' }, or, 'is not true or false', (data) => (typeof data === 'boolean' ? data : undefined));
}
/** Any single value: a number, a text, or true or false. For a value that is checked again by whoever gets it. */
export function plain(): Format<number | string | boolean> {
  return simple<number | string | boolean>({ kind: 'plain' }, undefined, 'is not a number, a text, or true or false', (data) =>
    typeof data === 'number' || typeof data === 'boolean' || (typeof data === 'string' && data.length <= 200) ? data : undefined,
  );
}
/** A short handle such as `hush` or `borrowed-star`. A model can read it, and it is safe in a file name. */
export function id(): Format<string> {
  return simple({ kind: 'id' }, undefined, 'is not an id (small letters, digits and -, at most 32)', (data) =>
    typeof data === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(data) ? data : undefined,
  );
}
export function colour(or?: string): Format<string> {
  return simple({ kind: 'colour' }, or, 'is not a colour like #aabbcc', (data, mending) => {
    if (typeof data !== 'string') return undefined;
    if (!mending) return /^#[0-9a-f]{6}$/i.test(data) ? data : undefined;
    const hex = data.trim().replace(/^#/, '').toLowerCase();
    if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((h) => h + h).join('')}`;
    return /^[0-9a-f]{6}$/.test(hex) ? (data.toLowerCase() === `#${hex}` ? data : `#${hex}`) : undefined;
  });
}

// ---- values made of others -------------------------------------------------------------------------------------------

/** May be left out. When mending, something unusable is left out too. */
export function maybe<T>(format: Format<T>): Format<T | undefined> {
  return {
    is: format.is,
    read(data, where, notes) {
      if (missing(data)) return undefined;
      return attempt(format, data, where, notes);
    },
  };
}
/** Reads something that can be done without. When mending, its problems only mean that it is left out. */
function attempt<T>(format: Format<T>, data: unknown, where: string, notes: Notes): T | undefined {
  const own: Notes = { mending: notes.mending, problems: [], repairs: [] };
  const value = format.read(data, where, own);
  if (!own.problems.length) {
    notes.repairs.push(...own.repairs);
    return value;
  }
  if (notes.mending) notes.repairs.push(`${where} was left out: ${own.problems.join('; ')}`);
  else notes.problems.push(...own.problems);
  return undefined;
}

// In the type of an object, a field that may be left out gets a question mark. TypeScript needs these three lines for it.
type Fields = Record<string, Format<any>>;
type MayMiss<F extends Fields> = { [K in keyof F]: undefined extends Typed<F[K]> ? K : never }[keyof F];
type Obj<F extends Fields> = { [K in Exclude<keyof F, MayMiss<F>>]: Typed<F[K]> } & { [K in MayMiss<F>]?: Typed<F[K]> };

export function object<F extends Fields>(fields: F): Format<Obj<F>> {
  return {
    is: { kind: 'object', fields },
    read(data, where, notes) {
      const given = missing(data) ? {} : data; // left out: fine if every field in it can be left out
      const out: Record<string, unknown> = {};
      if (typeof given !== 'object' || Array.isArray(given)) {
        notes.problems.push(`${where || 'this'}: ${show(data)} is not an object`);
        return out as Obj<F>;
      }
      const has = given as Record<string, unknown>;
      for (const [key, format] of Object.entries(fields)) {
        const value = format.read(Object.hasOwn(has, key) ? has[key] : undefined, dot(where, key), notes);
        if (value !== undefined) out[key] = value;
      }
      for (const key of Object.keys(has)) {
        if (Object.hasOwn(fields, key)) continue;
        if (notes.mending) notes.repairs.push(`${dot(where, key)} is not a field and was left out`);
        else notes.problems.push(`${dot(where, key)} is not a field`);
      }
      return out as Obj<F>;
    },
  };
}

/** Left out means empty. When mending, items that cannot be used are left out, and so is whatever is over `most`. */
export function list<T>(of: Format<T>, { least = 0, most }: { least?: number; most: number }): Format<T[]> {
  return {
    is: { kind: 'list', of },
    read(data, where, notes) {
      const given = missing(data) ? [] : notes.mending && !Array.isArray(data) ? [data] : data;
      if (!Array.isArray(given)) {
        notes.problems.push(`${where}: ${show(data)} is not a list`);
        return [];
      }
      if (given.length > most) {
        if (notes.mending) notes.repairs.push(`${where}: only the first ${most} of ${given.length} were kept`);
        else notes.problems.push(`${where} has ${given.length} entries, and ${most} is the most`);
      }
      const out: T[] = [];
      given.slice(0, most).forEach((entry, i) => {
        const value = attempt(of, entry, dot(where, i), notes);
        if (value !== undefined) out.push(value);
      });
      if (out.length < least) notes.problems.push(`${where} needs at least ${least} entries`);
      return out;
    },
  };
}

/** Something that comes in several kinds, told apart by its field `kind`. */
export function kinds<M extends Record<string, Fields>>(map: M): Format<{ [K in keyof M]: { kind: K } & Obj<M[K]> }[keyof M]> {
  const formats = Object.fromEntries(Object.entries(map).map(([kind, fields]) => [kind, object({ kind: oneOf([kind]), ...fields })]));
  return {
    is: { kind: 'kinds', kinds: formats },
    read(data, where, notes) {
      const kind = (data as { kind?: unknown } | null)?.kind;
      if (typeof kind === 'string' && Object.hasOwn(formats, kind)) return formats[kind].read(data, where, notes) as any;
      notes.problems.push(`${dot(where, 'kind')}: ${show(kind)} is not one of ${Object.keys(map).join(', ')}`);
      return undefined as any;
    },
  };
}

/** Lets a short way of writing stand for the long one, for instance `"puff"` for `{ "kind": "puff" }`. */
export function shorthand<T>(format: Format<T>, long: (data: unknown) => unknown): Format<T> {
  return { ...format, read: (data, where, notes) => format.read(long(data), where, notes) };
}

/** A last look at a value whose parts are all right: rules that need more than one field. `problem` reports. */
export function also<T>(format: Format<T>, look: (value: T, problem: (text: string) => void) => unknown): Format<T> {
  return {
    ...format,
    read(data, where, notes) {
      const before = notes.problems.length;
      const value = format.read(data, where, notes);
      if (notes.problems.length === before) look(value, (text) => notes.problems.push(where ? `${where}: ${text}` : text));
      return value;
    },
  };
}

/** Works out what was left out from what is there. */
export function finish<T, Whole>(format: Format<T>, complete: (value: T) => Whole): Format<Whole> {
  return {
    ...format,
    read(data, where, notes) {
      const before = notes.problems.length;
      const value = format.read(data, where, notes);
      return notes.problems.length === before ? complete(value) : (value as any);
    },
  };
}

export const about = <T>(line: string, format: Format<T>): Format<T> => ({ ...format, about: line });
