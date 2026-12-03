import { z } from 'zod';
import { body, fail, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { getSession } from '@/lib/session';
import { TWIN_MIN_ACTIVE_DAYS, twinVector } from '@/lib/twin';
import { ensureResult, getWrap, isOwner } from '@/lib/wraps';

const schema = z.object({ wrapId: z.string().max(40), join: z.boolean(), adult: z.boolean().optional() }).strict();

export async function POST(req: Request) {
  const b = await body(req, schema);
  if ('error' in b) return b.error;
  const { wrapId, join, adult } = b.data;
  const w = await getWrap(wrapId);
  if (!w || !isOwner(w, await getSession())) return fail(404, 'not_found', 'This Wrapped does not exist or is not yours.');
  if (!join) {
    await sql(`delete from twin_pool where wrap_id = $1`, [wrapId]);
    return ok({ joined: false });
  }
  if (!w.claimed) return fail(403, 'not_claimed', 'Claim this Wrapped before joining the twin pool.');
  if (adult !== true) return fail(400, 'age', 'Confirm you are 18 or older to join the twin pool.');
  const result = await ensureResult(w);
  if (!result) return fail(409, 'not_ready', 'Wait for your Wrapped to finish loading.');
  if (result.stats.activeDays < TWIN_MIN_ACTIVE_DAYS) {
    return fail(400, 'not_eligible', `The twin pool needs ${TWIN_MIN_ACTIVE_DAYS}+ active days; you have ${result.stats.activeDays}.`);
  }
  await sql(
    `insert into twin_pool(wrap_id, vector) values ($1, $2) on conflict (wrap_id) do update set vector = excluded.vector`,
    [wrapId, JSON.stringify(twinVector(result.stats))],
  );
  return ok({ joined: true });
}
