// The name that the creatures have for the owner. It is private, so inside the world nobody says it: where it belongs, the
// words hold a SIGN. Only when news are written to a page is it filled in, and only for the owner's own pages. So a page of
// a visitor cannot get it, whatever has happened to the words on the way, and also not an old one after it was changed.
import type { Act, News } from '../shared/messages.ts';

export const SIGN = '¤';
const MOST = 60; // letters that an act may say (shared/messages.ts)
/** Parts of a name that say nothing about anybody. */
const PLAIN = new Set(['the', 'a', 'an', 'of', 'and', 'my', 'our', 'old', 'big', 'little', 'great', 'mr', 'mrs', 'ms', 'dr']);

/** Puts the sign where one of these names stands, or a part of one, however short. A model may have written it. */
export function hide(text: string, names: readonly string[]): string {
  const all = names.flatMap((name) => [name, ...name.split(/[ '-]/).filter((p) => p && !PLAIN.has(p.toLowerCase()))]).filter(Boolean);
  if (!all.length) return text;
  const one = [...new Set(all.map((n) => n.normalize('NFC')))].sort((a, b) => b.length - a.length).join('|'); // the longest first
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
/** What is heard: the name, or "you" if there is none, if it is not to be known, or if it would be too long to say. */
export function heard(words: string, name: string, most = MOST): string {
  const said = words.replaceAll(SIGN, name || 'you');
  return said.length <= most ? said : words.replaceAll(SIGN, 'you');
}
/** The news as one page may have them. `name`: '' for a visitor. `names`: every name there has ever been. */
export function newsFor(news: News, name: string, names: readonly string[]): News {
  // Words from a world that was saved before there was a sign may still hold a name: so they are looked through once more.
  const say = (act: Act): Act => (act.words ? { ...act, words: heard(hide(act.words, names), name) } : act);
  if (news.kind === 'act') return { ...news, act: say(news.act) };
  // The line of a scene and words said in a sleep are free text too: looked through in the same way.
  const fill = (text: string, most: number) => heard(hide(text, names), name, most).slice(0, most);
  const line = <T extends { upto?: string }>(s: T): T => (s.upto ? { ...s, upto: fill(s.upto, 90) } : s);
  const dream = <T extends { words?: string }>(d: T): T => (d.words ? { ...d, words: fill(d.words, 40) } : d);
  if (news.kind === 'scene') return line(news);
  if (news.kind === 'dream') return dream(news);
  if (news.kind === 'welcome') return { ...news, acts: news.acts.map(say), ...(news.scene && { scene: line(news.scene) }), ...(news.dreams && { dreams: news.dreams.map(dream) }), ...(!name && { things: news.things.map((t) => unnamed(t, names)) }) };
  if (news.kind === 'thing' && !name) return { ...news, thing: unnamed(news.thing, names) };
  return news;
}
