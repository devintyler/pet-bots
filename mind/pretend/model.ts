// The pretend model: answers like a real one, for free and always the same for the same dice. It shows that everything
// around a model works: what is kept, what is refused, what it would cost. It does not show how well a real one writes.
import { canPull, readScene } from '../../shared/scene.ts';
import type { Beat, Scene, Situation } from '../../shared/scene.ts';
import { FEELS, MARK_NAMES } from '../../shared/verbs.ts';
import { between, chance, one, roll, weighted } from '../../world/luck.ts';
import type { Luck } from '../../world/luck.ts';
import { CallFailed, wholeText } from '../ask/question.ts';
import { saidScene } from '../../world/dice/said.ts';
import type { Asker } from '../ask/question.ts';
import type { Line } from '../day.ts';
import type { Head, Played } from '../memory.ts';
import { ALONE, AWAY_ALONE, AWAY_TOGETHER, DIARY, PROJECTS, THOUGHTS, TOGETHER, UPTO, WORDS } from './stories.ts';
import type { Story } from './stories.ts';

/** `mishaps`: how often it fails as real ones do: silence, broken JSON, beats that cannot be. */
export function pretend(seed: number, { mishaps = 0.06, clock = () => 0 }: { mishaps?: number; clock?: () => number } = {}): Asker {
  const luck: Luck = { at: seed >>> 0 };
  let kept = { text: '', until: 0 };
  return async (q) => {
    const bad = chance(luck, mishaps) ? Math.floor(roll(luck) * 3) : -1;
    if (bad === 0) throw new CallFailed('the pretend model did not answer', { billed: false, again: true });
    const { situation, night, head, day, played, spark, away } = q.facts as { away?: number; situation: Situation; spark: string; night: Situation; head: Head; day: Line[]; played: Played[] };
    const answer: { scenes: Scene[] } | { diary: string } = q.job === 'scenes' ? { scenes: writeScenes(situation, spark, luck, away !== undefined) } : lookBack(night, head, day, played, luck);
    let text = JSON.stringify(answer);
    if (bad === 1) text = text.slice(0, text.length / 2);
    if (bad === 2 && 'scenes' in answer) text = JSON.stringify({ scenes: answer.scenes.map((s) => ({ ...s, beats: s.beats.map((b) => ({ ...b, do: 'fly' })) })) });
    // Tokens as the story test measured them: 2.7 characters each going in, and mostly thinking coming out.
    const tokens = (s: string) => Math.ceil(s.length / 2.7);
    const begin = q.rules + q.home, warm = q.keep !== 'no' && kept.text === begin && clock() < kept.until;
    kept = { text: begin, until: clock() + (q.keep === '1h' ? 60 : 5) * 60_000 };
    const start = q.keep === 'no' ? 0 : tokens(begin);
    const usage = { input: tokens(wholeText(q)) - start, cacheRead: warm ? start : 0, cacheWrite: warm ? 0 : start, output: Math.round(tokens(text) + between(luck, 1500, 5000) * (q.job === 'scenes' ? 1 : 0.6)) };
    return { text, finished: true, usage };
  };
}

const small = (name: string) => name[0].toLowerCase() + name.slice(1);

// ---- scenes ----------------------------------------------------------------------------------------------------------

function writeScenes(s: Situation, spark: string, luck: Luck, away: boolean): Scene[] {
  if (s.said && !away) return [saidScene(s, Math.floor(roll(luck) * 1e9))];
  const several = s.cast.filter((c) => !c.asleep).length > 1;
  const found: Scene[] = [], all = away ? (several ? AWAY_TOGETHER : AWAY_ALONE) : s.cast.length > 1 ? TOGETHER : ALONE;
  for (let tries = 0; tries < 60 && found.length < 3; tries++) {
    const story = weighted(luck, all.map((x) => [x, x.sparks.includes(spark) ? 8 : 1] as const))!;
    const scene = tell(story, s, luck, spark);
    if (scene && !found.some((f) => f.why === scene.why)) found.push(scene);
  }
  return found;
}
function tell(story: Story, s: Situation, luck: Luck, spark: string): Scene | null {
  const awake = s.cast.filter((c) => !c.asleep), a = awake.length ? one(luck, awake) : undefined;
  if (!a) return null;
  const others = s.cast.filter((c) => c !== a && c.asleep === (story.needs === 'asleep')), b = others.length ? one(luck, others) : undefined;
  if (story.beats.includes('B ') && !b) return null;
  if (story.needs === 'pull' && !canPull(a.mind.bold, b!.mind.bold, false)) return null;
  if (story.needs === 'no pull' && canPull(a.mind.bold, b!.mind.bold, false)) return null;
  const loose = s.things.filter((t) => (story.needs === 'theirs' ? t.heldBy === b!.who : !t.heldBy && !t.fixed));
  if (!loose.length) return null;
  const t = one(luck, loose), points = s.points.filter((p) => !p.hide), hide = s.points.filter((p) => p.hide);
  const p = one(luck, points), v = one(luck, points.filter((x) => x !== p));
  const ids: Record<string, string | undefined> = { A: a.who, B: b?.who, T: t.id, P: p.id, V: v?.id, H: hide.length ? one(luck, hide).id : undefined };
  const names: Record<string, string | undefined> = { A: a.name, B: b?.name, T: `the ${small(t.name)}`, P: `the ${p.id}`, V: `the ${v?.id}`, H: `the ${ids.H}` };
  const named = (text: string) => text.replace(/\b[ABTPVH]\b(?!')/g, (x) => names[x] ?? x).replace(/^./, (x) => x.toUpperCase());

  const beats: Beat[] = [];
  // Hands have to be free before the story begins.
  for (const c of [a, b]) if (c && story.needs !== 'theirs' && s.things.some((x) => x.heldBy === c.who)) beats.push({ who: c.who, do: 'put', with: false });
  for (const line of story.beats.split('\n')) {
    const words = /"([^"]*)"/.exec(line)?.[1], [who, verb, ...rest] = line.replace(/"[^"]*"/, '').trim().split(/\s+/);
    const beat = { who: ids[who]!, do: verb, with: rest.includes('+') } as Beat;
    for (const x of rest) {
      if (/^[ABTPVH]$/.test(x)) beat.to = ids[x];
      if (x[0] === '~') beat.how = x.slice(1) as Beat['how'];
      if (x[0] === '#') beat.about = ids[x[1]];
      if (x[0] === '!') beat.mark = MARK_NAMES.find((m) => m === x.slice(1));
      if (x[0] === '(') beat.feel = FEELS.find((f) => f === x.slice(1, -1));
    }
    if (words) beat.words = one(luck, words.split('|'));
    if (verb === 'show' && !beat.to) continue;
    beats.push(beat);
  }
  const [who, about, ...thought] = story.leaves?.split(' ') ?? [];
  const leaves = who && chance(luck, 0.45) ? [{ who: ids[who]!, about: ids[about]!, opinion: named(thought.join(' ')) }] : [];
  const scene = { upto: named(UPTO[spark] ?? 'A has an idea about T.'), why: named(story.why), beats, leaves };
  const read = readScene(scene, s);
  return read.ok && read.leftOut.length <= 2 ? scene : null;
}

// ---- nights ----------------------------------------------------------------------------------------------------------

function lookBack(night: Situation, head: Head, day: Line[], played: Played[], luck: Luck): { diary: string } {
  const all = [...night.things.map((t) => ({ id: t.id, name: `the ${small(t.name)}` })), ...night.cast.filter((c) => c.who !== head.who).map((c) => ({ id: c.who, name: c.name })), ...night.points.map((p) => ({ id: p.id, name: `the ${p.id}` }))];
  const inLine = (l: Line) => all.find((x) => l.text.toLowerCase().includes(x.name.toLowerCase()));
  const opinions: { about: string; opinion: string; lines: number[] }[] = [];
  for (const [i, l] of day.entries())
    for (const [when, about, text] of THOUGHTS) {
      const x = inLine(l);
      if (!when.test(l.text) || (about !== 'you' && !x) || !chance(luck, 0.3)) continue;
      const opinion = text.replace(/\b[TP]\b/g, x?.name ?? '').replace(/^./, (c) => c.toUpperCase());
      if (!head.opinions.some((o) => o.text === opinion)) opinions.push({ about: about === 'you' ? 'you' : x!.id, opinion, lines: [i + 1] });
    }
  const still = head.opinions.filter((o) => chance(luck, day.some((l) => l.text.includes(all.find((x) => x.id === o.about)?.name ?? '-')) ? 0.5 : 0.1)).map((o) => o.number);

  const line = 1 + Math.floor(roll(luck) * day.length), thing = one(luck, night.things), point = one(luck, night.points);
  const fill = (s: string) => s.replace(/\bT\b/g, `the ${small(thing.name)}`).replace(/\bP\b/g, `the ${point.id}`);
  let project;
  const step = head.project && PROJECTS.flatMap(([, steps]) => steps.map((x, i) => ({ x: x.replace(/\b[TP]\b.*/, ''), next: steps[i + 1] }))).find((x) => head.project!.next.startsWith(x.x));
  if (step?.next) project = { text: head.project!.text, next: fill(step.next), lines: [line] };
  else {
    const [text, steps] = one(luck, PROJECTS);
    project = { text: fill(text), next: fill(steps[0]), lines: [line] };
  }
  const seen = day.flatMap((l) => inLine(l) ?? []).filter((x) => WORDS[x.id] && !head.words.some((w) => w.means === x.id));
  const word = seen.length && chance(luck, 0.3) ? { says: one(luck, WORDS[seen[0].id]), means: seen[0].id } : undefined;
  const good = day.findIndex((l) => played.some((p) => p.works && !p.game && p.event === l.events[0] && p.scene.beats[0].who === head.who));
  const game = good >= 0 && chance(luck, 0.45) ? { line: good + 1, name: one(luck, ['The Not Looking', 'Who Is The Stone', 'Give It Back Again', 'The Very Slow Run', 'King Of Everything', 'Say It To The Rock', 'Up There Down There']) } : undefined;
  const diary = one(luck, DIARY.filter((d) => !head.diary.some((x) => x.line === d)));
  // What it dreams of: what came up in its day.
  const dreamt = [...new Set(day.flatMap((l) => inLine(l)?.id ?? []))].slice(0, 2);
  const dream = dreamt.length ? { pictures: dreamt, feel: one(luck, ['happy', 'love', 'curious', 'calm']), ...(chance(luck, 0.3) && { words: one(luck, ['mine', 'come back', 'no, you', 'so big']) }) } : undefined;
  const written = { opinions: opinions.sort(() => roll(luck) - 0.5).slice(0, 2), still, project, word, game, diary, dream };
  return written;
}
