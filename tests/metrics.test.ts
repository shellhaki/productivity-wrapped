import { describe, expect, it } from 'vitest';
import { achievements, computeStats, localParts, weekday } from '@/lib/metrics';
import type { Activity, FetchResult } from '@/lib/types';

const res = (activities: Activity[], extra: Partial<FetchResult> = {}): FetchResult => ({ activities, coverage: 'full', ...extra });
const day = (at: string, count = 1): Activity => ({ source: 'github', type: 'contribution', at, count });

describe('local time', () => {
  it('converts timestamps into the user time zone', () => {
    expect(localParts('2026-03-01T02:30:00Z', 'America/New_York')).toEqual({ date: '2026-02-28', hour: 21, minute: 30 });
    expect(localParts('2026-03-01T02:30:00+01:00', 'UTC')).toEqual({ date: '2026-03-01', hour: 1, minute: 30 });
  });
  it('keeps bare dates as they are', () => {
    expect(localParts('2026-01-05', 'Pacific/Kiritimati')).toEqual({ date: '2026-01-05', hour: null, minute: null });
  });
  it('weekday 0 is Monday', () => {
    expect(weekday('2026-01-05')).toBe(0);
    expect(weekday('2026-01-04')).toBe(6);
  });
});

describe('computeStats', () => {
  const gh = res([day('2026-01-05', 3), day('2026-01-06', 2), day('2026-01-07', 1), day('2026-03-10', 5), { ...day('2026-03-10', 4), tags: ['detail'] }, day('2025-12-31', 9)], { totals: { contributions: 11 } });

  it('totals countable items inside the year only', () => {
    const s = computeStats({ github: gh }, 'UTC', '2026-01-01', '2026-03-31');
    expect([s.total, s.activeDays]).toEqual([11, 4]);
    expect(s.biggestDay).toEqual({ date: '2026-03-10', count: 5 });
  });
  it('finds the longest streak and its dates', () => {
    const s = computeStats({ github: gh }, 'UTC', '2026-01-01', '2026-03-31');
    expect(s.longestStreak).toEqual({ days: 3, start: '2026-01-05', end: '2026-01-07' });
  });
  it('counts weeks from 1 January and months elapsed', () => {
    const s = computeStats({ github: gh }, 'UTC', '2026-01-01', '2026-01-14');
    expect([s.weeksElapsed, s.activeWeeks, s.monthsElapsed, s.daysElapsed]).toEqual([2, 1, 1, 14]);
  });
  it('best month share', () => {
    const s = computeStats({ github: gh }, 'UTC', '2026-01-01', '2026-03-31');
    expect(s.bestMonth).toEqual({ month: 0, count: 6, share: 6 / 11 });
  });
  it('a late post in New York is the previous local day and a late-night moment', () => {
    const dev = res([{ source: 'dev', type: 'post', at: '2026-02-01T07:45:00Z', count: 1, title: 'Night post', url: 'https://dev.to/x/1' }]);
    const s = computeStats({ dev }, 'America/New_York', '2026-01-01', '2026-03-31');
    expect(s.daily).toEqual({ '2026-02-01': 1 });
    expect(s.lateNight).toEqual({ date: '2026-02-01', time: '02:45', url: 'https://dev.to/x/1', source: 'dev' });
    const tokyo = computeStats({ dev }, 'Asia/Tokyo', '2026-01-01', '2026-03-31');
    expect([tokyo.daily, tokyo.lateNight]).toEqual([{ '2026-02-01': 1 }, null]);
  });
  it('empty input gives zeros, not errors', () => {
    const s = computeStats({}, 'UTC', '2026-01-01', '2026-12-03');
    expect([s.total, s.activeDays, s.biggestDay, s.longestStreak, s.bestMonth]).toEqual([0, 0, null, null, null]);
    expect(achievements(s)).toEqual([]);
  });
  it('earns only achievements the data supports, each with evidence', () => {
    const s = computeStats({ github: gh }, 'UTC', '2026-01-01', '2026-03-31');
    const a = achievements(s, 'octo');
    expect(a.map((x) => x.id)).toEqual(['biggest_day', 'streak', 'best_month']);
    expect(a[0].evidence[0].url).toBe('https://github.com/octo?tab=overview&from=2026-03-10&to=2026-03-10');
  });
  it('ranks commit repos, ties broken by name, zero-commit repos dropped', () => {
    const repo = (title: string, commits: number, tags = ['detail', 'commits', 'own']): Activity => (
      { source: 'github', type: 'repo', at: '2026-02-01', count: 0, title, url: `https://github.com/octo/${title}`, metrics: { commits }, tags }
    );
    const s = computeStats({ github: res([repo('zebra', 5), repo('alpha', 5), repo('mid', 3), repo('empty', 0)]) }, 'UTC', '2026-01-01', '2026-03-31');
    expect(s.github?.repoSplit).toEqual([
      { name: 'alpha', url: 'https://github.com/octo/alpha', commits: 5, own: true },
      { name: 'zebra', url: 'https://github.com/octo/zebra', commits: 5, own: true },
      { name: 'mid', url: 'https://github.com/octo/mid', commits: 3, own: true },
    ]);
  });
});
