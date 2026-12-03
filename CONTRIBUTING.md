# Contributing

Thanks for helping. Bug reports, fixes and new public-data sources are all welcome.

## Getting started

1. Use Bun 1.4+ as the package manager and Node 24 (see `.nvmrc`) for `next build`.
2. `bun install`
3. `cp .env.example .env.local` and fill it in. A local Postgres works: `createdb productivity_wrapped && psql productivity_wrapped -f schema.sql`.
4. `bun run dev`

## Before you open a pull request

Run these; CI runs the same, plus a Cloudflare Worker build:

```bash
bun run lint
bun run typecheck
bun run test
bun run build
```

If you touch server code, also check it on the Workers runtime: `bun run preview` (needs `.dev.vars`, see `.dev.vars.example`).

- Tests never touch the network. Mock `fetch` with `tests/helpers.ts` and add a trimmed fixture under `tests/fixtures/`.
- Every external response is validated with zod.
- SQL is parameterised. Never build a query from input.
- Every number shown to users is calculated in code, never by the language model.

## Adding a source

A source is one file in `lib/sources/` implementing `SourceAdapter`, plus a registry entry in `lib/sources/index.ts`, plus tests with fixtures. Sources must:

- use public, documented APIs (no HTML scraping, no search-engine digging, no guessing a person's other accounts)
- never collect email, phone, location, employer or follower lists
- report `coverage: 'partial'` with a note when they can only see part of the year

Paid or closed APIs (X, Instagram, TikTok, LinkedIn, Reddit, Spotify, Hashnode) are out of scope.

## Commits

Use Conventional Commits, e.g. `feat(sources): add GitLab`, `fix(score): cap consistency at 1`.

By contributing you agree that your work is licensed under the MIT License and that you follow the [Code of Conduct](CODE_OF_CONDUCT.md).
