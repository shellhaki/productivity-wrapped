import { describe, expect, it } from 'vitest';
import { slideContent } from '@/lib/slideContent';
import { teaserSlides } from '@/lib/teaser';

describe('teaserSlides', () => {
  it('walks intro, total, best month and languages in order', () => {
    expect(teaserSlides().map((s) => s.kind)).toEqual(['intro', 'total', 'bestMonth', 'languages']);
  });
  it('gives every slide a flat field accent', () => {
    for (const s of teaserSlides()) expect(s.accent).toMatch(/^#[0-9a-f]{6}$/);
  });
  it('renders every slide to share-card text without throwing', () => {
    for (const s of teaserSlides()) {
      const c = slideContent(s, 'demo');
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.big.length).toBeGreaterThan(0);
      for (const l of c.lines) expect(typeof l).toBe('string');
    }
  });
  it('keeps the teaser total public-only and formatted', () => {
    const total = teaserSlides().find((s) => s.kind === 'total');
    expect(total && slideContent(total, 'demo').big).toBe('1,482');
    expect(total && slideContent(total, 'demo').lines.some((l) => l.includes('private'))).toBe(false);
  });
});
