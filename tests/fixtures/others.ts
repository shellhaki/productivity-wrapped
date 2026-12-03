// Trimmed copies of real responses probed on 2026-12-03.
export const devUser = { type_of: 'user', id: 1, username: 'ben', name: 'Ben H', github_username: 'benh', summary: 'Writes things. pw-abc123', location: 'NY', website_url: 'http://ben.example', profile_image: 'https://img/x.png' };
export const devArticles = [
  { title: 'Meme Monday', url: 'https://dev.to/ben/meme-monday-4f37', published_timestamp: '2026-11-30T13:12:06Z', public_reactions_count: 60, comments_count: 28, tag_list: ['discuss', 'jokes'] },
  { title: 'Old post', url: 'https://dev.to/ben/old', published_timestamp: '2025-06-01T10:00:00Z', public_reactions_count: 99, comments_count: 1, tag_list: [] },
  { title: 'Spring post', url: 'https://dev.to/ben/spring', published_timestamp: '2026-04-02T08:00:00Z', public_reactions_count: 5, comments_count: 0, tag_list: 'webdev, career' },
];

export const mediumXml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>
<title><![CDATA[Stories by Ev Williams on Medium]]></title>
<item><title><![CDATA[Making “Social” Social Again]]></title><link>https://ev.medium.com/making-social-0126fa5c6ce8?source=rss-2</link>
<category><![CDATA[social]]></category><pubDate>Tue, 03 Feb 2026 18:00:00 GMT</pubDate></item>
<item><title><![CDATA[Ten &amp; counting]]></title><link>https://ev.medium.com/ten-1?source=rss</link><pubDate>Fri, 01 Aug 2025 10:00:00 GMT</pubDate></item>
</channel></rss>`;

export const npmSearch = {
  total: 3,
  objects: [
    { package: { name: 'tiny-lib', date: '2026-05-01T00:00:00Z', maintainers: [{ username: 'ana' }] } },
    { package: { name: '@ana/util', date: '2026-02-01T00:00:00Z', maintainers: [{ username: 'ana' }, { username: 'bo' }] } },
    { package: { name: 'stale', date: '2020-01-01T00:00:00Z', maintainers: [{ username: 'ana' }] } },
    { package: { name: 'not-hers', date: '2026-01-01T00:00:00Z', maintainers: [{ username: 'anabel' }] } },
  ],
};
export const packTiny = { time: { created: '2025-01-01T00:00:00Z', modified: '2026-05-01T00:00:00Z', '1.0.0': '2025-01-01T00:00:00Z', '1.1.0': '2026-03-01T00:00:00Z', '1.2.0': '2026-05-01T00:00:00Z' } };
export const packUtil = { time: { created: '2026-02-01T00:00:00Z', modified: '2026-02-01T00:00:00Z', '0.1.0': '2026-02-01T00:00:00Z' } };

export const hnUser = { about: 'Bug fixer.', karma: 157316, username: 'pg' };
export const hnHits = {
  nbHits: 3, nbPages: 1,
  hits: [
    { objectID: '3', created_at: '2026-06-02T22:03:23Z', created_at_i: 1780437803, _tags: ['comment', 'author_pg', 'story_1'], title: null, story_title: 'A story', points: null },
    { objectID: '2', created_at: '2026-05-01T10:00:00Z', created_at_i: 1777629600, _tags: ['story', 'author_pg'], title: 'Show HN: thing', story_title: null, points: 120 },
    { objectID: '1', created_at: '2026-01-02T10:00:00Z', created_at_i: 1767348000, _tags: ['poll', 'author_pg'], title: 'Poll', points: 3 },
  ],
};

export const cfInfo = { status: 'OK', result: [{ handle: 'tourist', rating: 3408, maxRating: 4009, rank: 'legendary grandmaster', country: 'Belarus', city: 'Gomel' }] };
export const cfMissing = { status: 'FAILED', comment: 'handles: User with handle nobody not found' };
const sub = (id: number, t: number, verdict: string, contestId: number, index: string, name: string) => ({ id, contestId, creationTimeSeconds: t, verdict, problem: { contestId, index, name, rating: 1500 } });
export const cfStatus = {
  status: 'OK',
  result: [
    sub(1, 1767400000, 'OK', 100, 'A', 'Alpha'), // 2026-01-03, new solve
    sub(2, 1767500000, 'OK', 100, 'A', 'Alpha'), // same problem again: counted once
    sub(3, 1767600000, 'WRONG_ANSWER', 100, 'B', 'Beta'),
    sub(4, 1767700000, 'OK', 200, 'C', 'Gamma'), // solved before the year too: not new
    sub(5, 1700000000, 'OK', 200, 'C', 'Gamma'), // 2023
  ],
};

export const lcOk = {
  data: {
    matchedUser: { username: 'lee215', submitStatsGlobal: { acSubmissionNum: [{ difficulty: 'All', count: 709 }] } },
    recentAcSubmissionList: [
      { title: 'Two Sum', titleSlug: 'two-sum', timestamp: '1780000000' },
      { title: 'Two Sum', titleSlug: 'two-sum', timestamp: '1780000100' },
      { title: 'Old', titleSlug: 'old', timestamp: '1700000000' },
    ],
  },
};
