import { z } from 'zod';
import { SourceError } from '../errors';
import { fetchJson } from '../http';
import type { Activity, FetchResult, Profile, SourceAdapter } from '../types';

const LABEL = 'GitHub';
const GQL = 'https://api.github.com/graphql';
const MAX_PAGES = 5;
const QUIET_DAYS = 90;

function token(): string {
  const t = process.env.GITHUB_TOKEN;
  if (!t) throw new SourceError('unavailable', 'GitHub is not configured on this server (GITHUB_TOKEN missing).');
  return t;
}

const gqlEnvelope = z.object({
  data: z.unknown().optional(),
  errors: z.array(z.object({ type: z.string().optional(), message: z.string() })).optional(),
});

async function gql<T>(query: string, variables: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
  const env = await fetchJson(GQL, gqlEnvelope, {
    label: LABEL,
    timeoutMs: 20_000,
    init: {
      method: 'POST',
      headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    },
  });
  if (!env) throw new SourceError('unavailable', 'GitHub sent an empty response.');
  if (env.errors?.some((e) => e.type === 'RATE_LIMITED')) {
    throw new SourceError('rate_limited', 'GitHub rate limit hit. Try again in a few minutes.');
  }
  const parsed = schema.safeParse(env.data);
  if (!parsed.success) {
    if (env.errors?.length) throw new SourceError('unavailable', 'GitHub could not answer this query right now.');
    throw new SourceError('unavailable', 'GitHub changed its response format.');
  }
  return parsed.data;
}

const lang = z.object({ name: z.string() }).nullable();
const repoRef = z.object({ nameWithOwner: z.string(), owner: z.object({ login: z.string() }) });

const findSchema = z.object({
  user: z
    .object({
      login: z.string(),
      name: z.string().nullable(),
      avatarUrl: z.string(),
      url: z.string(),
      repositories: z.object({ totalCount: z.number() }),
    })
    .nullable(),
});

const mainSchema = z.object({
  user: z
    .object({
      login: z.string(),
      c: z.object({
        totalCommitContributions: z.number(),
        totalIssueContributions: z.number(),
        totalPullRequestContributions: z.number(),
        totalPullRequestReviewContributions: z.number(),
        totalRepositoryContributions: z.number(),
        restrictedContributionsCount: z.number(),
        contributionCalendar: z.object({
          totalContributions: z.number(),
          weeks: z.array(z.object({ contributionDays: z.array(z.object({ date: z.string(), contributionCount: z.number() })) })),
        }),
        commitContributionsByRepository: z.array(
          z.object({
            repository: z.object({ nameWithOwner: z.string(), url: z.string(), owner: z.object({ login: z.string() }), primaryLanguage: lang }),
            contributions: z.object({ totalCount: z.number() }),
          }),
        ),
      }),
      p: z.object({
        hasAnyContributions: z.boolean(),
        commitContributionsByRepository: z.array(z.object({ repository: z.object({ primaryLanguage: lang }) })),
      }),
      repositories: z.object({
        totalCount: z.number(),
        nodes: z.array(
          z.object({
            nameWithOwner: z.string(),
            url: z.string(),
            stargazerCount: z.number(),
            createdAt: z.string(),
            pushedAt: z.string().nullable(),
            primaryLanguage: lang,
            releases: z.object({
              nodes: z.array(z.object({ name: z.string().nullable(), tagName: z.string(), publishedAt: z.string().nullable(), url: z.string(), isDraft: z.boolean() })),
            }),
          }),
        ),
      }),
    })
    .nullable(),
});

const MAIN = `query($login:String!,$from:DateTime!,$to:DateTime!,$pfrom:DateTime!,$pto:DateTime!){
 user(login:$login){
  login
  c: contributionsCollection(from:$from,to:$to){
   totalCommitContributions totalIssueContributions totalPullRequestContributions
   totalPullRequestReviewContributions totalRepositoryContributions restrictedContributionsCount
   contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
   commitContributionsByRepository(maxRepositories:100){
    repository{ nameWithOwner url owner{login} primaryLanguage{name} } contributions{ totalCount } }
  }
  p: contributionsCollection(from:$pfrom,to:$pto){
   hasAnyContributions commitContributionsByRepository(maxRepositories:100){ repository{ primaryLanguage{name} } } }
  repositories(first:100, ownerAffiliations:[OWNER], privacy:PUBLIC, isFork:false, orderBy:{field:CREATED_AT,direction:DESC}){
   totalCount
   nodes{ nameWithOwner url stargazerCount createdAt pushedAt primaryLanguage{name}
    releases(first:30, orderBy:{field:CREATED_AT,direction:DESC}){ nodes{ name tagName publishedAt url isDraft } } }
  }
 }
}`;

type Kind = 'pullRequestContributions' | 'pullRequestReviewContributions' | 'issueContributions';
const FIELDS: Record<Kind, string> = {
  pullRequestContributions: 'occurredAt pullRequest{ title url merged repository{ nameWithOwner owner{login} } }',
  pullRequestReviewContributions: 'occurredAt pullRequest{ title url repository{ nameWithOwner owner{login} } }',
  issueContributions: 'occurredAt issue{ title url repository{ nameWithOwner owner{login} } }',
};
const item = z.object({ title: z.string(), url: z.string(), merged: z.boolean().optional(), repository: repoRef });
const node = z.object({ occurredAt: z.string(), pullRequest: item.optional(), issue: item.optional() });
const connSchema = z.object({ pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() }), nodes: z.array(node) });
type Conn = z.infer<typeof connSchema>;
function pageSchema(kind: Kind): z.ZodType<Conn> {
  return z
    .object({ user: z.object({ contributionsCollection: z.object({ [kind]: connSchema }) }) })
    .transform((d) => (d.user.contributionsCollection as Record<string, Conn>)[kind]);
}

async function listAll(kind: Kind, login: string, from: Date, to: Date) {
  const query = `query($login:String!,$from:DateTime!,$to:DateTime!,$after:String){ user(login:$login){ contributionsCollection(from:$from,to:$to){
    ${kind}(first:100, after:$after){ pageInfo{ hasNextPage endCursor } nodes{ ${FIELDS[kind]} } } } } }`;
  const schema = pageSchema(kind);
  const nodes: z.infer<typeof node>[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const conn: Conn = await gql(query, { login, from: from.toISOString(), to: to.toISOString(), after }, schema);
    nodes.push(...conn.nodes);
    if (!conn.pageInfo.hasNextPage) return { nodes, complete: true };
    after = conn.pageInfo.endCursor;
  }
  return { nodes, complete: false };
}

const commitSearch = z.object({
  total_count: z.number(),
  items: z.array(z.object({ html_url: z.string(), commit: z.object({ author: z.object({ date: z.string() }).nullable() }) })),
});

/** Best effort: commit times for the late-night slide. Returns null when unavailable. */
async function commitTimes(login: string, from: Date, to: Date): Promise<Activity[] | null> {
  const out: Activity[] = [];
  const range = `${from.toISOString().slice(0, 10)}..${to.toISOString().slice(0, 10)}`;
  try {
    for (let page = 1; page <= 3; page++) {
      const q = encodeURIComponent(`author:${login} author-date:${range}`);
      const data = await fetchJson(`https://api.github.com/search/commits?q=${q}&sort=author-date&order=desc&per_page=100&page=${page}`, commitSearch, {
        label: LABEL,
        init: { headers: { authorization: `Bearer ${token()}`, accept: 'application/vnd.github+json' } },
      });
      if (!data) break;
      for (const it of data.items) {
        if (!it.commit.author) continue;
        // Only the time and a link are kept: never the message, name or email.
        out.push({ source: 'github', type: 'contribution', at: it.commit.author.date, url: it.html_url, count: 1, tags: ['detail', 'commit-time'] });
      }
      if (data.items.length < 100) break;
    }
    return out;
  } catch {
    return out.length ? out : null;
  }
}

function langTag(l: { name: string } | null): string[] {
  return l ? [`lang:${l.name}`] : [];
}

export const github: SourceAdapter = {
  id: 'github',
  label: 'GitHub',
  world: 'code',
  noun: 'GitHub user',
  handlePattern: /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/,
  normalize: (h) => h.trim().replace(/^@/, ''),
  profileUrl: (h) => `https://github.com/${h}`,

  async find(handle): Promise<Profile | null> {
    const data = await gql(
      `query($login:String!){ user(login:$login){ login name avatarUrl url repositories(privacy:PUBLIC, ownerAffiliations:[OWNER]){ totalCount } } }`,
      { login: handle },
      findSchema,
    ).catch((e: unknown) => {
      // GraphQL answers an unknown login with data.user = null plus a NOT_FOUND error.
      if (e instanceof SourceError && e.kind === 'unavailable') return { user: null, failed: e };
      throw e;
    });
    if ('failed' in data && data.failed) {
      // Distinguish "no such user" from a real failure with the REST endpoint.
      const rest = await fetchJson(`https://api.github.com/users/${encodeURIComponent(handle)}`, z.object({ login: z.string(), type: z.string() }), {
        label: LABEL,
        allow404: true,
        init: { headers: { authorization: `Bearer ${token()}` } },
      });
      if (!rest || rest.type !== 'User') return null;
      throw data.failed;
    }
    const u = data.user;
    if (!u) return null;
    return {
      source: 'github',
      handle: u.login,
      displayName: u.name ?? undefined,
      avatarUrl: u.avatarUrl,
      url: u.url,
      summary: `${u.repositories.totalCount} public repos`,
    };
  },

  async fetchYear(handle, from, to): Promise<FetchResult> {
    const prevFrom = new Date(Date.UTC(from.getUTCFullYear() - 1, 0, 1));
    const prevTo = new Date(from.getTime() - 1000);
    const main = await gql(MAIN, { login: handle, from: from.toISOString(), to: to.toISOString(), pfrom: prevFrom.toISOString(), pto: prevTo.toISOString() }, mainSchema);
    const u = main.user;
    if (!u) throw new SourceError('not_found', `No GitHub user called ${handle}.`);
    const login = u.login.toLowerCase();
    const [prs, reviews, issues, times] = await Promise.all([
      listAll('pullRequestContributions', u.login, from, to),
      listAll('pullRequestReviewContributions', u.login, from, to),
      listAll('issueContributions', u.login, from, to),
      commitTimes(u.login, from, to),
    ]);

    const acts: Activity[] = [];
    const fromDay = from.toISOString().slice(0, 10);
    const toDay = to.toISOString().slice(0, 10);
    let calendarTotal = 0;
    for (const w of u.c.contributionCalendar.weeks) {
      for (const d of w.contributionDays) {
        if (d.contributionCount <= 0 || d.date < fromDay || d.date > toDay) continue;
        calendarTotal += d.contributionCount;
        acts.push({ source: 'github', type: 'contribution', at: d.date, count: d.contributionCount, url: `https://github.com/${u.login}?tab=overview&from=${d.date}&to=${d.date}` });
      }
    }
    for (const r of u.c.commitContributionsByRepository) {
      const own = r.repository.owner.login.toLowerCase() === login;
      acts.push({
        source: 'github', type: 'repo', at: toDay, title: r.repository.nameWithOwner, url: r.repository.url, count: 0,
        metrics: { commits: r.contributions.totalCount },
        tags: ['detail', 'commits', own ? 'own' : 'external', ...langTag(r.repository.primaryLanguage)],
      });
    }
    const pushPR = (type: 'pr' | 'review' | 'issue', n: z.infer<typeof node>) => {
      const it = n.pullRequest ?? n.issue;
      if (!it) return;
      const own = it.repository.owner.login.toLowerCase() === login;
      const tags = ['detail', own ? 'own' : 'external'];
      if (type === 'pr') tags.push(it.merged ? 'merged' : 'unmerged');
      acts.push({ source: 'github', type, at: n.occurredAt, title: `${it.repository.nameWithOwner}: ${it.title}`, url: it.url, count: 0, tags });
    };
    prs.nodes.forEach((n) => pushPR('pr', n));
    reviews.nodes.forEach((n) => pushPR('review', n));
    issues.nodes.forEach((n) => pushPR('issue', n));

    let stars = 0;
    const nowMs = to.getTime();
    for (const r of u.repositories.nodes) {
      stars += r.stargazerCount;
      const created = new Date(r.createdAt);
      if (created >= from && created <= to) {
        const pushed = r.pushedAt ? new Date(r.pushedAt).getTime() : created.getTime();
        const quietDays = Math.floor((nowMs - pushed) / 86_400_000);
        acts.push({
          source: 'github', type: 'repo', at: r.createdAt, title: r.nameWithOwner, url: r.url, count: 0,
          metrics: { stars: r.stargazerCount, quietDays },
          tags: ['detail', 'created', ...(quietDays >= QUIET_DAYS ? ['quiet'] : []), ...langTag(r.primaryLanguage)],
        });
      }
      for (const rel of r.releases.nodes) {
        if (rel.isDraft || !rel.publishedAt) continue;
        const at = new Date(rel.publishedAt);
        if (at < from || at > to) continue;
        acts.push({ source: 'github', type: 'release', at: rel.publishedAt, title: `${r.nameWithOwner} ${rel.name || rel.tagName}`, url: rel.url, count: 0, tags: ['detail'] });
      }
    }
    if (times) acts.push(...times);

    const prevLangs = new Set(u.p.commitContributionsByRepository.map((r) => r.repository.primaryLanguage?.name).filter((x): x is string => !!x));
    const notes: string[] = [];
    if (!prs.complete || !reviews.complete || !issues.complete) notes.push('Very busy year: PR, review and issue lists show the first 500 of each; totals are exact.');
    if (u.repositories.totalCount > 100) notes.push('Stars count your 100 newest public repos.');
    if (!times) notes.push('Commit times were not available, so the late-night slide is skipped.');

    return {
      activities: acts,
      coverage: notes.length ? 'partial' : 'full',
      note: notes.join(' ') || undefined,
      totals: {
        contributions: calendarTotal,
        commits: u.c.totalCommitContributions,
        prs: u.c.totalPullRequestContributions,
        reviews: u.c.totalPullRequestReviewContributions,
        issues: u.c.totalIssueContributions,
        restricted: u.c.restrictedContributionsCount,
        stars,
        prevYearHasData: u.p.hasAnyContributions ? 1 : 0,
      },
      prevLanguages: u.p.hasAnyContributions ? [...prevLangs] : undefined,
    };
  },
};

/** Fresh (uncached) bio and links, for claims and link checks. */
export async function githubProof(handle: string): Promise<{ bio: string; links: string[] } | null> {
  const data = await gql(
    `query($login:String!){ user(login:$login){ bio websiteUrl socialAccounts(first:10){ nodes{ url } } } }`,
    { login: handle },
    z.object({
      user: z.object({ bio: z.string().nullable(), websiteUrl: z.string().nullable(), socialAccounts: z.object({ nodes: z.array(z.object({ url: z.string() })) }) }).nullable(),
    }),
  );
  if (!data.user) return null;
  const bio = data.user.bio ?? '';
  const links = [data.user.websiteUrl ?? '', ...data.user.socialAccounts.nodes.map((n) => n.url), ...(bio.match(/https?:\/\/\S+/g) ?? [])].filter(Boolean);
  return { bio, links };
}
