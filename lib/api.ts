import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { sql } from './db';

const NOINDEX = { 'x-robots-tag': 'noindex', 'cache-control': 'no-store' };

export function ok(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: NOINDEX });
}

export function fail(status: number, code: string, message: string, extra?: Record<string, unknown>): NextResponse {
  return NextResponse.json({ error: code, message, ...extra }, { status, headers: NOINDEX });
}

export async function body<T>(req: Request, schema: z.ZodType<T>): Promise<{ data: T } | { error: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { error: fail(400, 'bad_json', 'Send a JSON body.') };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: fail(400, 'invalid_input', parsed.error.issues[0]?.message ?? 'Invalid input.') };
  return { data: parsed.data };
}

function clientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  return (xff?.split(',')[0] ?? req.headers.get('x-real-ip') ?? 'unknown').trim();
}

/**
 * Fixed-window rate limit per IP, shared across instances through Postgres.
 * One atomic upsert: two requests at once both count. Returns true when allowed.
 */
export async function rateLimit(req: Request, bucket: string, limit: number, windowSec: number): Promise<boolean> {
  const ipHash = createHash('sha256').update(`${process.env.SESSION_SECRET ?? ''}:${clientIp(req)}`).digest('base64url').slice(0, 22);
  const rows = await sql<{ count: number }>(
    `insert into rate_limits(key, window_start, count) values ($1, now(), 1)
     on conflict (key) do update set
       count = case when rate_limits.window_start < now() - make_interval(secs => $2) then 1 else rate_limits.count + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(secs => $2) then now() else rate_limits.window_start end
     returning count`,
    [`${bucket}:${ipHash}`, windowSec],
  );
  return (rows[0]?.count ?? 0) <= limit;
}

export const tooMany = () => fail(429, 'rate_limited', 'Too many lookups from this network. Wait a few minutes and try again.');
