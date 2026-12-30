// The name that the creatures have for the owner. It is private, so inside the world nobody says it: where it belongs, the
// words hold a SIGN. Only when news are written to a page is it filled in, and only for the owner's own pages. So a page of
// a visitor cannot get it, whatever has happened to the words on the way, and also not an old one after it was changed.
import type { Act, News } from '../shared/messages.ts';
import { FACT_LETTERS, TALK_SAID } from '../shared/talk.ts';
import type { TalkNow } from '../shared/talk.ts';
import type { Hush, World } from './state.ts';

export const SIGN = '¤';
const MOST = 60; // letters that an act may say (shared/messages.ts)
/** Parts of a name that say nothing about anybody. */
const PLAIN = new Set(['the', 'a', 'an', 'of', 'and', 'my', 'our', 'old', 'big', 'little', 'great', 'mr', 'mrs', 'ms', 'dr']);

/** Puts the sign where one of these names stands, or a part of one, however short. A model may have written it. */
export function hide(text: string, names: readonly string[]): string {
  const all = names.flatMap((name) => [name, ...name.split(/[ '-]/).filter((p) => p && !PLAIN.has(p.toLowerCase()))]).filter(Boolean);
  if (!all.length) return text;
  // The longest first. Among them are names that a model has given, which may hold anything: so each is taken letter for letter.
  const one = [...new Set(all.map((n) => n.normalize('NFC')))].sort((a, b) => b.length - a.length).map((n) => n.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('|');
  return text.normalize('NFC').replace(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${one})(?![\\p{L}\\p{M}\\p{N}])`, 'giu'), SIGN);
}
/** Does it hold one of these names, or a part of one, or the sign that stands for it? Ask with the text as it will be shown. */
export function holdsName(text: string, names: readonly string[]): boolean {
  const plain = text.normalize('NFC'); // as `hide` gives it back
  if (plain.includes(SIGN) || hide(plain, names) !== plain) return true;
  // A whole name is also found inside a longer word, and written without its spaces. Very short ones would be found everywhere.
  const squeeze = (s: string) => s.normalize('NFC').toLowerCase().replace(/[ '-]/g, ''), all = squeeze(plain);
  return names.some((n) => squeeze(n).length >= 3 && all.includes(squeeze(n)));
}
/** What a thing is called on a page that is not to know your name: one made before you told it may hold it. */
const unnamed = <T extends { record: { name: string } }>(t: T, names: readonly string[]): T => (holdsName(t.record.name, names) ? { ...t, record: { ...t.record, name: 'Something' } } : t);
/**
 * May what a model writes repeat a line of yours? Once you have said one: always. A scene that heard it is remembered,
 * summed up at night and played again as a game, so there is no time after which it is surely gone, and no telling which
 * later scene grew out of it. (`sayings` is never empty again once there is one.)
 */
export const mayRepeat = (w: World): boolean => !!w.sayings?.length;
/** The last so many numbers are kept: far more than a page can have missed and still be sent. */
const KEPT = 400;
export function hush(w: World, list: 'acts' | 'scenes', number: number): void {
  const all = (w.hush ??= { acts: [], scenes: [], names: [] })[list];
  all.push(number);
  if (all.length > KEPT) all.shift();
}
export function hushName(w: World, name: string): void {
  const all = (w.hush ??= { acts: [], scenes: [], names: [] }).names;
  if (name && !all.includes(name)) all.push(name);
}

/** What is heard: the name, or "you" if there is none, if it is not to be known, or if it would be too long to say. */
export function heard(words: string, name: string, most = MOST): string {
  const said = words.replaceAll(SIGN, name || 'you');
  return said.length <= most ? said : words.replaceAll(SIGN, 'you');
}
/** Talking, for the owner's page: your name where the sign stands, in what you typed, what it said and what it keeps. */
const talkFor = (t: TalkNow, name: string): TalkNow => ({
  ...t,
  lines: t.lines.map((l) => ({ ...l, words: heard(l.words, name, TALK_SAID) })),
  facts: t.facts.map((f) => heard(f, name, FACT_LETTERS)),
});
/** What only the owner's own pages may hear of: names, what is left of your lines, and a name that is wanted. */
const YOURS: readonly News['kind'][] = ['named', 'saying', 'name-wanted', 'heard', 'mind', 'talk']; // mind, talk: its thoughts and your talks at nine hearts are for you alone
/**
 * The news as one page may have them, or null if this page is not to hear of them at all. `name`: what they call you, ''
 * for a visitor or if there is none. `names`: every name there has ever been. `given`: every name that you have given to
 * a thing or a place, in every way somebody says it: words with one in them are only for you, and a thing that is called
 * so is just 'Something'. `owner`: your own page. `quiet`: what may repeat your line, of which others get no words at all.
 */
export function newsFor(news: News, name: string, names: readonly string[], given: readonly string[] = [], owner = !!name, quiet?: Hush): News | null {
  if (!owner && YOURS.includes(news.kind)) return null;
  const theirs = (text: string) => !owner && !!given.length && holdsName(text, given);
  // Words from a world that was saved before there was a sign may still hold a name: so they are looked through once more.
  const say = (full: Act): Act => {
    // Its question to you, and its guess at what you said, are for your page only: a page that only looks sees it talk.
    const { asks: _, ...plain } = full, act = owner ? full : plain;
    if (!act.words) return act;
    const { words, ...rest } = act;
    if (!owner && quiet?.acts.includes(act.act)) return rest;
    const shown = heard(hide(words, names), name);
    return theirs(shown) ? rest : { ...act, words: shown };
  };
  // The line of a scene and words said in a sleep are free text too: looked through in the same way.
  // Whoever is not to know the name gets no text at all if something of it is still in there, such as inside a longer word:
  // as with the name of a thing. (`undefined` is left out of what is sent.)
  const fill = (text: string, most: number) => {
    const shown = heard(hide(text, names), name, most).slice(0, most);
    return (!name && holdsName(shown, names)) || theirs(shown) ? undefined : shown;
  };
  const line = <T extends { scene: number; upto?: string }>({ upto, ...s }: T) => {
    const shown = upto && !(!owner && quiet?.scenes.includes(s.scene)) && fill(upto, 90);
    return { ...s, ...(shown && { upto: shown }) } as T;
  };
  const dream = <T extends { words?: string }>({ words, ...d }: T) => {
    const shown = words && !(!owner && quiet) && fill(words, 40); // what is said in a sleep may come from the night's look back
    return { ...d, ...(shown && { words: shown }) } as T;
  };
  // What a thing is called, for whoever is not to know it.
  const secret = owner ? (name ? null : names) : [...names, ...given];
  // What a creature knows about you, and the question it is asking you, are yours: a page that only looks does not get them.
  const ours = <T extends { each: { knows: unknown[]; asks?: unknown }[] }>(t: T): T => (owner ? t : { ...t, each: t.each.map(({ asks: _, ...e }) => ({ ...e, knows: [] })) });
  if (news.kind === 'together') return { ...news, together: ours(news.together) };
  if (news.kind === 'talk') return { ...news, talk: talkFor(news.talk, name) };
  if (news.kind === 'act') return { ...news, act: say(news.act) };
  if (news.kind === 'scene') return line(news);
  if (news.kind === 'dream') return dream(news);
  if (news.kind === 'welcome') {
    const { names: yours, saying, nameWanted, minds, talks, ...shared } = news;
    return { ...shared, ...(owner && { names: yours, saying, nameWanted, minds, talks: talks?.map((t) => talkFor(t, name)) }), acts: news.acts.map(say), ...(news.scene && { scene: line(news.scene) }), ...(news.dreams && { dreams: news.dreams.map(dream) }), ...(secret && { things: news.things.map((t) => unnamed(t, secret)) }), ...(news.together && { together: ours(news.together) }) };
  }
  if (news.kind === 'thing' && secret) return { ...news, thing: unnamed(news.thing, secret) };
  return news;
}
