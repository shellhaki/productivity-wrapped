import type { Stats } from './metrics';
import type { SourceId } from './types';

/** s(x,k) = min(1, ln(1+x) / ln(1+k)) */
export function s(x: number, k: number): number {
  if (!(x > 0)) return 0;
  return Math.min(1, Math.log(1 + x) / Math.log(1 + k));
}

export type ScorePart = { id: string; name: string; points: number; value: number; inputs: string; formula: string };
export type Score =
  | { kind: 'not_enough'; activeDays: number }
  | { kind: 'score'; score: number; grade: 'S' | 'A' | 'B' | 'C' | 'D'; gradeText: string; parts: ScorePart[]; maxRaw: number };

const WRITING: SourceId[] = ['dev', 'medium', 'hn', 'codeforces', 'leetcode'];

export function gradeFor(score: number): { grade: 'S' | 'A' | 'B' | 'C' | 'D'; text: string } {
  if (score >= 85) return { grade: 'S', text: 'Relentless public output.' };
  if (score >= 70) return { grade: 'A', text: 'A strong, steady year in public.' };
  if (score >= 55) return { grade: 'B', text: 'Solid output with a real rhythm.' };
  if (score >= 40) return { grade: 'C', text: 'Good moments, room to show more.' };
  return { grade: 'D', text: 'A quiet year in public. Plenty of good work never shows up here.' };
}

export function releasesOf(st: Stats): number {
  return (st.github?.releases ?? 0) + (st.npm?.releases ?? 0);
}

export function computeScore(st: Stats): Score {
  if (st.activeDays < 10) return { kind: 'not_enough', activeDays: st.activeDays };
  const has = (id: SourceId) => st.sources.includes(id);
  const parts: ScorePart[] = [];
  const g = st.github;
  if (g) {
    parts.push({ id: 'shipping', name: 'Shipping', points: 35, value: s(g.contributions, 1500), inputs: `${g.contributions} GitHub contributions`, formula: 's(contributions, 1500)' });
  }
  parts.push({
    id: 'consistency', name: 'Consistency', points: 25, value: st.weeksElapsed ? Math.min(1, st.activeWeeks / st.weeksElapsed) : 0,
    inputs: `${st.activeWeeks} active weeks of ${st.weeksElapsed}`, formula: 'active weeks / weeks elapsed',
  });
  if (g) {
    parts.push({ id: 'collaboration', name: 'Collaboration', points: 15, value: s(g.prs + g.reviews, 150), inputs: `${g.prs} PRs + ${g.reviews} reviews`, formula: 's(PRs + reviews, 150)' });
  }
  if (g || has('npm')) {
    const repos = g?.reposCreated.length ?? 0;
    const rel = releasesOf(st);
    parts.push({ id: 'creation', name: 'Creation', points: 10, value: s(repos + rel, 20), inputs: `${repos} new repos + ${rel} releases`, formula: 's(new repos + releases, 20)' });
  }
  if (WRITING.some(has)) {
    parts.push({
      id: 'writing', name: 'Writing and problem solving', points: 15, value: s(st.posts + st.solves / 10, 24),
      inputs: `${st.posts} posts + ${st.solves} solves / 10`, formula: 's(posts + solves / 10, 24)',
    });
  }
  const maxRaw = parts.reduce((a, p) => a + p.points, 0);
  const raw = parts.reduce((a, p) => a + p.points * p.value, 0);
  const score = Math.round((raw / maxRaw) * 100);
  const { grade, text } = gradeFor(score);
  return { kind: 'score', score, grade, gradeText: text, parts, maxRaw };
}

export type Archetype = { id: string; name: string; why: string };

/** First match wins, in the spec's order. */
export function archetype(st: Stats): Archetype {
  const g = st.github;
  const weeksShare = st.weeksElapsed ? st.activeWeeks / st.weeksElapsed : 0;
  if (weeksShare >= 0.8) return { id: 'marathoner', name: 'Marathoner', why: `active in ${Math.round(weeksShare * 100)}% of weeks` };
  if (st.bestMonth && st.bestMonth.share >= 0.3) return { id: 'sprinter', name: 'Sprinter', why: `${Math.round(st.bestMonth.share * 100)}% of the year landed in one month` };
  if (g && g.contributions > 0 && (g.prs + g.reviews) / g.contributions >= 0.3) return { id: 'collaborator', name: 'Collaborator', why: 'PRs and reviews are a big share of your work' };
  if ((g?.reposCreated.length ?? 0) + releasesOf(st) >= 12) return { id: 'launcher', name: 'Launcher', why: 'you kept starting and shipping things' };
  if (st.posts >= 12) return { id: 'writer', name: 'Writer', why: `${st.posts} posts this year` };
  if (st.solves >= 100) return { id: 'solver', name: 'Problem Solver', why: `${st.solves} problems solved` };
  if ((g?.languages.length ?? 0) >= 6) return { id: 'explorer', name: 'Explorer', why: `${g!.languages.length} languages` };
  return { id: 'builder', name: 'Builder', why: 'steady building, no single extreme' };
}
