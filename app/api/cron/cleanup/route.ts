import { timingSafeEqual } from 'node:crypto';
import { sql } from '@/lib/db';

/** Daily (vercel.json): delete expired unclaimed wraps and stale cache. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get('authorization') ?? '');
  const want = Buffer.from(`Bearer ${secret ?? ''}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) return new Response('Unauthorized', { status: 401 });
  const wraps = await sql(`delete from wraps where not claimed and expires_at < now() returning id`);
  await sql(`delete from source_cache where fetched_at < now() - interval '1 day'`);
  await sql(`delete from rate_limits where window_start < now() - interval '1 day'`);
  await sql(`delete from removals where created_at < now() - interval '1 day'`);
  return Response.json({ deletedWraps: wraps.length });
}
