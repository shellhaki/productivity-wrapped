import { describe, expect, it } from 'vitest';
import { archetype, computeScore, gradeFor, s } from '@/lib/score';
import { mkGithub, mkStats } from './factories';

const repos = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `r${i}`, value: 0 }));

describe('s(x, k)', () => {
  it('is 0 at 0 and for nonsense input', () => {
    expect(s(0, 1500)).toBe(0);
    expect(s(-5, 1500)).toBe(0);
    expect(s(Number.NaN, 1500)).toBe(0);
  });
  it('is 1 at k and capped above k', () => {
    expect(s(1500, 1500)).toBe(1);
    expect(s(9000, 1500)).toBe(1);
  });
  it('is logarithmic in between', () => {
    expect(s(100, 1500)).toBeCloseTo(Math.log(101) / Math.log(1501), 12);
  });
});

describe('public output score', () => {
  it('needs 10 active days', () => {
    expect(computeScore(mkStats({ activeDays: 9 }))).toEqual({ kind: 'not_enough', activeDays: 9 });
    expect(computeScore(mkStats({ activeDays: 10, github: mkGithub() })).kind).toBe('score');
  });

  it('gives 100 / S when every part is maxed', () => {
    const st = mkStats({
      sources: ['github', 'dev'], activeWeeks: 49, weeksElapsed: 49, posts: 24,
      github: mkGithub({ contributions: 1500, prs: 100, reviews: 50, reposCreated: repos(20) }),
    });
    const r = computeScore(st);
    expect(r.kind === 'score' && [r.score, r.grade, r.maxRaw, r.parts.map((p) => p.id)]).toEqual([100, 'S', 100, ['shipping', 'consistency', 'collaboration', 'creation', 'writing']]);
  });

  it('rescales to 100 over the parts GitHub alone can measure', () => {
    // 35*s(100,1500) + 25*0.5 + 15*0 + 10*s(1,20) = 36.862 of 85 -> 43.37 -> 43, C
    const st = mkStats({ sources: ['github'], activeWeeks: 10, weeksElapsed: 20, github: mkGithub({ contributions: 100, reposCreated: repos(1) }) });
    const r = computeScore(st);
    expect(r.kind === 'score' && [r.score, r.grade, r.maxRaw]).toEqual([43, 'C', 85]);
  });

  it('uses only consistency and writing for a DEV-only user', () => {
    // 25*0.5 + 15*s(6,24) = 21.568 of 40 -> 53.92 -> 54, C
    const r = computeScore(mkStats({ sources: ['dev'], activeWeeks: 10, weeksElapsed: 20, posts: 6 }));
    expect(r.kind === 'score' && [r.score, r.grade, r.parts.map((p) => p.id)]).toEqual([54, 'C', ['consistency', 'writing']]);
  });

  it('counts npm releases toward creation without GitHub', () => {
    const r = computeScore(mkStats({ sources: ['npm'], npm: { releases: 20, downloads: 0, topPackage: null }, activeWeeks: 0, weeksElapsed: 10 }));
    // 25*0 + 10*1 of 35 -> 28.57 -> 29
    expect(r.kind === 'score' && r.score).toBe(29);
  });

  it('shows every input', () => {
    const r = computeScore(mkStats({ sources: ['github'], github: mkGithub({ contributions: 7, prs: 2, reviews: 3 }) }));
    expect(r.kind === 'score' && r.parts.find((p) => p.id === 'collaboration')?.inputs).toBe('2 PRs + 3 reviews');
  });

  it('grades at the exact boundaries', () => {
    expect([85, 84, 70, 69, 55, 54, 40, 39, 0].map((n) => gradeFor(n).grade)).toEqual(['S', 'A', 'A', 'B', 'B', 'C', 'C', 'D', 'D']);
    expect(gradeFor(10).text).toContain('Plenty of good work never shows up here');
  });
});

describe('archetype', () => {
  it('takes the first match in spec order', () => {
    // Marathoner wins even though they also wrote 30 posts
    expect(archetype(mkStats({ activeWeeks: 40, weeksElapsed: 49, posts: 30 })).id).toBe('marathoner');
    expect(archetype(mkStats({ activeWeeks: 39, weeksElapsed: 49, posts: 30 })).id).toBe('writer');
  });
  it('sprinter at a 30% month', () => {
    expect(archetype(mkStats({ bestMonth: { month: 2, count: 30, share: 0.3 } })).id).toBe('sprinter');
  });
  it('collaborator when PRs and reviews are 30% of contributions', () => {
    expect(archetype(mkStats({ github: mkGithub({ contributions: 100, prs: 20, reviews: 10 }) })).id).toBe('collaborator');
    expect(archetype(mkStats({ github: mkGithub({ contributions: 100, prs: 20, reviews: 9 }) })).id).toBe('builder');
  });
  it('launcher, solver, explorer, builder', () => {
    expect(archetype(mkStats({ github: mkGithub({ contributions: 1000, reposCreated: repos(10), releases: 2 }) })).id).toBe('launcher');
    expect(archetype(mkStats({ solves: 100 })).id).toBe('solver');
    const langs = ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => ({ name, share: 1 / 6, isNew: false }));
    expect(archetype(mkStats({ github: mkGithub({ contributions: 1000, languages: langs }) })).id).toBe('explorer');
    expect(archetype(mkStats()).id).toBe('builder');
  });
});
