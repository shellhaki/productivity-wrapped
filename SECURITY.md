# Security Policy

## Reporting a vulnerability

Please do **not** open a public issue. Report it privately through [GitHub private vulnerability reporting](../../security/advisories/new). You should get a reply within 7 days.

Useful to include: affected route or file, steps to reproduce, and impact.

## In scope

- Reading or changing another person's private (unclaimed) Wrapped
- Bypassing claims, publishing rules, the twin-pool opt-in or `/remove` blocks
- Server-side request forgery, injection, or leaking `GITHUB_TOKEN`, `SESSION_SECRET` or other secrets
- Collecting or displaying data the privacy page says we never collect

## Supported versions

Only the latest `main` is supported.
