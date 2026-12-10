import { describe, expect, it } from 'vitest';
import { mkStats } from './factories';
import type { WrapResult } from '@/lib/build';
import { compareRows, parseOpponent } from '@/lib/vs';

const result = (o: Partial<WrapResult> = {}): WrapResult => ({
  version: 2,
  name: 'demo',
  stats: mkStats(),
  achievements: [],
  archetype: { id: 'owl', name: 'Night Owl', why: 'ships after midnight' },
  score: { kind: 'not_enough', activeDays: 4 },
  narrative: { kind: { text: 'k', by: 'template' }, roast: { text: 'r', by: 'template' } },
  slides: [],
  yoy: null,
  ...o,
});

describe('parseOpponent', () => {
  it('accepts a bare wrap id', () => {
    expect(parseOpponent('0MeltggDE1UU')).toBe('0MeltggDE1UU');
  });
  it('pulls the id out of a full vs or summary url', () => {
    expect(parseOpponent('https://example.com/vs/abc/0MeltggDE1UU')).toBe('0MeltggDE1UU');
    expect(parseOpponent('http://localhost:3000/w/0MeltggDE1UU/summary')).toBe('0MeltggDE1UU');
  });
  it('rejects garbage, empty input and inner whitespace', () => {
    expect(parseOpponent('')).toBeNull();
    expect(parseOpponent('not a wrap!!')).toBeNull();
    expect(parseOpponent('ab')).toBeNull();
  });
});

describe('compareRows', () => {
  const x = result({ stats: mkStats({ sources: ['github', 'dev'], total: 500, activeDays: 100, activeWeeks: 30, longestStreak: { days: 12, start: '2026-01-01', end: '2026-01-12' }, bestMonth: { month: 2, count: 200, share: 0.4 }, bySource: { github: 400, dev: 100 } }) });
  const y = result({ stats: mkStats({ sources: ['github', 'npm'], total: 300, activeDays: 150, activeWeeks: 20, longestStreak: { days: 12, start: '2026-05-01', end: '2026-05-12' }, bestMonth: { month: 5, count: 150, share: 0.5 }, bySource: { github: 300, npm: 50 } }) });
  const rows = compareRows(x, y);
  it('crowns the higher count, ties and dateless rows draw', () => {
    const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
    expect(byLabel['Public moves']).toMatchObject({ a: '500', b: '300', winner: 'a' });
    expect(byLabel['Active days']).toMatchObject({ a: '100', b: '150', winner: 'b' });
    expect(byLabel['Longest streak']).toMatchObject({ a: '12 days', b: '12 days', winner: null });
    expect(byLabel['Best month']).toMatchObject({ winner: null });
  });
  it('leaves the score blank-side scoreless without a winner', () => {
    const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
    expect(byLabel['Public output score']).toMatchObject({ a: 'not enough data', b: 'not enough data', winner: null });
  });
  it('adds one row per source either side touches, missing side blank', () => {
    const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
    expect(byLabel['GitHub']).toMatchObject({ a: '400', b: '300', winner: 'a' });
    expect(byLabel['DEV']).toMatchObject({ a: '100', b: '—', winner: null });
  });
});
