# Productivity Wrapped 2026

[![CI](https://github.com/shellhaki/productivity-wrapped/actions/workflows/ci.yml/badge.svg)](https://github.com/shellhaki/productivity-wrapped/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Type your internet alias. The app reads **public data** for 1 January 2026 to today and shows you:

1. A tap-through Wrapped story
2. What you achieved this year, with a link to the evidence for each item
3. A "Public output score", with the maths shown
4. A productivity twin, if there is a good match among people who opted in
5. Single-app wraps for each supported platform

You don't connect accounts or upload anything. Nothing is combined until you tick "this is me".

## Stack

Next.js 16 (App Router, TypeScript strict), Tailwind CSS 4, Motion, Postgres (Neon) with raw SQL through `pg`, zod for every external response, `next/og` for share images, and Vitest. Bun is the package manager. Deploys to **Cloudflare Workers** (OpenNext) or Vercel.

## Setup

Needs Bun 1.4+, Node 24 (`.nvmrc`; 20.9+ works, `next build` runs on Node) and Postgres.

```bash
bun install
cp .env.example .env.local           # fill in the values (see below)
psql "$DATABASE_URL" -f schema.sql   # or: bun run db:schema
bun run dev                          # http://localhost:3000
bun run test                         # unit tests (fixtures; no network)
bun run build
```

To run locally against a local Postgres: `createdb productivity_wrapped`, then use
`DATABASE_URL=postgres:///productivity_wrapped?host=/tmp` (adjust the socket path).

### Deploy on Cloudflare Workers

The app runs on Workers through the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare). Config: `wrangler.jsonc`, `open-next.config.ts`, `worker.ts`.

1. Create a Postgres database (Neon works) and run `schema.sql` against it once.
2. `bunx wrangler login`
3. Recommended: put Hyperdrive in front of Postgres, so each request gets a pooled connection:
   `bunx wrangler hyperdrive create productivity-wrapped-db --connection-string="$DATABASE_URL"`,
   then uncomment the `hyperdrive` block in `wrangler.jsonc` and paste the id. Without it, the app connects
   with `DATABASE_URL` directly.
4. Set the secrets, once:
   ```bash
   for s in DATABASE_URL GITHUB_TOKEN SESSION_SECRET CRON_SECRET APP_URL; do bunx wrangler secret put $s; done
   bunx wrangler secret put LLM_API_KEY   # optional
   ```
   Plain settings (`LLM_BASE_URL`, `LLM_MODEL`, `ENABLE_LEETCODE`) are `vars` in `wrangler.jsonc`.
5. `bun run deploy`. This builds, uploads the prerendered pages to the static-assets cache and deploys.
   To deploy from GitHub instead, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets
   and run the **Deploy to Cloudflare Workers** workflow.

The daily cleanup runs from a Workers cron trigger (`triggers.crons` in `wrangler.jsonc`). Its `scheduled`
handler in `worker.ts` calls `/api/cron/cleanup` with `CRON_SECRET`.

Preview on the real Workers runtime locally: `cp .dev.vars.example .dev.vars`, fill it in, and run `bun run preview`
(http://localhost:8787). After editing `wrangler.jsonc`, run `bun run cf-typegen`.

Workers-specific choices:

- **Next.js is pinned to 16.4.6.** With Next 16.5.0, every request on `@opennextjs/cloudflare` 1.20.19 returns
  500 (opennextjs/opennextjs-cloudflare#1530). Upgrade once the adapter supports 16.5.
- **Cache Components is off.** On Workers, resuming a partially prerendered route breaks hydration. The app
  caches nothing at page level anyway: pages load their data on the client.
- **Postgres on Workers** opens one connection per query or transaction, because Workers cannot reuse a socket
  across requests. Hyperdrive makes that cheap. On Node (Vercel, local) a normal pool is used.
- The Worker bundle is about 2.3 MiB gzipped, which fits the 3 MiB Workers Free limit.

### Deploy on Vercel

1. Create a Neon database and run `schema.sql` against it once.
2. Import the repo in Vercel and set the environment variables below.
3. `vercel.json` registers a daily cron (`/api/cron/cleanup`, 04:00 UTC). Vercel sends `Authorization: Bearer $CRON_SECRET`.

## Environment variables

| Name | Required | What it is |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string (Neon: include `sslmode=require`) |
| `GITHUB_TOKEN` | yes | Server-only GitHub token. A fine-grained token with no extra permissions is enough, because the app reads public data only |
| `APP_URL` | yes | Public base URL, used for metadata and share links |
| `SESSION_SECRET` | yes | Random string (16+ characters) that signs the session cookie. **Not in the spec's list.** Added because the spec asks for a signed cookie |
| `CRON_SECRET` | yes when deployed | Protects the cleanup cron. **Not in the spec's list** |
| `LLM_API_KEY` | no | Turns on model-written sentences. Without it, the app uses templates |
| `LLM_BASE_URL` | no | Default `https://api.meta.ai/v1` (Meta Model API, OpenAI-compatible Chat Completions) |
| `LLM_MODEL` | no | Default `muse-spark-1.3-contributor` |
| `ENABLE_LEETCODE` | no | `1` turns on the unofficial LeetCode source. It is read at build time for `/apps`, so redeploy after you change it |

### About the narrative model

The narrative model is Meta's **Muse Spark 1.3 in Contributor mode** (`muse-spark-1.3-contributor`). The app calls `POST {LLM_BASE_URL}/chat/completions` with a `json_schema` response format and `max_completion_tokens`. See the Meta Model API docs: <https://dev.meta.ai/docs/muse-spark>, <https://dev.meta.ai/docs/models>.

Contributor mode is cheaper ($0.10 per 1M input tokens, $0.20 per 1M output tokens), but **Meta may use prompts to train future models**. Its rate limits are also lower (150 RPM). For that reason the prompt contains only fact IDs and fixed labels, such as `best_month: "name of the busiest month"`. It never contains handles, titles, numbers or anything else about the person. The model returns text with `{{id}}` placeholders, and code fills in the values. The app rejects output that has digits, unknown IDs, links or stray braces, and uses the template instead. To use Standard mode, set `LLM_MODEL=muse-spark-1.3`.

## How it works

- `/` → `/find/[alias]`: the browser calls `POST /api/lookup` once per source, in parallel. The user ticks profiles, can change any handle, and picks a time zone.
- `POST /api/wrap` creates a private wrap. It is bound to a signed `pw_session` cookie, is `noindex`, and expires after 24 hours.
- `/w/[id]` calls `POST /api/wrap/[id]/source` **once per source, in parallel**, so one slow or broken source never blocks the rest and no request runs long. When every source has settled, `GET /api/wrap/[id]` builds the result: metrics, achievements, score, archetype, narrative and slides.
- Each source response is cached for 6 hours in `source_cache`.
- Everything public needs a claim (`/claim/[id]`): put a one-time code in your GitHub or DEV bio, then verify it. Publishing checks that every source is claimed or linked from the claimed profile. "Linked" means the claimed profile's website, social accounts or bio contain that profile's URL; for DEV, it also covers the GitHub username DEV shows. Sources that are not proven can be dropped when you publish.
- Twin pool: open to claimed wraps whose owners opted in and confirmed they are 18 or older, and that have 20 or more active days. The match is recomputed on each visit. Only the twin's handle is shown.
- `/remove`: prove ownership of a GitHub or DEV profile with a bio code. The app then deletes every wrap and cache entry for that handle, and for profiles it links to, and blocks future lookups.
- Rate limits per IP, stored in Postgres as a salted hash: lookups (60 per 10 minutes), new wraps (20 per hour), claim checks, removals and app cards.

### Extra routes beyond the spec's list

- `POST /api/wrap/[id]/source`: fetches one source; this is how each source loads in its own request.
- `POST /api/wrap/[id]/publish`: makes a wrap public or private, and can drop sources that are not proven.
- `POST /api/app-wrap`: single-app wrap, computed on request and not stored.
- `GET /api/og/app/[source]/[handle]`: the single-app share card.
- `GET /api/og/[id]?style=&palette=`: share-studio artwork (6 styles × 6 palettes) used by the summary picker, plus `?slide=` filmstrip images.
- `GET /api/badge/[id]`: the README badge (public wraps only).
- `GET /api/cron/cleanup`: the daily cleanup job.
- `/vs/[a]/[b]`: compares two claimed, public wraps. `/vs/[a]`: challenge page for one public wrap with an opponent picker.
- `?s=N` on `/w/[id]`: opens the story at slide N.

### Extra tables beyond the spec's schema

`rate_limits` holds rate-limit counters that work across serverless instances. `removals` holds one-time `/remove` codes, which aren't tied to a wrap. Both are in `schema.sql`. To roll back, drop the tables.

## Sources and deviations

| Source | What is used | Deviations and notes |
|---|---|---|
| GitHub | GraphQL `contributionsCollection` (calendar, totals, commits by repo, PRs, reviews and issues, paginated up to 500 each), owned public non-fork repos with stars, languages and releases, and the previous year's commit languages. REST commit search gives commit times | Contributions are the calendar days from 1 January to today, which matches the profile's figure for that range. Commit search is best effort (up to 300 commits): if it fails, the late-night slide is skipped. Commit messages and emails are dropped. Stars are counted from the 100 newest public repos. A language is called "new" only when 2025 data exists to compare with |
| DEV | `GET /api/users/by_username?url=`, `GET /api/articles?username=` | Requests go through a queue, one at a time with a 400 ms gap. The queue is per server instance, so on serverless it is best effort; the 6-hour cache does most of the work |
| Medium | `https://medium.com/feed/@handle` (RSS) | Shows the latest items only. Always partial, and shown as "at least N" |
| npm | Registry search `maintainer:`, package documents (version publish times), and `downloads/point` per package | Reads the 250 packages search returns and fetches documents for up to 40 that were published to this year |
| Hacker News | Algolia `search_by_date?tags=author_…` with a `created_at_i` range | Algolia answers unknown users with HTTP 500, so `find` confirms with the official Firebase API. Polls are ignored. Reads up to 10,000 items |
| Codeforces | `user.info`, `user.status` | "Solves" are distinct problems first accepted this year and not solved in earlier years |
| LeetCode | Unofficial `leetcode.com/graphql` (`recentAcSubmissionList`) | Off unless `ENABLE_LEETCODE=1`. Every failure is silent. Recent solves only, so it is partial |

Excluded on purpose: Hashnode, X, Instagram, TikTok, LinkedIn, Reddit and Spotify. The app does no HTML scraping and no account guessing.

## Score

`s(x,k) = min(1, ln(1+x) / ln(1+k))`

| Part | Points | Value |
|---|---|---|
| Shipping | 35 | s(contributions, 1500) |
| Consistency | 25 | active weeks / weeks elapsed |
| Collaboration | 15 | s(PRs + reviews, 150) |
| Creation | 10 | s(new repos + releases, 20) |
| Writing and problem solving | 15 | s(posts + solves / 10, 24) |

A part counts only if a ticked source can measure it, and the total is rescaled to 100. With fewer than 10 active days there is no score. "Releases" counts GitHub releases plus npm versions published this year.

## Tests

`bun run test` covers every adapter (with fixtures and a fake `fetch`: success, not found, rate limit and outage), metrics and time zones, the score, archetypes, twin similarity, the narrative check, and session signing and access rules.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), the [Code of Conduct](CODE_OF_CONDUCT.md) and the [security policy](SECURITY.md). The original product spec is in [docs/spec.md](docs/spec.md).

## License

[MIT](LICENSE)
