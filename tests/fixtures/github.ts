// Shapes follow the GitHub GraphQL and REST responses probed on 2026-12-03, trimmed to a tiny user.
export const findOk = { data: { user: { login: 'octo', name: 'Octo Cat', avatarUrl: 'https://avatars/x', url: 'https://github.com/octo', repositories: { totalCount: 12 } } } };
export const findMissing = { data: { user: null }, errors: [{ type: 'NOT_FOUND', message: "Could not resolve to a User with the login of 'nobody'." }] };

const days = [
  { date: '2025-12-31', contributionCount: 9 }, // outside the year: must be ignored
  { date: '2026-01-05', contributionCount: 3 },
  { date: '2026-01-06', contributionCount: 2 },
  { date: '2026-01-07', contributionCount: 0 },
  { date: '2026-03-10', contributionCount: 5 },
];

export const main = {
  data: {
    user: {
      login: 'octo',
      c: {
        totalCommitContributions: 7, totalIssueContributions: 1, totalPullRequestContributions: 2, totalPullRequestReviewContributions: 1,
        totalRepositoryContributions: 2, restrictedContributionsCount: 0,
        contributionCalendar: { totalContributions: 19, weeks: [{ contributionDays: days }] },
        commitContributionsByRepository: [
          { repository: { nameWithOwner: 'octo/app', url: 'https://github.com/octo/app', owner: { login: 'octo' }, primaryLanguage: { name: 'TypeScript' } }, contributions: { totalCount: 5 } },
          { repository: { nameWithOwner: 'big/lib', url: 'https://github.com/big/lib', owner: { login: 'big' }, primaryLanguage: { name: 'Rust' } }, contributions: { totalCount: 2 } },
        ],
      },
      p: { hasAnyContributions: true, commitContributionsByRepository: [{ repository: { primaryLanguage: { name: 'TypeScript' } } }] },
      repositories: {
        totalCount: 2,
        nodes: [
          { nameWithOwner: 'octo/app', url: 'https://github.com/octo/app', stargazerCount: 40, createdAt: '2026-01-05T10:00:00Z', pushedAt: '2026-11-30T10:00:00Z', primaryLanguage: { name: 'TypeScript' },
            releases: { nodes: [{ name: 'v1', tagName: 'v1.0.0', publishedAt: '2026-03-10T09:00:00Z', url: 'https://github.com/octo/app/releases/v1.0.0', isDraft: false }, { name: null, tagName: 'draft', publishedAt: null, url: 'x', isDraft: true }] } },
          { nameWithOwner: 'octo/old-idea', url: 'https://github.com/octo/old-idea', stargazerCount: 2, createdAt: '2026-02-01T10:00:00Z', pushedAt: '2026-02-02T10:00:00Z', primaryLanguage: null, releases: { nodes: [] } },
        ],
      },
    },
  },
};

const page = (kind: string, nodes: unknown[], hasNextPage = false) => ({
  data: { user: { contributionsCollection: { [kind]: { pageInfo: { hasNextPage, endCursor: hasNextPage ? 'c1' : null }, nodes } } } },
});
export const prs = page('pullRequestContributions', [
  { occurredAt: '2026-01-06T12:00:00Z', pullRequest: { title: 'Fix parser', url: 'https://github.com/big/lib/pull/9', merged: true, repository: { nameWithOwner: 'big/lib', owner: { login: 'big' } } } },
  { occurredAt: '2026-03-10T12:00:00Z', pullRequest: { title: 'Add flag', url: 'https://github.com/octo/app/pull/2', merged: false, repository: { nameWithOwner: 'octo/app', owner: { login: 'octo' } } } },
]);
export const reviews = page('pullRequestReviewContributions', [
  { occurredAt: '2026-01-05T12:00:00Z', pullRequest: { title: 'Docs', url: 'https://github.com/big/lib/pull/8', repository: { nameWithOwner: 'big/lib', owner: { login: 'big' } } } },
]);
export const issues = page('issueContributions', [
  { occurredAt: '2026-01-05T08:00:00Z', issue: { title: 'Crash on start', url: 'https://github.com/big/lib/issues/3', repository: { nameWithOwner: 'big/lib', owner: { login: 'big' } } } },
]);
export const commits = {
  total_count: 1,
  incomplete_results: false,
  items: [{ html_url: 'https://github.com/octo/app/commit/abc', commit: { author: { date: '2026-01-06T01:30:00.000+01:00', name: 'n', email: 'secret@example.com' }, message: 'm' } }],
};
