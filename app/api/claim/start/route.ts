import { z } from 'zod';
import { body, fail, ok } from '@/lib/api';
import { newCode } from '@/lib/claims';
import { sql } from '@/lib/db';
import { getSession } from '@/lib/session';
import { isClaimSource } from '@/lib/sources';
import { getWrap, isOwner } from '@/lib/wraps';

const schema = z.object({ wrapId: z.string().max(40), source: z.string() }).strict();

export async function POST(req: Request) {
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  const { wrapId, source } = b.data;
  const w = await getWrap(wrapId);
  if (!w || !isOwner(w, await getSession())) return fail(404, 'not_found', 'This Wrapped does not exist or is not yours.');
  if (!isClaimSource(source)) return fail(400, 'unsupported', 'Claims work with a GitHub or DEV profile bio.');
  const handle = w.handles[source];
  if (!handle) return fail(400, 'not_in_wrap', `Add your ${source === 'github' ? 'GitHub' : 'DEV'} profile to this Wrapped first.`);
  // Idempotent: asking again returns the same code until it is verified.
  const rows = await sql<{ code: string; verified_at: string | null }>(
    `insert into claims(source, handle, code, wrap_id) values ($1, $2, $3, $4)
     on conflict (source, handle, wrap_id) do update set code = claims.code
     returning code, verified_at`,
    [source, handle.toLowerCase(), newCode(), wrapId],
  );
  const r = rows[0];
  return ok({
    source, handle, code: r.code, verified: !!r.verified_at,
    where: source === 'github' ? 'https://github.com/settings/profile (Bio)' : 'https://dev.to/settings (Bio)',
  });
}
