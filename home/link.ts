// The connection to the server: news come in, words go out. The rest of the page only knows a `Link`, so it cannot tell a
// server from a recording (see replay.ts).
import { check } from '../shared/check.ts';
import { Answer, FORMAT, News } from '../shared/messages.ts';
import type { Word } from '../shared/messages.ts';

/** A word without the name of the page: the link adds that. */
export type Say = Word extends infer W ? (W extends Word ? Omit<W, 'page'> : never) : never;
export type Link = {
  tell(say: Say): Promise<Answer>;
  /** This part of the place is shown now. The server has to know, so that something happens where you look. */
  shows(area: string): void;
  /** Somebody is really here, or has not touched anything for some minutes. */
  there(active: boolean): void;
  /** Something of the page itself hides the home, though the tab is in front: then it counts as a tab that was left. */
  covered(covered: boolean): void;
  /** Asks for a new welcome: how everything is now, without what was missed. */
  afresh(): void;
  close(): void;
};
export type Listener = {
  news(news: News): void;
  /** True while the server cannot be reached. The page carries on calmly; only a small sign may say so. */
  away(away: boolean): void;
};

const NOT_NOW: Answer = { ok: false, why: 'The home cannot be reached at the moment.', lines: [] };
const HIDDEN = 30_000; // a page hidden this long lets go of the connection and starts afresh when it is seen again

/** `watches: false` is for the admin panel: having it open is not the same as watching the creatures. */
export function live(listener: Listener, { watches = true } = {}): Link {
  let stream: EventSource | null = null;
  let page = '';
  let last = 0; // number of the newest news
  let again: ReturnType<typeof setTimeout> | undefined;
  let hidden: ReturnType<typeof setTimeout> | undefined;
  let wait = 1000;
  let opened = -Infinity;
  let area: string | undefined;
  let active = true;
  let covered = false;
  const watching = () => tell({ kind: 'watching', visible: !document.hidden && !covered, area, active });

  const open = () => {
    clearTimeout(again);
    opened = Date.now();
    stream?.close();
    const mine = (stream = new EventSource('/news'));
    mine.onmessage = ({ data }) => {
      const news = read(data);
      if (!news) return;
      if (news.kind === 'welcome') {
        page = news.page;
        wait = 1000;
        listener.away(false);
      } else if (!page || news.number <= last) return; // sent twice after a short break
      last = news.number;
      listener.news(news);
      if (watches && news.kind === 'welcome') watching();
    };
    // After a short break the browser asks for what was missed, and there is no new welcome: open means it is back.
    mine.onopen = () => page && listener.away(false);
    mine.onerror = () => {
      listener.away(true);
      if (mine.readyState !== EventSource.CLOSED) return; // the browser tries again by itself
      again = setTimeout(open, wait);
      wait = Math.min(wait * 2, 30_000);
    };
  };
  const tell = async (say: Say): Promise<Answer> => {
    if (!page) return NOT_NOW;
    try {
      const reply = await fetch('/tell', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...say, page }),
        keepalive: true, // also when the page is just being closed
        signal: AbortSignal.timeout(10_000),
      });
      const answer = check(Answer, await reply.json());
      return answer.ok ? answer.value : NOT_NOW;
    } catch {
      return NOT_NOW;
    }
  };
  const seen = () => {
    if (watches) watching();
    clearTimeout(hidden);
    if (document.hidden)
      hidden = setTimeout(() => {
        stream?.close();
        stream = null;
      }, HIDDEN);
    else if (!stream || stream.readyState === EventSource.CLOSED) open();
  };
  document.addEventListener('visibilitychange', seen);
  open();
  return {
    tell,
    shows(now) {
      if (now === area) return;
      area = now;
      if (watches) watching();
    },
    there(now) {
      if (now === active) return;
      active = now;
      if (watches) watching();
    },
    covered(now) {
      if (now === covered) return;
      covered = now;
      if (watches) watching();
    },
    afresh() {
      if (Date.now() - opened > 1000) open(); // `seen` may just have done it
    },
    close() {
      document.removeEventListener('visibilitychange', seen);
      clearTimeout(again);
      clearTimeout(hidden);
      stream?.close();
    },
  };
}

function read(data: string): News | null {
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    return null;
  }
  // A newer server: load the newer page. Only once a minute, in case the browser keeps giving us the old one.
  const format = (raw as { format?: unknown } | null)?.format;
  if (format !== undefined && format !== FORMAT && Date.now() - Number(sessionStorage.getItem('reloaded')) > 60_000) {
    sessionStorage.setItem('reloaded', String(Date.now()));
    location.reload();
    return null;
  }
  const news = check(News, raw);
  if (news.ok) return news.value;
  console.warn('news that cannot be understood:', news.problems); // never shown in the world
  return null;
}
