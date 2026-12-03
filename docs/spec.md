# Productivity Wrapped: one-shot build spec

## Instruction to the agent
Build the whole app below in one pass. No phases, no stubs, no "coming soon", no mock data in the running app.
Finish only when `pnpm build` and `pnpm test` pass and every item in "Done when" is true.
If a source's API behaves differently from this spec, check its current docs, adapt the adapter, and note it in README.

## Product
Type your internet alias. The app pulls public data for 1 January 2026 to now and returns:
1. A tap-through Wrapped story
2. What you achieved this year
3. A productivity rating, with the maths shown
4. A productivity twin, if a good one exists
5. Secondary: single-app wraps for platforms that have public data

No account connection and no uploads.

## Stack
- One Next.js app (App Router, TypeScript, strict), Tailwind CSS, Motion for transitions
- Postgres (Neon) with raw SQL; one `schema.sql`
- Route handlers for the API; `next/og` for share images
- zod for validating every external response; Vitest for tests
- Deploy on Vercel
- Env: `DATABASE_URL`, `GITHUB_TOKEN` (server only), `APP_URL`, optional `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`
- The app must work fully with no LLM key (template narratives)

## Routes
| Route | Purpose |
|---|---|
| `/` | One big input: "What's your internet alias?" |
| `/find/[alias]` | Profiles found per source; user ticks "this is me", can change a handle per source, picks time zone |
| `/w/[id]` | Story player |
| `/w/[id]/summary` | Achievements, rating breakdown, twin, share |
| `/claim/[id]` | Prove ownership |
| `/apps`, `/apps/[source]/[handle]` | Single-app wraps |
| `/privacy`, `/remove` | What is collected; delete or block a handle |

API: `POST /api/lookup`, `POST /api/wrap`, `GET /api/wrap/[id]` (progress per source), `POST /api/claim/start`, `POST /api/claim/verify`, `POST /api/twin/join`, `GET /api/twin/[id]`, `GET /api/og/[id]`, `POST /api/remove`.

The client calls each source separately so one slow or broken source never blocks the rest and no request runs long.

## Structure
```
app/            routes above
lib/sources/    one file per source implementing SourceAdapter
lib/metrics.ts  pure functions
lib/score.ts    rating
lib/twin.ts     similarity
lib/story.ts    builds slides from stats
lib/narrate.ts  templates + optional LLM
lib/db.ts       raw SQL
components/     story player, heatmap, cards
tests/          fixtures + unit tests
```

```ts
type Activity = { source: string; type: 'contribution'|'repo'|'pr'|'review'|'issue'|'release'|'post'|'comment'|'solve';
  at: string; title?: string; url?: string; count: number; metrics?: Record<string, number>; tags?: string[] };
interface SourceAdapter {
  id: string;
  find(handle: string): Promise<Profile | null>;
  fetchYear(handle: string, from: Date, to: Date): Promise<{ activities: Activity[]; coverage: 'full'|'partial'; note?: string }>;
}
```

## Sources
| Source | How | Notes |
|---|---|---|
| GitHub (main) | GraphQL `user(login).contributionsCollection(from,to)`: calendar, commits by repo, PRs, reviews, issues; plus public repos, stars, languages | Server token. Public data only |
| GitHub commit times | REST commit search by author | Best effort, for the late-night slide; skip slide if unavailable |
| DEV | `https://dev.to/api/articles?username=` | Queue and cache; rate limited |
| Medium | `https://medium.com/feed/@handle` | Latest items only: mark partial, say "at least" |
| npm | `registry.npmjs.org/-/v1/search?text=maintainer:` and `api.npmjs.org/downloads/point/` | Packages, releases this year, downloads |
| Hacker News | `hn.algolia.com/api/v1/search_by_date?tags=author_` | Stories, comments, points |
| Codeforces | `user.info`, `user.status` | Solves, rating |
| LeetCode | `leetcode.com/graphql` | Unofficial; behind a flag; fail silently |

Excluded: Hashnode (API now paid), X (paid per read), Instagram, TikTok, LinkedIn, Reddit, Spotify. No scraping of HTML pages, no search-engine digging, no guessing a person's other accounts.

Cache each source response for 6 hours.

## Identity and safety (required)
Anyone can type anyone's alias, so:
- The same alias on two sites may be two people. Nothing is merged until the user ticks it.
- Unclaimed results are private to that browser session (signed cookie), `noindex`, and deleted after 24 hours.
- Public link, public share page, rating shown to others, and twin pool require a claim: put a one-time code in the GitHub or DEV profile bio, then verify. Each source added to a public profile must be claimed or linked from a claimed profile.
- Never collect or display email, phone, location, employer or follower lists.
- Twin pool: claimed, opted in, confirms 18+. Never match someone who did not join.
- `/remove` lets a verified owner delete data and block lookups of that handle.
- Rate limit lookups per IP.

## Achievements
Computed from data, each with an evidence link: biggest day, longest streak, best month, most active repo, repos started, PRs merged, first contribution to someone else's repo, top starred new repo, languages used (note new ones only if earlier data proves it), releases and downloads, posts and top post, problems solved. Show only what was earned.

## Productivity rating
Title it "Public output score". State on screen: private and offline work is invisible, and activity is not the same as value.

`s(x,k) = min(1, ln(1+x) / ln(1+k))`

| Part | Points | Value |
|---|---|---|
| Shipping | 35 | s(contributions, 1500) |
| Consistency | 25 | active weeks / weeks elapsed |
| Collaboration | 15 | s(PRs + reviews, 150) |
| Creation | 10 | s(new repos + package releases, 20) |
| Writing and problem solving | 15 | s(posts + solves/10, 24) |

Include a part only if a ticked source can measure it, then rescale to 100. Under 10 active days: show "not enough public data", no score. Grades: 85+ S, 70+ A, 55+ B, 40+ C, below that D with kind wording. Show every input.

Archetype (first match): Marathoner (active weeks 80%+), Sprinter (best month 30%+ of year), Collaborator (PRs + reviews 30%+ of contributions), Launcher (12+ new repos or releases), Writer (12+ posts), Problem Solver (100+ solves), Explorer (6+ languages), else Builder.

## Productivity twin
Vector per user: weekday distribution (7), monthly distribution (months elapsed), activity mix shares (commit, PR, review, issue, post, solve), language shares, consistency.

`sim = 0.30*weekday + 0.20*monthly + 0.20*mix + 0.20*languages + 0.10*consistency`

Distributions use 1 minus Jensen-Shannon divergence (base 2); languages use cosine; consistency uses 1 minus absolute difference. Skip missing parts and rescale.
Eligible: 20+ active days. Show the best match only if sim >= 0.70; show a tier (strong 0.85+, good 0.70+) and three plain reasons. Otherwise: "No twin yet. We'll show one as more people join." Recompute on visit. Never invent or seed fake users. Show the twin's handle only, since both opted in.

## Story slides
Intro, guess your best month, total activity, heatmap, best month, weekday rhythm, late-night moment, top project, languages, quiet repo graveyard (own repos started this year with no push in 90 days), writing, achievements, archetype, score, one-sentence year, twin, share. Skip any slide without data.

## Fun
Guess-before-reveal; tap any number for its evidence; roast toggle (habits only, never identity); compare two claimed users at `/vs/[a]/[b]`; share cards in 1080x1920 and 1200x630; copyable README badge.

## Single-app wraps (secondary)
`/apps` lists GitHub, DEV, Medium, npm, Hacker News, Codeforces, LeetCode. Each reuses its adapter and shows 3 to 5 slides plus a card. No score, no twin. Same privacy rules.

## Narrative
Code calculates every number. The LLM, if set, receives facts with IDs and returns text with `{{id}}` placeholders. Reject output containing digits or unknown IDs and use the template. Treat titles and bios as untrusted data.

## Database
```sql
create table wraps(id text primary key, session text not null, handles jsonb not null, tz text not null,
  stats jsonb, score int, claimed boolean not null default false, public boolean not null default false,
  created_at timestamptz default now(), expires_at timestamptz);
create table claims(source text, handle text, code text not null, wrap_id text references wraps on delete cascade,
  verified_at timestamptz, primary key(source, handle, wrap_id));
create table twin_pool(wrap_id text primary key references wraps on delete cascade, vector jsonb not null, joined_at timestamptz default now());
create table source_cache(key text primary key, payload jsonb not null, fetched_at timestamptz default now());
create table blocked(source text, handle text, primary key(source, handle));
```
Delete expired unclaimed wraps with a daily cron.

## Design
Dark first: black and deep blue, one bright accent per slide, very large type, full-screen slides, tap and swipe, progress bar, reduced-motion support, fast on cheap Android phones. No generic dashboard card grid.

## Done when
- A real GitHub alias produces a full story in under 60 seconds
- Contribution total matches the GitHub profile's public figure for the same range
- A nonexistent alias, a source outage and a rate limit each show a clear message
- Unclaimed wraps cannot be opened from another browser
- Claim, publish, join twin pool, match and delete all work end to end with two test accounts
- Tests cover every adapter (fixtures), score, twin similarity and the narrative check
- README lists setup, env vars and any source deviations
