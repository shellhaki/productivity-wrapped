import { z } from 'zod';
import { body, fail, ok } from '@/lib/api';
import { fetchSource } from '@/lib/run';
import { getSession } from '@/lib/session';
import { isSourceId } from '@/lib/sources';
import { YEAR } from '@/lib/range';
import { getWrap, isOwner, setSource } from '@/lib/wraps';

const schema = z.object({ source: z.string() });

/** Fetch one source for this wrap. The client calls this once per source, in parallel. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  const session = await getSession();
  const w = await getWrap(id);
  if (!w || !isOwner(w, session)) return fail(404, 'not_found', 'This Wrapped does not exist, has expired, or is private to the browser that made it.');
  const source = b.data.source;
  if (!isSourceId(source) || !w.handles[source]) return fail(400, 'unknown_source', 'That source is not part of this Wrapped.');
  const [record, prev] = await Promise.all([
    fetchSource(source, w.handles[source]!),
    fetchSource(source, w.handles[source]!, new Date(), YEAR - 1),
  ]);
  const prevResult = prev.status === 'ok' && prev.result ? prev.result : null;
  await setSource(id, source, record, prevResult);
  return ok({ source, status: record.status, message: record.message ?? record.result?.note ?? null });
}
