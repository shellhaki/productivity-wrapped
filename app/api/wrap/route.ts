import { z } from 'zod';
import { body, fail, ok, rateLimit, tooMany } from '@/lib/api';
import { isValidTimeZone } from '@/lib/range';
import { isBlocked } from '@/lib/run';
import { ensureSession } from '@/lib/session';
import { ADAPTERS, cleanHandle, isSourceId, sourceEnabled } from '@/lib/sources';
import type { SourceId } from '@/lib/types';
import { createWrap, type Handles } from '@/lib/wraps';

const schema = z.object({ handles: z.record(z.string(), z.string().max(240)), tz: z.string().max(64) }).strict();

export async function POST(req: Request) {
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  if (!isValidTimeZone(b.data.tz)) return fail(400, 'invalid_tz', 'Pick a valid time zone.');
  const handles: Handles = {};
  for (const [source, raw] of Object.entries(b.data.handles)) {
    if (!isSourceId(source) || !sourceEnabled(source)) return fail(400, 'unknown_source', `Unknown source: ${source}.`);
    const h = cleanHandle(source, raw);
    if (!h) return fail(400, 'invalid_handle', `That can't be a ${ADAPTERS[source].noun} name.`);
    if (await isBlocked(source as SourceId, h)) return fail(403, 'blocked', `${ADAPTERS[source].label} ${h} was removed at its owner's request.`);
    handles[source] = h;
  }
  if (!Object.keys(handles).length) return fail(400, 'no_sources', 'Tick at least one profile that is you.');
  const session = await ensureSession();
  if (!(await rateLimit(req, 'wrap', 20, 3600))) return tooMany();
  const id = await createWrap(session, handles, b.data.tz);
  return ok({ id }, 201);
}
