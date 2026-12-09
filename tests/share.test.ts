import { describe, expect, it } from 'vitest';
import { devMarkdown } from '@/lib/devMarkdown';
import { SHARE_PALETTES, SHARE_STYLES, shareCardSrc, sharePalette, shareStyle, stepStyleIndex } from '@/lib/shareStyles';
import { gridCells } from '@/lib/shareGrid';
import { slideContent } from '@/lib/slideContent';
import type { Slide } from '@/lib/story';

const acc = { accent: '#39d353' };

describe('slideContent', () => {
  it('maps total with sources', () => {
    const c = slideContent({ ...acc, kind: 'total', total: 1482, activeDays: 128, bySource: [{ label: 'GitHub', count: 1400 }], partial: false, restricted: 0 });
    expect(c.title).toBe('TOTAL PUBLIC ACTIVITY');
    expect(c.big).toBe('1,482');
    expect(c.lines[0]).toBe('128 active days');
  });
  it('omits the private line when restricted is zero', () => {
    const c = slideContent({ ...acc, kind: 'total', total: 100, activeDays: 10, bySource: [], partial: false, restricted: 0 });
    expect(c.lines.some((l) => l.includes('private'))).toBe(false);
  });
  it('adds the count-only private line when restricted is positive', () => {
    const c = slideContent({ ...acc, kind: 'total', total: 100, activeDays: 10, bySource: [], partial: false, restricted: 120 });
    expect(c.lines).toContain('Plus 120 in private repos (count only)');
  });
  it('maps best month share', () => {
    const c = slideContent({ ...acc, kind: 'bestMonth', month: 2, count: 214, share: 0.31 });
    expect(c.big).toBe('March');
    expect(c.lines).toContain('31% of the year');
  });
  it('maps score and grade', () => {
    const s = { ...acc, kind: 'score', score: { kind: 'score', score: 82, grade: 'S', gradeText: 'Elite output.', parts: [], maxRaw: 100 } } as unknown as Slide;
    expect(slideContent(s).big).toBe('82 S');
  });
  it('maps not-enough score', () => {
    const s = { ...acc, kind: 'score', score: { kind: 'not_enough', activeDays: 4 } } as unknown as Slide;
    const c = slideContent(s);
    expect(c.big).toBe('—');
    expect(c.lines[1]).toContain('4 of 10');
  });
  it('truncates long repo names', () => {
    const c = slideContent({ ...acc, kind: 'topProject', repo: { name: 'a-very-long-repository-name-here', value: 300 } });
    expect(c.big.length).toBeLessThanOrEqual(20);
    expect(c.big.endsWith('…')).toBe(true);
  });
  it('picks top weekday', () => {
    const c = slideContent({ ...acc, kind: 'weekday', weekday: [1, 5, 9, 3, 2, 0, 0] });
    expect(c.big).toBe('Wednesday');
  });
  it('maps the repo split with counts', () => {
    const repos = [
      { name: 'alpha', url: 'https://github.com/octo/alpha', value: 120 },
      { name: 'beta', url: 'https://github.com/octo/beta', value: 30 },
    ];
    const c = slideContent({ ...acc, kind: 'reposplit', repos });
    expect(c.title).toBe('WHERE YOUR CODE WENT');
    expect(c.big).toBe('alpha');
    expect(c.lines).toEqual(['alpha 120', 'beta 30']);
    for (const l of c.lines) expect(typeof l).toBe('string');
  });
  it('maps year-over-year deltas as signed strings', () => {
    const yoy = { prevTotal: 400, prevActiveDays: 80, prevStreakDays: 9, prevScore: 70, dTotal: -50, dActiveDays: 20, dStreakDays: 0, dScore: null };
    const c = slideContent({ ...acc, kind: 'yoy', yoy });
    expect(c.title).toBe('VERSUS LAST YEAR');
    expect(c.big).toBe('-50');
    expect(c.lines).toEqual(['+20 active days', 'no score to compare']);
  });  it('counts heatmap active days', () => {
    const c = slideContent({ ...acc, kind: 'heatmap', daily: { '2026-01-01': 2, '2026-01-02': 0 }, from: '2026-01-01', to: '2026-12-03' });
    expect(c.big).toBe('1 days');
  });
  it('maps sentence from narrative text', () => {
    const n = { text: 'Built in public all year.', by: 'template' as const };
    const c = slideContent({ ...acc, kind: 'sentence', kind_: n, roast: n });
    expect(c.big).toContain('Built in public');
  });
  it('maps guess answer month', () => {
    expect(slideContent({ ...acc, kind: 'guess', answer: 0 }).big).toBe('January');
  });
  it('maps twin statically', () => {
    const c = slideContent({ ...acc, kind: 'twin' });
    expect(c.lines).toContain('Opt-in pool only');
  });
  it('maps share with name', () => {
    expect(slideContent({ ...acc, kind: 'share' }, 'matrix').big).toBe('matrix');
  });
  it('maps empty app card', () => {
    const c = slideContent({ ...acc, kind: 'appCard', source: 'npm', handle: 'left-pad', empty: true });
    expect(c.lines[0]).toContain('No public activity');
  });
});

describe('devMarkdown', () => {
  const r = {
    name: 'matrix',
    stats: { total: 1482, activeDays: 128, bestMonth: { month: 2, count: 214, share: 0.3 }, github: { languages: [{ name: 'TypeScript', share: 0.6, isNew: false }] } },
    achievements: [{ id: 'a', title: 'Did a thing', detail: 'nicely', evidence: [{ text: 'proof', url: 'https://x.example' }] }],
    score: { kind: 'score', score: 82, grade: 'S', gradeText: 'Elite.', parts: [{ name: 'Shipping', inputs: 'x', formula: 's', value: 0.9, points: 35 }], maxRaw: 100 },
    narrative: { kind: { text: 'Built in public.', by: 'template' }, roast: { text: 'Roasted.', by: 'template' } },
  } as unknown as Parameters<typeof devMarkdown>[0];
  it('builds a titled draft with proof links', () => {
    const d = devMarkdown(r, 'http://localhost:3000', 'abc');
    expect(d.title).toContain('1,482');
    expect(d.body).toContain('Built in public.');
    expect(d.body).toContain('[proof](https://x.example)');
    expect(d.body).toContain('http://localhost:3000/api/badge/abc/card');
  });
});

describe('shareGrid', () => {
  it('returns empty for garbage dates instead of throwing', () => {
    expect(gridCells({}, 'not-a-date', 'also-bad')).toEqual([]);
    expect(gridCells({}, '2026-12-31', '2026-01-01')).toEqual([]);
  });
  it('pads Monday-first with leading blanks', () => {
    // 2026-01-01 is a Thursday -> 3 blanks, then the day value.
    const cells = gridCells({ '2026-01-01': 5 }, '2026-01-01', '2026-01-01');
    expect(cells.slice(0, 3)).toEqual([null, null, null]);
    expect(cells[3]).toBe(5);
  });
});

describe('shareStyles', () => {
  it('has six styles with unique ids', () => {
    expect(SHARE_STYLES).toHaveLength(6);
    expect(new Set(SHARE_STYLES.map((s) => s.id)).size).toBe(6);
  });
  it('has six palettes with unique ids and hex colors', () => {
    expect(SHARE_PALETTES).toHaveLength(6);
    expect(new Set(SHARE_PALETTES.map((p) => p.id)).size).toBe(6);
    for (const p of SHARE_PALETTES) {
      expect(p.bg).toMatch(/^#[0-9a-f]{6}$/);
      expect(p.ink).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it('falls back to poster and bubblegum for unknown ids', () => {
    expect(shareStyle('nope').id).toBe('poster');
    expect(shareStyle(null).id).toBe('poster');
    expect(sharePalette('nope').id).toBe('bubblegum');
  });
});

describe('shareCardSrc', () => {
  it('builds the wide OG url for a style and palette', () => {
    expect(shareCardSrc('abc123', 'grid', 'lime')).toBe('/api/og/abc123?style=grid&palette=lime&format=wide');
  });
  it('builds the story OG url when asked', () => {
    expect(shareCardSrc('abc123', 'giant', 'midnight', 'story')).toBe('/api/og/abc123?style=giant&palette=midnight&format=story');
  });
  it('encodes the wrap id', () => {
    expect(shareCardSrc('a/b?c', 'poster', 'bubblegum')).toBe('/api/og/a%2Fb%3Fc?style=poster&palette=bubblegum&format=wide');
  });
});

describe('stepStyleIndex', () => {
  it('steps forward and backward without wrapping', () => {
    expect(stepStyleIndex(2, 1)).toBe(3);
    expect(stepStyleIndex(2, -1)).toBe(1);
  });
  it('wraps around both ends of the six styles', () => {
    expect(stepStyleIndex(5, 1)).toBe(0);
    expect(stepStyleIndex(0, -1)).toBe(5);
  });
});
