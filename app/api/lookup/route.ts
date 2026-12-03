import { z } from 'zod';
import { body, fail, ok, rateLimit, tooMany } from '@/lib/api';
import { ensureSession } from '@/lib/session';
import { isBlocked, lookup } from '@/lib/run';
import { ADAPTERS, cleanHandle, isSourceId, sourceEnabled } from '@/lib/sources';

const schema = z.object({ source: z.string(), handle: z.string().max(240) });

export async function POST(req: Request) {
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  const { source } = b.data;
  if (!isSourceId(source)) return fail(400, 'unknown_source', 'Unknown source.');
  if (!sourceEnabled(source)) return ok({ status: 'disabled', message: `${ADAPTERS[source].label} is switched off on this server.` });
  const handle = cleanHandle(source, b.data.handle);
  if (!handle) return ok({ status: 'invalid', message: `That can't be a ${ADAPTERS[source].noun} name.` });
  await ensureSession();
  if (!(await rateLimit(req, 'lookup', 60, 600))) return tooMany();
  if (await isBlocked(source, handle)) return ok({ status: 'blocked', message: 'This handle was removed at its owner\'s request.' });
  return ok(await lookup(source, handle));
}
