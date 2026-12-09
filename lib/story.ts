import { achievements, MONTHS, type Achievement, type LangShare, type RepoRef, type Stats } from './metrics';
import type { Narrative } from './narrate';
import type { Archetype, Score } from './score';
import type { SourceId } from './types';
import type { YoY } from './yoy';

export const SOURCE_LABELS: Record<SourceId, string> = {
  github: 'GitHub', dev: 'DEV', medium: 'Medium', npm: 'npm', hn: 'Hacker News', codeforces: 'Codeforces', leetcode: 'LeetCode',
  bluesky: 'Bluesky', mastodon: 'Mastodon', chesscom: 'Chess.com', lichess: 'Lichess', letterboxd: 'Letterboxd',
  anilist: 'AniList', wikipedia: 'Wikipedia', lastfm: 'Last.fm', youtube: 'YouTube',
};

export type Slide = { accent: string } & (
  | { kind: 'intro'; name: string; sources: string[]; archetype: string }
  | { kind: 'guess'; answer: number }
  | { kind: 'total'; total: number; activeDays: number; bySource: { label: string; count: number }[]; partial: boolean; restricted: number }
  | { kind: 'heatmap'; daily: Record<string, number>; from: string; to: string }
  | { kind: 'bestMonth'; month: number; count: number; share: number }
  | { kind: 'yoy'; yoy: YoY }
  | { kind: 'weekday'; weekday: number[] }
  | { kind: 'lateNight'; time: string; date: string; url?: string; count: number }
  | { kind: 'topProject'; repo: RepoRef }
  | { kind: 'reposplit'; repos: RepoRef[] }
  | { kind: 'languages'; languages: LangShare[]; proven: boolean }
  | { kind: 'graveyard'; repos: RepoRef[] }
  | { kind: 'writing'; posts: number; solves: number; comments: number; topPost: Stats['topPost'] }
  | { kind: 'achievements'; items: Achievement[] }
  | { kind: 'archetype'; archetype: Archetype }
  | { kind: 'score'; score: Score }
  | { kind: 'sentence'; kind_: Narrative; roast: Narrative }
  | { kind: 'twin' }
  | { kind: 'share' }
  | { kind: 'appCard'; source: SourceId; handle: string; empty: boolean }
);

// One bright accent per slide, cycling.
const ACCENTS = ['#7CFFB2', '#FF6B9A', '#7AA2FF', '#FFD166', '#C084FC', '#5EEAD4', '#FB923C', '#F472B6', '#A3E635'];

type SlideBody = Slide extends infer S ? (S extends { accent: string } ? Omit<S, 'accent'> : never) : never;

export type StoryInput = {
  name: string;
  stats: Stats;
  achievements: Achievement[];
  archetype: Archetype;
  score: Score;
  narrative: { kind: Narrative; roast: Narrative };
  twin: boolean;
  yoy: YoY | null;
};

export function buildStory(i: StoryInput): Slide[] {
  const st = i.stats;
  const body: SlideBody[] = [];
  body.push({ kind: 'intro', name: i.name, sources: st.sources.map((s) => SOURCE_LABELS[s]), archetype: i.archetype.name });
  if (st.total === 0) {
    body.push({ kind: 'share' });
    return body.map((b, n) => ({ ...b, accent: ACCENTS[n % ACCENTS.length] }) as Slide);
  }
  if (st.bestMonth && st.monthsElapsed >= 2) body.push({ kind: 'guess', answer: st.bestMonth.month });
  body.push({
    kind: 'total', total: st.total, activeDays: st.activeDays,
    bySource: st.sources.filter((s) => st.bySource[s]).map((s) => ({ label: SOURCE_LABELS[s], count: st.bySource[s]! })),
    partial: Object.values(st.coverage).some((c) => c?.coverage === 'partial'),
    restricted: st.github?.restricted ?? 0,
  });
  if (st.activeDays >= 2) body.push({ kind: 'heatmap', daily: st.daily, from: st.from, to: st.to });
  if (st.bestMonth) body.push({ kind: 'bestMonth', month: st.bestMonth.month, count: st.bestMonth.count, share: st.bestMonth.share });
  if (i.yoy) body.push({ kind: 'yoy', yoy: i.yoy });
  if (st.activeDays >= 7) body.push({ kind: 'weekday', weekday: st.weekday });
  if (st.lateNight) body.push({ kind: 'lateNight', time: st.lateNight.time, date: st.lateNight.date, url: st.lateNight.url, count: st.lateNightCount });
  if (st.github?.topRepo) body.push({ kind: 'topProject', repo: st.github.topRepo });
  if (st.github && st.github.repoSplit.length > 1) body.push({ kind: 'reposplit', repos: st.github.repoSplit.map((r) => ({ name: r.name, url: r.url, value: r.commits })) });
  if (st.github?.languages.length) body.push({ kind: 'languages', languages: st.github.languages.slice(0, 6), proven: st.github.newLanguagesProven });
  if (st.github?.quietRepos.length) body.push({ kind: 'graveyard', repos: st.github.quietRepos.slice(0, 6) });
  if (st.posts || st.solves) body.push({ kind: 'writing', posts: st.posts, solves: st.solves, comments: st.comments, topPost: st.topPost });
  if (i.achievements.length) body.push({ kind: 'achievements', items: i.achievements });
  body.push({ kind: 'archetype', archetype: i.archetype });
  body.push({ kind: 'score', score: i.score });
  body.push({ kind: 'sentence', kind_: i.narrative.kind, roast: i.narrative.roast });
  if (i.twin) body.push({ kind: 'twin' });
  body.push({ kind: 'share' });
  return body.map((b, n) => ({ ...b, accent: ACCENTS[n % ACCENTS.length] }) as Slide);
}

/** 3 to 5 slides for a single-app wrap, then its share card: no score, no twin. */
export function buildAppStory(source: SourceId, name: string, st: Stats, githubLogin?: string): Slide[] {
  const ach = achievements(st, githubLogin);
  const body: SlideBody[] = [{ kind: 'intro', name, sources: [SOURCE_LABELS[source]], archetype: SOURCE_LABELS[source] }];
  body.push({
    kind: 'total', total: st.total, activeDays: st.activeDays,
    bySource: [{ label: SOURCE_LABELS[source], count: st.bySource[source] ?? 0 }],
    partial: st.coverage[source]?.coverage === 'partial',
    restricted: st.github?.restricted ?? 0,
  });
  if (st.activeDays >= 2) body.push({ kind: 'heatmap', daily: st.daily, from: st.from, to: st.to });
  if (st.github?.topRepo) body.push({ kind: 'topProject', repo: st.github.topRepo });
  if (st.github && st.github.repoSplit.length > 1) body.push({ kind: 'reposplit', repos: st.github.repoSplit.map((r) => ({ name: r.name, url: r.url, value: r.commits })) });
  else if (st.posts || st.solves) body.push({ kind: 'writing', posts: st.posts, solves: st.solves, comments: st.comments, topPost: st.topPost });
  else if (st.bestMonth) body.push({ kind: 'bestMonth', month: st.bestMonth.month, count: st.bestMonth.count, share: st.bestMonth.share });
  if (ach.length) body.push({ kind: 'achievements', items: ach.slice(0, 4) });
  const slides = body.slice(0, 5);
  slides.push({ kind: 'appCard', source, handle: name, empty: st.total === 0 });
  return slides.map((b, n) => ({ ...b, accent: ACCENTS[n % ACCENTS.length] }) as Slide);
}

export { MONTHS };
