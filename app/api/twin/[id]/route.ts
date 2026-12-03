import { fail, ok } from '@/lib/api';
import { verifiedClaims } from '@/lib/claims';
import { sql } from '@/lib/db';
import { getSession } from '@/lib/session';
import { bestTwin, TWIN_MIN_ACTIVE_DAYS, twinVector, type TwinVector } from '@/lib/twin';
import { canView, ensureResult, getWrap, isOwner } from '@/lib/wraps';

/** Recomputed on every visit, against everyone who opted in. Never a made-up user. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const session = await getSession();
  const w = await getWrap(id);
  if (!w || !canView(w, session)) return fail(404, 'not_found', 'This Wrapped does not exist or is private.');
  const owner = isOwner(w, session);
  const member = (await sql(`select 1 from twin_pool where wrap_id = $1`, [id])).length > 0;
  if (!member) return ok({ status: 'not_joined', claimed: w.claimed, owner });
  const result = await ensureResult(w);
  if (!result) return ok({ status: 'loading' });
  if (result.stats.activeDays < TWIN_MIN_ACTIVE_DAYS) return ok({ status: 'not_eligible', activeDays: result.stats.activeDays });
  const vector = twinVector(result.stats);
  await sql(`update twin_pool set vector = $2 where wrap_id = $1`, [id, JSON.stringify(vector)]);
  const pool = await sql<{ wrap_id: string; vector: TwinVector }>(
    `select t.wrap_id, t.vector from twin_pool t join wraps w on w.id = t.wrap_id where w.claimed and t.wrap_id <> $1 limit 10000`,
    [id],
  );
  const match = bestTwin({ wrapId: id, vector }, pool.map((p) => ({ wrapId: p.wrap_id, vector: p.vector })), result.stats.monthsElapsed);
  if (!match) return ok({ status: 'none', message: "No twin yet. We'll show one as more people join." });
  const [claim] = await verifiedClaims(match.wrapId);
  const other = await getWrap(match.wrapId);
  return ok({
    status: 'match',
    twin: {
      handle: claim?.handle ?? 'anonymous',
      source: claim?.source ?? null,
      tier: match.tier,
      sim: Math.round(match.sim * 100) / 100,
      reasons: match.reasons,
      wrapId: other?.public ? other.id : null,
    },
  });
}
