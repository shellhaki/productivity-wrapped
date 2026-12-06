# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: builders with public dev output (GitHub, DEV, Medium, npm, Hacker News, Codeforces, LeetCode) checking their 2026 year and sharing it. They type an internet alias, tick "this is me" per source, pick a time zone, watch the tap-through story, then share the story/summary/badge.

## Product Purpose

Turn public activity from 1 January 2026 to today into one tap-through Wrapped story: achievements with evidence links, a Public output score with the maths shown, an archetype, a productivity twin when a good match exists, and single-app wraps per platform. No sign-in, no account connection, no uploads. Success is a full story viewed in under 60 seconds and shared.

## Positioning

One story across 7 public sources with proof, not a single-platform recap. Every number is calculated in code and links to evidence; the score shows its inputs; the twin shows only with sim >= 0.70. Unlike Spotify/GitHub Wrapped, it proves multi-source building in the open.

## Operating Context

Web flows: `/` → `/find/[alias]` (parallel `POST /api/lookup` per source) → `POST /api/wrap` → `/w/[id]` story (parallel `POST /api/wrap/[id]/source` per source, then `GET /api/wrap/[id]`) → `/w/[id]/summary`, `/claim/[id]`, `/apps`, `/apps/[source]/[handle]`, `/vs/[a]/[b]`, `/privacy`, `/remove`. Client fetches each source separately so one slow source never blocks. Source responses cached 6 hours in `source_cache`. Unclaimed wraps expire after 24 hours, cleaned by daily cron (`/api/cron/cleanup`).

## Capabilities and Constraints

- Sources: GitHub (GraphQL contributions + owned repos/stars/languages/releases, REST commit times best-effort), DEV (queued, 400ms gap), Medium RSS (partial, "at least"), npm (250 search / 40 docs), Hacker News Algolia (up to 10k), Codeforces, LeetCode (flag-gated, silent fail). No HTML scraping, no account guessing, no Hashnode/X/IG/TikTok/LinkedIn/Reddit/Spotify.
- Trust: public data only; never collect/display email, phone, location, employer, followers. Unclaimed wraps are private to browser session (signed `pw_session` cookie), `noindex`, deleted after 24h.
- Publishing/twin require claim: one-time code in GitHub or DEV bio, each added source claimed or linked from a claimed profile. Twin pool: claimed, opted in, confirmed 18+, 20+ active days, recomputed on visit, handle only.
- Rating: "Public output score", parts rescaled to 100, no score under 10 active days, grades S/A/B/C/D. Archetype by first match. Story skips slides without data.
- Works fully with no LLM key (templates). With key, model receives fact IDs/labels only, returns `{{id}}` placeholders; output with digits/unknown IDs rejected.
- Per-IP rate limits in Postgres. Must stay fast on cheap Android phones; respect reduced motion; keyboard operable story.

## Brand Commitments

Name: Productivity Wrapped 2026. Voice: public-data-only, "nothing linked until you tick it". References the user made binding for the redesign: Spotify Wrapped and GitHub Wrapped as feel/structure references. No locked palette/type carried forward — visual world will be replaced in new-work.

## Evidence on Hand

Live routes and adapters in `app/`, `lib/sources/`, `lib/metrics.ts`, `lib/score.ts`, `lib/twin.ts`, `lib/story.ts`, `lib/narrate.ts`; `schema.sql` (wraps, claims, twin_pool, source_cache, blocked, rate_limits, removals); `docs/spec.md`; Vitest suites (`tests/`, 104 tests, fixtures, no network). No invented testimonials, customers, benchmarks, or pricing — do not fabricate.

## Product Principles

- Public data only, with proof attached to every claim.
- Private by default; publicity is claimed and reversible (`/remove`, block).
- One slow or broken source never blocks the rest.
- Code calculates every number; narrative never invents facts.
- State the limits on screen (partial coverage, offline work invisible).

## Accessibility & Inclusion

Reduced-motion support, keyboard story navigation (arrows/space), visible focus, tap/swipe with progress bar, legible on small screens and low-end Android. Twin requires confirmed 18+.
