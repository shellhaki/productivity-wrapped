import { computeScore } from './score';
import type { Stats } from './metrics';

/** Year-over-year deltas: 2026 minus 2025. Deltas may be negative; scores are
 *  null when either year has too little data to score. */
export type YoY = {
  prevTotal: number;
  prevActiveDays: number;
  prevStreakDays: number;
  prevScore: number | null;
  dTotal: number;
  dActiveDays: number;
  dStreakDays: number;
  dScore: number | null;
};

const scoreOf = (s: Stats): number | null => {
  const sc = computeScore(s);
  return sc.kind === 'score' ? sc.score : null;
};

/** Null when the previous year has no countable activity at all. */
export function yoyDeltas(cur: Stats, prev: Stats): YoY | null {
  if (prev.total <= 0 && prev.activeDays <= 0) return null;
  const prevScore = scoreOf(prev);
  const curScore = scoreOf(cur);
  return {
    prevTotal: prev.total,
    prevActiveDays: prev.activeDays,
    prevStreakDays: prev.longestStreak?.days ?? 0,
    prevScore,
    dTotal: cur.total - prev.total,
    dActiveDays: cur.activeDays - prev.activeDays,
    dStreakDays: (cur.longestStreak?.days ?? 0) - (prev.longestStreak?.days ?? 0),
    dScore: prevScore === null || curScore === null ? null : curScore - prevScore,
  };
}

/** Signed whole counts: +12, -3, +0. */
export function fmtDelta(n: number): string {
  return `${n > 0 ? '+' : ''}${n.toLocaleString('en-US')}`;
}
