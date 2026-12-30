// Its ideas about you, from heart 4 on: a game it starts (you.ts), questions and what it remembers of the answers
// (questions.ts), and waiting at the front around your hour. Only the tables are here: ideas.ts spreads them into IDEAS as it
// loads, so this file must not be imported from anywhere else (that would load it half-way, and IDEAS would miss them).
import { front } from './steps.ts';
import type { Idea } from './view.ts';
import { asks, askSteps, handBusy, inMind, mayAsk, pickQuestion, questionOf, remembers, tryingSteps, usesSteps, you, nameOf, fill, isPoint } from '../questions.ts';
import { blur } from '../words.ts';
import { FIRST_FROM, STARTS_FROM, nearYourHour, offers, toThrow, whole } from '../you.ts';
import { RHYTHM, playsRhythm, teaches } from '../rhythm.ts';
import { MINUTE } from '../state.ts';

/** Its ideas about you. habits.ts goes through them with the others (ideas.ts). */
export const ABOUT_YOU: Record<string, Idea> = {
  'asks you': {
    only: (v) => v.watched && mayAsk(v.life, v.me), rest: 60, wants: (v) => 1 + 0.6 * v.mind.curious,
    steps: (v) => {
      const found = pickQuestion(v.life, v.me);
      return found && askSteps(v, found.question, found.options);
    },
  },
  'tries to remember': {
    only: (v) => v.watched && asks(v.me) && !remembers(v.me) && inMind(v.me, v.w.now).length > 0 && !handBusy(v.life, v.me), rest: 5 * 60, wants: () => 0.9,
    steps: (v) => tryingSteps(v, v.one(...inMind(v.me, v.w.now))),
  },
  'remembers you': {
    only: (v) => v.watched && remembers(v.me) && inMind(v.me, v.w.now).length > 0 && !handBusy(v.life, v.me), rest: 4 * 60, wants: () => 0.7,
    steps: (v) => usesSteps(v, v.one(...inMind(v.me, v.w.now))),
  },
  // It tells a friend what it knows about you: "the big one like plum".
  'tells about you': {
    only: (v) => remembers(v.me) && inMind(v.me, v.w.now).length > 0 && !!v.friend, rest: 8 * 60, wants: () => 0.35,
    steps: (v) => {
      const o = v.friend!, kept = v.one(...inMind(v.me, v.w.now)), question = questionOf(kept.q)!;
      const words = blur(v.luck, `${you(v.w)} ${fill(question.knows, nameOf(v.life, v.me, kept.pick), '').replace(/^likes /, 'like ')}`, 0.4).slice(0, 60);
      return [{ do: 'go', to: o.id }, { do: 'look', to: o.id, stay: 0.5 }, { do: 'say', to: o.id, words, ...(kept.pick.id && !isPoint(v, kept.pick) && { about: kept.pick.id }), main: true, ...v.feel('proud') }, { do: 'nod', to: o.id }];
    },
  },
};

export const WITH_YOU: Record<string, Idea> = {
  // Heart 4: a game, started by it.
  // After a game, or after giving up on one, not soon again (rest, in minutes).
  'throw it for me': {
    only: (v) => v.watched && whole(v.me) >= STARTS_FROM && !v.life.night && !v.w.creatures.some((o) => o.carried || o.enjoys), rest: 90, wants: (v) => 0.5 + 0.6 * v.mood.energy,
    steps: (v) => {
      const t = toThrow(v);
      return t ? offers(v, t) : null;
    },
  },
  // Heart 8: its rhythm game, now and then while you watch: not often (rest, in minutes), and never on top of another game.
  [RHYTHM]: {
    only: (v) => v.watched && playsRhythm(v.me) && !v.life.night && !v.me.invites && !v.w.creatures.some((o) => o.carried || o.enjoys || o.rhythm || v.w.now - (o.lastTime[RHYTHM] ?? -Infinity) < 45 * MINUTE), rest: 150, wants: (v) => 0.25 + 0.3 * v.mood.energy,
    steps: (v) => teaches(v),
  },
  // Heart 8: around the hour you usually come, it is already at the front, waiting.
  'waits for you': {
    only: (v) => !v.w.owner.watching && whole(v.me) >= FIRST_FROM && !v.life.night && nearYourHour(v.life), calm: true, rest: 3 * 60, wants: () => 2.5,
    steps: (v) => [v.go(front(v, true)), { do: 'look', stay: 1 }, { do: 'sit', stay: v.between(4, 9) * 60, main: true, ...v.feel('calm') }],
  },
};
