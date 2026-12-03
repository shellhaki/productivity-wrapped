import { z } from 'zod';
import { body, fail, ok, rateLimit, tooMany } from '@/lib/api';
import { proofFor } from '@/lib/claims';
import { tx } from '@/lib/db';
import { SourceError } from '@/lib/errors';
import { getSession } from '@/lib/session';
import { isClaimSource } from '@/lib/sources';
import { getWrap, isOwner } from '@/lib/wraps';
import { sql } from '@/lib/db';

const schema = z.object({ wrapId: z.string().max(40), source: z.string() }).strict();

export async function POST(req: Request) {
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  const { wrapId, source } = b.data;
  const w = await getWrap(wrapId);
  if (!w || !isOwner(w, await getSession())) return fail(404, 'not_found', 'This Wrapped does not exist or is not yours.');
  if (!isClaimSource(source) || !w.handles[source]) return fail(400, 'unsupported', 'Claims work with the GitHub or DEV profile in this Wrapped.');
  if (!(await rateLimit(req, 'claim', 30, 600))) return tooMany();
  const handle = w.handles[source]!.toLowerCase();
  const rows = await sql<{ code: string; verified_at: string | null }>(`select code, verified_at from claims where source = $1 and handle = $2 and wrap_id = $3`, [source, handle, wrapId]);
  if (!rows[0]) return fail(400, 'no_code', 'Start the claim first to get a code.');
  if (rows[0].verified_at) return ok({ verified: true });
  let proof;
  try {
    proof = await proofFor(source, handle);
  } catch (e) {
    return fail(503, 'source_down', e instanceof SourceError ? e.message : 'Could not read your profile right now.');
  }
  if (!proof) return fail(404, 'profile_missing', 'That profile no longer exists.');
  if (!proof.bio.includes(rows[0].code)) {
    return ok({ verified: false, message: `We could not find ${rows[0].code} in your bio yet. Bios can take a minute to update.` });
  }
  await tx(async (q) => {
    await q(`update claims set verified_at = now() where source = $1 and handle = $2 and wrap_id = $3`, [source, handle, wrapId]);
    // Claimed wraps no longer expire; the result is rebuilt to include the twin slide.
    await q(`update wraps set claimed = true, expires_at = null, stats = coalesce(stats, '{}'::jsonb) - 'result' where id = $1`, [wrapId]);
  });
  return ok({ verified: true, message: 'Claimed. You can remove the code from your bio now.' });
}
