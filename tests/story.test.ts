import { describe, expect, it } from 'vitest';
import { buildStory } from '@/lib/story';
import { mkGithub, mkStats } from './factories';

const input = () => ({
  name: 'demo',
  stats: mkStats(),
  achievements: [],
  archetype: { id: 'owl', name: 'Night Owl', why: 'ships after midnight' },
  score: { kind: 'not_enough', activeDays: 4 } as const,
  narrative: {
    kind: { text: 'kind year', by: 'template' as const },
    roast: { text: 'roast year', by: 'template' as const },
  },
  twin: false,
  yoy: null,
});

describe('buildStory repo split', () => {
  it('adds a reposplit slide after topProject when several repos have commits', () => {
    const stats = mkStats({
      total: 200,
      github: mkGithub({
        topRepo: { name: 'alpha', value: 120 },
        repoSplit: [
          { name: 'alpha', commits: 120, own: true },
          { name: 'beta', commits: 30, own: false },
        ],
      }),
    });
    const kinds = buildStory({ ...input(), stats }).map((s) => s.kind);
    expect(kinds).toContain('reposplit');
    expect(kinds.indexOf('reposplit')).toBeGreaterThan(kinds.indexOf('topProject'));
  });
  it('skips the reposplit slide with zero or one repo', () => {
    for (const repoSplit of [[], [{ name: 'solo', commits: 9, own: true }]] as const) {
      const stats = mkStats({ total: 200, github: mkGithub({ repoSplit: [...repoSplit] }) });
      expect(buildStory({ ...input(), stats }).map((s) => s.kind)).not.toContain('reposplit');
    }
  });
  it('adds a yoy slide after bestMonth when deltas exist', () => {
    const yoy = { prevTotal: 400, prevActiveDays: 80, prevStreakDays: 9, prevScore: 70, dTotal: 100, dActiveDays: 20, dStreakDays: 3, dScore: 12 };
    const stats = mkStats({ bestMonth: { month: 2, count: 214, share: 0.31 } });
    const kinds = buildStory({ ...input(), stats, yoy }).map((s) => s.kind);
    expect(kinds).toContain('yoy');
    expect(kinds.indexOf('yoy')).toBeGreaterThan(kinds.indexOf('bestMonth'));
  });
  it('skips the yoy slide without deltas', () => {
    expect(buildStory(input()).map((s) => s.kind)).not.toContain('yoy');
  });
});
