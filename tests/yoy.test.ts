import { describe, expect, it } from 'vitest';
import { mkGithub, mkStats } from './factories';
import { computeScore } from '@/lib/score';
import { fmtDelta, yoyDeltas } from '@/lib/yoy';

const scored = (total: number, activeDays: number, streak: number) => mkStats({
  total, activeDays, longestStreak: { days: streak, start: '2026-01-01', end: '2026-01-09' },
  github: mkGithub({ contributions: total }),
});

describe('yoyDeltas', () => {
  it('subtracts 2025 from 2026 across moves, days and streak', () => {
    const y = yoyDeltas(scored(500, 100, 12), scored(400, 80, 9));
    expect(y && [y.prevTotal, y.prevActiveDays, y.prevStreakDays]).toEqual([400, 80, 9]);
    expect(y && [y.dTotal, y.dActiveDays, y.dStreakDays]).toEqual([100, 20, 3]);
  });
  it('goes negative when 2026 is quieter', () => {
    const y = yoyDeltas(scored(100, 20, 4), scored(400, 80, 9));
    expect(y?.dTotal).toBe(-300);
    expect(y && y.dScore! < 0).toBe(true);
  });
  it('returns null when the previous year has nothing countable', () => {
    expect(yoyDeltas(scored(100, 20, 4), mkStats({ total: 0, activeDays: 0 }))).toBeNull();
  });
  it('leaves score delta null when either year cannot be scored', () => {
    const unscored = mkStats({ total: 30, activeDays: 5 });
    expect(yoyDeltas(scored(500, 100, 12), unscored)?.dScore).toBeNull();
    expect(yoyDeltas(unscored, scored(400, 80, 9))?.dScore).toBeNull();
  });
  it('matches the difference of the two computed scores', () => {
    const cur = scored(500, 100, 12);
    const prev = scored(400, 80, 9);
    const cs = computeScore(cur);
    const ps = computeScore(prev);
    if (cs.kind !== 'score' || ps.kind !== 'score') throw new Error('fixtures should score');
    expect(yoyDeltas(cur, prev)?.dScore).toBe(cs.score - ps.score);
  });
});

describe('fmtDelta', () => {
  it('signs counts without inventing precision', () => {
    expect([fmtDelta(12), fmtDelta(-3), fmtDelta(0)]).toEqual(['+12', '-3', '0']);
    expect(fmtDelta(1482)).toBe('+1,482');
  });
});
