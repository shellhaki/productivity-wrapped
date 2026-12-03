import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SourceError } from '@/lib/errors';
import { codeforces } from '@/lib/sources/codeforces';
import { dev, devProof } from '@/lib/sources/dev';
import { github } from '@/lib/sources/github';
import { hn } from '@/lib/sources/hn';
import { leetcode } from '@/lib/sources/leetcode';
import { medium, parseFeed } from '@/lib/sources/medium';
import { npm } from '@/lib/sources/npm';
import { cleanHandle, linksTo } from '@/lib/sources';
import * as gh from './fixtures/github';
import * as fx from './fixtures/others';
import { gqlBody, mockFetch } from './helpers';

const FROM = new Date('2026-01-01T00:00:00Z');
const TO = new Date('2026-12-03T12:00:00Z');

beforeEach(() => {
  vi.stubEnv('GITHUB_TOKEN', 'test-token');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('github', () => {
  const ghRoutes = [
    { match: (u: string, i?: RequestInit) => u.includes('/graphql') && gqlBody(i).includes('pullRequestContributions(first'), json: gh.prs },
    { match: (u: string, i?: RequestInit) => u.includes('/graphql') && gqlBody(i).includes('pullRequestReviewContributions(first'), json: gh.reviews },
    { match: (u: string, i?: RequestInit) => u.includes('/graphql') && gqlBody(i).includes('issueContributions(first'), json: gh.issues },
    { match: (u: string, i?: RequestInit) => u.includes('/graphql') && gqlBody(i).includes('contributionCalendar'), json: gh.main },
    { match: (u: string) => u.includes('/search/commits'), json: gh.commits },
  ];

  it('finds a user and reports public repos only', async () => {
    mockFetch([{ match: (u) => u.includes('/graphql'), json: gh.findOk }]);
    expect(await github.find('octo')).toEqual({ source: 'github', handle: 'octo', displayName: 'Octo Cat', avatarUrl: 'https://avatars/x', url: 'https://github.com/octo', summary: '12 public repos' });
  });

  it('returns null for a login that does not exist', async () => {
    mockFetch([{ match: (u) => u.includes('/graphql'), json: gh.findMissing }]);
    expect(await github.find('nobody')).toBeNull();
  });

  it('sums only calendar days inside the year, matching the profile figure for the range', async () => {
    mockFetch(ghRoutes);
    const r = await github.fetchYear('octo', FROM, TO);
    // 3 + 2 + 5; the 2025-12-31 day and the zero day are excluded
    expect(r.totals?.contributions).toBe(10);
    const days = r.activities.filter((a) => a.type === 'contribution' && !a.tags?.includes('detail'));
    expect(days.map((d) => [d.at, d.count])).toEqual([['2026-01-05', 3], ['2026-01-06', 2], ['2026-03-10', 5]]);
  });

  it('tags PRs, reviews and issues as details with merged and external flags', async () => {
    mockFetch(ghRoutes);
    const r = await github.fetchYear('octo', FROM, TO);
    const prs = r.activities.filter((a) => a.type === 'pr');
    expect(prs.map((p) => p.tags)).toEqual([['detail', 'external', 'merged'], ['detail', 'own', 'unmerged']]);
    expect(r.activities.filter((a) => a.type === 'review')).toHaveLength(1);
    expect(r.activities.filter((a) => a.type === 'issue')).toHaveLength(1);
  });

  it('marks new repos, quiet ones, published releases, stars and last year languages', async () => {
    mockFetch(ghRoutes);
    const r = await github.fetchYear('octo', FROM, TO);
    const created = r.activities.filter((a) => a.type === 'repo' && a.tags?.includes('created'));
    expect(created.map((c) => [c.title, c.tags?.includes('quiet')])).toEqual([['octo/app', false], ['octo/old-idea', true]]);
    expect(r.activities.filter((a) => a.type === 'release').map((a) => a.title)).toEqual(['octo/app v1']);
    expect(r.totals?.stars).toBe(42);
    expect(r.prevLanguages).toEqual(['TypeScript']);
    expect(r.coverage).toBe('full');
  });

  it('keeps commit times but never commit messages or emails', async () => {
    mockFetch(ghRoutes);
    const r = await github.fetchYear('octo', FROM, TO);
    const t = r.activities.filter((a) => a.tags?.includes('commit-time'));
    expect(t).toEqual([{ source: 'github', type: 'contribution', at: '2026-01-06T01:30:00.000+01:00', url: 'https://github.com/octo/app/commit/abc', count: 1, tags: ['detail', 'commit-time'] }]);
    expect(JSON.stringify(r)).not.toContain('secret@example.com');
  });

  it('skips commit times and says so when commit search fails', async () => {
    mockFetch([...ghRoutes.slice(0, 4), { match: (u: string) => u.includes('/search/commits'), status: 500, json: {} }]);
    const r = await github.fetchYear('octo', FROM, TO);
    expect(r.activities.some((a) => a.tags?.includes('commit-time'))).toBe(false);
    expect(r.coverage).toBe('partial');
    expect(r.note).toContain('late-night slide is skipped');
  });

  it('turns a rate limit into a rate_limited error', async () => {
    mockFetch([{ match: () => true, status: 403, json: { message: 'API rate limit exceeded' }, headers: { 'x-ratelimit-remaining': '0' } }]);
    await expect(github.fetchYear('octo', FROM, TO)).rejects.toMatchObject({ kind: 'rate_limited' });
  });

  it('turns an outage into an unavailable error', async () => {
    mockFetch([{ match: () => true, status: 502, text: 'bad gateway' }]);
    const err = await github.fetchYear('octo', FROM, TO).catch((e) => e);
    expect(err).toBeInstanceOf(SourceError);
    expect(err.kind).toBe('unavailable');
  });
});

describe('dev', () => {
  it('finds a user without keeping location', async () => {
    mockFetch([{ match: (u) => u.includes('/users/by_username'), json: fx.devUser }]);
    const p = await dev.find('ben');
    expect(p).toEqual({ source: 'dev', handle: 'ben', displayName: 'Ben H', avatarUrl: 'https://img/x.png', url: 'https://dev.to/ben', summary: 'DEV writer' });
    expect(JSON.stringify(p)).not.toContain('NY');
  });
  it('returns null on 404', async () => {
    mockFetch([{ match: () => true, status: 404, json: { error: 'not found' } }]);
    expect(await dev.find('zzz')).toBeNull();
  });
  it('keeps only posts from the year, with reactions and both tag formats', async () => {
    mockFetch([{ match: (u) => u.includes('/api/articles'), json: fx.devArticles }]);
    const r = await dev.fetchYear('ben', FROM, TO);
    expect(r.activities.map((a) => [a.title, a.metrics?.reactions, a.tags])).toEqual([
      ['Meme Monday', 60, ['discuss', 'jokes']],
      ['Spring post', 5, ['webdev', 'career']],
    ]);
    expect(r.coverage).toBe('full');
  });
  it('maps 429 to rate_limited', async () => {
    mockFetch([{ match: () => true, status: 429, json: {} }]);
    await expect(dev.fetchYear('ben', FROM, TO)).rejects.toMatchObject({ kind: 'rate_limited' });
  });
  it('proof reads the bio and links', async () => {
    mockFetch([{ match: (u) => u.includes('/users/by_username'), json: fx.devUser }]);
    expect(await devProof('ben')).toEqual({ bio: 'Writes things. pw-abc123', links: ['http://ben.example', 'https://github.com/benh'] });
  });
});

describe('medium', () => {
  it('parses the feed, decoding CDATA and entities', () => {
    const f = parseFeed(fx.mediumXml);
    expect(f.author).toBe('Ev Williams');
    expect(f.items.map((i) => i.title)).toEqual(['Making “Social” Social Again', 'Ten & counting']);
  });
  it('is always partial and says "at least"', async () => {
    mockFetch([{ match: (u) => u.includes('medium.com/feed/@ev'), text: fx.mediumXml }]);
    const r = await medium.fetchYear('ev', FROM, TO);
    expect(r.activities.map((a) => [a.title, a.url])).toEqual([['Making “Social” Social Again', 'https://ev.medium.com/making-social-0126fa5c6ce8']]);
    expect(r.coverage).toBe('partial');
    expect(r.note).toBe('Medium shares only its latest stories, so this is at least 1.');
  });
  it('returns null for an unknown writer', async () => {
    mockFetch([{ match: () => true, status: 404, text: 'nope' }]);
    expect(await medium.find('nobody')).toBeNull();
  });
});

describe('npm', () => {
  const routes = [
    { match: (u: string) => u.includes('/-/v1/search'), json: fx.npmSearch },
    { match: (u: string) => u.endsWith('registry.npmjs.org/tiny-lib'), json: fx.packTiny },
    { match: (u: string) => u.endsWith('registry.npmjs.org/@ana%2Futil'), json: fx.packUtil },
    { match: (u: string) => u.includes('/downloads/point/') && u.endsWith('/tiny-lib'), json: { downloads: 1000 } },
    { match: (u: string) => u.includes('/downloads/point/') && u.endsWith('/@ana/util'), json: { downloads: 50 } },
  ];
  it('finds a maintainer by exact username only', async () => {
    mockFetch(routes);
    expect((await npm.find('ana'))?.summary).toBe('maintains 3 packages');
  });
  it('counts releases in the year and downloads, skipping stale packages', async () => {
    const m = mockFetch(routes);
    const r = await npm.fetchYear('ana', FROM, TO);
    expect(r.activities.filter((a) => a.type === 'release').map((a) => a.title).sort()).toEqual(['@ana/util@0.1.0', 'tiny-lib@1.1.0', 'tiny-lib@1.2.0']);
    expect(r.totals?.downloads).toBe(1050);
    expect(m.calls.some((c) => c.endsWith('/stale'))).toBe(false);
  });
});

describe('hacker news', () => {
  it('finds a user', async () => {
    mockFetch([{ match: (u) => u.includes('/users/pg'), json: fx.hnUser }]);
    expect(await hn.find('pg')).toEqual({ source: 'hn', handle: 'pg', url: 'https://news.ycombinator.com/user?id=pg', summary: '157316 karma' });
  });
  it('confirms a missing user with the official API when Algolia answers 500', async () => {
    mockFetch([
      { match: (u) => u.includes('hn.algolia.com'), status: 500, json: {} },
      { match: (u) => u.includes('firebaseio.com'), json: null },
    ]);
    expect(await hn.find('nobody_x')).toBeNull();
  });
  it('maps stories to posts with points, comments to comments, and ignores polls', async () => {
    mockFetch([{ match: (u) => u.includes('search_by_date'), json: fx.hnHits }]);
    const r = await hn.fetchYear('pg', FROM, TO);
    expect(r.activities.map((a) => [a.type, a.metrics?.points ?? null])).toEqual([['comment', null], ['post', 120]]);
    expect(r.coverage).toBe('full');
  });
});

describe('codeforces', () => {
  it('returns null when the handle is not found', async () => {
    mockFetch([{ match: () => true, status: 400, json: fx.cfMissing }]);
    expect(await codeforces.find('nobody')).toBeNull();
  });
  it('finds a user without city or country', async () => {
    mockFetch([{ match: (u) => u.includes('user.info'), json: fx.cfInfo }]);
    const p = await codeforces.find('tourist');
    expect(p?.summary).toBe('rated 3408 (legendary grandmaster)');
    expect(JSON.stringify(p)).not.toMatch(/Gomel|Belarus/);
  });
  it('counts each new problem once and skips ones solved in earlier years', async () => {
    mockFetch([
      { match: (u) => u.includes('user.info'), json: fx.cfInfo },
      { match: (u) => u.includes('user.status'), json: fx.cfStatus },
    ]);
    const r = await codeforces.fetchYear('tourist', FROM, TO);
    expect(r.activities.map((a) => [a.title, a.url])).toEqual([['Alpha', 'https://codeforces.com/contest/100/submission/1']]);
    expect(r.totals?.rating).toBe(3408);
  });
});

describe('leetcode', () => {
  it('does nothing when the flag is off', async () => {
    const m = mockFetch([]);
    vi.stubEnv('ENABLE_LEETCODE', '0');
    expect(await leetcode.find('lee215')).toBeNull();
    expect(m.calls).toEqual([]);
  });
  it('dedupes recent solves in the year and marks partial', async () => {
    vi.stubEnv('ENABLE_LEETCODE', '1');
    mockFetch([{ match: (u) => u.includes('leetcode.com/graphql'), json: fx.lcOk }]);
    const r = await leetcode.fetchYear('lee215', FROM, TO);
    expect(r.activities.map((a) => a.title)).toEqual(['Two Sum']);
    expect(r.coverage).toBe('partial');
  });
  it('fails silently', async () => {
    vi.stubEnv('ENABLE_LEETCODE', '1');
    mockFetch([{ match: () => true, status: 500, text: 'down' }]);
    expect(await leetcode.find('x')).toBeNull();
    expect((await leetcode.fetchYear('x', FROM, TO)).activities).toEqual([]);
  });
});

describe('handles and links', () => {
  it('normalises and validates per site', () => {
    expect(cleanHandle('github', ' @Octo-Cat ')).toBe('Octo-Cat');
    expect(cleanHandle('github', 'bad--name')).toBeNull();
    expect(cleanHandle('npm', '~Ana')).toBe('ana');
    expect(cleanHandle('dev', 'has space')).toBeNull();
    expect(cleanHandle('github', 42)).toBeNull();
  });
  it('matches profile links exactly, not prefixes', () => {
    expect(linksTo('dev', 'ben', ['https://dev.to/ben'])).toBe(true);
    expect(linksTo('dev', 'ben', ['https://dev.to/benny'])).toBe(false);
    expect(linksTo('medium', 'ev', ['https://ev.medium.com/'])).toBe(true);
    expect(linksTo('hn', 'pg', ['https://news.ycombinator.com/user?id=pg'])).toBe(true);
  });
});
