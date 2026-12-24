// What a visitor may not hear: the name that the owner has told the creatures. It can only be in what somebody says.
import type { Act, News } from '../shared/messages.ts';

/** The same news, with "you" where the name was said; also where only a part of a longer name was. */
export function withoutName(news: News, called: string): News {
  if (!called) return news;
  const parts = called.split(/[ -]/).filter((p) => p.length > 3);
  const name = new RegExp(`(?<![\\p{L}\\p{N}])(?:${[called, ...parts].join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  const hush = (act: Act): Act => (act.words ? { ...act, words: act.words.replace(name, 'you') } : act);
  if (news.kind === 'act') return { ...news, act: hush(news.act) };
  if (news.kind === 'welcome') return { ...news, acts: news.acts.map(hush) };
  return news;
}
