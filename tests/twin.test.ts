import { describe, expect, it } from 'vitest';
import { bestTwin, cosine, jsd, similarity, tier, type TwinVector } from '@/lib/twin';

const base = (): TwinVector => ({
  weekday: [5, 4, 3, 2, 1, 0, 0],
  monthly: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  mix: [10, 2, 1, 1, 0, 0],
  languages: { TypeScript: 0.7, Go: 0.3 },
  consistency: 0.6,
});

describe('distances', () => {
  it('JSD is 0 for the same distribution, whatever the scale', () => {
    expect(jsd([1, 2, 3], [2, 4, 6])).toBeCloseTo(0, 12);
  });
  it('JSD is 1 for disjoint distributions (base 2)', () => {
    expect(jsd([1, 0], [0, 1])).toBeCloseTo(1, 12);
  });
  it('JSD of [1,0] and [0.5,0.5] by hand', () => {
    // m = [0.75, 0.25]; 0.5*log2(1/0.75) + 0.5*(0.5*log2(0.5/0.75) + 0.5*log2(0.5/0.25)) = 0.311278
    expect(jsd([1, 0], [0.5, 0.5])).toBeCloseTo(0.311278, 5);
  });
  it('JSD is null when a side is empty', () => {
    expect(jsd([0, 0], [1, 0])).toBeNull();
  });
  it('cosine', () => {
    expect(cosine({ a: 1 }, { a: 2 })).toBeCloseTo(1, 12);
    expect(cosine({ a: 1 }, { b: 1 })).toBe(0);
    expect(cosine({}, { b: 1 })).toBeNull();
  });
});

describe('similarity', () => {
  it('is 1 for identical vectors', () => {
    expect(similarity(base(), base(), 12)!.sim).toBeCloseTo(1, 12);
  });
  it('weights parts 0.30 / 0.20 / 0.20 / 0.20 / 0.10', () => {
    const a = base(), b = base();
    a.weekday = [1, 0, 0, 0, 0, 0, 0];
    b.weekday = [0, 1, 0, 0, 0, 0, 0];
    // weekday part 0, the rest 1: 0.2 + 0.2 + 0.2 + 0.1 = 0.70
    expect(similarity(a, b, 12)!.sim).toBeCloseTo(0.7, 12);
  });
  it('skips missing languages and rescales the rest', () => {
    const a = base(), b = base();
    a.languages = {};
    b.languages = {};
    a.consistency = 0;
    b.consistency = 1;
    // weekday, monthly, mix = 1; consistency 0; weights 0.3+0.2+0.2+0.1 = 0.8 -> 0.7 / 0.8
    expect(similarity(a, b, 12)!.sim).toBeCloseTo(0.875, 12);
  });
  it('compares only the months elapsed', () => {
    const a = base(), b = base();
    b.monthly = [1, 2, 3, 0, 0, 0, 0, 0, 0, 0, 0, 99];
    a.monthly = [1, 2, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(similarity(a, b, 3)!.parts.monthly).toBeCloseTo(1, 12);
  });
  it('tiers at 0.85 and 0.70', () => {
    expect([0.85, 0.849, 0.7, 0.699].map(tier)).toEqual(['strong', 'good', 'good', null]);
  });
});

describe('bestTwin', () => {
  it('never matches the user with themselves', () => {
    expect(bestTwin({ wrapId: 'me', vector: base() }, [{ wrapId: 'me', vector: base() }], 12)).toBeNull();
  });
  it('returns nobody below 0.70', () => {
    const far: TwinVector = { weekday: [0, 0, 0, 0, 0, 0, 1], monthly: [9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], mix: [0, 0, 0, 0, 0, 5], languages: { Python: 1 }, consistency: 0 };
    expect(bestTwin({ wrapId: 'me', vector: base() }, [{ wrapId: 'x', vector: far }], 12)).toBeNull();
  });
  it('picks the closest with a tier and three reasons', () => {
    const near = base();
    near.consistency = 0.5;
    const m = bestTwin({ wrapId: 'me', vector: base() }, [{ wrapId: 'b', vector: near }], 12)!;
    expect(m.wrapId).toBe('b');
    expect(m.tier).toBe('strong');
    expect(m.reasons).toHaveLength(3);
    expect(m.reasons).toContain('You both peak on Mondays.');
  });
});
