import { z } from 'zod';
import { body, fail, ok, rateLimit, tooMany } from '@/lib/api';
import { buildAppResult } from '@/lib/build';
import { isValidTimeZone, yearRange } from '@/lib/range';
import { fetchSource, isBlocked, lookup } from '@/lib/run';
import { ensureSession } from '@/lib/session';
import { ADAPTERS, cleanHandle, isSourceId, sourceEnabled } from '@/lib/sources';

const schema = z.object({ source: z.string(), handle: z.string().max(240), tz: z.string().max(64) }).strict();

/** Single-app wrap: computed on request, stored nowhere but the 6-hour source cache. */
export async function POST(req: Request) {
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  const { source, tz } = b.data;
  if (!isSourceId(source) || !sourceEnabled(source)) return fail(400, 'unknown_source', 'That app is not available.');
  if (!isValidTimeZone(tz)) return fail(400, 'invalid_tz', 'Pick a valid time zone.');
  const handle = cleanHandle(source, b.data.handle);
  if (!handle) return fail(400, 'invalid_handle', `That can't be a ${ADAPTERS[source].noun} name.`);
  await ensureSession();
  if (!(await rateLimit(req, 'lookup', 60, 600))) return tooMany();
  if (await isBlocked(source, handle)) return fail(403, 'blocked', "This handle was removed at its owner's request.");
  const found = await lookup(source, handle);
  if (found.status === 'not_found') return fail(404, 'not_found', found.message);
  if (found.status === 'error') return fail(found.kind === 'rate_limited' ? 429 : 503, found.kind, found.message);
  const rec = await fetchSource(source, found.profile.handle);
  if (rec.status !== 'ok' || !rec.result) return fail(rec.status === 'rate_limited' ? 429 : 503, rec.status, rec.message ?? 'Source failed.');
  const { stats, slides } = buildAppResult(source, found.profile.handle, rec.result, tz, yearRange().to);
  return ok({ profile: found.profile, coverage: rec.result.coverage, note: rec.result.note ?? null, total: stats.total, slides });
}
